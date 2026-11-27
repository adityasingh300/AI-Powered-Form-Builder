<?php

namespace App\Models;

use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Form extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id', 'name', 'description', 'schema',
        'status', 'is_public', 'public_token', 'version', 'webhook_url', 'views_count',
    ];

    protected $casts = [
        'schema'      => 'array',
        'is_public'   => 'boolean',
        'version'     => 'integer',
        'views_count' => 'integer',
    ];

    protected static function booted(): void
    {
        static::creating(function (Form $form) {
            if (empty($form->public_token)) {
                $form->public_token = Str::random(32);
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function fields(): HasMany
    {
        return $this->hasMany(FormField::class)->orderBy('order');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(FormSubmission::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(FormVersion::class)->orderByDesc('version_number');
    }

    /**
     * Build a JSON schema from the related form_fields rows.
     * This is the single source of truth representation.
     */
    public function buildSchema(): array
    {
        $this->loadMissing('fields');

        return [
            'name'        => $this->name,
            'description' => $this->description,
            'fields'      => $this->fields->map(fn(FormField $f) => $f->toSchemaArray())->values()->all(),
        ];
    }

    /**
     * Sync form_fields from a JSON schema array inside a transaction.
     */
    public function syncFieldsFromSchema(array $schema): void
    {
        $fields = $schema['fields'] ?? [];

        DB::transaction(function () use ($fields) {
            $this->fields()->delete();
            $usedKeys = [];

            foreach (array_values($fields) as $order => $fieldData) {
                if (!is_array($fieldData)) {
                    continue;
                }
                $attributes = FormField::normalizeAttributes($fieldData, $order, $usedKeys);
                $this->fields()->create($attributes);
            }

            $this->unsetRelation('fields');
            $this->load('fields');
            $this->updateQuietly(['schema' => $this->buildSchema()]);
        });
    }

    /**
     * Persist a version snapshot of the current form schema.
     */
    public function recordVersion(string $changeSummary = 'Updated form schema'): FormVersion
    {
        $nextVersion = ((int) ($this->versions()->max('version_number') ?? 0)) + 1;

        $version = $this->versions()->create([
            'version_number' => $nextVersion,
            'schema'         => $this->buildSchema(),
            'change_summary' => $changeSummary,
        ]);

        $this->updateQuietly(['version' => $nextVersion]);

        return $version;
    }

    /**
     * Compute full-dataset analytics across all submissions for this form.
     *
     * @return array<string, mixed>
     */
    public function analyticsSummary(): array
    {
        $this->loadMissing('fields');
        $submissions = $this->submissions()->select(['id', 'data', 'created_at'])->get();
        $total = $submissions->count();

        $choiceDistributions = [];
        foreach ($this->fields as $field) {
            if (!in_array($field->type, FormField::CHOICE_TYPES, true)) {
                continue;
            }

            $counts = [];
            foreach ($field->options ?? [] as $opt) {
                $counts[$opt] = 0;
            }

            foreach ($submissions as $submission) {
                $data = is_string($submission->data) ? json_decode($submission->data, true) : ($submission->data ?? []);
                $val = $data[$field->key] ?? null;
                if ($val === null || $val === '') {
                    continue;
                }
                if (is_array($val)) {
                    foreach ($val as $item) {
                        $itemStr = (string) $item;
                        $counts[$itemStr] = ($counts[$itemStr] ?? 0) + 1;
                    }
                } else {
                    $valStr = (string) $val;
                    $counts[$valStr] = ($counts[$valStr] ?? 0) + 1;
                }
            }

            arsort($counts);

            $choiceDistributions[] = [
                'key'     => $field->key,
                'label'   => $field->label,
                'type'    => $field->type,
                'options' => collect($counts)->map(fn($count, $label) => [
                    'label'      => $label,
                    'count'      => $count,
                    'percentage' => $total > 0 ? round(($count / $total) * 100, 1) : 0,
                ])->values()->all(),
            ];
        }

        $ratingSummaries = [];
        foreach ($this->fields as $field) {
            if ($field->type !== 'rating') {
                continue;
            }
            $scores = [];
            $stars = [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0];
            foreach ($submissions as $submission) {
                $data = is_string($submission->data) ? json_decode($submission->data, true) : ($submission->data ?? []);
                $val = $data[$field->key] ?? null;
                if (is_numeric($val)) {
                    $intVal = max(1, min(5, (int) $val));
                    $scores[] = $intVal;
                    $stars[$intVal]++;
                }
            }
            $ratingSummaries[] = [
                'key'     => $field->key,
                'label'   => $field->label,
                'average' => count($scores) > 0 ? round(array_sum($scores) / count($scores), 2) : 0,
                'count'   => count($scores),
                'stars'   => $stars,
            ];
        }

        // 14-day submission timeline
        $startDate = now()->subDays(13)->startOfDay();
        $dailyCounts = [];
        foreach (CarbonPeriod::create($startDate, now()->startOfDay()) as $day) {
            $dailyCounts[$day->format('Y-m-d')] = [
                'date'  => $day->format('Y-m-d'),
                'label' => $day->format('M j'),
                'count' => 0,
            ];
        }
        foreach ($submissions as $submission) {
            $dayKey = $submission->created_at?->format('Y-m-d');
            if ($dayKey && isset($dailyCounts[$dayKey])) {
                $dailyCounts[$dayKey]['count']++;
            }
        }

        $views = (int) ($this->views_count ?? 0);

        return [
            'total_submissions'    => $total,
            'views_count'          => $views,
            'conversion_rate'      => $views > 0 ? min(100, round(($total / $views) * 100, 1)) : 0,
            'choice_distributions' => $choiceDistributions,
            'rating_summaries'     => $ratingSummaries,
            'daily_submissions'    => array_values($dailyCounts),
        ];
    }
}
