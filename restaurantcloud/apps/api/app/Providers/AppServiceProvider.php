<?php

namespace App\Providers;

use App\Support\ConexionMysql;
use Illuminate\Database\Connection;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        Connection::resolverFor('mysql', fn (...$argumentos): ConexionMysql => new ConexionMysql(...$argumentos));
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
