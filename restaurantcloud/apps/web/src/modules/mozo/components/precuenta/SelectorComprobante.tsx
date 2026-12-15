import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Info,
  NotebookPen,
  Pencil,
  Receipt,
  Search,
  User,
} from 'lucide-react';
import { Button, EstadoBadge, IconButton } from '@/components/ui';
import { cn } from '@/shared/utils';

export type TipoComprobante = 'boleta' | 'factura' | 'nota_venta';

interface SelectorComprobanteProps {
  tipo: TipoComprobante;
  onTipo: (tipo: TipoComprobante) => void;
  documento: string;
  /** Recibe solo dígitos */
  onDocumento: (valor: string) => void;
  onBuscar: () => void;
  buscando: boolean;
  error: string | null;
  nombre: string;
  onNombre: (nombre: string) => void;
  direccion: string;
  origen: 'bd_local' | 'api_peru' | 'sunat' | 'reniec' | null;
  /** Borrador del nombre mientras se edita; null si no se está editando */
  nombreEnEdicion: string | null;
  onNombreEnEdicion: (borrador: string | null) => void;
  consumidorFinal: boolean;
  onConsumidorFinal: (valor: boolean) => void;
  /** Desde S/ 700 SUNAT obliga a identificar al cliente */
  exigeDni: boolean;
}

const TIPOS = [
  { codigo: 'boleta', nombre: 'Boleta', requisito: 'DNI o sin DNI', Icono: Receipt },
  { codigo: 'factura', nombre: 'Factura', requisito: 'Requiere RUC', Icono: Building2 },
  { codigo: 'nota_venta', nombre: 'Nota de venta', requisito: 'Control interno', Icono: NotebookPen },
] as const;

const CAJA_CAMPO =
  'flex items-center gap-2 min-h-12 rounded-xl border bg-black/30 pl-3 pr-1 focus-within:ring-2 focus-within:ring-aurea-copper';
const ENTRADA =
  'flex-1 min-w-0 bg-transparent text-base md:text-sm text-white tabular-nums placeholder:text-tinta-400 focus-visible:outline-none focus-visible:shadow-none';
const ROTULO = 'text-xs font-semibold uppercase tracking-wide text-aurea-copper border-r border-white/15 pr-2';

const Ayuda: React.FC<{ icono: React.ElementType; className?: string; children: React.ReactNode }> = ({
  icono: Icono,
  className,
  children,
}) => (
  <p className={cn('text-xs text-tinta-300 flex items-start gap-1.5', className)}>
    <Icono className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
    {children}
  </p>
);

/** Tipo de comprobante que se emitirá en Caja y los datos del cliente que exige cada uno. */
export const SelectorComprobante: React.FC<SelectorComprobanteProps> = ({
  tipo,
  onTipo,
  documento,
  onDocumento,
  onBuscar,
  buscando,
  error,
  nombre,
  onNombre,
  direccion,
  origen,
  nombreEnEdicion,
  onNombreEnEdicion,
  consumidorFinal,
  onConsumidorFinal,
  exigeDni,
}) => {
  const esFactura = tipo === 'factura';
  const largo = esFactura ? 11 : 8;
  const rotulo = esFactura ? 'RUC' : 'DNI';
  const textoOrigen = origen === 'bd_local' ? 'Cliente registrado' : esFactura ? 'SUNAT' : 'RENIEC';

  const guardarNombre = () => {
    if (nombreEnEdicion?.trim()) onNombre(nombreEnEdicion.trim().toUpperCase());
    onNombreEnEdicion(null);
  };

  return (
    <section className="rounded-xl border border-aurea-copper/25 bg-aurea-navy">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2.5">
        <FileText className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-white">Comprobante</h2>
        {tipo === 'boleta' ? (
          <label
            className={cn(
              'ml-auto -my-2.5 flex items-center gap-2 min-h-11 text-sm select-none',
              exigeDni ? 'text-tinta-400' : 'text-tinta-100 cursor-pointer'
            )}
          >
            Consumidor final
            <input
              type="checkbox"
              role="switch"
              checked={consumidorFinal}
              disabled={exigeDni}
              onChange={(e) => onConsumidorFinal(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="relative w-10 h-6 shrink-0 rounded-full border border-white/20 bg-black/40 transition-colors after:absolute after:top-0.5 after:left-0.5 after:w-[18px] after:h-[18px] after:rounded-full after:bg-white after:transition-transform peer-checked:bg-aurea-copper peer-checked:border-aurea-copper peer-checked:after:translate-x-4 peer-disabled:opacity-40 peer-focus-visible:ring-2 peer-focus-visible:ring-aurea-copper"
            />
          </label>
        ) : (
          <span className="ml-auto text-xs text-tinta-300">Se emite en Caja</span>
        )}
      </div>

      <div className="px-4 pb-3 flex flex-col gap-2">
        <div role="radiogroup" aria-label="Tipo de comprobante" className="grid grid-cols-3 gap-2">
          {TIPOS.map(({ codigo, nombre: nombreTipo, requisito, Icono }) => {
            const activo = tipo === codigo;
            return (
              <button
                key={codigo}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => onTipo(codigo)}
                className={cn(
                  'min-h-14 rounded-xl border px-1.5 sm:px-2.5 py-2 flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 text-center sm:text-left transition-colors',
                  activo ? 'border-aurea-copper bg-aurea-copper/15 ring-1 ring-aurea-copper' : 'border-white/15 bg-white/5 hover:bg-white/10'
                )}
              >
                <span className={cn('w-9 h-9 shrink-0 rounded-lg grid place-items-center', activo ? 'bg-aurea-copper text-aurea-navy' : 'bg-black/30 text-aurea-copper')}>
                  <Icono className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white leading-tight">{nombreTipo}</span>
                  <span className="hidden sm:block text-xs text-tinta-300 leading-tight mt-0.5">{requisito}</span>
                </span>
              </button>
            );
          })}
        </div>

        {tipo === 'nota_venta' ? (
          <div className={cn(CAJA_CAMPO, 'border-white/20 pr-3')}>
            <label htmlFor="comprobante-nombre" className={ROTULO}>Nombre</label>
            <input
              id="comprobante-nombre"
              type="text"
              value={nombre}
              onChange={(e) => onNombre(e.target.value)}
              placeholder="Nombre o referencia del cliente"
              className={ENTRADA}
            />
          </div>
        ) : consumidorFinal ? (
          <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 flex items-center gap-2.5">
            <User className="w-5 h-5 shrink-0 text-aurea-copper" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-white">Consumidor final</p>
              <p className="text-xs text-tinta-300">Sin DNI, para consumos menores a S/ 700.00</p>
            </div>
          </div>
        ) : (
          <>
            <div className={cn(CAJA_CAMPO, error ? 'border-estado-error-400' : 'border-white/20')}>
              <label htmlFor="comprobante-documento" className={ROTULO}>{rotulo}</label>
              <input
                id="comprobante-documento"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={documento}
                maxLength={largo}
                aria-invalid={Boolean(error)}
                onChange={(e) => onDocumento(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onBuscar();
                  }
                }}
                placeholder={`${largo} dígitos`}
                className={ENTRADA}
              />
              <Button
                tema="oscuro"
                loading={buscando}
                disabled={documento.trim().length !== largo}
                onClick={onBuscar}
                leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
                className="min-h-10 px-3"
              >
                {buscando ? 'Buscando…' : 'Buscar'}
              </Button>
            </div>

            {error && (
              <div role="alert">
                <Ayuda icono={AlertCircle} className="text-estado-error-300">{error}</Ayuda>
              </div>
            )}

            {nombre ? (
              <div className="rounded-xl border border-estado-ok-800 bg-estado-ok-950/50 pl-3 pr-1 py-1.5 flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-estado-ok-300" aria-hidden="true" />
                {nombreEnEdicion !== null ? (
                  <>
                    <input
                      type="text"
                      autoFocus
                      aria-label="Nombre del cliente"
                      value={nombreEnEdicion}
                      onChange={(e) => onNombreEnEdicion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          guardarNombre();
                        }
                      }}
                      className="flex-1 min-w-0 min-h-11 rounded-lg border border-white/20 bg-black/30 px-2 text-base md:text-sm text-white uppercase focus-visible:outline-none focus:ring-2 focus:ring-aurea-copper"
                    />
                    <IconButton tema="oscuro" etiqueta="Guardar nombre" icono={Check} onClick={guardarNombre} />
                  </>
                ) : (
                  <>
                    <div className="mr-auto min-w-0">
                      <p className="text-sm font-semibold text-white leading-snug">{nombre}</p>
                      <p className="text-xs text-tinta-300">
                        {esFactura ? direccion : `DNI ${documento}`}
                        {origen && <span className="sm:hidden"> · {textoOrigen}</span>}
                      </p>
                    </div>
                    {origen && (
                      <EstadoBadge tema="oscuro" tono="neutro" className="hidden sm:inline-flex">{textoOrigen}</EstadoBadge>
                    )}
                    {esFactura ? (
                      <span className="w-1" />
                    ) : (
                      <IconButton tema="oscuro" etiqueta="Editar nombre" icono={Pencil} onClick={() => onNombreEnEdicion(nombre)} />
                    )}
                  </>
                )}
              </div>
            ) : (
              !error && (
                <Ayuda icono={exigeDni && !esFactura ? AlertTriangle : Info} className={cn(exigeDni && !esFactura && 'text-estado-alerta-300')}>
                  {esFactura
                    ? 'Ingresa el RUC y presiona Buscar.'
                    : exigeDni
                      ? 'Desde S/ 700.00 el DNI es obligatorio.'
                      : 'Ingresa el DNI y presiona Buscar.'}
                </Ayuda>
              )
            )}
          </>
        )}
      </div>
    </section>
  );
};
