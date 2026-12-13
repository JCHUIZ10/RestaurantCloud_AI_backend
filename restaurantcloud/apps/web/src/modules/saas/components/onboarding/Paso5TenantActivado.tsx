import React, { useState } from 'react';
import {
  Check,
  Eye,
  ArrowLeft,
  Download,
  Copy,
  Link2,
  MessageCircle,
  ExternalLink,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { AltaManualTenantResponseDTO, AltaManualTenantRequestDTO } from '@/types/saasTenants';
import { generarEnlaceWhatsApp } from '@/shared/utils';

interface Paso5TenantActivadoProps {
  resultado: AltaManualTenantResponseDTO;
  formData: AltaManualTenantRequestDTO;
  /** Nombre del plan según el catálogo de la API */
  nombrePlan: string | null;
  onVerExpediente: (empresaId: string) => void;
  onVolverBandeja: () => void;
}

export const Paso5TenantActivado: React.FC<Paso5TenantActivadoProps> = ({
  resultado,
  formData,
  nombrePlan,
  onVerExpediente,
  onVolverBandeja,
}) => {
  const [copiado, setCopiado] = useState(false);
  const [errorCopia, setErrorCopia] = useState(false);
  const nombrePlanTexto = nombrePlan ?? `Plan #${formData.plan_id}`;

  // Solo el enlace emitido por el backend es válido: nunca se construye uno en el cliente
  const urlActivacion = resultado.invitacion_url?.trim() || null;

  const handleCopiar = async () => {
    if (!urlActivacion) return;
    try {
      await navigator.clipboard.writeText(urlActivacion);
      setErrorCopia(false);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso de portapapeles (o contexto no seguro): el campo permite seleccionarlo a mano
      setCopiado(false);
      setErrorCopia(true);
    }
  };

  const handleCompartirWhatsapp = () => {
    if (!urlActivacion) return;
    const texto = `Hola ${formData.propietario_nombre}, se ha completado el alta de ${formData.razon_social} en ÁUREA. Activa tu cuenta personal y define tu contraseña segura aquí (enlace válido por 72 horas): ${urlActivacion}`;
    if (formData.propietario_telefono) {
      window.open(generarEnlaceWhatsApp(formData.propietario_telefono, texto), '_blank');
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`, '_blank');
    }
  };

  const handleAbrirActivacion = () => {
    if (!urlActivacion) return;
    window.open(urlActivacion, '_blank', 'noopener,noreferrer');
  };

  const handleDescargarConstancia = () => {
    const texto = `
================================================================================
ÁUREA — CONSTANCIA OFICIAL DE ACTIVACIÓN CORPORATIVA B2B
================================================================================
Fecha de Emisión: ${new Date().toLocaleString('es-PE')}
ID Empresa:       ${resultado.empresa_id}
Código Display:   ${resultado.codigo_display}
Razón Social:     ${formData.razon_social}
RUC:              ${formData.ruc}

--------------------------------------------------------------------------------
DATOS DEL PROPIETARIO TITULAR
--------------------------------------------------------------------------------
Nombre:           ${formData.propietario_nombre}
Correo:           ${formData.propietario_email}
Teléfono:         ${formData.propietario_telefono}
Activación:       Enlace entregado por el administrador (no se envió correo; vigencia 72 horas)

--------------------------------------------------------------------------------
ACCESO Y ACTIVACIÓN DIGITAL DE CUENTA
--------------------------------------------------------------------------------
URL de Activación:  ${urlActivacion ?? 'No disponible: solicitar regeneración de la invitación'}
Vigencia:           72 horas, un solo uso
Protocolo:          Sin contraseñas provisionales. El titular fija su propia clave.

--------------------------------------------------------------------------------
CONTRATO SAAS Y CONDICIONES
--------------------------------------------------------------------------------
Plan Contratado:  ${nombrePlanTexto} (${formData.ciclo_facturacion.toUpperCase()})
Vigencia:         ${formData.fecha_inicio} hasta ${formData.fecha_fin_periodo}

--------------------------------------------------------------------------------
DETALLE DEL PAGO VERIFICADO
--------------------------------------------------------------------------------
ID Pago:          ${resultado.pago_id}
Monto Liquidado:  S/ ${formData.monto_cobrado_pen.toFixed(2)} PEN
Medio de Pago:    ${formData.origen_pago.replace('_', ' ').toUpperCase()}
N° Operación:     ${formData.numero_operacion}
Fecha Abono:      ${formData.fecha_operacion}
Estado Contable:  EXITOSO (Conforme por tesorería)
Observaciones:    ${formData.nota_administrativa}

================================================================================
ÁUREA — Plataforma SaaS Multitenant Gastronómica
================================================================================
`;
    const blob = new Blob([texto], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Constancia_Alta_${formData.ruc}_${resultado.codigo_display}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const datos = [
    { etiqueta: 'Código', valor: resultado.codigo_display },
    { etiqueta: 'RUC', valor: formData.ruc },
    { etiqueta: 'Plan', valor: `${nombrePlanTexto} · ${formData.ciclo_facturacion}` },
    { etiqueta: 'Monto', valor: `S/ ${formData.monto_cobrado_pen.toLocaleString('es-PE', { minimumFractionDigits: 2 })}` },
    { etiqueta: 'Operación', valor: formData.numero_operacion },
    // AAAA-MM-DD se reordena sin pasar por Date, que restaría un día en Perú
    { etiqueta: 'Vigencia', valor: `hasta ${formData.fecha_fin_periodo.split('-').reverse().join('/')}` },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-aurea-champagne/70 bg-white shadow-sm">
      <div className="flex items-center gap-4 bg-marino px-4 sm:px-6 py-5 text-aurea-ivory">
        <span aria-hidden="true" className="grid size-12 sm:size-14 shrink-0 place-items-center rounded-full bg-estado-ok-500 text-white motion-safe:animate-pop">
          <Check className="w-7 h-7" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-aurea-copper">Empresa activada · pago registrado</p>
          <h2 className="font-serif text-xl sm:text-2xl break-words">{formData.razon_social}</h2>
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-6">
        <div className="rounded-2xl border-2 border-aurea-copper bg-champan-100/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-serif text-lg text-aurea-navy">
              <Link2 className="w-5 h-5 text-cobre-500" aria-hidden="true" />
              Falta entregar el enlace
            </h3>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-estado-alerta-100 px-2.5 py-0.5 text-xs font-semibold text-estado-alerta-800">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              72 h · un solo uso
            </span>
          </div>
          <p className="mt-1 text-sm text-aurea-navy/70 break-words">
            No se envía correo automático. Compártelo con {formData.propietario_nombre} ({formData.propietario_email}) para
            que cree su contraseña.
          </p>

          {!urlActivacion && (
            <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-estado-alerta-200 bg-estado-alerta-50 p-3 text-sm text-estado-alerta-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="block">Enlace de activación no disponible.</strong>
                La empresa quedó registrada, pero no se recibió el enlace del servidor. No compartas ningún otro enlace
                con el titular; solicita al equipo técnico que regenere la invitación.
              </span>
            </div>
          )}

          <label htmlFor="url-activacion-titular" className="sr-only">Enlace de activación</label>
          <input
            id="url-activacion-titular"
            type="text"
            readOnly
            value={urlActivacion ?? ''}
            placeholder="Enlace no disponible"
            onFocus={(e) => e.currentTarget.select()}
            className="mt-3 w-full min-h-11 rounded-xl border border-aurea-champagne bg-white px-3 font-mono text-xs text-aurea-navy focus:outline-none focus:ring-2 focus:ring-aurea-copper/50"
          />
          {errorCopia && (
            <p role="status" className="mt-1 text-xs font-semibold text-estado-alerta-800">
              No se pudo copiar automáticamente. Selecciona el enlace y cópialo con Ctrl+C.
            </p>
          )}

          <div className="mt-3 flex flex-col sm:flex-row gap-3">
            <Button
              className="sm:flex-1"
              disabled={!urlActivacion}
              leftIcon={copiado ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4 text-aurea-copper" aria-hidden="true" />}
              onClick={handleCopiar}
            >
              {copiado ? 'Copiado' : 'Copiar enlace'}
            </Button>
            <Button
              variant="outline"
              className="sm:flex-1"
              disabled={!urlActivacion}
              leftIcon={<MessageCircle className="w-4 h-4 text-estado-ok-800" aria-hidden="true" />}
              onClick={handleCompartirWhatsapp}
            >
              WhatsApp
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2"
            disabled={!urlActivacion}
            leftIcon={<ExternalLink className="w-4 h-4 text-cobre-500" aria-hidden="true" />}
            onClick={handleAbrirActivacion}
          >
            Abrir el enlace en otra pestaña
          </Button>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {datos.map(({ etiqueta, valor }) => (
            <div key={etiqueta} className="min-w-0">
              <dt className="text-xs text-aurea-navy/60">{etiqueta}</dt>
              <dd className="text-sm font-semibold text-aurea-navy break-words">{valor}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 border-t border-aurea-champagne/60 bg-aurea-ivory px-4 sm:px-6 py-4">
        <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} onClick={onVolverBandeja}>
          Bandeja
        </Button>
        <div className="flex flex-col sm:flex-row gap-3">
          <Button variant="outline" leftIcon={<Download className="w-4 h-4 text-cobre-500" aria-hidden="true" />} onClick={handleDescargarConstancia}>
            Constancia
          </Button>
          <Button variant="outline" leftIcon={<Eye className="w-4 h-4 text-cobre-500" aria-hidden="true" />} onClick={() => onVerExpediente(resultado.empresa_id)}>
            Ver expediente
          </Button>
        </div>
      </div>
    </div>
  );
};
