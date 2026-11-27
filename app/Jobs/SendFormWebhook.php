<?php

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SendFormWebhook implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public string $url;

    public array $payload;

    public function __construct(string $url, array $payload)
    {
        $this->url = $url;
        $this->payload = $payload;
    }

    /**
     * Validate outbound webhook URL to prevent invalid protocols and production SSRF.
     */
    public static function isSafeWebhookUrl(string $url): bool
    {
        $parts = parse_url($url);
        if (!$parts || empty($parts['scheme']) || empty($parts['host'])) {
            return false;
        }

        $scheme = strtolower($parts['scheme']);
        if (!in_array($scheme, ['http', 'https'], true)) {
            return false;
        }

        // In production, disallow loopback, private, and link-local hosts to prevent SSRF.
        if (app()->environment('production')) {
            $host = strtolower($parts['host']);
            if (in_array($host, ['localhost', '127.0.0.1', '::1', '0.0.0.0'], true)) {
                return false;
            }
            $ip = filter_var($host, FILTER_VALIDATE_IP) ? $host : gethostbyname($host);
            if (filter_var($ip, FILTER_VALIDATE_IP) && !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                return false;
            }
        }

        return true;
    }

    public function handle(): void
    {
        if (!self::isSafeWebhookUrl($this->url)) {
            Log::warning('Blocked unsafe webhook URL', ['url' => $this->url]);
            return;
        }

        try {
            $response = Http::timeout(10)
                ->withHeaders(['Content-Type' => 'application/json', 'User-Agent' => 'FormCraftAI-Webhook/1.0'])
                ->post($this->url, $this->payload);

            if ($response->failed()) {
                Log::warning('Webhook returned error status', [
                    'url'    => $this->url,
                    'status' => $response->status(),
                ]);
            }
        } catch (\Throwable $e) {
            Log::error('Webhook delivery failed', [
                'url'   => $this->url,
                'error' => $e->getMessage(),
            ]);

            throw $e;
        }
    }
}
