import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Banknote,
  Landmark,
  Receipt,
  ShieldCheck,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import { Button, EstadoBadge } from '@/components/ui';
import type { BalancePreArqueoDTO } from '@/types/caja';
import { cn, formatPEN } from '@/shared/utils';
import { esMedioVisible } from '../../utils/mediosVisibles';
import { DetalleNotasCreditoTurno } from './DetalleNotasCreditoTurno';
import { DetalleEgresosCajaTurno } from './DetalleEgresosCajaTurno';
import { ResumenRecargosTurno } from './ResumenRecargosTurno';
import { IndicadoresCierre } from './IndicadoresCierre';
import { TarjetaIniciarArqueo } from './TarjetaIniciarArqueo';
import { DatoTarjeta, TituloSeccion } from './elementosCierre';
import { CLASE_TARJETA } from './estilosCierre';

interface BalancePreArqueoViewProps {
  balance: BalancePreArqueoDTO;
  onIniciarArqueo: () => void;
  onVolverPos: () => void;
}

interface FilaMedio {
  clave: string;
  icono: LucideIcon;
  nombre: string;
  capsula: string;
  operaciones: string;
  ingresos: number;
  devoluciones: number;
  neto: number;
}

/** Acordeón nativo con el estilo de las tarjetas de caja. */
const Acordeon: React.FC<{ titulo: string; cantidad: number; children: React.ReactNode }> = ({
  titulo,
  cantidad,
  children,
}) => (
  <details className={cn(CLASE_TARJETA, 'group')}>
    <summary className="cursor-pointer select-none list-none px-4 min-h-12 flex items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
      <span className="text-sm font-bold">
        {titulo} <span className="font-normal text-aurea-navy/70">({cantidad})</span>
      </span>
      <span className="inline-flex items-center gap-1 text-xs text-aurea-navy/70">
        <span className="group-open:hidden">Ver detalle</span>
        <span className="hidden group-open:inline">Ocultar</span>
        <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </span>
    </summary>
    <div className="px-4 pb-4">{children}</div>
  </details>
);

const PasoVerificacion: React.FC<{ ok: boolean; titulo: string; children: React.ReactNode }> = ({
  ok,
  titulo,
  children,
}) => (
  <li className="flex gap-3 rounded-xl bg-aurea-ivory border border-aurea-champagne/70 p-3">
    <span
      className={cn(
        'w-8 h-8 shrink-0 rounded-full grid place-items-center',
        ok ? 'bg-estado-ok-100 text-estado-ok-700' : 'bg-estado-alerta-100 text-estado-alerta-700'
      )}
      aria-hidden="true"
    >
      {ok ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
    </span>
    <div className="min-w-0">
      <p className="text-sm font-bold">{titulo}</p>
      <p className="text-xs text-aurea-navy/70">{children}</p>
    </div>
  </li>
);

export const BalancePreArqueoView: React.FC<BalancePreArqueoViewProps> = ({
  balance,
  onIniciarArqueo,
  onVolverPos,
}) => {
  // Cada fila usa la misma semántica: Ingresos = bruto, Devoluciones = anulado con NC, Neto = bruto - devoluciones.
  // Si el backend es anterior al desglose se usa el cálculo previo.
  const efectivoDevoluciones = balance.efectivo_devoluciones ?? balance.egresos_devolucion_nc;
  const efectivoNeto = balance.efectivo_neto ?? balance.ingresos_efectivo - balance.egresos_devolucion_nc;
  const tarjetasBruto = balance.tarjetas_bruto ?? balance.tarjetas_pos_total;
  const tarjetasDevoluciones = balance.tarjetas_devoluciones ?? 0;
  const billeterasBruto = balance.billeteras_bruto ?? balance.billeteras_total;
  const billeterasDevoluciones = balance.billeteras_devoluciones ?? 0;
  const otrosBruto = balance.otros_bruto ?? balance.otros_cobros_total;
  const otrosDevoluciones = balance.otros_devoluciones ?? 0;
  const totalIngresos =
    balance.total_ingresos_brutos ??
    balance.ingresos_efectivo + tarjetasBruto + billeterasBruto + otrosBruto;
  const totalDevoluciones =
    balance.total_devoluciones ??
    efectivoDevoluciones + tarjetasDevoluciones + billeterasDevoluciones + otrosDevoluciones;
  // "N cobros" y, solo si ese medio tuvo notas de crédito, "· M NC"
  const textoOperaciones = (cobros: number, nc: number | undefined) =>
    `${cobros} ${cobros === 1 ? 'cobro' : 'cobros'}${(nc ?? 0) > 0 ? ` · ${nc} NC` : ''}`;

  const filas: FilaMedio[] = [
    {
      clave: 'efectivo',
      icono: Banknote,
      nombre: 'Efectivo',
      capsula: 'bg-estado-ok-100 text-estado-ok-700',
      operaciones: textoOperaciones(balance.efectivo_operaciones ?? 0, balance.efectivo_nc),
      ingresos: balance.ingresos_efectivo,
      devoluciones: efectivoDevoluciones,
      neto: efectivoNeto,
    },
  ];
  if (esMedioVisible(balance.medios_visibles, 'tarjeta')) {
    filas.push({
      clave: 'tarjeta',
      icono: CreditCard,
      nombre: `Tarjetas POS${balance.operador_tarjeta ? ` (${balance.operador_tarjeta})` : ''}`,
      capsula: 'bg-cobre-100 text-cobre-700',
      operaciones: textoOperaciones(balance.tarjetas_cobros_brutos ?? balance.tarjetas_operaciones, balance.tarjetas_nc),
      ingresos: tarjetasBruto,
      devoluciones: tarjetasDevoluciones,
      neto: balance.tarjetas_pos_total,
    });
  }
  if (esMedioVisible(balance.medios_visibles, 'billetera_digital')) {
    filas.push({
      clave: 'billetera',
      icono: Smartphone,
      nombre: 'Yape / Plin',
      capsula: 'bg-estado-info-100 text-estado-info-700',
      operaciones: textoOperaciones(
        balance.billeteras_cobros_brutos ?? balance.billeteras_operaciones ?? 0,
        balance.billeteras_nc
      ),
      ingresos: billeterasBruto,
      devoluciones: billeterasDevoluciones,
      neto: balance.billeteras_total,
    });
  }
  // "Otros" solo existe si hubo cobros fuera del catálogo; un cobro de S/ 0 también cuenta como cobro
  if (balance.otros_cobros_total !== 0 || otrosBruto !== 0 || (balance.otros_operaciones ?? 0) > 0) {
    filas.push({
      clave: 'otros',
      icono: Receipt,
      nombre: 'Otros cobros / transferencias',
      capsula: 'bg-estado-alerta-100 text-estado-alerta-700',
      operaciones: textoOperaciones(balance.otros_operaciones ?? 0, balance.otros_nc),
      ingresos: otrosBruto,
      devoluciones: otrosDevoluciones,
      neto: balance.otros_cobros_total,
    });
  }

  const claseDevolucion = (monto: number) => (monto > 0 ? 'text-estado-error-700' : 'text-aurea-navy/70');
  const mesas = balance.mesas_activas_pendientes;
  const horaApertura = new Date(balance.fecha_apertura).toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const anulados = balance.comprobantes_anulados_count ?? 0;
  const notasCredito = balance.notas_credito_count ?? 0;
  const detalleComprobantes = [
    `${balance.total_comprobantes} ${balance.total_comprobantes === 1 ? 'emitido' : 'emitidos'}`,
    anulados > 0 ? `${anulados} ${anulados === 1 ? 'anulado' : 'anulados'}` : null,
    notasCredito > 0 ? `${notasCredito} ${notasCredito === 1 ? 'nota de crédito' : 'notas de crédito'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const gastos = balance.egresos_gasto_caja ?? 0;
  const compras = balance.egresos_compra_caja ?? 0;
  const notas = balance.notas_credito_detalle ?? [];
  const egresos = balance.gastos_caja_detalle ?? [];

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <header className={cn(CLASE_TARJETA, 'p-4 flex flex-wrap items-center gap-3')}>
        <div className="mr-auto min-w-0 flex items-center gap-3">
          <span className="w-11 h-11 shrink-0 rounded-xl bg-aurea-navy text-aurea-champagne grid place-items-center" aria-hidden="true">
            <ClipboardCheck className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif font-bold text-xl sm:text-2xl leading-none">Cierre de turno</h1>
              <EstadoBadge tono="ok" icono={CheckCircle2}>
                Turno #{String(balance.turno_correlativo).padStart(3, '0')}
              </EstadoBadge>
            </div>
            <p className="text-xs text-aurea-navy/70 mt-1">
              {balance.cajero_nombre} · apertura {horaApertura} · {balance.sede_nombre}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={onVolverPos}
          title="Volver a caja (Esc)"
          leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
        >
          <span className="sm:hidden">Caja</span>
          <span className="hidden sm:inline">Volver a caja</span>
          <kbd className="hidden lg:inline text-xs font-sans rounded bg-cobre-100 text-cobre-800 px-1.5">Esc</kbd>
        </Button>
      </header>

      <IndicadoresCierre balance={balance} />

      {/* Estado del salón: con mesas por cobrar el cierre no es posible */}
      {balance.salon_al_dia ? (
        <section
          role="status"
          className="rounded-xl bg-estado-ok-50 border border-estado-ok-200 text-estado-ok-800 p-3 flex flex-wrap items-center gap-3"
        >
          <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
          <div className="mr-auto min-w-0">
            <p className="font-bold text-sm">Salón al día</p>
            <p className="text-xs">Sin mesas con comanda activa ni pedidos en cocina.</p>
          </div>
          <EstadoBadge tono="ok" icono={Check} className="bg-white">
            Listo para el arqueo
          </EstadoBadge>
        </section>
      ) : (
        <section
          role="alert"
          className="rounded-xl bg-estado-error-50 border border-estado-error-200 text-estado-error-800 p-3 flex flex-wrap items-center gap-3"
        >
          <div className="mr-auto min-w-0 flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold text-sm">
                {mesas} {mesas === 1 ? 'mesa sigue' : 'mesas siguen'} con consumo por cobrar
              </p>
              <p className="text-xs">No se puede cerrar la caja mientras haya cuentas abiertas en el salón.</p>
            </div>
          </div>
          <Button variant="danger" onClick={onVolverPos}>
            Ir al monitor de caja
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
          <section className={cn(CLASE_TARJETA, 'overflow-hidden')}>
            <div className="p-4 pb-3">
              <TituloSeccion
                icono={Receipt}
                titulo="Recaudación por medio de pago"
                extra={
                  <EstadoBadge tono="neutro">
                    {balance.total_comprobantes} {balance.total_comprobantes === 1 ? 'transacción' : 'transacciones'}
                  </EstadoBadge>
                }
              />
            </div>

            {/* Móvil: una tarjeta por medio */}
            <div className="md:hidden divide-y divide-cobre-200">
              {filas.map((f) => (
                <div key={f.clave} className="p-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('w-8 h-8 shrink-0 rounded-lg grid place-items-center', f.capsula)} aria-hidden="true">
                      <f.icono className="w-4 h-4" />
                    </span>
                    <span className="font-semibold mr-auto min-w-0">
                      {f.nombre} <span className="text-xs font-normal text-aurea-navy/70">· {f.operaciones}</span>
                    </span>
                    <span className="font-bold tabular-nums">{formatPEN(f.neto)}</span>
                  </div>
                  <p className="text-xs text-aurea-navy/70 tabular-nums pl-10">
                    Ingresos {formatPEN(f.ingresos)} · Devoluciones {formatPEN(f.devoluciones)}
                  </p>
                </div>
              ))}
              <div className="bg-aurea-navy text-aurea-ivory p-3 flex justify-between items-center">
                <span className="text-xs font-bold uppercase">Total facturado</span>
                <span className="font-serif font-bold text-xl tabular-nums">{formatPEN(balance.total_facturado_neto)}</span>
              </div>
            </div>

            {/* Escritorio: tabla */}
            <table className="hidden md:table w-full text-sm">
              <thead>
                <tr className="bg-champan-100 text-xs uppercase tracking-wide text-left">
                  <th scope="col" className="px-4 py-2">Medio</th>
                  <th scope="col" className="px-3 text-center">Operac.</th>
                  <th scope="col" className="px-3 text-right">Ingresos</th>
                  <th scope="col" className="px-3 text-right">Devol.</th>
                  <th scope="col" className="px-4 text-right">Neto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cobre-200">
                {filas.map((f) => (
                  <tr key={f.clave}>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <span className={cn('w-8 h-8 shrink-0 rounded-lg grid place-items-center', f.capsula)} aria-hidden="true">
                          <f.icono className="w-4 h-4" />
                        </span>
                        {f.nombre}
                      </span>
                    </td>
                    <td className="px-3 text-center text-aurea-navy/70 whitespace-nowrap">{f.operaciones}</td>
                    <td className="px-3 text-right tabular-nums text-estado-ok-700">+ {formatPEN(f.ingresos)}</td>
                    <td className={cn('px-3 text-right tabular-nums', claseDevolucion(f.devoluciones))}>
                      − {formatPEN(f.devoluciones)}
                    </td>
                    <td className="px-4 text-right tabular-nums font-bold">{formatPEN(f.neto)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-aurea-navy text-aurea-ivory">
                  <td className="px-4 py-3 font-bold uppercase text-xs tracking-wide">Total facturado</td>
                  <td className="px-3 text-center text-xs">{balance.total_comprobantes} docs</td>
                  <td className="px-3 text-right tabular-nums">+ {formatPEN(totalIngresos)}</td>
                  <td className="px-3 text-right tabular-nums">− {formatPEN(totalDevoluciones)}</td>
                  <td className="px-4 text-right tabular-nums font-serif font-bold text-lg">
                    {formatPEN(balance.total_facturado_neto)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          {/* Consumo vs recargos del turno (solo si hubo recargos) */}
          {(balance.total_recargos ?? 0) > 0 && (
            <ResumenRecargosTurno
              totalNeto={balance.total_facturado_neto}
              recargoTarjetas={balance.tarjetas_recargo ?? 0}
              recargoBilleteras={balance.billeteras_recargo ?? 0}
              totalRecargos={balance.total_recargos ?? 0}
              ingresoConsumo={balance.ingreso_consumo ?? balance.total_facturado_neto}
            />
          )}

          <section className={cn(CLASE_TARJETA, 'p-4 space-y-3')}>
            <TituloSeccion icono={Landmark} titulo="Desglose fiscal SUNAT" tono="info" />
            <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
              <DatoTarjeta rotulo="Base imponible">{formatPEN(balance.base_imponible)}</DatoTarjeta>
              <DatoTarjeta rotulo="IGV 18%">{formatPEN(balance.igv_18)}</DatoTarjeta>
              <DatoTarjeta rotulo="Total facturado">{formatPEN(balance.total_facturado_neto)}</DatoTarjeta>
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className={cn(CLASE_TARJETA, 'p-4 space-y-3')}>
            <TituloSeccion icono={ShieldCheck} titulo="Verificación previa al cierre" tono="ok" />
            <ul className="space-y-2">
              <PasoVerificacion ok={balance.salon_al_dia} titulo="Salón sin comandas abiertas">
                {balance.salon_al_dia
                  ? 'Todas las mesas están cobradas y libres.'
                  : `${mesas} ${mesas === 1 ? 'mesa con comanda pendiente' : 'mesas con comanda pendiente'} de cobro.`}
              </PasoVerificacion>
              <PasoVerificacion ok titulo="Comprobantes auditados">
                {detalleComprobantes}.
              </PasoVerificacion>
              <PasoVerificacion ok titulo="Flujo de gaveta conciliado">
                Fondo {formatPEN(balance.monto_apertura)} + ingresos {formatPEN(balance.ingresos_efectivo)} −
                devoluciones {formatPEN(balance.egresos_devolucion_nc)}
                {gastos > 0 ? ` − gastos ${formatPEN(gastos)}` : ''}
                {compras > 0 ? ` − compras ${formatPEN(compras)}` : ''} = {formatPEN(balance.efectivo_esperado)} esperado.
              </PasoVerificacion>
            </ul>
          </section>

          {/* Detalle de notas de crédito del turno (solo si hubo) */}
          {notas.length > 0 && (
            <Acordeon titulo="Notas de crédito del turno" cantidad={notas.length}>
              <DetalleNotasCreditoTurno notas={notas} porPagina={5} />
            </Acordeon>
          )}

          {/* Gastos y compras pagados con efectivo de la gaveta (solo si hubo) */}
          {egresos.length > 0 && (
            <Acordeon titulo="Egresos pagados con efectivo de caja" cantidad={egresos.length}>
              <DetalleEgresosCajaTurno egresos={egresos} />
            </Acordeon>
          )}

          <TarjetaIniciarArqueo
            bloqueado={!balance.salon_al_dia}
            onIniciarArqueo={onIniciarArqueo}
            onVolverPos={onVolverPos}
          />
        </div>
      </div>

      <p className="text-center text-xs text-aurea-navy/70">
        El cierre cambia el turno a «cerrada» y libera el terminal.
      </p>
    </div>
  );
};
