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
            if (Schema::hasColumn('form_fields', 'name') && !Schema::hasColumn('form_fields', 'key')) {
                $table->renameColumn('name', 'key');
            } elseif (!Schema::hasColumn('form_fields', 'key')) {
                $table->string('key')->after('label');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('form_fields', function (Blueprint $table) {
            if (Schema::hasColumn('form_fields', 'key') && !Schema::hasColumn('form_fields', 'name')) {
                $table->renameColumn('key', 'name');
            }
        });
    }
};
