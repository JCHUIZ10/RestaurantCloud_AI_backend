import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LineaReposicionDTO } from '@/types/prediccion';
import { IndicadorNivel } from './IndicadorNivel';
import { FilaInsumo } from './FilaInsumo';

function linea(cambios: Partial<LineaReposicionDTO> = {}): LineaReposicionDTO {
  return {
    id: 'l1', insumo_id: 'i1', insumo: 'Pescado fresco', unidad_medida: 'kg', prioridad: 'urgente', motivo: 'consumo',
    alcanza_dias: 0, consumo_previsto: 45.6, margen_seguridad: 18.4, stock_al_calcular: 15, stock_minimo: 5,
    cantidad_sugerida: 49, cantidad_sin_reserva: 31, estado: 'pendiente', cantidad_final: null, decidido_en: null, costo_estimado: 1372,
    proveedor: { id: 'p1', nombre: 'Mercado Mayorista', precio: 28, ultima_compra: null },
    ...cambios,
  };
}

describe('IndicadorNivel', () => {
  it('nivel 0: espera las primeras ventas', () => {
    render(<IndicadorNivel nivel={0} progreso={{ dias_con_ventas: 0, faltan_para_siguiente: 1 }} confianza={null} />);

    expect(screen.getByText('Esperando tus primeras ventas')).toBeInTheDocument();
    expect(screen.getByText('Aún no registras ventas.')).toBeInTheDocument();
    expect(screen.getByText('Nivel 1 de 4')).toBeInTheDocument();
  });

  it('nivel 1: dice cuántos días faltan para el siguiente nivel', () => {
    render(<IndicadorNivel nivel={1} progreso={{ dias_con_ventas: 12, faltan_para_siguiente: 16 }} confianza={null} />);

    expect(screen.getByText('En preparación')).toBeInTheDocument();
    expect(screen.getByText('Llevas 12 días de ventas. Faltan 16 días para el siguiente nivel.')).toBeInTheDocument();
  });

  it('nivel 2: no promete cuándo llegará el modelo', () => {
    render(<IndicadorNivel nivel={2} progreso={{ dias_con_ventas: 40, faltan_para_siguiente: null }} confianza={null} />);

    expect(screen.getByText('Casi a punto')).toBeInTheDocument();
    expect(screen.getByText(/modelo de tu local/)).toBeInTheDocument();
  });

  it('nivel 3: muestra la precisión y no un avance', () => {
    render(<IndicadorNivel nivel={3} progreso={null} confianza={{ error_promedio: 4.9, mejora_pct: 24 }} />);

    expect(screen.getByText('Al punto')).toBeInTheDocument();
    expect(screen.getByText('4.9')).toBeInTheDocument();
    expect(screen.getByText('24 % mejor')).toBeInTheDocument();
    expect(screen.queryByText(/Faltan/)).not.toBeInTheDocument();
  });

  it('nivel 3: no dibuja la barra de avance', () => {
    const { container } = render(<IndicadorNivel nivel={3} progreso={null} confianza={null} />);
    expect(container.querySelectorAll('ol li')).toHaveLength(0);
  });

  it('nivel 1: dibuja la barra de avance de cuatro pasos', () => {
    const { container } = render(<IndicadorNivel nivel={1} progreso={{ dias_con_ventas: 3, faltan_para_siguiente: 25 }} confianza={null} />);
    expect(container.querySelectorAll('ol li')).toHaveLength(4);
  });

  it('en los niveles bajos no presume de una precisión que no tiene', () => {
    render(<IndicadorNivel nivel={1} progreso={{ dias_con_ventas: 3, faltan_para_siguiente: 25 }} confianza={null} />);

    expect(screen.queryByText(/% mejor/)).not.toBeInTheDocument();
    expect(screen.queryByText(/se equivoca/i)).not.toBeInTheDocument();
  });
});

describe('FilaInsumo', () => {
  const acciones = () => ({ onElegir: vi.fn(), onCambiarCantidad: vi.fn(), onDescartar: vi.fn(), onDeshacer: vi.fn() });
  const montar = (l: LineaReposicionDTO, props: Partial<React.ComponentProps<typeof FilaInsumo>> = {}) =>
    render(
      <ul>
        <FilaInsumo linea={l} cobertura={3} elegida={false} descartada={false} {...acciones()} {...props} />
      </ul>
    );

  it('muestra qué comprar, cuánto cuesta y cuánto tienes', () => {
    montar(linea());

    expect(screen.getByText('Pescado fresco')).toBeInTheDocument();
    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toHaveValue('49');
    expect(screen.getByText('≈ S/ 1,372.00')).toBeInTheDocument();
    expect(screen.getByText('No alcanza para el primer día')).toBeInTheDocument();
    expect(screen.getByText(/Tienes 15 kg · necesitas ≈ 64 kg/)).toBeInTheDocument();
  });

  it('elegir, descartar y escribir una cantidad avisan a la pantalla con la línea', async () => {
    const a = acciones();
    const l = linea();
    montar(l, a);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Elegir Pescado fresco' }));
    await userEvent.click(screen.getByRole('button', { name: /No lo necesito/ }));
    await userEvent.type(screen.getByLabelText('Cantidad de Pescado fresco'), '1');

    expect(a.onElegir).toHaveBeenCalledWith(l, true);
    expect(a.onDescartar).toHaveBeenCalledWith(l);
    expect(a.onCambiarCantidad).toHaveBeenCalledWith(l, '491');
  });

  it('cómo se calculó muestra usarás + reserva − tienes = comprar sin mezclar los números', async () => {
    montar(linea());

    await userEvent.click(screen.getByRole('button', { name: /Cómo se calculó/ }));

    expect(screen.getByText('Lo que usarás')).toBeInTheDocument();
    expect(screen.getByText('45.6 kg')).toBeInTheDocument();
    expect(screen.getByText('18.4 kg')).toBeInTheDocument();
    expect(screen.getByText('Reserva')).toBeInTheDocument();
    expect(screen.getByText('Comprar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ocultar cálculo/ })).toHaveAttribute('aria-expanded', 'true');
  });

  it('una cantidad que cambió avisa cuál era la sugerida; una inválida lo dice', () => {
    const { unmount } = montar(linea(), { cantidadTexto: '30' });
    expect(screen.getByText('Cambiada por ti · sugerimos 49 kg')).toBeInTheDocument();
    expect(screen.getByText('≈ S/ 840.00')).toBeInTheDocument();
    unmount();

    montar(linea(), { cantidadTexto: 'abc' });
    expect(screen.getByRole('alert')).toHaveTextContent(/mayor o igual a 0/);
  });

  it('un insumo descartado se ve apagado y se puede deshacer', async () => {
    const a = acciones();
    const l = linea();
    montar(l, { descartada: true, ...a });

    expect(screen.getByText('No lo necesitas esta semana')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Deshacer/ }));
    expect(a.onDeshacer).toHaveBeenCalledWith(l);
  });

  it('una línea ya decidida muestra su estado y no deja elegir ni descartar', () => {
    montar(linea({ estado: 'ajustada', cantidad_final: 40 }));

    expect(screen.getByText('Ajustada')).toBeInTheDocument();
    expect(screen.getByText('40 kg')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /No lo necesito/ })).not.toBeInTheDocument();
  });

  it('un insumo bajo su mínimo, sin consumo previsto, explica el mínimo en vez de una barra', () => {
    montar(linea({ motivo: 'bajo_minimo', alcanza_dias: null, consumo_previsto: 0, margen_seguridad: 0, stock_al_calcular: 2, stock_minimo: 5, cantidad_sugerida: 3 }));

    expect(screen.getByText('Ya está por debajo del mínimo')).toBeInTheDocument();
    expect(screen.getByText(/el mínimo que dejaste es 5 kg/)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cómo se calculó/ })).not.toBeInTheDocument();
  });

  it('un insumo con stock de sobra dice que no hay nada que comprar y no se puede elegir', () => {
    montar(linea({ prioridad: 'cubierto', alcanza_dias: 7, cantidad_sugerida: 0, costo_estimado: 0 }));

    expect(screen.getByText('Nada que comprar')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('sin reserva muestra lo que sugiere el servidor sin ella y lo explica en el cálculo', async () => {
    montar(linea(), { conReserva: false });

    expect(screen.getByLabelText('Cantidad de Pescado fresco')).toHaveValue('31');
    expect(screen.getByText(/necesitas ≈ 45.6 kg/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Cómo se calculó/ }));
    expect(screen.getByText('Sin incluir')).toBeInTheDocument();
    expect(screen.getByText('Así llegamos a ≈ 31 kg de pescado fresco')).toBeInTheDocument();
  });

  it('si sin la reserva ya no hace falta comprar, lo dice y no se puede elegir', () => {
    montar(linea({ prioridad: 'cubierto', alcanza_dias: 7, cantidad_sugerida: 3, cantidad_sin_reserva: 0 }), { conReserva: false });

    expect(screen.getByText('Ya no hace falta comprar')).toBeInTheDocument();
    expect(screen.getByText('Sin la reserva, lo que tienes alcanza.')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('sin proveedor la compra no tiene precio', () => {
    montar(linea({ proveedor: null, costo_estimado: 0 }));

    expect(screen.getByText('Sin precio')).toBeInTheDocument();
  });
});
