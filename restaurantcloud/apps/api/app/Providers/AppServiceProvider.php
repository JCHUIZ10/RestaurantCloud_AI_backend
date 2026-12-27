<?php

namespace App\Providers;

use App\Support\AlmacenClaves;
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

        // Hosting sin Redis: la fachada `Redis` usa un archivo SQLite. Con `extend` y no `instance`, porque la consola
        // carga después el proveedor diferido de Redis y volvería a poner el suyo.
        if (config('database.redis.client') === 'sqlite') {
            $almacen = new AlmacenClaves(config('database.redis.archivo'));
            $this->app->extend('redis', fn (): AlmacenClaves => $almacen);
        }
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
