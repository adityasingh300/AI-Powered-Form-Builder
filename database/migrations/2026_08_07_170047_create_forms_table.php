<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('forms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->json('schema')->nullable();           // JSON schema (single source of truth)
            $table->string('status')->default('draft');  // draft, published
            $table->boolean('is_public')->default(true);
            $table->string('public_token', 64)->unique()->nullable(); // public fill URL token
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            // Indexes for scale
            $table->index('user_id');
            $table->index('status');
            $table->index('public_token');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('forms');
    }
};
