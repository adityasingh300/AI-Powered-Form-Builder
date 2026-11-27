<?php

use App\Http\Controllers\ProfileController;
use App\Models\Form;
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin'       => Route::has('login'),
        'canRegister'    => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion'     => PHP_VERSION,
    ]);
});

Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

$renderPublicForm = function (Form $form) {
    if (!$form->is_public && (!auth()->check() || auth()->id() !== $form->user_id)) {
        abort(403, 'This form is currently private.');
    }

    if (!auth()->check() || auth()->id() !== $form->user_id) {
        $form->increment('views_count');
    }

    return Inertia::render('FormView', [
        'form' => $form->load('fields'),
    ]);
};

Route::get('/forms/{form}', fn(Form $form) => $renderPublicForm($form))->name('forms.show');
Route::get('/f/{token}', function (string $token) use ($renderPublicForm) {
    $form = Form::where('public_token', $token)->firstOrFail();
    return $renderPublicForm($form);
})->name('forms.public-token');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/forms/{form}/edit', function (Request $request, Form $form) {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        return Inertia::render('FormBuilderPage', [
            'form' => $form->load(['fields', 'versions']),
        ]);
    })->name('forms.edit');

    Route::get('/forms/{form}/submissions', function (Request $request, Form $form) {
        if ($form->user_id !== $request->user()->id) {
            abort(403);
        }

        $search = trim((string) $request->query('search', ''));
        $query = $form->submissions()->latest();
        if ($search !== '') {
            $query->where('data', 'LIKE', '%' . $search . '%');
        }

        return Inertia::render('SubmissionsView', [
            'form'        => $form->load('fields'),
            'submissions' => $query->paginate(15)->withQueryString(),
            'analytics'   => $form->analyticsSummary(),
            'filters'     => ['search' => $search],
        ]);
    })->name('forms.submissions');
});

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
