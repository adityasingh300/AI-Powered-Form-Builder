<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiGenerationLog extends Model
{
    protected $fillable = [
        'form_id', 'user_id', 'prompt', 'status', 'model',
        'prompt_tokens', 'completion_tokens', 'latency_ms',
        'result', 'error', 'attempts'
    ];

    protected $casts = [
        'result' => 'array',
    ];

    public function form(): BelongsTo
    {
        return $this->belongsTo(Form::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
