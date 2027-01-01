<?php

namespace App\Providers;

use Authio\Authio;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(Authio::class, function () {
            // Tokens issued for any other project are refused, so the app
            // will not start without its project ID.
            $projectId = config('authio.project_id');
            if (! is_string($projectId) || trim($projectId) === '') {
                throw new \RuntimeException(
                    'AUTHIO_PROJECT_ID is not set. Add your project ID (proj_...) to .env.'
                );
            }

            return new Authio([
                'project_id' => $projectId,
                'api_url' => config('authio.api_url'),
                'api_key' => config('authio.secret_key'),
            ]);
        });
    }

    public function boot(): void
    {
        //
    }
}
