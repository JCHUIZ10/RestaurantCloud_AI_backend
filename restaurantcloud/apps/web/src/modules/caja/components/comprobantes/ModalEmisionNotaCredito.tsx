import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Banknote,
  CheckCircle2,
  Copy,
  FileMinus2,
  FileText,
  Flame,
  Leaf,
  Mail,
  Minus,
  PackageCheck,
  Pencil,
  Plus,
  QrCode,
  Send,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button, EstadoBadge, EstadoError, Modal, Skeleton } from '@/components/ui';
import {
  PrepararAnulacionResponseDTO,
  EmitirNotaCreditoResponseDTO,
  MotivoNotaCreditoSUNAT,
  ComprobanteItemAnulacionDTO,
} from '@/types/caja';
import { cajaService } from '@/services/serviceAdapter';
import { useAuthStore } from '@/stores/authStore';
import {
  cn,
  extraerDigitosMovilPeru,
  formatearTelefonoPeru,
  formatPEN,
  generarEnlaceWhatsApp,
} from '@/shared/utils';
import { ICONOS_MEDIO_PAGO, NOMBRES_MEDIO_DEFECTO, etiquetaTipo, montoMostrado } from './comprobanteFormato';
import {
  AvisoFranja,
  CLASE_BOTON_CONTORNO,
  CLASE_CAMPO,
  CLASE_TARJETA,
  TituloSeccion,
} from './ElementosAnulacion';
import { urlSitio } from '@/shared/utils/rutaBase';

interface ModalEmisionNotaCreditoProps {
  isOpen: boolean;
  comprobanteId: string | null;
  onClose: () => void;
  onNotaCreditoEmitida: (nc: EmitirNotaCreditoResponseDTO) => void;
}

/** El código SUNAT se sigue enviando tal cual; en pantalla solo se muestra el motivo en lenguaje claro. */
const MOTIVOS_SUNAT: { codigo: MotivoNotaCreditoSUNAT; titulo: string; descripcion: string }[] = [
  {
    codigo: '01',
    titulo: 'Anulación de la operación',
    descripcion: 'Cambio de comprobante o anulación total de la venta.',
  },
  {
    codigo: '02',
    titulo: 'Error en el RUC o documento',
    descripcion: 'Datos equivocados del titular o de la razón social.',
  },
  {
    codigo: '06',
    titulo: 'Devolución total del consumo',
    descripcion: 'El cliente se retira o no está conforme.',
  },
];

const CLASE_BOTON_OK = 'bg-estado-ok-600 text-white hover:bg-estado-ok-700';
const CLASE_BOTON_OK_ENVIADO =
  'border-2 border-estado-ok-400 bg-estado-ok-50 text-estado-ok-800 hover:bg-estado-ok-50 hover:border-estado-ok-400 disabled:opacity-100';

const Fila: React.FC<{ etiqueta: string; valor: React.ReactNode; tono?: string; pequena?: boolean }> = ({
  etiqueta,
  valor,
  tono,
  pequena,
}) => (
  <div className={cn('flex items-baseline justify-between gap-3', pequena ? 'text-xs' : 'text-sm')}>
    <dt className="text-aurea-navy/80">{etiqueta}</dt>
    <dd className={cn('tabular-nums text-right text-aurea-navy', tono)}>{valor}</dd>
  </div>
);

const Celda: React.FC<{ etiqueta: string; children: React.ReactNode }> = ({ etiqueta, children }) => (
  <div>
    <dt className="text-xs text-aurea-navy/80">{etiqueta}</dt>
    <dd className="text-sm font-semibold mt-0.5">{children}</dd>
  </div>
);

export const ModalEmisionNotaCredito: React.FC<ModalEmisionNotaCreditoProps> = ({
  isOpen,
  comprobanteId,
  onClose,
  onNotaCreditoEmitida,
}) => {
  const nombreSede = useAuthStore((s) => s.usuario?.local?.nombre) || 'nuestro restaurante';
  // Fases: formulario de emisión → nota de crédito emitida
  const [paso, setPaso] = useState<'formulario' | 'emitido'>('formulario');
  const [loading, setLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Datos de preparación
  const [preparacion, setPreparacion] = useState<PrepararAnulacionResponseDTO | null>(null);

  // Parámetros del formulario
  const [motivo, setMotivo] = useState<MotivoNotaCreditoSUNAT>('01');
  const [sustento, setSustento] = useState<string>('');
  const [devolucionMetodo, setDevolucionMetodo] = useState<'efectivo' | 'extorno_tarjeta' | 'transferencia'>('efectivo');

  // Resultado de la emisión
  const [itemsAReingresar, setItemsAReingresar] = useState<string[]>([]);
  const [ncEmitida, setNcEmitida] = useState<EmitirNotaCreditoResponseDTO | null>(null);
  const [copiadoUrl, setCopiadoUrl] = useState<boolean>(false);

  // Datos de contacto para la entrega asistida
  const [telefonoEnvio, setTelefonoEnvio] = useState<string>('');
  const [emailEnvio, setEmailEnvio] = useState<string>('');
  const [editandoTelefono, setEditandoTelefono] = useState<boolean>(false);
  const [editandoEmail, setEditandoEmail] = useState<boolean>(false);
  const [tempTelefono, setTempTelefono] = useState<string>('');
  const [tempEmail, setTempEmail] = useState<string>('');
  const [enviandoWhatsApp, setEnviandoWhatsApp] = useState<boolean>(false);
  const [enviadoWhatsApp, setEnviadoWhatsApp] = useState<boolean>(false);
  const [enviandoEmail, setEnviandoEmail] = useState<boolean>(false);
  const [enviadoEmail, setEnviadoEmail] = useState<boolean>(false);

  // Cargar datos del comprobante para anular
  const cargarPreparacion = useCallback(async (id: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await cajaService.prepararAnulacionComprobante(id);
      if (res.exito && res.datos) {
        setPreparacion(res.datos);
        setTelefonoEnvio(res.datos.telefono_envio || '');
        setEmailEnvio(res.datos.email_envio || '');
        setDevolucionMetodo(
          res.datos.devolucion_metodo_sugerido ??
            (res.datos.medio_pago_codigo === 'efectivo' ? 'efectivo' : 'extorno_tarjeta')
        );
        setSustento('');
        const itemsList: ComprobanteItemAnulacionDTO[] = res.datos.items || [];
        const elegibles = itemsList
          .filter((it: ComprobanteItemAnulacionDTO) => it.es_sellado_elegible)
          .map((it: ComprobanteItemAnulacionDTO) => it.id);
        setItemsAReingresar(elegibles);
      } else {
        const msg = res.errores?.[0]?.mensaje || 'No se pudo cargar la información del comprobante.';
        setErrorMsg(msg);
      }
    } catch {
      setErrorMsg('Revisa la conexión del dispositivo e inténtalo de nuevo. No se ha anulado nada.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && comprobanteId) {
      setPaso('formulario');
      setNcEmitida(null);
      setCopiadoUrl(false);
      setEnviadoWhatsApp(false);
      setEnviadoEmail(false);
      cargarPreparacion(comprobanteId);
    }
  }, [isOpen, comprobanteId, cargarPreparacion]);

  // Atajo F9 para emitir; Esc lo gestiona el modal base
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'F9' && paso === 'formulario' && !isSubmitting && sustento.trim().length >= 5) {
        e.preventDefault();
        handleConfirmarEmision();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Confirmar y emitir la nota de crédito
  const handleConfirmarEmision = async () => {
    if (!comprobanteId || !preparacion) return;
    if (sustento.trim().length < 5) {
      setErrorMsg('El sustento debe tener al menos 5 caracteres.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await cajaService.emitirNotaCredito(comprobanteId, {
        motivo_codigo_sunat: motivo,
        sustento_motivo: sustento.trim(),
        devolucion_metodo: devolucionMetodo,
        telefono_envio: telefonoEnvio.trim() || undefined,
        email_envio: emailEnvio.trim() || undefined,
        items_reingresar_stock: itemsAReingresar.length > 0 ? itemsAReingresar : undefined,
      });

      if (res.exito && res.datos) {
        setNcEmitida(res.datos);
        setPaso('emitido');
        onNotaCreditoEmitida(res.datos);
      } else {
        const msg = res.errores?.[0]?.mensaje || 'No se pudo emitir la nota de crédito.';
        setErrorMsg(msg);
      }
    } catch {
      setErrorMsg('No se pudo completar la emisión. Revisa la conexión del dispositivo e inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Enlace público de la nota de crédito
  const urlPublicaNC = ncEmitida?.token_digital
    ? `${urlSitio()}/c/${ncEmitida.token_digital}`
    : ncEmitida?.url_publica_qr || '';

  // El envío asistido solo aplica si el cliente está registrado (boletas menores sin cliente no lo tienen)
  const clienteEncontradoEnBd = Boolean(
    preparacion?.cliente_encontrado_en_bd ||
    (preparacion?.cliente_numero_doc && preparacion.cliente_numero_doc.trim() !== '')
  );

  const handleCopiarUrl = () => {
    if (!urlPublicaNC) return;
    navigator.clipboard.writeText(urlPublicaNC);
    setCopiadoUrl(true);
    setTimeout(() => setCopiadoUrl(false), 2500);
  };

  const handleIniciarEdicionTelefono = () => {
    setTempTelefono(extraerDigitosMovilPeru(telefonoEnvio));
    setEditandoTelefono(true);
  };

  // Guardar teléfono con el estándar de Perú
  const handleGuardarTelefono = async () => {
    if (!ncEmitida) return;
    const digits = extraerDigitosMovilPeru(tempTelefono);
    if (!digits || digits.length !== 9) {
      setErrorMsg('Registra un número celular válido de 9 dígitos.');
      return;
    }
    const nuevoTel = `+51 ${formatearTelefonoPeru(digits)}`;
    await cajaService.actualizarContactoComprobante(ncEmitida.nota_credito_id, {
      telefono_envio: nuevoTel,
    });
    setTelefonoEnvio(nuevoTel);
    setEditandoTelefono(false);
    setErrorMsg(null);
  };

  const handleGuardarEmail = async () => {
    if (!ncEmitida) return;
    const nuevoEmail = tempEmail.trim();
    await cajaService.actualizarContactoComprobante(ncEmitida.nota_credito_id, {
      email_envio: nuevoEmail,
    });
    setEmailEnvio(nuevoEmail);
    setEditandoEmail(false);
  };

  // Envío por WhatsApp con el enlace oficial wa.me
  const handleEnviarWhatsApp = async () => {
    if (!ncEmitida) return;
    const digits = extraerDigitosMovilPeru(telefonoEnvio);
    if (!digits || digits.length !== 9) {
      setErrorMsg('Registra un número celular válido de 9 dígitos para enviar por WhatsApp.');
      return;
    }
    setEnviandoWhatsApp(true);
    try {
      const mensaje = `Hola ${preparacion?.cliente_nombre || 'Estimado(a)'}, aquí tienes tu Nota de Crédito oficial de ${nombreSede}: ${urlPublicaNC}`;
      const urlWa = generarEnlaceWhatsApp(telefonoEnvio, mensaje);
      window.open(urlWa, '_blank');
      setEnviadoWhatsApp(true);
    } finally {
      setEnviandoWhatsApp(false);
    }
  };

  // Envío por correo
  const handleEnviarEmail = async () => {
    if (!ncEmitida) return;
    setEnviandoEmail(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      setEnviadoEmail(true);
    } finally {
      setEnviandoEmail(false);
    }
  };

  if (!isOpen) return null;

  const emitido = paso === 'emitido' && ncEmitida;
  const puedeEmitir = !isSubmitting && !loading && preparacion !== null && sustento.trim().length >= 5;
  const MedioIcono = preparacion ? (ICONOS_MEDIO_PAGO[preparacion.medio_pago_codigo] ?? Banknote) : Banknote;
  const medioNombre = preparacion ? NOMBRES_MEDIO_DEFECTO[preparacion.medio_pago_codigo] : '';
  const motivoEmitido = ncEmitida ? MOTIVOS_SUNAT.find((m) => m.codigo === ncEmitida.motivo_codigo_sunat) : undefined;

  /* ---------------------------------------------------------------------- */
  /* Pie                                                                     */
  /* ---------------------------------------------------------------------- */
  const pie = emitido ? (
    <>
      <p className="mr-auto hidden sm:flex items-center gap-1.5 text-sm text-aurea-navy/80">
        <ShieldCheck className="w-4 h-4 text-estado-ok-600 shrink-0" aria-hidden="true" />
        Administración ya recibió el aviso de esta anulación.
      </p>
      <Button onClick={onClose} leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}>
        Volver al historial
      </Button>
    </>
  ) : errorMsg && !preparacion && !loading ? (
    <Button variant="outline" onClick={onClose} className={CLASE_BOTON_CONTORNO}>
      Cerrar
    </Button>
  ) : (
    <>
      <p className="mr-auto hidden sm:block text-sm text-aurea-navy/80">Atajos: F9 para emitir · Esc para cerrar</p>
      <Button variant="outline" onClick={onClose} disabled={isSubmitting} className={CLASE_BOTON_CONTORNO}>
        Cancelar
      </Button>
      <Button
        variant="danger"
        onClick={handleConfirmarEmision}
        disabled={!puedeEmitir}
        loading={isSubmitting}
        leftIcon={isSubmitting ? undefined : <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
      >
        {isSubmitting ? 'Emitiendo…' : `Emitir nota de crédito ${preparacion?.serie_nota_credito_sugerida ?? ''}`.trim()}
      </Button>
    </>
  );

  /* ---------------------------------------------------------------------- */
  /* Cuerpo: formulario                                                      */
  /* ---------------------------------------------------------------------- */
  const cuerpoFormulario = loading ? (
    <div aria-busy="true" aria-label="Cargando datos del comprobante" className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-5">
      <Skeleton className="h-72" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
        <Skeleton className="h-24" />
      </div>
    </div>
  ) : errorMsg && !preparacion ? (
    <EstadoError
      titulo="No se pudo cargar el comprobante"
      mensaje={errorMsg}
      onReintentar={comprobanteId ? () => cargarPreparacion(comprobanteId) : undefined}
    />
  ) : preparacion ? (
    <div className="flex flex-col gap-5">
      <AvisoFranja tono="alerta" icono={AlertTriangle}>
        <p>
          <strong>Esta acción no se puede deshacer.</strong> El comprobante quedará anulado y se emitirá una nota de crédito.
        </p>
      </AvisoFranja>

      {errorMsg && (
        <AvisoFranja tono="error" icono={AlertCircle} rol="alert">
          <p>
            <strong>No se pudo emitir la nota de crédito.</strong> {errorMsg}
          </p>
        </AvisoFranja>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-5 items-start">
        {/* Comprobante que se anula */}
        <section className={CLASE_TARJETA}>
          <div className="px-4 pt-4 pb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-cobre-600" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Comprobante a anular</h3>
          </div>
          <dl className="px-4 pb-3 flex flex-col gap-2">
            <Fila
              etiqueta="Comprobante"
              valor={`${etiquetaTipo(preparacion.tipo_comprobante_original)} ${preparacion.serie_numero_original}`}
              tono="font-semibold"
            />
            <Fila
              etiqueta="Cliente"
              valor={
                <>
                  {preparacion.cliente_nombre}
                  <span className="block text-xs text-aurea-navy/80">
                    {preparacion.cliente_numero_doc ? `Documento ${preparacion.cliente_numero_doc}` : 'Consumidor final'}
                  </span>
                </>
              }
            />
            <Fila
              etiqueta="Mesa"
              valor={`Mesa ${preparacion.mesa_numero}${preparacion.subcuenta_numero ? ` (Subcuenta #${preparacion.subcuenta_numero})` : ''} · Comanda #${preparacion.comanda_numero}`}
            />
            <Fila
              etiqueta="Medio de pago"
              valor={
                <span className="inline-flex items-center gap-1.5">
                  <MedioIcono className="w-4 h-4 text-cobre-600" aria-hidden="true" />
                  {medioNombre}
                </span>
              }
            />
          </dl>
          <dl className="mx-4 py-3 border-t border-cobre-200 flex flex-col gap-1">
            <Fila pequena etiqueta="Base imponible" valor={formatPEN(preparacion.base_imponible)} />
            <Fila pequena etiqueta="IGV (18 %)" valor={formatPEN(preparacion.igv)} />
          </dl>
          <div className="mx-4 pb-4 pt-3 border-t border-cobre-200 flex items-end justify-between gap-3">
            <span className="text-sm font-semibold">Total a devolver</span>
            <span className="font-serif font-bold text-3xl text-estado-error-700 tabular-nums leading-none">
              {formatPEN(preparacion.total_original)}
            </span>
          </div>
          <div className="px-4 py-3 border-t border-cobre-200 bg-aurea-ivory rounded-b-xl flex items-center justify-between text-sm">
            <span className="text-aurea-navy/80">Se emitirá la serie</span>
            <span className="font-semibold tabular-nums">{preparacion.serie_nota_credito_sugerida}</span>
          </div>
        </section>

        {/* Motivo, sustento y devolución */}
        <div className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2">
              <TituloSeccion>Motivo de la anulación</TituloSeccion>
            </legend>
            {MOTIVOS_SUNAT.map((m) => {
              const seleccionado = motivo === m.codigo;
              return (
                <label
                  key={m.codigo}
                  className={cn(
                    'rounded-xl border p-3 min-h-14 flex items-start gap-3 cursor-pointer transition-colors',
                    seleccionado
                      ? 'border-aurea-navy bg-cobre-50 ring-1 ring-aurea-navy'
                      : 'border-cobre-500 bg-white hover:bg-cobre-50'
                  )}
                >
                  <input
                    type="radio"
                    name="motivo_anulacion"
                    value={m.codigo}
                    checked={seleccionado}
                    onChange={() => setMotivo(m.codigo)}
                    className="mt-0.5 w-5 h-5 shrink-0 accent-aurea-navy"
                  />
                  <span>
                    <span className="block text-sm font-semibold">{m.titulo}</span>
                    <span className="block text-sm text-aurea-navy/80">{m.descripcion}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          <div>
            <label htmlFor="sustento-anulacion" className="text-sm font-semibold">
              Sustento <span className="text-estado-error-700">*</span>
            </label>
            <textarea
              id="sustento-anulacion"
              rows={3}
              value={sustento}
              onChange={(e) => setSustento(e.target.value)}
              placeholder="Ej. El cliente pide cambiar a factura con RUC de empresa"
              aria-describedby="sustento-ayuda"
              className={cn(CLASE_CAMPO, 'mt-1 px-3 py-2.5 min-h-20')}
            />
            <p id="sustento-ayuda" className="flex justify-between gap-3 text-sm text-aurea-navy/80 mt-1">
              <span>Mínimo 5 caracteres. Queda registrado para auditoría.</span>
              <span className={cn('tabular-nums', sustento.trim().length >= 5 && 'text-estado-ok-700 font-semibold')}>
                {sustento.length}/255
              </span>
            </p>
          </div>

          {preparacion.medio_pago_codigo === 'efectivo' ? (
            <section className={cn(CLASE_TARJETA, 'p-3.5 flex items-start gap-3')}>
              <span
                className="w-10 h-10 rounded-xl bg-estado-alerta-100 text-estado-alerta-800 border border-estado-alerta-400 grid place-items-center shrink-0"
                aria-hidden="true"
              >
                <Banknote className="w-5 h-5" />
              </span>
              <div className="mr-auto">
                <p className="text-sm font-semibold">Se devolverá efectivo de la gaveta</p>
                <p className="text-sm text-aurea-navy/80 tabular-nums">
                  Efectivo en caja: {formatPEN(preparacion.efectivo_gaveta_actual)} →{' '}
                  <strong className="text-aurea-navy">{formatPEN(preparacion.efectivo_gaveta_proyectado)}</strong>
                </p>
              </div>
              <span className="font-semibold text-estado-error-700 tabular-nums whitespace-nowrap">-{formatPEN(preparacion.total_original)}</span>
            </section>
          ) : (
            <section className={cn(CLASE_TARJETA, 'p-3.5 flex items-start gap-3')}>
              <span
                className="w-10 h-10 rounded-xl bg-champan-100 text-aurea-navy border border-cobre-300 grid place-items-center shrink-0"
                aria-hidden="true"
              >
                <MedioIcono className="w-5 h-5" />
              </span>
              <div>
                <p className="text-sm font-semibold">El efectivo de la gaveta no cambia</p>
                <p className="text-sm text-aurea-navy/80">
                  El pago original fue con <strong>{medioNombre}</strong>. La anulación extorna la venta sin afectar el
                  efectivo físico.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Bebidas selladas que regresan al inventario */}
      {preparacion.items && preparacion.items.length > 0 && (
        <section className={CLASE_TARJETA}>
          <div className="px-4 pt-4 pb-2 flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-cobre-600" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Devolver bebidas al inventario</h3>
            <span className="ml-auto text-sm text-aurea-navy/80 tabular-nums">
              {itemsAReingresar.length} seleccionado{itemsAReingresar.length === 1 ? '' : 's'}
            </span>
          </div>
          <p className="px-4 pb-3 text-sm text-aurea-navy/80">
            Marca las bebidas selladas que regresan intactas. Los platos preparados en cocina se registran como merma.
          </p>
          <ul className="border-t border-cobre-200 divide-y divide-cobre-200">
            {preparacion.items.map((item: ComprobanteItemAnulacionDTO) => {
              const estaSeleccionado = itemsAReingresar.includes(item.id);
              const detalle = (
                <span className="mr-auto min-w-0">
                  <span className="block text-sm font-semibold">
                    {item.cantidad}× {item.nombre}
                  </span>
                  <span className="block text-xs text-aurea-navy/80 tabular-nums">
                    {formatPEN(item.precio_unitario)} c/u · {formatPEN(item.subtotal)}
                  </span>
                </span>
              );

              if (!item.es_sellado_elegible) {
                return (
                  <li key={item.id} className="px-3.5 py-2.5 min-h-14 flex items-center gap-3 bg-aurea-ivory">
                    <span className="w-6 h-6 grid place-items-center text-aurea-navy/50 shrink-0" aria-hidden="true">
                      <Minus className="w-4 h-4" />
                    </span>
                    {detalle}
                    {item.requiere_preparacion ? (
                      <EstadoBadge tono="alerta" icono={Flame}>
                        Merma de cocina
                      </EstadoBadge>
                    ) : (
                      <EstadoBadge tono="info">Sin stock descontado</EstadoBadge>
                    )}
                  </li>
                );
              }

              return (
                <li key={item.id}>
                  <label className="px-3.5 py-2.5 min-h-14 flex items-center gap-3 cursor-pointer hover:bg-aurea-ivory">
                    <input
                      type="checkbox"
                      checked={estaSeleccionado}
                      onChange={() => {
                        setItemsAReingresar((prev) =>
                          prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
                        );
                      }}
                      className="w-6 h-6 shrink-0 accent-estado-ok-600"
                    />
                    {detalle}
                    {estaSeleccionado ? (
                      <EstadoBadge tono="ok" icono={PackageCheck}>
                        Vuelve al inventario
                      </EstadoBadge>
                    ) : (
                      <EstadoBadge tono="info">No vuelve al inventario</EstadoBadge>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  ) : null;

  /* ---------------------------------------------------------------------- */
  /* Cuerpo: nota de crédito emitida                                         */
  /* ---------------------------------------------------------------------- */
  const cuerpoEmitido = ncEmitida ? (
    <div className="flex flex-col gap-5">
      {errorMsg && (
        <AvisoFranja tono="error" icono={AlertCircle} rol="alert">
          <p>{errorMsg}</p>
        </AvisoFranja>
      )}

      {/* Resumen */}
      <section className={CLASE_TARJETA}>
        <dl className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
          <Celda etiqueta="Comprobante anulado">
            {ncEmitida.documento_modificado}
            <span className="block mt-1">
              <EstadoBadge tono="error" icono={Ban}>
                Anulado
              </EstadoBadge>
            </span>
          </Celda>
          <Celda etiqueta="Motivo">{motivoEmitido?.titulo ?? ncEmitida.motivo_codigo_sunat}</Celda>
          <Celda etiqueta="Importe devuelto">
            <span className="text-estado-error-700 tabular-nums">-{formatPEN(montoMostrado(ncEmitida.importe_rectificado))}</span>
          </Celda>
          <Celda etiqueta="Efectivo en caja">
            <span className="tabular-nums">{formatPEN(ncEmitida.efectivo_gaveta_nuevo)}</span>
          </Celda>
        </dl>
        <p className="px-4 pb-4 text-sm">
          <span className="text-aurea-navy/80">Sustento: </span>
          {ncEmitida.sustento_motivo}
        </p>
      </section>

      {/* Constancia digital: QR y enlace */}
      <section className={cn(CLASE_TARJETA, 'p-4 flex flex-col sm:flex-row items-center sm:items-center text-center sm:text-left gap-4')}>
        {urlPublicaNC ? (
          <div className="w-28 h-28 rounded-xl bg-white border-2 border-cobre-300 grid place-items-center p-2 shrink-0">
            <QRCodeSVG value={urlPublicaNC} size={96} level="M" includeMargin={false} />
          </div>
        ) : (
          <div className="w-28 h-28 rounded-xl bg-champan-100 border-2 border-cobre-300 flex flex-col items-center justify-center p-2 text-center shrink-0">
            <QrCode className="w-14 h-14 text-aurea-navy" aria-hidden="true" />
            <span className="text-xs font-semibold mt-1">Sin enlace</span>
          </div>
        )}

        <div className="flex-1 min-w-0 w-full">
          <h3 className="text-sm font-semibold">Constancia digital para el cliente</h3>
          <p className="text-sm text-aurea-navy/80 mt-0.5">
            El cliente escanea el código para ver o descargar la nota de crédito.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleCopiarUrl}
              leftIcon={
                copiadoUrl ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )
              }
              className={cn('shrink-0', copiadoUrl ? CLASE_BOTON_OK : CLASE_BOTON_CONTORNO)}
              title="Copiar enlace al portapapeles"
            >
              {copiadoUrl ? '¡Copiado!' : 'Copiar'}
            </Button>
            <span className="flex-1 min-w-0 truncate select-all text-left rounded-xl bg-aurea-ivory border border-cobre-500 px-3 min-h-tactil flex items-center text-sm tabular-nums">
              {urlPublicaNC}
            </span>
          </div>
        </div>
      </section>

      {/* Envío asistido: solo si el cliente está registrado */}
      {clienteEncontradoEnBd && (
        <section className={CLASE_TARJETA}>
          <div className="px-4 pt-4 pb-3 flex items-center gap-2">
            <Send className="w-4 h-4 text-cobre-600" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Enviar al cliente</h3>
            <span className="ml-auto">
              <EstadoBadge tono="ok" icono={UserCheck}>
                Cliente registrado
              </EstadoBadge>
            </span>
          </div>

          <div className="px-4 pb-4 flex flex-col gap-2">
            {/* WhatsApp */}
            <div className="rounded-xl border border-cobre-300 bg-white p-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="mr-auto flex items-center gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-xl bg-estado-ok-100 text-estado-ok-800 border border-estado-ok-400 grid place-items-center shrink-0"
                  aria-hidden="true"
                >
                  <Smartphone className="w-5 h-5" />
                </span>

                {editandoTelefono ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-aurea-navy/80 shrink-0">WhatsApp</span>
                    <div className="flex items-center rounded-xl border border-cobre-500 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-aurea-navy/40">
                      <span className="px-3 min-h-tactil inline-flex items-center bg-champan-100 border-r border-cobre-300 text-sm font-semibold tabular-nums select-none">
                        +51
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        aria-label="Número de WhatsApp (9 dígitos)"
                        value={formatearTelefonoPeru(tempTelefono)}
                        onChange={(e) => setTempTelefono(extraerDigitosMovilPeru(e.target.value))}
                        placeholder="987 654 321"
                        className="w-36 px-3 min-h-tactil bg-transparent text-sm tabular-nums font-semibold focus:outline-none"
                        autoFocus
                      />
                    </div>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <p className="text-xs text-aurea-navy/80">WhatsApp</p>
                    {telefonoEnvio ? (
                      <p className="text-sm font-semibold tabular-nums">
                        {telefonoEnvio.startsWith('+51') ? telefonoEnvio : `+51 ${formatearTelefonoPeru(telefonoEnvio)}`}
                      </p>
                    ) : (
                      <p className="text-sm text-aurea-navy/70 italic">Sin número registrado</p>
                    )}
                  </div>
                )}
              </div>

              {editandoTelefono ? (
                <div className="flex items-center gap-2">
                  <Button className={CLASE_BOTON_OK} onClick={handleGuardarTelefono}>
                    Guardar
                  </Button>
                  <Button variant="outline" className={CLASE_BOTON_CONTORNO} onClick={() => setEditandoTelefono(false)}>
                    Cancelar
                  </Button>
                </div>
              ) : telefonoEnvio ? (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <Button
                    variant="ghost"
                    onClick={handleIniciarEdicionTelefono}
                    leftIcon={<Pencil className="w-4 h-4" aria-hidden="true" />}
                  >
                    Modificar
                  </Button>
                  <Button
                    variant={enviadoWhatsApp ? 'outline' : 'primary'}
                    disabled={enviandoWhatsApp || enviadoWhatsApp}
                    onClick={handleEnviarWhatsApp}
                    leftIcon={
                      enviadoWhatsApp ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Send className="w-4 h-4" aria-hidden="true" />
                      )
                    }
                    className={enviadoWhatsApp ? CLASE_BOTON_OK_ENVIADO : CLASE_BOTON_OK}
                  >
                    {enviadoWhatsApp ? 'Enviado' : enviandoWhatsApp ? 'Abriendo…' : 'Enviar por WhatsApp'}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className={CLASE_BOTON_CONTORNO}
                  onClick={handleIniciarEdicionTelefono}
                  leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                >
                  Añadir número
                </Button>
              )}
            </div>

            {/* Correo electrónico */}
            <div className="rounded-xl border border-cobre-300 bg-white p-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="mr-auto flex items-center gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-xl bg-champan-100 text-aurea-navy border border-cobre-300 grid place-items-center shrink-0"
                  aria-hidden="true"
                >
                  <Mail className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-aurea-navy/80">Correo electrónico</p>
                  {editandoEmail ? (
                    <input
                      type="email"
                      aria-label="Correo electrónico del cliente"
                      value={tempEmail}
                      onChange={(e) => setTempEmail(e.target.value)}
                      placeholder="cliente@ejemplo.com"
                      className={cn(CLASE_CAMPO, 'mt-1 px-3 min-h-tactil sm:w-64')}
                      autoFocus
                    />
                  ) : emailEnvio ? (
                    <p className="text-sm font-semibold break-all">{emailEnvio}</p>
                  ) : (
                    <p className="text-sm text-aurea-navy/70 italic">Sin correo registrado</p>
                  )}
                </div>
              </div>

              {editandoEmail ? (
                <div className="flex items-center gap-2">
                  <Button className={CLASE_BOTON_OK} onClick={handleGuardarEmail}>
                    Guardar
                  </Button>
                  <Button variant="outline" className={CLASE_BOTON_CONTORNO} onClick={() => setEditandoEmail(false)}>
                    Cancelar
                  </Button>
                </div>
              ) : emailEnvio ? (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setTempEmail(emailEnvio);
                      setEditandoEmail(true);
                    }}
                    leftIcon={<Pencil className="w-4 h-4" aria-hidden="true" />}
                  >
                    Modificar
                  </Button>
                  <Button
                    variant={enviadoEmail ? 'outline' : 'primary'}
                    disabled={enviandoEmail || enviadoEmail}
                    onClick={handleEnviarEmail}
                    leftIcon={
                      enviadoEmail ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Send className="w-4 h-4" aria-hidden="true" />
                      )
                    }
                    className={enviadoEmail ? CLASE_BOTON_OK_ENVIADO : undefined}
                  >
                    {enviadoEmail ? 'Enviado' : enviandoEmail ? 'Enviando…' : 'Enviar correo'}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className={CLASE_BOTON_CONTORNO}
                  onClick={() => {
                    setTempEmail('');
                    setEditandoEmail(true);
                  }}
                  leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                >
                  Añadir correo
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Documento y política de cero papel */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          className={CLASE_BOTON_CONTORNO}
          onClick={() => window.open(urlPublicaNC, '_blank')}
          leftIcon={<FileText className="w-4 h-4" aria-hidden="true" />}
        >
          Ver PDF de la nota de crédito
        </Button>
        <p className="text-sm text-aurea-navy/80 flex items-center gap-1.5">
          <Leaf className="w-4 h-4 text-estado-ok-600 shrink-0" aria-hidden="true" />
          Esta sede no imprime tickets: la constancia se entrega en digital.
        </p>
      </div>
    </div>
  ) : null;

  const tituloEmitido = ncEmitida ? `Nota de crédito ${ncEmitida.serie_numero} emitida` : '';

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!isSubmitting}
      tamano="xl"
      contraste
      icono={emitido ? CheckCircle2 : FileMinus2}
      tono={emitido ? 'ok' : 'alerta'}
      etiqueta="Anulación de comprobante"
      titulo={emitido ? tituloEmitido : 'Emitir nota de crédito'}
      descripcion={
        emitido
          ? `Anuló ${ncEmitida.documento_modificado} y el cobro quedó revertido.`
          : preparacion
            ? `Anula ${etiquetaTipo(preparacion.tipo_comprobante_original).toLowerCase()} ${preparacion.serie_numero_original} y revierte el cobro.`
            : undefined
      }
      pie={pie}
    >
      {emitido ? cuerpoEmitido : cuerpoFormulario}
    </Modal>
  );
};
