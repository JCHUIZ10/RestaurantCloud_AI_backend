@extends('emails.layouts.base')

@section('title', 'Confirma tu correo')
@section('preheader', 'Usa este código para continuar el registro de tu empresa.')

@section('content')
    <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 600; color: #4A5A72;">Hola, {{ $nombreDestinatario }}</p>
    <h1 style="margin: 0 0 16px 0; font-size: 24px; line-height: 1.25; font-weight: 800; color: #0B2340;">Confirma tu correo</h1>
    <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.65; color: #334359;">
        Ingresa este código en la pantalla de registro para continuar con el alta de tu empresa. No lo compartas con nadie.
    </p>
    <div style="margin-bottom: 24px; padding: 18px; text-align: center; background-color: #FFF9F0; border: 1px solid #D5A06F; border-radius: 10px; font-family: Consolas, 'Courier New', monospace; font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #0B2340;">{{ $codigo }}</div>
    <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #22324A;">
        El código vence en <strong>{{ $minutosExpiracion }} minutos</strong>. Si no iniciaste un registro, ignora este correo.
    </p>
@endsection
