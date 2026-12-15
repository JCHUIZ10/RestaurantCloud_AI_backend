import React, { useEffect, useState } from 'react';
import { AlertTriangle, Ban, ExternalLink, FileMinus2, Mail, Phone } from 'lucide-react';
import { Button, Drawer, EstadoError, Skeleton } from '@/components/ui';
import { cn, formatPEN } from '@/shared/utils';
import { cajaService } from '@/services/serviceAdapter';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';
import type { ComprobanteDetalleDTO, ComprobanteHistorialItemDTO } from '@/types/caja';
import { EstadoFiscalBadge, MedioPagoChip } from './ComprobanteBadges';
import { etiquetaTipo, montoMostrado } from './comprobanteFormato';
import { AvisoFranja, CLASE_BOTON_CONTORNO, CLASE_CAMPO, CLASE_TARJETA, TituloSeccion } from './ElementosAnulacion';

interface DrawerDetalleComprobanteProps {
  /** Fila seleccionada del listado; null mantiene el panel cerrado */
  comprobante: ComprobanteHistorialItemDTO | null;
  onCerrar: () => void;
  onVerDocumento: (token?: string | null) => void;
  onAnular: (comprobante: ComprobanteHistorialItemDTO) => void;
  /** Se invoca tras guardar el contacto, para refrescar el listado */
  onContactoActualizado: () => void;
}

const Seccion: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <section className="flex flex-col gap-2">
    <TituloSeccion>{titulo}</TituloSeccion>
    {children}
  </section>
);

const Fila: React.FC<{ etiqueta: string; valor: React.ReactNode; tono?: string }> = ({ etiqueta, valor, tono }) => (
  <div className="flex items-baseline justify-between gap-3 text-sm">
    <dt className="text-aurea-navy/80">{etiqueta}</dt>
    <dd className={cn('tabular-nums text-right text-aurea-navy', tono)}>{valor}</dd>
  </div>
);

interface ContactoFormProps {
  detalle: ComprobanteDetalleDTO;
  onGuardado: (telefono: string, email: string) => void;
}

const ContactoForm: React.FC<ContactoFormProps> = ({ detalle, onGuardado }) => {
  const [telefono, setTelefono] = useState(detalle.telefono_envio ?? '');
  const [email, setEmail] = useState(detalle.email_envio ?? '');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const sinCambios = telefono === (detalle.telefono_envio ?? '') && email === (detalle.email_envio ?? '');

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      const res = await cajaService.actualizarContactoComprobante(detalle.id, {
        telefono_envio: telefono.trim(),
        email_envio: email.trim(),
      });
      if (res.exito) {
        setMensaje({ tipo: 'ok', texto: 'Contacto actualizado.' });
        onGuardado(telefono.trim(), email.trim());
      } else {
        setMensaje({ tipo: 'error', texto: res.errores?.[0]?.mensaje || 'No se pudo guardar el contacto.' });
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDeErrorApi(err, 'No se pudo guardar el contacto.') });
    } finally {
      setGuardando(false);
    }
  };

  const claseInput = cn(CLASE_CAMPO, 'min-h-tactil pl-9 pr-3');

  return (
    <form onSubmit={guardar} className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">Teléfono o WhatsApp</span>
        <Phone className="w-4 h-4 text-aurea-navy/60 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="tel"
          inputMode="tel"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          placeholder="Teléfono o WhatsApp"
          maxLength={20}
          className={claseInput}
        />
      </label>
      <label className="relative block">
        <span className="sr-only">Correo electrónico</span>
        <Mail className="w-4 h-4 text-aurea-navy/60 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Correo electrónico"
          maxLength={100}
          className={claseInput}
        />
      </label>

      <div className="flex items-center justify-between gap-3">
        <span
          role="status"
          className={cn('text-sm', mensaje?.tipo === 'error' ? 'text-estado-error-700' : 'text-estado-ok-700')}
        >
          {mensaje?.texto}
        </span>
        <Button type="submit" disabled={sinCambios} loading={guardando}>
          {guardando ? 'Guardando…' : 'Guardar contacto'}
        </Button>
      </div>
    </form>
  );
};

interface ContenidoProps {
  fila: ComprobanteHistorialItemDTO;
  onVerDocumento: (token?: string | null) => void;
  onContactoActualizado: () => void;
}

/** Contenido del panel; se monta de nuevo por comprobante (key), así el detalle nunca queda desfasado. */
const Contenido: React.FC<ContenidoProps> = ({ fila, onVerDocumento, onContactoActualizado }) => {
  const [detalle, setDetalle] = useState<ComprobanteDetalleDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;

    cajaService
      .getDetalleComprobante(fila.id)
      .then((res) => {
        if (!vigente) return;
        if (res.exito && res.datos) {
          setDetalle(res.datos);
          setError(null);
        } else {
          setError(res.errores?.[0]?.mensaje || 'No se pudo cargar el detalle del comprobante.');
        }
      })
      .catch((err) => {
        if (vigente) setError(mensajeDeErrorApi(err, 'No se pudo cargar el detalle del comprobante.'));
      });

    return () => {
      vigente = false;
    };
  }, [fila.id, intento]);

  const esNotaCredito = fila.tipo_comprobante === 'nota_credito';
  const esAnulado = fila.estado === 'anulado';
  const d = detalle;

  if (error) {
    return (
      <EstadoError
        titulo="No se pudo cargar el detalle"
        mensaje={error}
        onReintentar={() => {
          setError(null);
          setIntento((n) => n + 1);
        }}
      />
    );
  }

  if (!d) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Cargando detalle">
        <Skeleton className="h-32" />
        <Skeleton className="h-24" />
        <Skeleton className="h-44" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Referencia fiscal: qué anuló a este comprobante o qué anula esta nota de crédito */}
      {d.nota_credito && esAnulado && (
        <AvisoFranja tono="error" icono={Ban}>
          <div className="flex flex-col gap-1.5">
            <p className="font-semibold text-estado-error-700">Anulado por la nota de crédito {d.nota_credito.serie_numero}</p>
            {d.nota_credito.motivo_texto && <p>Motivo: {d.nota_credito.motivo_texto}</p>}
            {d.nota_credito.sustento_motivo && <p className="italic">“{d.nota_credito.sustento_motivo}”</p>}
            <Button
              variant="outline"
              onClick={() => onVerDocumento(d.nota_credito?.token)}
              leftIcon={<ExternalLink className="w-4 h-4" aria-hidden="true" />}
              className="self-start border-2 border-estado-error-400 text-estado-error-700 hover:border-estado-error-600"
            >
              Ver nota de crédito
            </Button>
          </div>
        </AvisoFranja>
      )}

      {d.documento_afectado && esNotaCredito && (
        <AvisoFranja tono="alerta" icono={FileMinus2}>
          <div className="flex flex-col gap-1.5">
            <p className="font-semibold text-estado-alerta-800">
              Anula {etiquetaTipo(d.documento_afectado.tipo_comprobante).toLowerCase()} {d.documento_afectado.serie_numero}
            </p>
            {d.documento_afectado.motivo_texto && <p>Motivo: {d.documento_afectado.motivo_texto}</p>}
            {d.documento_afectado.sustento_motivo && <p className="italic">“{d.documento_afectado.sustento_motivo}”</p>}
            <Button
              variant="outline"
              onClick={() => onVerDocumento(d.documento_afectado?.token)}
              leftIcon={<ExternalLink className="w-4 h-4" aria-hidden="true" />}
              className={cn('self-start', CLASE_BOTON_CONTORNO)}
            >
              Ver comprobante original
            </Button>
          </div>
        </AvisoFranja>
      )}

      <Seccion titulo={esNotaCredito ? 'Monto acreditado' : 'Cobro'}>
        <div className={cn(CLASE_TARJETA, 'p-4')}>
          <dl className="flex flex-col gap-1.5">
            <Fila etiqueta="Subtotal consumo" valor={formatPEN(montoMostrado(d.desglose.subtotal_consumo))} />
            {Math.abs(d.desglose.descuento) > 0 && (
              <Fila
                etiqueta={d.desglose.promocion_nombre ? `Descuento (${d.desglose.promocion_nombre})` : 'Descuento'}
                valor={`- ${formatPEN(montoMostrado(d.desglose.descuento))}`}
                tono="text-estado-error-700"
              />
            )}
            {Math.abs(d.desglose.monto_recargo) > 0 && (
              <Fila
                etiqueta={`Recargo${d.desglose.porcentaje_recargo > 0 ? ` (${d.desglose.porcentaje_recargo}%)` : ''}`}
                valor={formatPEN(montoMostrado(d.desglose.monto_recargo))}
              />
            )}
            <Fila etiqueta="Operación gravada" valor={formatPEN(montoMostrado(d.desglose.base_imponible))} />
            <Fila etiqueta="IGV (18%)" valor={formatPEN(montoMostrado(d.desglose.igv))} />
          </dl>
          <div className="mt-3 pt-3 border-t border-cobre-200 flex items-end justify-between gap-3">
            <span className="text-sm font-semibold">{esNotaCredito ? 'Total acreditado' : 'Total'}</span>
            <span className="font-serif font-bold text-3xl tabular-nums leading-none">
              {formatPEN(montoMostrado(d.desglose.total))}
            </span>
          </div>
        </div>
      </Seccion>

      <Seccion titulo={esNotaCredito ? 'Medio de pago original' : 'Pago'}>
        <div className={cn(CLASE_TARJETA, 'p-4 flex flex-col gap-2')}>
          <MedioPagoChip medio={d.medio_pago} nombre={d.metodo_pago_nombre} numeroOperacion={d.numero_operacion} />
          {!esNotaCredito && d.medio_pago === 'efectivo' && d.desglose.monto_recibido != null && (
            <dl className="flex flex-col gap-1.5 pt-1">
              <Fila etiqueta="Monto recibido" valor={formatPEN(d.desglose.monto_recibido)} />
              <Fila etiqueta="Vuelto" valor={formatPEN(d.desglose.vuelto ?? 0)} />
            </dl>
          )}
        </div>
      </Seccion>

      <Seccion titulo="Cliente y entrega">
        <div className={cn(CLASE_TARJETA, 'p-4 flex flex-col gap-3')}>
          <div className="text-sm">
            <p className="font-semibold">{d.cliente_nombre}</p>
            <p className="text-aurea-navy/80 tabular-nums">
              {d.cliente_documento ? `Documento ${d.cliente_documento}` : 'Consumidor final'}
            </p>
            <p className="text-aurea-navy/80">
              Mesa {d.mesa_numero}
              {d.subcuenta_numero ? ` · Subcuenta #${d.subcuenta_numero}` : ''} · Comanda #{d.comanda_numero}
            </p>
          </div>
          <ContactoForm
            detalle={d}
            onGuardado={(telefono, email) => {
              setDetalle({ ...d, telefono_envio: telefono, email_envio: email });
              onContactoActualizado();
            }}
          />
        </div>
      </Seccion>

      <Seccion titulo="Consumo">
        <ul className={cn(CLASE_TARJETA, 'divide-y divide-cobre-200')}>
          {d.items.map((item, indice) => (
            <li key={`${item.descripcion}-${indice}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <span className="rounded-md bg-champan-100 border border-cobre-300 px-2 py-0.5 font-semibold tabular-nums">
                {item.cantidad}×
              </span>
              <span className="mr-auto min-w-0">{item.descripcion}</span>
              <span className="tabular-nums shrink-0">{formatPEN(item.subtotal)}</span>
            </li>
          ))}
        </ul>
      </Seccion>

      <p className="text-sm text-aurea-navy/80 tabular-nums">
        Emitido el {new Date(d.fecha_emision).toLocaleDateString('es-PE')} a las {d.hora} · Ticket impreso:{' '}
        {d.impreso ? 'sí' : 'no'}
      </p>
    </div>
  );
};

export const DrawerDetalleComprobante: React.FC<DrawerDetalleComprobanteProps> = ({
  comprobante,
  onCerrar,
  onVerDocumento,
  onAnular,
  onContactoActualizado,
}) => {
  const esNotaCredito = comprobante?.tipo_comprobante === 'nota_credito';
  const esAnulado = comprobante?.estado === 'anulado';

  const pie = comprobante ? (
    <>
      {!esAnulado && !esNotaCredito && (
        <Button
          variant="outline"
          onClick={() => onAnular(comprobante)}
          leftIcon={<AlertTriangle className="w-4 h-4" aria-hidden="true" />}
          className="border-2 border-estado-error-400 text-estado-error-700 hover:border-estado-error-600 hover:bg-estado-error-50"
        >
          Anular con nota de crédito
        </Button>
      )}
      <Button
        onClick={() => onVerDocumento(comprobante.token_digital)}
        leftIcon={<ExternalLink className="w-4 h-4" aria-hidden="true" />}
      >
        {esNotaCredito ? 'Ver nota de crédito' : `Ver ${etiquetaTipo(comprobante.tipo_comprobante).toLowerCase()}`}
      </Button>
    </>
  ) : undefined;

  return (
    <Drawer
      abierto={comprobante !== null}
      onCerrar={onCerrar}
      ancho="lg"
      contraste
      titulo={
        <span className={cn('tabular-nums', esAnulado && 'line-through text-aurea-navy/60')}>
          {comprobante?.serie_numero}
        </span>
      }
      descripcion={
        comprobante && (
          <span className="flex flex-wrap items-center gap-2">
            <span>{etiquetaTipo(comprobante.tipo_comprobante)}</span>
            <EstadoFiscalBadge comprobante={comprobante} />
          </span>
        )
      }
      pie={pie}
    >
      {comprobante && (
        <Contenido
          key={comprobante.id}
          fila={comprobante}
          onVerDocumento={onVerDocumento}
          onContactoActualizado={onContactoActualizado}
        />
      )}
    </Drawer>
  );
};
