import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ErrorRecuperacion, recuperacionService } from '../services/recuperacionService';
import { RecuperarPasswordPage } from './RecuperarPasswordPage';

const SOLICITUD = { mensaje: '', correo_enmascarado: 'r***a@aurea.pe', expira_en_segundos: 600, cooldown_reenvio_segundos: 60 };

const llegarAlCodigo = async () => {
  vi.spyOn(recuperacionService, 'solicitarOtp').mockResolvedValue(SOLICITUD);
  const usuario = userEvent.setup();
  render(<MemoryRouter><RecuperarPasswordPage /></MemoryRouter>);
  await usuario.type(screen.getByLabelText('Correo electrónico'), 'rosa@aurea.pe');
  await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));
  await usuario.type(await screen.findByLabelText('Dígito 1 de 6'), '123456');
  return usuario;
};

describe('RecuperarPasswordPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('recorre los pasos enviando al backend el código y el token', async () => {
    const verificar = vi.spyOn(recuperacionService, 'verificarOtp').mockResolvedValue({ reset_token: 'token-reset', expira_en_segundos: 900 });
    const restablecer = vi.spyOn(recuperacionService, 'restablecer').mockResolvedValue({ mensaje: '' });
    const usuario = await llegarAlCodigo();

    await usuario.click(screen.getByRole('button', { name: 'Verificar código' }));
    await usuario.type(await screen.findByLabelText('Nueva contraseña'), 'ClaveNueva2026');
    await usuario.type(screen.getByLabelText('Repite la contraseña'), 'ClaveNueva2026');
    await usuario.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    expect(await screen.findByText('¡Contraseña actualizada!')).toBeTruthy();
    expect(verificar).toHaveBeenCalledWith('rosa@aurea.pe', '123456');
    expect(restablecer).toHaveBeenCalledWith({ reset_token: 'token-reset', password: 'ClaveNueva2026', password_confirmation: 'ClaveNueva2026' });
  });

  it('muestra los intentos que informa el backend', async () => {
    vi.spyOn(recuperacionService, 'verificarOtp').mockRejectedValue(
      new ErrorRecuperacion('OTP_INVALIDO', 'El código ingresado es incorrecto.', { intentos_restantes: 2 }),
    );
    const usuario = await llegarAlCodigo();

    await usuario.click(screen.getByRole('button', { name: 'Verificar código' }));

    expect((await screen.findByRole('alert')).textContent).toContain('El código ingresado es incorrecto.');
    expect(screen.getByText(/Te quedan 2 intentos/)).toBeTruthy();
  });

  it('vuelve al paso 1 con el motivo si venció la sesión de restablecimiento', async () => {
    vi.spyOn(recuperacionService, 'verificarOtp').mockResolvedValue({ reset_token: 'vencido', expira_en_segundos: 900 });
    vi.spyOn(recuperacionService, 'restablecer').mockRejectedValue(new ErrorRecuperacion('RESET_TOKEN_INVALIDO', 'La sesión venció.'));
    const usuario = await llegarAlCodigo();

    await usuario.click(screen.getByRole('button', { name: 'Verificar código' }));
    await usuario.type(await screen.findByLabelText('Nueva contraseña'), 'ClaveNueva2026');
    await usuario.type(screen.getByLabelText('Repite la contraseña'), 'ClaveNueva2026');
    await usuario.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    expect(await screen.findByLabelText('Correo electrónico')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('La sesión venció.');
  });
});
