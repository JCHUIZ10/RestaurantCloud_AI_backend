import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  FileText,
  NotebookPen,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Smartphone,
  Tag,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import {
  SubcuentaConfigDTO,
  TipoComprobanteSplit,
  CodigoMetodoPago,
  PromocionSedeDTO,
  DetalleBilleteraDigitalDTO,
} from '@/types/mozo';
import { mozoService } from '@/services/serviceAdapter';
import {
  CONSUMIDOR_FINAL_DOC,
  CONSUMIDOR_FINAL_NOMBRE,
  LIMITE_BOLETA_CONSUMIDOR_FINAL,
  permiteConsumidorFinal,
} from './consumidorFinal';
import { ModalQRBilletera } from '../precuenta/ModalQRBilletera';
import { calcularMontosSubcuenta, subcuentaSinImporte, MONTO_MINIMO_SUBCUENTA } from './montosSubcuenta';
import { problemaDeSubcuenta } from './repartoSubcuentas';
import { estiloCuenta } from './estiloCuenta';
import { TarjetaSeccion } from './TarjetaSeccion';
import { Button, EstadoBadge } from '@/components/ui';
import { avisoConsumoMinimo, etiquetaPromocion } from '../../utils/descuentoPromocion';

/** El importe o el medio de pago cambió: el pago por Yape/Plin debe volver a verificarse */
const SIN_VERIFICACION = { numero_operacion: null, pago_verificado: false } as const;

interface Paso2ConfiguracionComprobantesProps {
  subcuentas: SubcuentaConfigDTO[];
  promocionesDisponibles: PromocionSedeDTO[];
  /** Códigos de medios de pago habilitados en la sede; null = desconocidos (se muestran todos). */
  metodosPagoActivos?: string[] | null;
  /** Comisión (%) de tarjeta configurada en la sede */
  comisionPorMedio?: Record<string, number>;
  /** Datos de cobro de Yape/Plin de la sede (de metodo_pago_local) */
  detalleBilletera?: DetalleBilleteraDigitalDTO | null;
  onActualizarSubcuentas: (subcuentas: SubcuentaConfigDTO[]) => void;
  actor?: 'mozo' | 'cajero';
}

const COMPROBANTES: { codigo: TipoComprobanteSplit; icono: LucideIcon; nombre: string }[] = [
  { codigo: 'boleta', icono: Receipt, nombre: 'Boleta' },
  { codigo: 'factura', icono: Building2, nombre: 'Factura' },
  { codigo: 'nota_venta', icono: NotebookPen, nombre: 'Nota de venta' },
];

const MEDIOS: { codigo: CodigoMetodoPago; icono: LucideIcon; nombre: string }[] = [
  { codigo: 'efectivo', icono: Banknote, nombre: 'Efectivo' },
  { codigo: 'tarjeta', icono: CreditCard, nombre: 'Tarjeta' },
  { codigo: 'billetera_digital', icono: Smartphone, nombre: 'Yape / Plin' },
];

const Opcion: React.FC<{ activa: boolean; icono: LucideIcon; onClick: () => void; children: React.ReactNode }> = ({
  activa,
  icono: Icono,
  onClick,
  children,
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={activa}
    onClick={onClick}
    className={`flex-1 min-w-0 min-h-14 rounded-xl border px-1 py-1.5 flex flex-col items-center justify-center gap-0.5 text-center text-sm font-semibold leading-tight text-aurea-navy transition-colors ${
      activa ? 'border-aurea-navy bg-champan-100 ring-1 ring-aurea-navy' : 'border-champan-200 bg-white hover:bg-aurea-ivory'
    }`}
  >
    <Icono className={`w-5 h-5 ${activa ? 'text-aurea-navy' : 'text-cobre-600'}`} aria-hidden="true" />
    <span>{children}</span>
  </button>
);

const CampoDocumento: React.FC<{
  rotulo: string;
  valor: string;
  maxLength: number;
  ayuda: string;
  buscando: boolean;
  conError: boolean;
  onCambiar: (valor: string) => void;
  onBuscar: () => void;
}> = ({ rotulo, valor, maxLength, ayuda, buscando, conError, onCambiar, onBuscar }) => (
  <div
    className={`flex items-center gap-2 min-h-12 rounded-xl border bg-white pl-3 pr-1 focus-within:ring-2 focus-within:ring-aurea-copper/50 ${
      conError ? 'border-estado-error-500' : 'border-cobre-300'
    }`}
  >
    <span className="text-xs font-bold uppercase tracking-wide text-cobre-600">{rotulo}</span>
    <span className="w-px h-5 bg-champan-300" aria-hidden="true" />
    <input
      type="text"
      inputMode="numeric"
      aria-label={rotulo}
      maxLength={maxLength}
      placeholder={ayuda}
      value={valor}
      onChange={(e) => onCambiar(e.target.value.replace(/\D/g, ''))}
      className="flex-1 min-w-0 bg-transparent text-sm tabular-nums text-aurea-navy placeholder:text-aurea-navy/45 focus-visible:outline-none focus-visible:shadow-none"
    />
    <Button
      size="sm"
      className="min-h-10"
      loading={buscando}
      disabled={!valor}
      onClick={onBuscar}
      leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
    >
      {buscando ? 'Buscando…' : 'Buscar'}
    </Button>
  </div>
);

const FilaMonto: React.FC<{ rotulo: string; monto: string; className?: string }> = ({ rotulo, monto, className = '' }) => (
  <div className={`flex justify-between gap-2 text-sm ${className}`}>
    <span>{rotulo}</span>
    <span className="tabular-nums whitespace-nowrap">{monto}</span>
  </div>
);

export const Paso2ConfiguracionComprobantes: React.FC<Paso2ConfiguracionComprobantesProps> = ({
  subcuentas,
  promocionesDisponibles,
  metodosPagoActivos = null,
  comisionPorMedio = {},
  detalleBilletera = null,
  onActualizarSubcuentas,
  actor = 'mozo',
}) => {
  const medioPagoDisponible = (codigo: string): boolean =>
    !metodosPagoActivos || metodosPagoActivos.includes(codigo);

  const [buscandoDoc, setBuscandoDoc] = useState<Record<string, boolean>>({});
  const [docErrores, setDocErrores] = useState<Record<string, string | null>>({});
  const [subcuentaModalQR, setSubcuentaModalQR] = useState<SubcuentaConfigDTO | null>(null);
  const [errorNumeroOperacion, setErrorNumeroOperacion] = useState<string | null>(null);
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);

  // Cambio de Promoción en una subcuenta
  const handleCambiarPromocion = (subId: string, promoId: string) => {
    const valorPromo = promoId === 'sin_promo' ? null : promoId;
    const actualizadas = subcuentas.map((s) => {
      if (s.id === subId) {
        return calcularMontosSubcuenta(
          { ...s, promocion_id: valorPromo, ...SIN_VERIFICACION },
          promocionesDisponibles,
          comisionPorMedio
        );
      }
      return s;
    });
    onActualizarSubcuentas(actualizadas);
  };

  // Cambio de Tipo de Comprobante
  const handleCambiarTipoComprobante = (subId: string, tipo: TipoComprobanteSplit) => {
    const actualizadas = subcuentas.map((s) => {
      if (s.id === subId) {
        return {
          ...s,
          tipo_comprobante: tipo,
          documento_cliente: '',
          nombre_cliente: '',
          direccion_cliente: '',
          consumidor_final_sin_doc: false,
        };
      }
      return s;
    });
    setDocErrores((prev) => ({ ...prev, [subId]: null }));
    onActualizarSubcuentas(actualizadas);
  };

  // Cambio de Medio de Pago Previsto
  const handleCambiarMedioPago = (subId: string, medio: CodigoMetodoPago) => {
    const actualizadas = subcuentas.map((s) => {
      if (s.id === subId) {
        return calcularMontosSubcuenta(
          { ...s, medio_pago: medio, ...SIN_VERIFICACION },
          promocionesDisponibles,
          comisionPorMedio
        );
      }
      return s;
    });
    onActualizarSubcuentas(actualizadas);
  };

  // El mozo validó la transferencia de la subcuenta con el N° de operación de la constancia
  const handleConfirmarPagoBilletera = (numOp: string) => {
    if (!subcuentaModalQR) return;

    const repetida = subcuentas.some((s) => s.id !== subcuentaModalQR.id && s.numero_operacion === numOp);
    if (repetida) {
      setErrorNumeroOperacion('Este N° de operación ya está registrado en otra subcuenta.');
      return;
    }

    onActualizarSubcuentas(
      subcuentas.map((s) =>
        s.id === subcuentaModalQR.id ? { ...s, numero_operacion: numOp, pago_verificado: true } : s
      )
    );
    setErrorNumeroOperacion(null);
    setSubcuentaModalQR(null);
  };

  // Cambio de texto en inputs
  const handleCambiarCampoTexto = (
    subId: string,
    campo: 'documento_cliente' | 'nombre_cliente' | 'direccion_cliente',
    valor: string
  ) => {
    const actualizadas = subcuentas.map((s) => {
      if (s.id === subId) {
        return { ...s, [campo]: valor };
      }
      return s;
    });
    onActualizarSubcuentas(actualizadas);
  };

  // Checkbox Consumidor Final sin Documento (< S/ 700)
  const handleToggleConsumidorFinal = (subId: string) => {
    const actualizadas = subcuentas.map((s) => {
      if (s.id === subId) {
        const nuevoValor = !s.consumidor_final_sin_doc;
        return {
          ...s,
          consumidor_final_sin_doc: nuevoValor,
          documento_cliente: nuevoValor ? CONSUMIDOR_FINAL_DOC : '',
          nombre_cliente: nuevoValor ? CONSUMIDOR_FINAL_NOMBRE : '',
        };
      }
      return s;
    });
    onActualizarSubcuentas(actualizadas);
  };

  // Consulta de RUC ante SUNAT / BD Local
  const handleConsultarRuc = async (subId: string, ruc: string) => {
    if (!ruc || ruc.trim().length !== 11) {
      setDocErrores((prev) => ({
        ...prev,
        [subId]: 'El RUC debe tener 11 dígitos numéricos.',
      }));
      return;
    }

    setBuscandoDoc((prev) => ({ ...prev, [subId]: true }));
    setDocErrores((prev) => ({ ...prev, [subId]: null }));

    try {
      const res = await mozoService.consultarClienteFiscal('RUC', ruc.trim());
      if (res.exito && res.datos) {
        const actualizadas = subcuentas.map((s) => {
          if (s.id === subId) {
            return {
              ...s,
              documento_cliente: res.datos.numero_documento,
              nombre_cliente: res.datos.nombre_identificativo,
              direccion_cliente: res.datos.direccion || '',
            };
          }
          return s;
        });
        onActualizarSubcuentas(actualizadas);
      } else {
        setDocErrores((prev) => ({
          ...prev,
          [subId]: res.errores?.[0]?.mensaje || 'No se encontró el RUC en SUNAT / BD.',
        }));
      }
    } catch {
      setDocErrores((prev) => ({
        ...prev,
        [subId]: 'Error de conexión al consultar RUC.',
      }));
    } finally {
      setBuscandoDoc((prev) => ({ ...prev, [subId]: false }));
    }
  };

  // Consulta de DNI ante RENIEC / BD Local
  const handleConsultarDni = async (subId: string, dni: string) => {
    if (!dni || dni.trim().length !== 8) {
      setDocErrores((prev) => ({
        ...prev,
        [subId]: 'El DNI debe contener exactamente 8 dígitos.',
      }));
      return;
    }

    setBuscandoDoc((prev) => ({ ...prev, [subId]: true }));
    setDocErrores((prev) => ({ ...prev, [subId]: null }));

    try {
      const res = await mozoService.consultarClienteFiscal('DNI', dni.trim());
      if (res.exito && res.datos) {
        const actualizadas = subcuentas.map((s) => {
          if (s.id === subId) {
            return {
              ...s,
              documento_cliente: res.datos.numero_documento,
              nombre_cliente: res.datos.nombre_identificativo,
            };
          }
          return s;
        });
        onActualizarSubcuentas(actualizadas);
      } else {
        setDocErrores((prev) => ({
          ...prev,
          [subId]: res.errores?.[0]?.mensaje || 'No se encontró el DNI en RENIEC / BD.',
        }));
      }
    } catch {
      setDocErrores((prev) => ({
        ...prev,
        [subId]: 'Error de conexión al consultar DNI.',
      }));
    } finally {
      setBuscandoDoc((prev) => ({ ...prev, [subId]: false }));
    }
  };

  const sub = subcuentas.find((s) => s.id === seleccionadaId) ?? subcuentas[0];
  if (!sub) return null;

  const estadoDe = (cuenta: SubcuentaConfigDTO) => {
    const problema = problemaDeSubcuenta(cuenta, metodosPagoActivos);
    return problema ? (
      <EstadoBadge tono="alerta" icono={problema.etiqueta === 'Verificar pago' ? Clock : AlertTriangle}>
        {problema.etiqueta}
      </EstadoBadge>
    ) : (
      <EstadoBadge tono="ok" icono={CheckCircle2}>Lista</EstadoBadge>
    );
  };

  const promoSeleccionada = promocionesDisponibles.find((p) => p.id === sub.promocion_id);
  const avisoPromo = promoSeleccionada ? avisoConsumoMinimo(promoSeleccionada, sub.subtotal_bruto) : null;
  const esBuscando = buscandoDoc[sub.id] || false;
  const errorDoc = docErrores[sub.id];
  const puedeSerConsumidorFinal = permiteConsumidorFinal(sub.total_neto);

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-3 p-3 sm:p-4">
      {/* Cuentas: pestañas en móvil, lista lateral desde md */}
      <nav aria-label="Cuentas" className="shrink-0 md:w-56 flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto">
        {subcuentas.map((cuenta) => {
          const activa = cuenta.id === sub.id;
          const color = estiloCuenta(cuenta.numero_subcuenta);
          return (
            <button
              key={cuenta.id}
              type="button"
              aria-current={activa || undefined}
              onClick={() => setSeleccionadaId(cuenta.id)}
              className={`shrink-0 md:w-full min-w-44 md:min-w-0 text-left rounded-xl border border-l-4 p-2.5 ${color.filete} ${
                activa
                  ? `border-y-aurea-navy border-r-aurea-navy shadow-md ${color.cabecera}`
                  : 'border-y-champan-200 border-r-champan-200 bg-white'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className={`w-6 h-6 shrink-0 rounded-full grid place-items-center text-xs font-bold ${color.numero}`}>
                  {cuenta.numero_subcuenta}
                </span>
                <span className="text-sm font-semibold text-aurea-navy truncate">{cuenta.nombre_referencia}</span>
              </span>
              <span className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
                <span className="font-serif font-bold text-aurea-navy tabular-nums">S/ {cuenta.total_neto.toFixed(2)}</span>
                {estadoDe(cuenta)}
              </span>
            </button>
          );
        })}
        <p className="hidden md:block mt-auto pt-2 text-xs text-aurea-navy/70">
          {actor === 'cajero'
            ? 'Al confirmar, cada cuenta queda lista para cobrar.'
            : 'Tú registras lo acordado. Caja cobra y emite los comprobantes.'}
        </p>
      </nav>

      <div className="flex-1 min-w-0 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] content-start items-start gap-3">
        <div className="flex flex-col gap-3 min-w-0">
          <TarjetaSeccion
            icono={FileText}
            titulo="Comprobante"
            accion={
              sub.tipo_comprobante === 'boleta' && (
                <label className="flex items-center gap-2 min-h-8 text-sm text-aurea-navy cursor-pointer">
                  Consumidor final
                  <input
                    type="checkbox"
                    role="switch"
                    className="peer sr-only"
                    checked={puedeSerConsumidorFinal && (sub.consumidor_final_sin_doc || false)}
                    disabled={!puedeSerConsumidorFinal}
                    onChange={() => handleToggleConsumidorFinal(sub.id)}
                  />
                  <span
                    aria-hidden="true"
                    className="w-10 h-6 rounded-full bg-tinta-200 p-0.5 flex peer-checked:bg-aurea-navy peer-checked:justify-end peer-disabled:opacity-40 peer-focus-visible:ring-2 peer-focus-visible:ring-aurea-copper"
                  >
                    <span className="w-5 h-5 rounded-full bg-white" />
                  </span>
                </label>
              )
            }
          >
            <div className="p-3 flex flex-col gap-2">
              <div role="radiogroup" aria-label="Tipo de comprobante" className="flex gap-2">
                {COMPROBANTES.map((c) => (
                  <Opcion
                    key={c.codigo}
                    icono={c.icono}
                    activa={sub.tipo_comprobante === c.codigo}
                    onClick={() => handleCambiarTipoComprobante(sub.id, c.codigo)}
                  >
                    {c.nombre}
                  </Opcion>
                ))}
              </div>

              {sub.tipo_comprobante === 'factura' && (
                <CampoDocumento
                  rotulo="RUC"
                  maxLength={11}
                  ayuda="11 dígitos"
                  valor={sub.documento_cliente || ''}
                  buscando={esBuscando}
                  conError={Boolean(errorDoc)}
                  onCambiar={(v) => handleCambiarCampoTexto(sub.id, 'documento_cliente', v)}
                  onBuscar={() => handleConsultarRuc(sub.id, sub.documento_cliente || '')}
                />
              )}

              {sub.tipo_comprobante === 'boleta' && !sub.consumidor_final_sin_doc && (
                <CampoDocumento
                  rotulo="DNI"
                  maxLength={8}
                  ayuda="8 dígitos"
                  valor={sub.documento_cliente || ''}
                  buscando={esBuscando}
                  conError={Boolean(errorDoc)}
                  onCambiar={(v) => handleCambiarCampoTexto(sub.id, 'documento_cliente', v)}
                  onBuscar={() => handleConsultarDni(sub.id, sub.documento_cliente || '')}
                />
              )}

              {sub.tipo_comprobante === 'boleta' && sub.consumidor_final_sin_doc && puedeSerConsumidorFinal && (
                <p className="flex items-center gap-2.5 rounded-xl border border-champan-200 bg-aurea-ivory px-3 py-2 text-sm text-aurea-navy">
                  <User className="w-5 h-5 shrink-0 text-cobre-600" aria-hidden="true" />
                  Sin DNI, para consumos menores a S/ {LIMITE_BOLETA_CONSUMIDOR_FINAL.toFixed(2)}
                </p>
              )}

              {sub.tipo_comprobante === 'boleta' && !puedeSerConsumidorFinal && (
                <p className="flex items-start gap-1.5 text-sm text-estado-alerta-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  Desde S/ {LIMITE_BOLETA_CONSUMIDOR_FINAL.toFixed(2)} es obligatorio identificar al cliente con DNI.
                </p>
              )}

              {sub.tipo_comprobante === 'nota_venta' && (
                <div className="flex items-center gap-2 min-h-12 rounded-xl border border-cobre-300 bg-white px-3 focus-within:ring-2 focus-within:ring-aurea-copper/50">
                  <span className="text-xs font-bold uppercase tracking-wide text-cobre-600">Nombre</span>
                  <span className="w-px h-5 bg-champan-300" aria-hidden="true" />
                  <input
                    type="text"
                    aria-label="Nombre del cliente"
                    placeholder="Nombre o referencia del cliente"
                    value={sub.nombre_cliente || ''}
                    onChange={(e) => handleCambiarCampoTexto(sub.id, 'nombre_cliente', e.target.value)}
                    className="flex-1 min-w-0 bg-transparent text-sm text-aurea-navy placeholder:text-aurea-navy/45 focus-visible:outline-none focus-visible:shadow-none"
                  />
                </div>
              )}

              {sub.tipo_comprobante !== 'nota_venta' && !sub.consumidor_final_sin_doc && sub.nombre_cliente && (
                <div className="flex items-center gap-2.5 rounded-xl border border-estado-ok-200 bg-estado-ok-50 px-3 py-2 text-estado-ok-800">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{sub.nombre_cliente}</p>
                    <p className="text-xs">
                      {sub.tipo_comprobante === 'factura'
                        ? sub.direccion_cliente || `RUC ${sub.documento_cliente}`
                        : `DNI ${sub.documento_cliente}`}
                    </p>
                  </div>
                </div>
              )}

              {errorDoc && (
                <p role="alert" className="flex items-start gap-1.5 text-sm text-estado-error-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  {errorDoc}
                </p>
              )}
            </div>
          </TarjetaSeccion>

          <TarjetaSeccion icono={Wallet} titulo="Medio de pago">
            <div className="p-3 flex flex-col gap-2">
              <div role="radiogroup" aria-label="Medio de pago" className="flex gap-2">
                {MEDIOS.filter((m) => medioPagoDisponible(m.codigo)).map((m) => (
                  <Opcion
                    key={m.codigo}
                    icono={m.icono}
                    activa={sub.medio_pago === m.codigo}
                    onClick={() => handleCambiarMedioPago(sub.id, m.codigo)}
                  >
                    {m.nombre}
                    {(comisionPorMedio[m.codigo] ?? 0) > 0 && (
                      <span className="block text-xs font-normal text-aurea-navy/70">+{comisionPorMedio[m.codigo]}%</span>
                    )}
                  </Opcion>
                ))}
              </div>

              {sub.medio_pago === 'billetera_digital' && (
                <>
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-champan-200 bg-aurea-ivory p-2.5">
                    <div className="mr-auto min-w-0 text-aurea-navy">
                      <p className="font-bold tabular-nums">
                        {detalleBilletera?.qr_payload ? detalleBilletera.telefono || 'QR configurado' : 'Sin configurar'}
                      </p>
                      {detalleBilletera?.titular && <p className="text-xs text-aurea-navy/70">{detalleBilletera.titular}</p>}
                    </div>
                    <Button
                      variant={sub.pago_verificado ? 'outline' : 'primary'}
                      disabled={!detalleBilletera?.qr_payload}
                      onClick={() => setSubcuentaModalQR(sub)}
                      leftIcon={<QrCode className="w-4 h-4" aria-hidden="true" />}
                    >
                      {sub.pago_verificado ? 'Ver QR' : 'Cobrar con QR'}
                    </Button>
                  </div>
                  {sub.pago_verificado ? (
                    <p className="flex items-center gap-2 rounded-xl border border-estado-ok-200 bg-estado-ok-50 px-3 py-2 text-sm text-estado-ok-800">
                      <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Pago verificado · Op. {sub.numero_operacion}
                    </p>
                  ) : (
                    <p className="flex items-start gap-2 rounded-xl border border-estado-alerta-300 bg-estado-alerta-50 px-3 py-2 text-sm text-estado-alerta-800">
                      <Clock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      {detalleBilletera?.qr_payload
                        ? 'Falta registrar el N° de operación de la constancia.'
                        : 'La sede no configuró su QR de Yape/Plin. Un administrador debe subirlo en Formas de pago.'}
                    </p>
                  )}
                </>
              )}
            </div>
          </TarjetaSeccion>
        </div>

        <div className="flex flex-col gap-3 min-w-0">
          <TarjetaSeccion icono={Tag} titulo="Promoción">
            <div className="p-3 flex flex-col gap-2">
              <div className="relative">
                <select
                  aria-label="Promoción"
                  value={sub.promocion_id || 'sin_promo'}
                  onChange={(e) => handleCambiarPromocion(sub.id, e.target.value)}
                  className="w-full min-h-11 appearance-none rounded-xl border border-cobre-300 bg-white pl-3 pr-9 text-sm text-aurea-navy"
                >
                  <option value="sin_promo">Sin promoción</option>
                  {promocionesDisponibles.map((promo) => (
                    <option key={promo.id} value={promo.id}>
                      {promo.nombre}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cobre-600"
                  aria-hidden="true"
                />
              </div>
              {promoSeleccionada &&
                (avisoPromo ? (
                  <p className="flex items-start gap-1.5 text-sm text-estado-error-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    No aplica a esta cuenta: {avisoPromo}.
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5 text-sm text-estado-ok-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Descuento aplicado ({etiquetaPromocion(promoSeleccionada)})
                  </p>
                ))}
            </div>
          </TarjetaSeccion>

          <section
            aria-label="Resumen de la cuenta"
            className="rounded-2xl border border-cobre-200 bg-white shadow-sm p-3 flex flex-col gap-1.5 text-aurea-navy"
          >
            <ul className="pb-2 mb-1 border-b border-champan-200 text-sm text-aurea-navy/80">
              {sub.items.map((it) => (
                <li key={it.id} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {it.cantidad}× {it.nombre}
                  </span>
                  <span className="tabular-nums whitespace-nowrap">S/ {it.subtotal.toFixed(2)}</span>
                </li>
              ))}
            </ul>

            <FilaMonto rotulo="Consumo" monto={`S/ ${sub.subtotal_bruto.toFixed(2)}`} />
            {sub.descuento > 0 && (
              <FilaMonto rotulo="Descuento" monto={`- S/ ${sub.descuento.toFixed(2)}`} className="text-estado-ok-700" />
            )}
            {sub.monto_recargo > 0 && (
              <FilaMonto
                rotulo={`${sub.medio_pago === 'tarjeta' ? 'Comisión tarjeta' : 'Recargo Yape/Plin'} (+${comisionPorMedio[sub.medio_pago] ?? 0}%)`}
                monto={`+ S/ ${sub.monto_recargo.toFixed(2)}`}
              />
            )}

            <div className="flex justify-between items-baseline gap-2 -mx-3 mt-1 px-3 py-2 bg-champan-100 border-y border-champan-300">
              <span className="text-sm font-bold">Total cuenta {sub.numero_subcuenta}</span>
              <span className="font-serif font-bold text-2xl tabular-nums whitespace-nowrap">
                S/ {sub.total_neto.toFixed(2)}
              </span>
            </div>
            <p className="text-xs text-aurea-navy/70 text-right tabular-nums">
              Base S/ {sub.base_imponible.toFixed(2)} · IGV S/ {sub.igv.toFixed(2)}
            </p>

            {subcuentaSinImporte(sub) && (
              <p className="flex items-start gap-2 rounded-xl border border-estado-alerta-300 bg-estado-alerta-50 px-3 py-2 text-sm text-estado-alerta-800">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                Sin importe a pagar (mínimo S/ {MONTO_MINIMO_SUBCUENTA.toFixed(2)}). Vuelve al paso 1 y agrega un
                producto con precio, o quita la promoción.
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Modal QR de Billetera Digital para la Subcuenta */}
      {subcuentaModalQR && (
        <ModalQRBilletera
          isOpen={Boolean(subcuentaModalQR)}
          onClose={() => {
            setSubcuentaModalQR(null);
            setErrorNumeroOperacion(null);
          }}
          monto={subcuentaModalQR.total_neto}
          detalle={detalleBilletera ? { ...detalleBilletera, monto_exacto: subcuentaModalQR.total_neto } : undefined}
          onConfirmarPago={handleConfirmarPagoBilletera}
          errorExterno={errorNumeroOperacion}
        />
      )}
    </div>
  );
};
