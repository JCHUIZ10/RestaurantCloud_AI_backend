@extends('emails.layouts.base')

@section('title', 'Tu contraseña fue actualizada')
@section('preheader', 'Se cambió la contraseña de tu cuenta.')
@section('aviso_pie', 'Si no hiciste este cambio, avisa a tu administrador o a soporte de inmediato.')

@section('content')
    <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 600; color: #4A5A72;">Hola, {{ $nombreDestinatario }}</p>
    <h1 style="margin: 0 0 16px 0; font-size: 24px; line-height: 1.25; font-weight: 800; color: #0B2340;">Tu contraseña fue actualizada</h1>
    <p style="margin: 0; font-size: 15px; line-height: 1.65; color: #334359;">
        El cambio se realizó el <strong>{{ $fechaCambio }}</strong> (hora de Lima). Cerramos las sesiones que tenías abiertas.
    </p>
@endsection
