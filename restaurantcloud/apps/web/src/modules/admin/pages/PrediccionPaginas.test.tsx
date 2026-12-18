import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { LineaReposicionDTO, PrediccionDTO } from '@/types/prediccion';

const servicio = vi.hoisted(() => ({
  ultimo: vi.fn(),
  generar: vi.fn(),
  decidir: vi.fn(),
  decidirLote: vi.fn(),
  exportar: vi.fn(),
}));

const descarga = vi.hoisted(() => ({ guardarBlobComoArchivo: vi.fn() }));

vi.mock('@/services/serviceAdapter', () => ({ prediccionService: servicio }));
vi.mock('@/services/api/client', () => descarga);

import { ToastProvider } from '@/components/ui';
import { ROUTES } from '@/router/routes.constants';
import { AdminPlanificarSemanaPage } from './AdminPlanificarSemanaPage';
import { AdminPrepararCompraPage } from './AdminPrepararCompraPage';

function linea(cambios: Partial<LineaReposicionDTO>): LineaReposicionDTO {
  return {
    id: 'x', insumo_id: 'ix', insumo: 'Insumo', unidad_medida: 'kg', prioridad: 'urgente', motivo: 'consumo', alcanza_dias: 0,
    consumo_previsto: 40, margen_seguridad: 10, stock_al_calcular: 10, stock_minimo: 5, cantidad_sugerida: 40, cantidad_sin_reserva: 30, estado: 'pendiente',
    cantidad_final: null, decidido_en: null, costo_estimado: 0,
    proveedor: { id: 'p1', nombre: 'Mercado Mayorista', precio: 28, ultima_compra: null },
    ...cambios,
  };
}

function prediccion(cambios: Partial<PrediccionDTO> = {}): PrediccionDTO {
  return {
    nivel: 3, cobertura_dias: 3, creada_en: '2026-11-21T10:00:00-05:00', confianza: { error_promedio: 4.9, mejora_pct: 24 }, progreso: null,
    pronostico: null,
    reposicion: [
      linea({ id: 'a', insumo_id: 'ia', insumo: 'Pescado fresco', cantidad_sugerida: 40, cantidad_sin_reserva: 30, costo_estimado: 1120 }),
      linea({ id: 'b', insumo_id: 'ib', insumo: 'Limón', prioridad: 'pronto', alcanza_dias: 2, cantidad_sugerida: 10, cantidad_sin_reserva: 0, costo_estimado: 280 }),
      linea({ id: 'c', insumo_id: 'ic', insumo: 'Cerveza', unidad_medida: 'botella', cantidad_sugerida: 24, cantidad_sin_reserva: 14, costo_estimado: 72, proveedor: { id: 'p2', nombre: 'Bebidas del Pacífico', precio: 3, ultima_compra: null } }),
    ],
    totales: { por_prioridad: { urgente: 2, pronto: 1, cubierto: 0 }, costo: 1472, proveedores: 2, decisiones: { pendientes: 3, aceptadas: 0, ajustadas: 0, descartadas: 0 } },
    ...cambios,
  };
}

function UbicacionActual() {
  const ubicacion = useLocation();
  return <pre data-testid="ubicacion">{JSON.stringify({ ruta: ubicacion.pathname, estado: ubicacion.state })}</pre>;
}

/** Planificar y Preparar en sus rutas reales, para seguir lo elegido de una pantalla a la otra. */
function montarFlujo(inicial: string = ROUTES.ADMIN_PLANIFICAR_SEMANA) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[inicial]}>
        <Routes>
          <Route path={ROUTES.ADMIN_PLANIFICAR_SEMANA} element={<AdminPlanificarSemanaPage />} />
          <Route path={ROUTES.ADMIN_PREPARAR_COMPRA} element={<AdminPrepararCompraPage />} />
          <Route path={ROUTES.ADMIN_COMPRAS} element={<UbicacionActual />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

function montar(pagina: React.ReactElement) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[ROUTES.ADMIN_PREPARAR_COMPRA]}>
        <Routes>
          <Route path={ROUTES.ADMIN_PREPARAR_COMPRA} element={pagina} />
          <Route path={ROUTES.ADMIN_PLANIFICAR_SEMANA} element={pagina} />
          <Route path={ROUTES.ADMIN_COMPRAS} element={<UbicacionActual />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  servicio.ultimo.mockResolvedValue({ exito: true, datos: prediccion() });
  servicio.decidirLote.mockResolvedValue({ exito: true, datos: [] });
});

describe('Preparar la compra', () => {
  it('agrupa por proveedor y suma lo que se va a pagar', async () => {
    montar(<AdminPrepararCompraPage />);

    const mercado = await screen.findByRole('region', { name: 'Mercado Mayorista' });
    expect(within(mercado).getByText('Pescado fresco')).toBeInTheDocument();
    expect(within(mercado).getByText('Limón')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Bebidas del Pacífico' })).toBeInTheDocument();
    // 40 kg × 28 + 10 kg × 28 = 1,400 del mercado y 24 × 3 = 72 de bebidas
    expect(within(mercado).getByText('S/ 1,400.00')).toBeInTheDocument();
    expect(screen.getByText('S/ 1,472.00')).toBeInTheDocument();
  });

  it('al cambiar una cantidad avisa y recalcula el subtotal', async () => {
    montar(<AdminPrepararCompraPage />);
    const campo = await screen.findByLabelText('Cantidad de Pescado fresco');

    await userEvent.clear(campo);
    await userEvent.type(campo, '30');

    expect(screen.getByText(/Cambiaste 1 cantidad/)).toBeInTheDocument();
    expect(screen.getByText('Cambiada por ti · sugerimos 40 kg')).toBeInTheDocument();
    // 30 × 28 + 10 × 28
    expect(within(screen.getByRole('region', { name: 'Mercado Mayorista' })).getByText('S/ 1,120.00')).toBeInTheDocument();
  });

  it('una cantidad inválida bloquea registrar y descargar en vez de usar la sugerida', async () => {
    montar(<AdminPrepararCompraPage />);
    const campo = await screen.findByLabelText('Cantidad de Pescado fresco');

    for (const texto of ['-1', 'abc']) {
      await userEvent.clear(campo);
      await userEvent.type(campo, texto);
      expect(screen.getAllByRole('alert')[0]).toHaveTextContent(/mayor o igual a 0/);
      const mercado = screen.getByRole('region', { name: 'Mercado Mayorista' });
      expect(within(mercado).getByRole('button', { name: /Registrar compra/ })).toBeDisabled();
      expect(within(screen.getByRole('region', { name: 'Bebidas del Pacífico' })).getByRole('button', { name: /Registrar compra/ })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Exportar' })).toBeDisabled();
    }

    await userEvent.clear(campo);
    await userEvent.type(campo, '30');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeEnabled();
  });

  it('registrar la compra guarda lo cambiado como ajustado y lo demás como aceptado, y abre Compras ya cargado', async () => {
    montar(<AdminPrepararCompraPage />);
    const campo = await screen.findByLabelText('Cantidad de Pescado fresco');
    await userEvent.clear(campo);
    await userEvent.type(campo, '30');

    await userEvent.click(within(screen.getByRole('region', { name: 'Mercado Mayorista' })).getByRole('button', { name: 'Registrar compra' }));
    // Antes de guardar nada se pide confirmar
    expect(servicio.decidirLote).not.toHaveBeenCalled();
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText('Cambiada por ti · sugerimos 40 kg')).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole('button', { name: /Confirmar y registrar/ }));

    await waitFor(() => expect(servicio.decidirLote).toHaveBeenCalledTimes(1));
    expect(servicio.decidirLote).toHaveBeenCalledWith([
      { id: 'a', estado: 'ajustada', cantidad_final: 30 },
      { id: 'b', estado: 'aceptada' },
    ]);

    const ubicacion = JSON.parse((await screen.findByTestId('ubicacion')).textContent ?? '{}');
    expect(ubicacion.ruta).toBe(ROUTES.ADMIN_COMPRAS);
    expect(ubicacion.estado.compraSugerida).toEqual({
      proveedorId: 'p1',
      lineas: [
        { insumo_id: 'ia', insumo_nombre: 'Pescado fresco', unidad_medida: 'kg', cantidad: 30, precio_unitario: 28 },
        { insumo_id: 'ib', insumo_nombre: 'Limón', unidad_medida: 'kg', cantidad: 10, precio_unitario: 28 },
      ],
    });
  });

  it('si no se pueden guardar las decisiones no abre Compras', async () => {
    servicio.decidirLote.mockResolvedValue({ exito: false, datos: null, errores: [{ codigo: 'ERR_REPOSICION_YA_DECIDIDA', mensaje: 'Esta recomendación ya fue aceptada.' }] });
    montar(<AdminPrepararCompraPage />);

    await userEvent.click(within(await screen.findByRole('region', { name: 'Mercado Mayorista' })).getByRole('button', { name: 'Registrar compra' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Confirmar y registrar/ }));

    expect(await screen.findByText('Esta recomendación ya fue aceptada.')).toBeInTheDocument();
    expect(screen.queryByTestId('ubicacion')).not.toBeInTheDocument();
  });

  it('una línea ya decidida no se puede editar', async () => {
    servicio.ultimo.mockResolvedValue({
      exito: true,
      datos: prediccion({ reposicion: [linea({ id: 'a', insumo: 'Pescado fresco', estado: 'aceptada', cantidad_final: 40, costo_estimado: 1120 })] }),
    });
    montar(<AdminPrepararCompraPage />);

    expect(await screen.findByLabelText('Cantidad de Pescado fresco')).toBeDisabled();
  });

  it('sin nada que comprar lo dice', async () => {
    servicio.ultimo.mockResolvedValue({ exito: true, datos: prediccion({ reposicion: [linea({ estado: 'descartada' })] }) });
    montar(<AdminPrepararCompraPage />);

    expect(await screen.findByText('No hay nada que comprar')).toBeInTheDocument();
  });
});

describe('Planificar la semana', () => {
  it('un plan sin predicción ve una invitación, no un error', async () => {
    servicio.ultimo.mockResolvedValue({ exito: false, datos: null, errores: [{ codigo: 'ERR_MODULO_PREDICCION_NO_CONTRATADO', mensaje: 'x' }] });
    render(
      <ToastProvider>
        <MemoryRouter><AdminPlanificarSemanaPage /></MemoryRouter>
      </ToastProvider>
    );

    expect(await screen.findByText('Anticípate a tu semana')).toBeInTheDocument();
    expect(screen.getByText('Incluida en los planes Pro y Enterprise.')).toBeInTheDocument();
  });

  it('la primera vez invita a calcular la semana', async () => {
    servicio.ultimo.mockResolvedValue({ exito: false, datos: null, errores: [{ codigo: 'ERR_SIN_PRONOSTICO', mensaje: 'x' }] });
    servicio.generar.mockResolvedValue({ exito: true, datos: prediccion() });
    render(
      <ToastProvider>
        <MemoryRouter><AdminPlanificarSemanaPage /></MemoryRouter>
      </ToastProvider>
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Calcular mi semana' }));

    expect(servicio.generar).toHaveBeenCalledWith(3);
    expect(await screen.findByRole('button', { name: /Comprar cuanto antes/ })).toBeInTheDocument();
  });

  it('los urgentes llegan elegidos y la barra de abajo suma lo elegido', async () => {
    montarFlujo();

    expect(await screen.findByRole('checkbox', { name: 'Elegir Pescado fresco' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Elegir Cerveza' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Elegir Limón' })).not.toBeChecked();
    // 40 kg × 28 + 24 botellas × 3
    const barra = screen.getByRole('region', { name: 'Tu compra' });
    expect(within(barra).getByText('2 insumos elegidos · 2 proveedores')).toBeInTheDocument();
    expect(within(barra).getByText('≈ S/ 1,192.00')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Elegir Limón' }));
    expect(within(barra).getByText('3 insumos elegidos · 2 proveedores')).toBeInTheDocument();
    expect(within(barra).getByText('≈ S/ 1,472.00')).toBeInTheDocument();
  });

  it('nada se guarda en el servidor al elegir, ajustar o descartar', async () => {
    montarFlujo();

    await userEvent.type(await screen.findByLabelText('Cantidad de Pescado fresco'), '5');
    await userEvent.click(screen.getByRole('button', { name: /No lo necesito esta semana: Limón/ }));

    expect(screen.getByText('No lo necesitas esta semana')).toBeInTheDocument();
    expect(servicio.decidir).not.toHaveBeenCalled();
    expect(servicio.decidirLote).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /Deshacer/ }));
    expect(screen.queryByText('No lo necesitas esta semana')).not.toBeInTheDocument();
  });

  it('una cantidad inválida bloquea preparar la compra', async () => {
    montarFlujo();
    const campo = await screen.findByLabelText('Cantidad de Pescado fresco');

    await userEvent.clear(campo);
    await userEvent.type(campo, 'abc');

    expect(within(screen.getByRole('region', { name: 'Tu compra' })).getByRole('button', { name: /Preparar compra/ })).toBeDisabled();
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent(/mayor o igual a 0/);
  });

  it('preparar la compra lleva solo lo elegido, con lo que se escribió, y se puede ver todo', async () => {
    montarFlujo();
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Elegir Limón' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Elegir Cerveza' }));
    const campo = screen.getByLabelText('Cantidad de Pescado fresco');
    await userEvent.clear(campo);
    await userEvent.type(campo, '30');

    await userEvent.click(screen.getByRole('button', { name: /Preparar compra/ }));

    const mercado = await screen.findByRole('region', { name: 'Mercado Mayorista' });
    expect(within(mercado).getByLabelText('Cantidad de Pescado fresco')).toHaveValue('30');
    expect(within(mercado).getByText('Limón')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Bebidas del Pacífico' })).not.toBeInTheDocument();
    expect(screen.getByText(/Otros/)).toHaveTextContent('1 pendiente sigue en Planificar la semana');

    await userEvent.click(screen.getByRole('button', { name: 'Ver todos los pendientes' }));
    expect(screen.getByRole('region', { name: 'Bebidas del Pacífico' })).toBeInTheDocument();
  });

  it('lo descartado se guarda junto con la compra y no antes', async () => {
    montarFlujo();
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Elegir Limón' }));
    await userEvent.click(screen.getByRole('button', { name: /No lo necesito esta semana: Limón/ }));
    await userEvent.click(screen.getByRole('button', { name: /Preparar compra/ }));

    const mercado = await screen.findByRole('region', { name: 'Mercado Mayorista' });
    expect(within(mercado).queryByText('Limón')).not.toBeInTheDocument();
    await userEvent.click(within(mercado).getByRole('button', { name: 'Registrar compra' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Confirmar y registrar/ }));

    await waitFor(() => expect(servicio.decidirLote).toHaveBeenCalledTimes(1));
    expect(servicio.decidirLote).toHaveBeenCalledWith([
      { id: 'b', estado: 'descartada' },
      { id: 'a', estado: 'aceptada' },
    ]);
  });

  it('la selección sobrevive a ir a preparar y volver', async () => {
    montarFlujo();
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Elegir Limón' }));
    await userEvent.click(screen.getByRole('button', { name: /Preparar compra/ }));
    await userEvent.click(await screen.findByRole('link', { name: /Volver a Planificar la semana/ }));

    expect(await screen.findByRole('checkbox', { name: 'Elegir Limón' })).toBeChecked();
  });

  it('recalcular sin haber hecho nada va directo; con trabajo hecho pide confirmación', async () => {
    servicio.generar.mockResolvedValue({ exito: true, datos: prediccion() });
    montarFlujo();

    await userEvent.click(await screen.findByRole('button', { name: /Recalcular/ }));
    await waitFor(() => expect(servicio.generar).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Elegir Limón' }));
    await userEvent.click(screen.getByRole('button', { name: /Recalcular/ }));
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/tendrás que volver a elegir/)).toBeInTheDocument();
    expect(servicio.generar).toHaveBeenCalledTimes(1);

    await userEvent.click(within(dialogo).getByRole('button', { name: 'Recalcular' }));
    await waitFor(() => expect(servicio.generar).toHaveBeenCalledTimes(2));
  });

  it('apagar la reserva usa lo que se calcula sin ella y recalcula la barra, sin guardar nada', async () => {
    montarFlujo();
    const interruptor = await screen.findByRole('switch', { name: /reserva de seguridad/ });
    const barra = screen.getByRole('region', { name: 'Tu compra' });
    expect(interruptor).toBeEnabled();
    expect(interruptor).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toHaveValue('40');
    expect(within(barra).getByText('≈ S/ 1,192.00')).toBeInTheDocument();

    await userEvent.click(interruptor);

    expect(interruptor).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Sin reserva')).toBeInTheDocument();
    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toHaveValue('30');
    expect(screen.getByLabelText('Cantidad de Cerveza')).toHaveValue('14');
    // 30 kg × 28 + 14 botellas × 3
    expect(within(barra).getByText('≈ S/ 882.00')).toBeInTheDocument();
    // Limón ya no hace falta comprarlo sin la reserva
    expect(screen.getByText('Ya no hace falta comprar')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Elegir Limón' })).not.toBeInTheDocument();
    expect(servicio.decidirLote).not.toHaveBeenCalled();

    await userEvent.click(interruptor);
    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toHaveValue('40');
  });

  it('lo que se escribió a mano no se cambia al apagar la reserva', async () => {
    montarFlujo();
    const campo = await screen.findByLabelText('Cantidad de Pescado fresco');
    await userEvent.clear(campo);
    await userEvent.type(campo, '35');

    await userEvent.click(screen.getByRole('switch', { name: /reserva de seguridad/ }));

    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toHaveValue('35');
    expect(screen.getByText('Cambiada por ti · sugerimos 30 kg')).toBeInTheDocument();
  });

  it('sin reserva, registrar la compra guarda las cantidades como ajustadas', async () => {
    montarFlujo();
    await userEvent.click(await screen.findByRole('switch', { name: /reserva de seguridad/ }));
    await userEvent.click(screen.getByRole('button', { name: /Preparar compra/ }));

    const mercado = await screen.findByRole('region', { name: 'Mercado Mayorista' });
    expect(within(mercado).getByLabelText('Cantidad de Pescado fresco')).toHaveValue('30');
    expect(screen.getByText(/Sin reserva de seguridad/)).toBeInTheDocument();
    await userEvent.click(within(mercado).getByRole('button', { name: 'Registrar compra' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Confirmar y registrar/ }));

    await waitFor(() => expect(servicio.decidirLote).toHaveBeenCalledTimes(1));
    expect(servicio.decidirLote).toHaveBeenCalledWith([{ id: 'a', estado: 'ajustada', cantidad_final: 30 }]);
  });

  it('la reserva elegida sobrevive a ir a preparar y volver', async () => {
    montarFlujo();
    await userEvent.click(await screen.findByRole('switch', { name: /reserva de seguridad/ }));
    await userEvent.click(screen.getByRole('button', { name: /Preparar compra/ }));
    await userEvent.click(await screen.findByRole('link', { name: /Volver a Planificar la semana/ }));

    expect(await screen.findByRole('switch', { name: /reserva de seguridad/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('el buscador filtra por nombre sin importar tildes y avisa de lo elegido que queda fuera', async () => {
    montarFlujo();
    const buscador = await screen.findByRole('searchbox', { name: 'Buscar insumo por nombre' });
    expect(screen.getByText('3 insumos esta semana')).toBeInTheDocument();

    await userEvent.type(buscador, 'limon');

    expect(screen.getByLabelText('Cantidad de Limón')).toBeInTheDocument();
    expect(screen.queryByLabelText('Cantidad de Pescado fresco')).not.toBeInTheDocument();
    expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 1 de 3 insumos · 2 elegidos siguen fuera de esta búsqueda');
    // La barra sigue contando todo lo elegido
    expect(within(screen.getByRole('region', { name: 'Tu compra' })).getByText('2 insumos elegidos · 2 proveedores')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda' }));
    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toBeInTheDocument();
    expect(buscador).toHaveValue('');
  });

  it('elegir todos mientras se busca solo toca lo que se ve', async () => {
    montarFlujo();
    await userEvent.type(await screen.findByRole('searchbox'), 'li');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Elegir' }));

    expect(screen.getByRole('checkbox', { name: 'Elegir Limón' })).toBeChecked();
    expect(within(screen.getByRole('region', { name: 'Tu compra' })).getByText('3 insumos elegidos · 2 proveedores')).toBeInTheDocument();
  });

  it('una búsqueda sin resultados lo dice y permite borrarla', async () => {
    montarFlujo();
    await userEvent.type(await screen.findByRole('searchbox'), 'sushi');

    expect(screen.getByText('No encontramos «sushi»')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Borrar búsqueda' })[0]);
    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toBeInTheDocument();
  });

  it('aclara que es una recomendación y que los precios son estimados', async () => {
    montarFlujo();

    expect(await screen.findByText(/Esto es una recomendación: tú decides/)).toBeInTheDocument();
    expect(screen.getByText('Los precios son estimados.')).toBeInTheDocument();
    expect(screen.getAllByText(/último S\/ 28.00 c\/u/).length).toBeGreaterThan(0);
  });

  it('si el servicio no responde al abrir, ofrece reintentar sin romper la pantalla', async () => {
    servicio.ultimo.mockRejectedValue(new Error('red'));
    render(
      <ToastProvider>
        <MemoryRouter><AdminPlanificarSemanaPage /></MemoryRouter>
      </ToastProvider>
    );

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByText('La predicción no está disponible ahora')).toBeInTheDocument();
  });
});

describe('Menú Exportar', () => {
  const archivo = { exito: true, archivo: { blob: new Blob(['x']), nombre: 'compra_sugerida.xlsx' } };

  it('en Planificar la semana ofrece Excel y PDF y descarga sin guardar ninguna decisión', async () => {
    servicio.exportar.mockResolvedValue(archivo);
    montarFlujo();
    await userEvent.click(await screen.findByRole('button', { name: 'Exportar' }));

    const menu = screen.getByRole('menu', { name: 'Exportar la lista' });
    expect(within(menu).getByText(/lista completa · 3 insumos/)).toBeInTheDocument();
    expect(within(menu).getByText(/sin tus cantidades cambiadas ni tus descartes/)).toBeInTheDocument();
    await userEvent.click(within(menu).getByRole('menuitem', { name: /Excel/ }));

    await waitFor(() => expect(servicio.exportar).toHaveBeenCalledWith('xlsx', undefined));
    expect(descarga.guardarBlobComoArchivo).toHaveBeenCalledWith(archivo.archivo.blob, 'compra_sugerida.xlsx');
    expect(servicio.decidirLote).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('se cierra con Esc y devuelve el foco al botón', async () => {
    montarFlujo();
    const boton = await screen.findByRole('button', { name: 'Exportar' });
    await userEvent.click(boton);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(boton).toHaveFocus();
  });

  it('si el servidor falla avisa con un mensaje claro y deja el menú abierto', async () => {
    servicio.exportar.mockResolvedValue({ exito: false, mensaje: 'No pudimos preparar el archivo.' });
    montarFlujo();
    await userEvent.click(await screen.findByRole('button', { name: 'Exportar' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /PDF/ }));

    expect(await screen.findByText('No pudimos preparar el archivo.')).toBeInTheDocument();
    expect(descarga.guardarBlobComoArchivo).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('en Preparar la compra descarga solo lo que ves, con tus cantidades, y no guarda ninguna decisión', async () => {
    servicio.exportar.mockResolvedValue({ exito: true, archivo: { blob: new Blob(['x']), nombre: 'compra_sugerida.pdf' } });
    montar(<AdminPrepararCompraPage />);
    expect(screen.queryByRole('button', { name: /Descargar en/ })).not.toBeInTheDocument();

    const campo = await screen.findByLabelText('Cantidad de Pescado fresco');
    await userEvent.clear(campo);
    await userEvent.type(campo, '30');
    await userEvent.click(screen.getByRole('button', { name: 'Exportar' }));
    expect(within(screen.getByRole('menu')).getByText(/Descargar lo que estás viendo · 3 insumos/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: /PDF/ }));

    await waitFor(() => expect(servicio.exportar).toHaveBeenCalledTimes(1));
    const [formato, lineas] = servicio.exportar.mock.calls[0];
    expect(formato).toBe('pdf');
    expect(lineas).toHaveLength(3);
    expect(lineas).toEqual(expect.arrayContaining([{ id: 'a', cantidad: 30 }, { id: 'b', cantidad: 10 }, { id: 'c', cantidad: 24 }]));
    expect(servicio.decidirLote).not.toHaveBeenCalled();
  });

  it('en Preparar la compra no exporta lo que descartaste ni lo que no elegiste', async () => {
    servicio.exportar.mockResolvedValue({ exito: true, archivo: { blob: new Blob(['x']), nombre: 'compra_sugerida.xlsx' } });
    // En Planificar quedan elegidos solo los urgentes (Pescado y Cerveza); Limón no
    montarFlujo();
    await userEvent.click(await screen.findByRole('button', { name: /Preparar compra/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Exportar' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Excel/ }));

    await waitFor(() => expect(servicio.exportar).toHaveBeenCalledTimes(1));
    const [formato, lineas] = servicio.exportar.mock.calls[0];
    expect(formato).toBe('xlsx');
    expect((lineas as { id: string }[]).map((l) => l.id).sort()).toEqual(['a', 'c']);
  });
});
