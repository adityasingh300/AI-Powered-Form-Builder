<?php

namespace Tests\Feature;

use App\Models\Form;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PhpOffice\PhpWord\PhpWord;
use PhpOffice\PhpWord\IOFactory as WordIOFactory;
use Tests\TestCase;

class AiGenerationAndImportTest extends TestCase
{
    use RefreshDatabase;

    public function test_ai_generation_parses_gemini_response_and_logs_generation(): void
    {
        config(['services.gemini.api_key' => 'test-gemini-key', 'services.gemini.model' => 'gemini-2.5-flash']);

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => "```json\n" . json_encode([
                                        ['name' => 'full_name', 'label' => 'Full Name', 'type' => 'text', 'required' => true],
                                        ['name' => 'email', 'label' => 'Email Address', 'type' => 'email', 'required' => true],
                                        ['name' => 'rating', 'label' => 'Rating', 'type' => 'rating', 'required' => false],
                                    ]) . "\n```",
                                ],
                            ],
                        ],
                    ],
                ],
                'usageMetadata' => [
                    'promptTokenCount'     => 120,
                    'candidatesTokenCount' => 85,
                ],
            ], 200),
        ]);

        $user = User::factory()->create();

        $res = $this->actingAs($user)->postJson('/api/forms/generate', [
            'prompt' => 'Create a customer feedback form',
        ]);

        $res->assertOk()
            ->assertJsonPath('status', 'completed')
            ->assertJsonPath('mode', 'gemini')
            ->assertJsonCount(3, 'fields');

        $this->assertDatabaseHas('ai_generation_logs', [
            'user_id' => $user->id,
            'status'  => 'completed',
            'model'   => 'gemini-2.5-flash',
        ]);
    }

    public function test_ai_generation_and_modification_work_with_local_fallback_when_no_key(): void
    {
        config(['services.gemini.api_key' => '']);

        $user = User::factory()->create();

        $createRes = $this->actingAs($user)->postJson('/api/forms/generate', [
            'prompt' => 'Job application form for engineers',
        ]);

        $createRes->assertOk()
            ->assertJsonPath('status', 'completed')
            ->assertJsonPath('mode', 'local_fallback');

        $formId = $createRes->json('form_id');
        $initialCount = count($createRes->json('fields'));
        $this->assertGreaterThan(3, $initialCount);

        // Modify existing form via AI
        $modifyRes = $this->actingAs($user)->postJson('/api/forms/generate', [
            'prompt'  => 'Add portfolio link field',
            'form_id' => $formId,
        ]);

        $modifyRes->assertOk()
            ->assertJsonPath('form_id', $formId)
            ->assertJsonCount($initialCount + 1, 'fields');

        $form = Form::find($formId);
        $this->assertEquals(2, $form->versions()->count());
    }

    public function test_document_import_supports_csv_xlsx_and_docx_deterministically(): void
    {
        config(['services.gemini.api_key' => '']);
        $user = User::factory()->create();

        // 1. CSV upload
        $csvContent = "Full Name*,Work Email*,Years Experience,Department\nAlice,alice@acme.io,5,Engineering\nBob,bob@acme.io,3,Design\nCarol,carol@acme.io,7,Engineering\n";
        $csvFile = UploadedFile::fake()->createWithContent('onboarding.csv', $csvContent);

        $csvRes = $this->actingAs($user)->postJson('/api/forms/import', ['file' => $csvFile]);
        $csvRes->assertOk()
            ->assertJsonPath('mode', 'deterministic')
            ->assertJsonPath('fields.0.required', true)
            ->assertJsonPath('fields.1.type', 'email')
            ->assertJsonPath('fields.2.type', 'number')
            ->assertJsonPath('fields.3.type', 'dropdown');

        // 2. XLSX upload
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->fromArray([
            ['Applicant Name*', 'Phone Number', 'Upload Resume'],
            ['John Doe', '555-0100', 'cv.pdf'],
        ]);
        $xlsxPath = tempnam(sys_get_temp_dir(), 'form_') . '.xlsx';
        (new Xlsx($spreadsheet))->save($xlsxPath);

        $xlsxUpload = new UploadedFile($xlsxPath, 'hiring.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', null, true);
        $xlsxRes = $this->actingAs($user)->postJson('/api/forms/import', ['file' => $xlsxUpload]);
        $xlsxRes->assertOk()
            ->assertJsonPath('fields.0.required', true)
            ->assertJsonPath('fields.1.type', 'phone')
            ->assertJsonPath('fields.2.type', 'file');
        @unlink($xlsxPath);

        // 3. DOCX upload (including table cells + paragraphs)
        $phpWord = new PhpWord();
        $section = $phpWord->addSection();
        $section->addText('Full Name*:');
        $section->addText('Email Address:');
        $table = $section->addTable();
        $row = $table->addRow();
        $row->addCell(3000)->addText('Overall Rating (1-5)');
        $row->addCell(3000)->addText('______');

        $docxPath = tempnam(sys_get_temp_dir(), 'form_') . '.docx';
        WordIOFactory::createWriter($phpWord, 'Word2007')->save($docxPath);

        $docxUpload = new UploadedFile($docxPath, 'survey.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);
        $docxRes = $this->actingAs($user)->postJson('/api/forms/import', ['file' => $docxUpload]);
        $docxRes->assertOk()
            ->assertJsonCount(3, 'fields')
            ->assertJsonPath('fields.1.type', 'email')
            ->assertJsonPath('fields.2.type', 'rating');
        @unlink($docxPath);
    }
}
