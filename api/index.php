<?php
require __DIR__ . '/../vendor/autoload.php';

// Ensure all Vercel environment variables are available via getenv()/env()
// Vercel injects them into $_SERVER, but Laravel's env() also checks $_ENV
foreach ($_SERVER as $key => $value) {
    if (!isset($_ENV[$key])) {
        $_ENV[$key] = $value;
        putenv("$key=$value");
    }
}

$app = require_once __DIR__ . '/../bootstrap/app.php';

// Set the storage path to /tmp for Vercel Serverless
$app->useStoragePath($_ENV['APP_STORAGE'] ?? '/tmp/storage');
$app->useBootstrapPath($_ENV['APP_BOOTSTRAP'] ?? '/tmp/bootstrap');

$storagePath = $app->storagePath();
foreach (['framework/views', 'framework/cache/data', 'framework/sessions', 'logs'] as $dir) {
    if (!is_dir("$storagePath/$dir")) {
        @mkdir("$storagePath/$dir", 0777, true);
    }
}

$bootstrapPath = $app->bootstrapPath();
if (!is_dir("$bootstrapPath/cache")) {
    @mkdir("$bootstrapPath/cache", 0777, true);
}

// Vercel sets SCRIPT_NAME to /api/index.php, which causes Laravel to strip /api
// from the request URI. We fake it to /index.php so /api routes work correctly.
$_SERVER['SCRIPT_NAME'] = '/index.php';

$app->handleRequest(Illuminate\Http\Request::capture());
