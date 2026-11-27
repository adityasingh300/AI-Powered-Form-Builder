<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_fields', function (Blueprint $table) {
            $table->id();
            $table->foreignId('form_id')->constrained()->cascadeOnDelete();
            $table->string('type');              // text, textarea, number, email, phone, date, dropdown, radio, checkbox, file, heading, rating
            $table->string('label');
            $table->string('key');               // snake_case identifier
            $table->string('placeholder')->nullable();
            $table->text('help_text')->nullable();
            $table->text('default_value')->nullable();
            $table->boolean('is_required')->default(false);
            $table->json('options')->nullable();             // for dropdown, radio, checkbox
            $table->json('validation_rules')->nullable();   // min, max, regex, file_types, etc.
            $table->json('conditional_logic')->nullable();  // Part D: show_if rules
            $table->string('section_id')->nullable();       // for grouping into sections
            $table->unsignedInteger('order')->default(0);
            $table->timestamps();

            // Indexes for scale
            $table->index(['form_id', 'order']);
            $table->index('type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_fields');
    }
};
