<?php

namespace App\Providers;

use Authio\Authio;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(Authio::class, function () {
            return new Authio([
                // Tokens issued for any other project are refused.
                'project_id' => config('authio.project_id'),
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
