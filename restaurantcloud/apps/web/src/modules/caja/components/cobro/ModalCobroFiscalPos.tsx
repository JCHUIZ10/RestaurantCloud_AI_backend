import React, { useState, useEffect, useRef } from 'react';
import {
  Check,
  CircleCheck,
  Copy,
  ExternalLink,
  Lock,
  Mail,
  MessageCircle,
  Printer,
  Receipt,
  TriangleAlert,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  MesaCajaMonitorDTO,
  PrecuentaResponseDTO,
  SubcuentaComandaDTO,
  ProcesarCobroFiscalResponseDTO,
} from '@/types/caja';
import {
  extraerDigitosMovilPeru,
  formatearTelefonoPeru,
  generarEnlaceWhatsApp,
  esNumeroOperacionValido,
  normalizarNumeroOperacion,
  mensajeDeErrorApi,
} from '@/shared/utils';
import { cajaService } from '@/services/serviceAdapter';
import { DIVISOR_IGV } from '@/shared/constants/tributario';
import { useAuthStore } from '@/stores/authStore';
import { Button, Modal } from '@/components/ui';
import { cn, formatPEN } from '@/shared/utils';
import { nombreMesa } from '../monitor/estadosMesaCaja';
import { NOMBRE_COMPROBANTE, type CuentaFiscalItem } from './cuentaFiscal';
import { FilaEnvioComprobante } from './FilaEnvioComprobante';
import { LiquidacionPago } from './LiquidacionPago';
import { PanelPago } from './PanelPago';
import { DatosComprobante, TotalCobro } from './ResumenCobro';
import { urlSitio } from '@/shared/utils/rutaBase';

interface ModalCobroFiscalPosProps {
  isOpen: boolean;
  mesa: MesaCajaMonitorDTO | null;
  subcuenta?: SubcuentaComandaDTO | null;
  precuenta: PrecuentaResponseDTO | null;
  onClose: () => void;
  onComprobanteEmitido: (response: ProcesarCobroFiscalResponseDTO) => void;
}

export const ModalCobroFiscalPos: React.FC<ModalCobroFiscalPosProps> = ({
  isOpen,
  mesa,
  subcuenta,
  precuenta,
  onClose,
  onComprobanteEmitido,
}) => {
  const nombreSede = useAuthStore((s) => s.usuario?.local?.nombre) || 'nuestro restaurante';
  const [cuentas, setCuentas] = useState<CuentaFiscalItem[]>([]);
  const [indexCuentaActiva, setIndexCuentaActiva] = useState<number>(0);
  const [whatsappEnviado, setWhatsappEnviado] = useState<Record<string, boolean>>({});
  // Texto que el cajero escribe en "Monto recibido" (efectivo), por cuenta
  const [montoRecibidoTxt, setMontoRecibidoTxt] = useState<Record<string, string>>({});
  const [emailEnviado, setEmailEnviado] = useState<Record<string, boolean>>({});
  const [notificacionFeedback, setNotificacionFeedback] = useState<string | null>(null);
  // Solo los avisos de éxito se pintan en verde; cualquier otro mensaje es un error o advertencia
  const [avisoEsExito, setAvisoEsExito] = useState<boolean>(false);
  const mostrarAviso = (mensaje: string | null, exito = false) => {
    setAvisoEsExito(exito);
    setNotificacionFeedback(mensaje);
  };
  const [cobrando, setCobrando] = useState<boolean>(false);
  const [ultimoCobroResponse, setUltimoCobroResponse] = useState<ProcesarCobroFiscalResponseDTO | null>(null);

  // Estado para copia de URL
  const [copiadoUrl, setCopiadoUrl] = useState<boolean>(false);

  // Estados para edición y registro asistido de WhatsApp y Correo
  const [editandoWhatsappId, setEditandoWhatsappId] = useState<string | null>(null);
  const [inputWhatsappTemp, setInputWhatsappTemp] = useState<string>('');
  const [editandoEmailId, setEditandoEmailId] = useState<string | null>(null);
  const [inputEmailTemp, setInputEmailTemp] = useState<string>('');

  // Ref de protección: solo re-inicializar cuentas si cambia de mesa o se reabre el modal
  const mesaIdInicializadaRef = useRef<string | null>(null);

  // Inicializar o sincronizar cuentas al abrir el modal
  useEffect(() => {
    if (!isOpen || !mesa) {
      mesaIdInicializadaRef.current = null;
      setEditandoWhatsappId(null);
      setEditandoEmailId(null);
      setCobrando(false);
      setUltimoCobroResponse(null);
      return;
    }

    if (mesaIdInicializadaRef.current === mesa.id) {
      return;
    }

    mesaIdInicializadaRef.current = mesa.id;
    setWhatsappEnviado({});
    setEmailEnviado({});
    mostrarAviso(null);
    setEditandoWhatsappId(null);
    setEditandoEmailId(null);
    setCobrando(false);
    setUltimoCobroResponse(null);

    // Caso 1: La mesa tiene subcuentas de comanda dividida (CU-MOZO-09)
    if (precuenta?.subcuentas && precuenta.subcuentas.length > 0) {
      const items: CuentaFiscalItem[] = precuenta.subcuentas.map((s, idx) => {
        const isFactura =
          s.tipo_comprobante === 'factura' ||
          s.tipo_comprobante_sugerido?.toUpperCase() === 'FACTURA';
        const isNota =
          s.tipo_comprobante === 'nota_venta' ||
          s.tipo_comprobante_sugerido?.toUpperCase() === 'NOTA_VENTA';

        const tipoComp = isFactura ? 'factura' : isNota ? 'nota_venta' : 'boleta';
        const serie = precuenta.series_activas?.[tipoComp] || null;

        const totalNeto = s.total_neto;
        const base = Math.round((totalNeto / DIVISOR_IGV) * 100) / 100;
        const igv = Math.round((totalNeto - base) * 100) / 100;

        const titular = s.titular_referencia || (isFactura ? 'Razón Social' : 'Cliente General');
        const tipoDoc = isFactura ? 'RUC' : s.documento_identidad ? 'DNI' : 'SIN_DOC';
        const numDoc = s.documento_identidad || '';
        const medio = (s.medio_pago_tentativo as any) || 'efectivo';

        const clienteSubEnBd = Boolean(s.cliente_encontrado_en_bd);
        const telDefault = s.telefono_sugerido || (clienteSubEnBd ? precuenta?.telefono_cliente_sugerido || '' : '');
        const correoDefault = s.email_sugerido || (clienteSubEnBd ? precuenta?.email_cliente_sugerido || '' : '');
        const esCobrada = s.estado === 'cobrado' || (s as any).estado_pago === 'cobrado';

        return {
          id: s.id || `sub-${idx + 1}`,
          numero_subcuenta: s.numero_subcuenta || idx + 1,
          titular,
          tipo_documento: tipoDoc,
          numero_documento: numDoc,
          tipo_comprobante: tipoComp,
          serie_numero: esCobrada ? 'Comprobante Emitido' : serie ? `Pendiente (${serie})` : 'Pendiente',
          total_neto: totalNeto,
          base_imponible: base,
          igv,
          medio_pago: medio,
          numero_operacion: s.numero_operacion_tentativo || '',
          monto_recibido: totalNeto,
          vuelto: 0,
          token_digital: '',
          url_publica: '',
          telefono_whatsapp: telDefault,
          correo: correoDefault,
          pagado: esCobrada,
          cliente_encontrado_en_bd: clienteSubEnBd,
        };
      });

      setCuentas(items);

      if (subcuenta) {
        const foundIdx = items.findIndex((x) => x.id === subcuenta.id);
        if (foundIdx >= 0) {
          setIndexCuentaActiva(foundIdx);
        } else {
          const primerPendiente = items.findIndex((x) => !x.pagado);
          setIndexCuentaActiva(primerPendiente >= 0 ? primerPendiente : 0);
        }
      } else {
        const primerPendiente = items.findIndex((x) => !x.pagado);
        setIndexCuentaActiva(primerPendiente >= 0 ? primerPendiente : 0);
      }
    } else {
      // Caso 2: Mesa con cuenta consolidada única (Mesa completa)
      const totalNeto = precuenta?.total_cobro_tentativo || precuenta?.tributacion_sunat.total_neto || mesa.total_consumo || 0.0;
      const tipoComp = precuenta?.tipo_comprobante_sugerido || 'boleta';
      const isFactura = tipoComp === 'factura';
      const serie = precuenta?.series_activas?.[tipoComp as 'boleta' | 'factura' | 'nota_venta'] || null;

      const base = Math.round((totalNeto / DIVISOR_IGV) * 100) / 100;
      const igv = Math.round((totalNeto - base) * 100) / 100;

      const clienteEnBd = Boolean(precuenta?.cliente_encontrado_en_bd);
      const itemUnico: CuentaFiscalItem = {
        id: `cta-unica-${mesa.id}`,
        numero_subcuenta: 1,
        titular: precuenta?.nombre_cliente_sugerido || 'CONSUMIDOR FINAL',
        tipo_documento: isFactura ? 'RUC' : precuenta?.documento_cliente_sugerido ? 'DNI' : 'SIN_DOC',
        numero_documento: precuenta?.documento_cliente_sugerido || '',
        tipo_comprobante: tipoComp,
        serie_numero: serie ? `Pendiente (${serie})` : 'Pendiente',
        total_neto: totalNeto,
        base_imponible: base,
        igv,
        medio_pago: (precuenta?.metodo_pago_tentativo as CuentaFiscalItem['medio_pago']) || 'efectivo',
        numero_operacion: precuenta?.numero_operacion_tentativo || '',
        monto_recibido: totalNeto,
        vuelto: 0,
        token_digital: '',
        url_publica: '',
        telefono_whatsapp: clienteEnBd ? (precuenta?.telefono_cliente_sugerido || '') : '',
        correo: clienteEnBd ? (precuenta?.email_cliente_sugerido || '') : '',
        pagado: false,
        cliente_encontrado_en_bd: clienteEnBd,
      };

      setCuentas([itemUnico]);
      setIndexCuentaActiva(0);
    }
  }, [isOpen, mesa, subcuenta, precuenta]);

  if (!isOpen || !mesa) return null;

  const cuentaActiva = cuentas[indexCuentaActiva] || cuentas[0];
  if (!cuentaActiva) return null;

  const totalMesa = cuentas.reduce((acc, c) => acc + c.total_neto, 0);
  const numPagadas = cuentas.filter((c) => c.pagado).length;
  const todasPagadas = cuentas.length > 0 && numPagadas === cuentas.length;
  const entregaDigitalDisponible = cuentaActiva.pagado && Boolean(cuentaActiva.token_digital);
  const quedanPendientes = cuentas.filter((c) => !c.pagado).length;

  // El pago es al final: el cobro que cierra la cuenta exige todos los platos servidos o anulados
  // y cada subcuenta exige que sus propios platos estén servidos.
  const pendientesSubcuentaActiva =
    precuenta?.subcuentas?.find((s) => s.id === cuentaActiva.id)?.items_pendientes_servicio ?? 0;
  const cobroFinalBloqueado =
    !cuentaActiva.pagado &&
    (pendientesSubcuentaActiva > 0 ||
      (Boolean(precuenta?.cobro_final_bloqueado) && quedanPendientes <= 1));

  // Efectivo: el cajero registra con cuánto pagó el cliente y el vuelto se calcula en vivo
  const requiereMontoRecibido = cuentaActiva.medio_pago === 'efectivo' && !cuentaActiva.pagado;
  const recibidoInsuficiente =
    requiereMontoRecibido && cuentaActiva.monto_recibido + 0.005 < cuentaActiva.total_neto;

  // Yape/Plin: el cajero confirma (o corrige) el N° de operación antes de emitir el comprobante
  const requiereNumeroOperacion = cuentaActiva.medio_pago === 'billetera_digital' && !cuentaActiva.pagado;
  const numeroOperacionInvalido = requiereNumeroOperacion && !esNumeroOperacionValido(cuentaActiva.numero_operacion);

  const handleCambiarNumeroOperacion = (texto: string) => {
    setCuentas((prev) =>
      prev.map((c) => (c.id === cuentaActiva.id ? { ...c, numero_operacion: texto.toUpperCase() } : c))
    );
  };

  const handleCambiarMontoRecibido = (texto: string) => {
    const limpio = texto.replace(',', '.').replace(/[^0-9.]/g, '');
    const recibido = Math.round((parseFloat(limpio) || 0) * 100) / 100;
    setMontoRecibidoTxt((prev) => ({ ...prev, [cuentaActiva.id]: limpio }));
    setCuentas((prev) =>
      prev.map((c) =>
        c.id === cuentaActiva.id
          ? { ...c, monto_recibido: recibido, vuelto: Math.max(0, Math.round((recibido - c.total_neto) * 100) / 100) }
          : c
      )
    );
  };

  const handleMontoExacto = () => {
    setMontoRecibidoTxt((prev) => ({ ...prev, [cuentaActiva.id]: cuentaActiva.total_neto.toFixed(2) }));
    setCuentas((prev) =>
      prev.map((c) => (c.id === cuentaActiva.id ? { ...c, monto_recibido: c.total_neto, vuelto: 0 } : c))
    );
  };

  // Manejador para copiar URL del comprobante
  const handleCopiarUrl = async () => {
    if (!entregaDigitalDisponible || !cuentaActiva.url_publica) {
      mostrarAviso('El enlace del comprobante estará disponible al confirmar el pago.');
      return;
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(cuentaActiva.url_publica);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = cuentaActiva.url_publica;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopiadoUrl(true);
      setTimeout(() => setCopiadoUrl(false), 2000);
    } catch {
      setCopiadoUrl(true);
      setTimeout(() => setCopiadoUrl(false), 2000);
    }
  };

  // Manejadores para edición y registro de WhatsApp según estandar_telefono_whatsapp.md
  const handleIniciarEdicionWhatsapp = () => {
    const raw = cuentaActiva.telefono_whatsapp || '';
    const digits = extraerDigitosMovilPeru(raw);
    setInputWhatsappTemp(digits);
    setEditandoWhatsappId(cuentaActiva.id);
  };

  const handleGuardarWhatsapp = () => {
    const digits = extraerDigitosMovilPeru(inputWhatsappTemp);
    if (digits.length > 0 && digits.length !== 9) {
      mostrarAviso('El número celular en el Perú debe tener exactamente 9 dígitos.');
      return;
    }
    if (digits.length === 9 && !digits.startsWith('9')) {
      mostrarAviso('El número celular en el Perú debe comenzar con el dígito 9.');
      return;
    }
    const formatted = digits ? ('+51 ' + formatearTelefonoPeru(digits)) : '';
    setCuentas((prev) =>
      prev.map((c) =>
        c.id === cuentaActiva.id ? { ...c, telefono_whatsapp: formatted } : c
      )
    );
    setEditandoWhatsappId(null);
  };

  // Manejadores para edición y registro de Correo
  const handleIniciarEdicionEmail = () => {
    setInputEmailTemp(cuentaActiva.correo || '');
    setEditandoEmailId(cuentaActiva.id);
  };

  const handleGuardarEmail = () => {
    setCuentas((prev) =>
      prev.map((c) =>
        c.id === cuentaActiva.id ? { ...c, correo: inputEmailTemp.trim() } : c
      )
    );
    setEditandoEmailId(null);
  };

  // Enviar WhatsApp asistido con enlace canónico wa.me según estandar_telefono_whatsapp.md
  const handleEnviarWhatsApp = (cuentaId: string) => {
    if (!entregaDigitalDisponible || !cuentaActiva.url_publica) {
      mostrarAviso('El envío por WhatsApp se habilitará al confirmar el comprobante.');
      return;
    }

    const digits = extraerDigitosMovilPeru(cuentaActiva.telefono_whatsapp || '');
    if (!digits || digits.length !== 9) {
      mostrarAviso('Por favor registra un número celular válido de 9 dígitos para enviar.');
      return;
    }

    const mensaje = `Hola ${cuentaActiva.titular}, aquí tienes tu comprobante electrónico oficial de ${nombreSede}: ${cuentaActiva.url_publica}`;
    const urlWa = generarEnlaceWhatsApp(cuentaActiva.telefono_whatsapp, mensaje);
    window.open(urlWa, '_blank');

    setWhatsappEnviado((prev) => ({ ...prev, [cuentaId]: true }));
    mostrarAviso('Comprobante abierto para envío por WhatsApp.', true);
    setTimeout(() => mostrarAviso(null), 3500);
  };

  // Enviar Email asistido
  const handleEnviarEmail = (cuentaId: string) => {
    if (!entregaDigitalDisponible) {
      mostrarAviso('El envío por correo se habilitará al confirmar el comprobante.');
      return;
    }

    if (!cuentaActiva.correo) {
      mostrarAviso('Por favor registra un correo electrónico.');
      return;
    }

    setEmailEnviado((prev) => ({ ...prev, [cuentaId]: true }));
    mostrarAviso(`Comprobante programado para envío a ${cuentaActiva.correo}.`, true);
    setTimeout(() => mostrarAviso(null), 3500);
  };

  // Confirmar Pago de la Cuenta Activa
  const handleConfirmarPago = async () => {
    if (cuentaActiva.pagado) {
      let sigIdx = cuentas.findIndex((c, i) => i > indexCuentaActiva && !c.pagado);
      if (sigIdx === -1) {
        sigIdx = cuentas.findIndex((c) => !c.pagado);
      }
      if (sigIdx >= 0) {
        setIndexCuentaActiva(sigIdx);
      }
      return;
    }

    const pedidoEfectivoId = precuenta?.pedido_id || mesa.pedido_id;
    if (!pedidoEfectivoId) {
      mostrarAviso('No se identificó un pedido activo asociado a esta mesa.');
      return;
    }

    setCobrando(true);
    mostrarAviso(null);

    let res;
    try {
      res = await cajaService.emitirComprobanteFiscal({
        mesa_id: mesa.id,
        pedido_id: pedidoEfectivoId,
        subcuenta_id: (precuenta?.subcuentas?.length ?? 0) > 0 && !cuentaActiva.id.startsWith('sub-') ? cuentaActiva.id : undefined,
        tipo_comprobante: cuentaActiva.tipo_comprobante,
        cliente_nombre: cuentaActiva.titular,
        cliente_num_doc: cuentaActiva.numero_documento || undefined,
        metodo_pago_codigo: cuentaActiva.medio_pago,
        monto_recibido: cuentaActiva.monto_recibido,
        referencia_pago:
          cuentaActiva.medio_pago === 'billetera_digital'
            ? normalizarNumeroOperacion(cuentaActiva.numero_operacion)
            : undefined,
        telefono_envio: cuentaActiva.telefono_whatsapp ? cuentaActiva.telefono_whatsapp.trim() : undefined,
        email_envio: cuentaActiva.correo ? cuentaActiva.correo.trim() : undefined,
      });
    } catch (error: any) {
      setCobrando(false);
      mostrarAviso(mensajeDeErrorApi(error, 'No se pudo emitir el comprobante. Intenta nuevamente.'));
      return;
    }

    setCobrando(false);

    if (!res.exito || !res.datos) {
      mostrarAviso(res.errores?.[0]?.mensaje || 'No se pudo emitir el comprobante.');
      return;
    }

    const tokenDigital = res.datos.token_digital || '';
    const urlPublica = res.datos.url_publica_qr || (tokenDigital ? `${urlSitio()}/c/${tokenDigital}` : '');

    const cuentasActualizadas = cuentas.map((c, idx) => {
      if (idx === indexCuentaActiva || c.id === cuentaActiva.id) {
        return {
          ...c,
          pagado: true,
          serie_numero: res.datos?.serie_numero || c.serie_numero,
          token_digital: tokenDigital,
          url_publica: urlPublica,
        };
      }
      return c;
    });

    setCuentas(cuentasActualizadas);
    setUltimoCobroResponse(res.datos);

    mostrarAviso(`Comprobante ${res.datos.serie_numero} emitido exitosamente.`, true);
    setTimeout(() => mostrarAviso(null), 4000);
  };

  // Avanzar a la siguiente subcuenta pendiente sin cerrar el modal
  const handleAvanzarSiguienteSubcuenta = () => {
    let sigIdx = cuentas.findIndex((c, i) => i > indexCuentaActiva && !c.pagado);
    if (sigIdx === -1) {
      sigIdx = cuentas.findIndex((c) => !c.pagado);
    }
    if (sigIdx >= 0) {
      setIndexCuentaActiva(sigIdx);
      setEditandoWhatsappId(null);
      setEditandoEmailId(null);
      mostrarAviso(null);
    }
  };

  // Cerrar modal notificando al POS si hubo cobros parciales
  const handleCerrarModal = () => {
    if (ultimoCobroResponse) {
      onComprobanteEmitido({
        ...ultimoCobroResponse,
        mesa_liberada: todasPagadas || quedanPendientes === 0,
        subcuentas_pendientes: quedanPendientes,
      });
    }
    onClose();
  };

  // Finalizar cobro y cerrar modal
  const handleFinalizarCobro = () => {
    if (ultimoCobroResponse) {
      onComprobanteEmitido({
        ...ultimoCobroResponse,
        mesa_liberada: todasPagadas || quedanPendientes === 0,
        subcuentas_pendientes: quedanPendientes,
      });
    }
    onClose();
  };

  const cierraMesa = todasPagadas || quedanPendientes === 0;
  const comandaYMozo = [
    mesa.piso_nombre,
    precuenta?.numero_comanda ? `Comanda #${precuenta.numero_comanda}` : null,
    mesa.mozo_nombre || precuenta?.mozo_nombre ? `Mozo ${mesa.mozo_nombre || precuenta?.mozo_nombre}` : null,
    cuentas.length > 1 ? `Total mesa ${formatPEN(totalMesa)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const descripcion = cuentaActiva.pagado
    ? [
        nombreMesa(mesa.numero),
        `${NOMBRE_COMPROBANTE[cuentaActiva.tipo_comprobante]} ${cuentaActiva.serie_numero}`,
        cuentaActiva.titular,
      ].join(' · ')
    : comandaYMozo;

  const editarCuenta = (idx: number) => {
    setIndexCuentaActiva(idx);
    setEditandoWhatsappId(null);
    setEditandoEmailId(null);
  };

  const pie = (
    <>
      <Button variant="outline" onClick={handleCerrarModal} disabled={cobrando}>
        {cuentas.some((c) => c.pagado) ? 'Cerrar' : 'Cancelar'}
      </Button>
      {cuentaActiva.pagado ? (
        <Button
          size="lg"
          className="!bg-estado-ok-700 !text-white sm:flex-1"
          onClick={cierraMesa ? handleFinalizarCobro : handleAvanzarSiguienteSubcuenta}
          leftIcon={<Check className="w-4 h-4" aria-hidden="true" />}
        >
          {cierraMesa ? `Finalizar y liberar ${nombreMesa(mesa.numero)}` : 'Cobrar la siguiente cuenta'}
        </Button>
      ) : (
        <Button
          size="lg"
          className="sm:flex-1"
          loading={cobrando}
          disabled={recibidoInsuficiente || numeroOperacionInvalido || cobroFinalBloqueado}
          onClick={handleConfirmarPago}
          leftIcon={
            cobroFinalBloqueado ? (
              <Lock className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Check className="w-4 h-4" aria-hidden="true" />
            )
          }
        >
          {cobrando
            ? 'Emitiendo comprobante...'
            : cobroFinalBloqueado
              ? 'Cobro bloqueado'
              : cuentas.length > 1
                ? `Confirmar cuenta ${cuentaActiva.numero_subcuenta} · ${formatPEN(cuentaActiva.total_neto)}`
                : `Confirmar pago · ${formatPEN(cuentaActiva.total_neto)}`}
        </Button>
      )}
    </>
  );

  const barra =
    notificacionFeedback || cuentas.length > 1 ? (
      <>
        {notificacionFeedback && (
          <p
            role="status"
            className={cn(
              'px-4 sm:px-6 py-2 text-sm font-semibold flex items-center gap-2',
              avisoEsExito ? 'bg-estado-ok-100 text-estado-ok-800' : 'bg-estado-error-100 text-estado-error-800'
            )}
          >
            {avisoEsExito ? (
              <CircleCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <TriangleAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            {notificacionFeedback}
          </p>
        )}
        {cuentas.length > 1 && (
          <div className="px-4 sm:px-6 py-3 bg-champan-100 space-y-2">
            <p className="text-xs font-bold">
              {numPagadas} de {cuentas.length} cuentas pagadas
            </p>
            <div className="flex gap-2 overflow-x-auto">
              {cuentas.map((c, idx) => {
                const activa = indexCuentaActiva === idx;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => editarCuenta(idx)}
                    className={cn(
                      'min-h-12 flex-1 shrink-0 flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left',
                      activa
                        ? 'bg-aurea-navy border-aurea-navy text-aurea-ivory'
                        : c.pagado
                          ? 'bg-estado-ok-50 border-estado-ok-200 text-estado-ok-800'
                          : 'bg-white border-aurea-champagne'
                    )}
                  >
                    {c.pagado ? (
                      <CircleCheck className="w-5 h-5 shrink-0" aria-label="Pagada" />
                    ) : (
                      <span
                        className={cn(
                          'w-6 h-6 rounded-full grid place-items-center shrink-0 text-xs font-bold',
                          activa ? 'bg-white/15' : 'bg-cobre-100 text-cobre-800'
                        )}
                      >
                        {c.numero_subcuenta}
                      </span>
                    )}
                    <span>
                      <span className="block text-xs whitespace-nowrap">{c.titular}</span>
                      <span className="block text-sm font-bold tabular-nums">{formatPEN(c.total_neto)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </>
    ) : undefined;

  return (
    <Modal
      abierto={isOpen}
      onCerrar={handleCerrarModal}
      cerrable={!cobrando}
      tamano="lg"
      icono={cuentaActiva.pagado ? CircleCheck : Receipt}
      etiqueta={todasPagadas ? 'Mesa liberada' : cuentaActiva.pagado ? 'Comprobante emitido' : 'Lista para cobro'}
      titulo={cuentaActiva.pagado ? 'Cobro confirmado' : `Cobrar ${nombreMesa(mesa.numero)}`}
      descripcion={descripcion}
      barra={barra}
      pie={pie}
    >
      {cuentaActiva.pagado ? (
        <div className="space-y-3">
          <div className={cn('grid gap-3', entregaDigitalDisponible && 'sm:grid-cols-[1fr_auto]')}>
            <LiquidacionPago cuenta={cuentaActiva} />
            {entregaDigitalDisponible && cuentaActiva.url_publica && (
              <div className="rounded-2xl border border-aurea-champagne p-3 flex flex-col items-center justify-center">
                <QRCodeSVG value={cuentaActiva.url_publica} size={128} bgColor="#ffffff" fgColor="#0B2340" level="M" />
                <p className="text-xs text-aurea-navy/70 mt-2">Escanear comprobante</p>
              </div>
            )}
          </div>

          {cuentaActiva.cliente_encontrado_en_bd && (
            <>
              <FilaEnvioComprobante
                canal="WhatsApp"
                icono={MessageCircle}
                tono="bg-estado-ok-100 text-estado-ok-700"
                valor={cuentaActiva.telefono_whatsapp}
                editando={editandoWhatsappId === cuentaActiva.id}
                enviado={Boolean(whatsappEnviado[cuentaActiva.id])}
                puedeEnviar={entregaDigitalDisponible && Boolean(cuentaActiva.telefono_whatsapp)}
                onEditar={handleIniciarEdicionWhatsapp}
                onGuardar={handleGuardarWhatsapp}
                onCancelar={() => setEditandoWhatsappId(null)}
                onEnviar={() => handleEnviarWhatsApp(cuentaActiva.id)}
                campo={
                  <label className="flex items-center gap-2 rounded-xl border border-aurea-champagne px-3 min-h-11 focus-within:ring-2 focus-within:ring-aurea-copper/40">
                    <span className="text-sm font-semibold">+51</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      aria-label="Número de WhatsApp"
                      placeholder="987 654 321"
                      autoFocus
                      value={formatearTelefonoPeru(inputWhatsappTemp)}
                      onChange={(e) => setInputWhatsappTemp(extraerDigitosMovilPeru(e.target.value))}
                      className="w-full min-w-0 bg-transparent text-sm font-semibold focus:outline-none"
                    />
                  </label>
                }
              />
              <FilaEnvioComprobante
                canal="Correo"
                icono={Mail}
                tono="bg-estado-info-100 text-estado-info-700"
                valor={cuentaActiva.correo}
                editando={editandoEmailId === cuentaActiva.id}
                enviado={Boolean(emailEnviado[cuentaActiva.id])}
                puedeEnviar={entregaDigitalDisponible && Boolean(cuentaActiva.correo)}
                onEditar={handleIniciarEdicionEmail}
                onGuardar={handleGuardarEmail}
                onCancelar={() => setEditandoEmailId(null)}
                onEnviar={() => handleEnviarEmail(cuentaActiva.id)}
                campo={
                  <input
                    type="email"
                    aria-label="Correo del cliente"
                    placeholder="cliente@ejemplo.pe"
                    autoFocus
                    value={inputEmailTemp}
                    onChange={(e) => setInputEmailTemp(e.target.value)}
                    className="w-full min-h-11 rounded-xl border border-aurea-champagne px-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-aurea-copper/40"
                  />
                }
              />
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {entregaDigitalDisponible && cuentaActiva.url_publica && (
              <a
                href={cuentaActiva.url_publica}
                target="_blank"
                rel="noreferrer"
                className="min-h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-aurea-copper/50 bg-white text-sm font-semibold hover:bg-aurea-champagne/25"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                Ver PDF
              </a>
            )}
            <Button
              variant="outline"
              onClick={() => window.print()}
              leftIcon={<Printer className="w-4 h-4" aria-hidden="true" />}
            >
              Imprimir ticket
            </Button>
            {entregaDigitalDisponible && cuentaActiva.url_publica && (
              <Button
                variant="outline"
                onClick={handleCopiarUrl}
                leftIcon={
                  copiadoUrl ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )
                }
              >
                {copiadoUrl ? 'Copiado' : 'Copiar enlace'}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {cobroFinalBloqueado && (
            <p role="alert" className="rounded-xl bg-estado-error-100 text-estado-error-800 p-3 text-sm flex gap-2">
              <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              {precuenta?.alerta_cocina ||
                'Faltan platos por servir. El cobro se habilita cuando estén servidos o anulados.'}
            </p>
          )}
          {/* En móvil el pago va justo tras el total; desde md ocupa la columna derecha */}
          <div className="grid md:grid-cols-2 md:grid-rows-[auto_1fr] gap-x-4 gap-y-3">
            <TotalCobro cuenta={cuentaActiva} />
            <div className="md:col-start-2 md:row-start-1 md:row-span-2">
              <PanelPago
                cuenta={cuentaActiva}
                montoTexto={montoRecibidoTxt[cuentaActiva.id] ?? cuentaActiva.monto_recibido.toFixed(2)}
                recibidoInsuficiente={recibidoInsuficiente}
                numeroOperacionInvalido={numeroOperacionInvalido}
                onCambiarMonto={handleCambiarMontoRecibido}
                onMontoExacto={handleMontoExacto}
                onCambiarNumeroOperacion={handleCambiarNumeroOperacion}
              />
            </div>
            <DatosComprobante cuenta={cuentaActiva} />
          </div>
        </div>
      )}
    </Modal>
  );
};
