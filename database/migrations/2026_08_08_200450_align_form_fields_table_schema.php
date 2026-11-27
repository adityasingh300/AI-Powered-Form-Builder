<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('form_fields', function (Blueprint $table) {
            if (Schema::hasColumn('form_fields', 'required') && !Schema::hasColumn('form_fields', 'is_required')) {
                $table->renameColumn('required', 'is_required');
            }
            if (!Schema::hasColumn('form_fields', 'placeholder')) {
                $table->string('placeholder')->nullable();
            }
            if (!Schema::hasColumn('form_fields', 'help_text')) {
                $table->text('help_text')->nullable();
            }
            if (!Schema::hasColumn('form_fields', 'default_value')) {
                $table->text('default_value')->nullable();
            }
            if (!Schema::hasColumn('form_fields', 'validation_rules')) {
                $table->json('validation_rules')->nullable();
            }
            if (!Schema::hasColumn('form_fields', 'conditional_logic')) {
                $table->json('conditional_logic')->nullable();
            }
            if (!Schema::hasColumn('form_fields', 'section_id')) {
                $table->string('section_id')->nullable();
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('form_fields', function (Blueprint $table) {
            if (Schema::hasColumn('form_fields', 'is_required') && !Schema::hasColumn('form_fields', 'required')) {
                $table->renameColumn('is_required', 'required');
            }
            $table->dropColumn(['placeholder', 'help_text', 'default_value', 'validation_rules', 'conditional_logic', 'section_id']);
        });
    }
};
