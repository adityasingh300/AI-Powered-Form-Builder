<?php

use App\Http\Controllers\Api\FormController;
use App\Http\Controllers\Api\FormSubmissionController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// Protected form builder & management routes
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/forms', [FormController::class, 'index']);
    Route::post('/forms', [FormController::class, 'store']);
    Route::get('/forms/{form}', [FormController::class, 'show']);
    Route::put('/forms/{form}', [FormController::class, 'update']);
    Route::delete('/forms/{form}', [FormController::class, 'destroy']);
    Route::post('/forms/{form}/duplicate', [FormController::class, 'duplicate']);

    Route::get('/forms/{form}/versions', [FormController::class, 'versions']);
    Route::post('/forms/{form}/versions/{version}/restore', [FormController::class, 'restoreVersion']);

    Route::get('/forms/{form}/submissions', [FormSubmissionController::class, 'index']);
    Route::get('/forms/{form}/export', [FormSubmissionController::class, 'export']);

    Route::middleware('throttle:20,1')->group(function () {
        Route::post('/forms/generate', [FormController::class, 'generate']);
        Route::post('/forms/import', [FormController::class, 'import']);
    });

    Route::get('/jobs/{id}', [FormController::class, 'jobStatus']);
});

// Public form submission route with rate limiting
Route::post('forms/{form}/submissions', [FormSubmissionController::class, 'store'])
    ->middleware('throttle:30,1');
