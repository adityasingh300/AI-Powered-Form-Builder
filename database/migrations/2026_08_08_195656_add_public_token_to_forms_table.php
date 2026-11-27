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
        Schema::table('forms', function (Blueprint $table) {
            if (!Schema::hasColumn('forms', 'public_token')) {
                $table->string('public_token', 64)->unique()->nullable();
                $table->index('public_token');
            }
            if (!Schema::hasColumn('forms', 'webhook_url')) {
                $table->string('webhook_url')->nullable();
            }
            if (!Schema::hasColumn('forms', 'views_count')) {
                $table->unsignedInteger('views_count')->default(0);
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('forms', function (Blueprint $table) {
            $table->dropColumn(['public_token', 'webhook_url', 'views_count']);
        });
    }
};
