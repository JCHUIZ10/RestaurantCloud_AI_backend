import React, { useState } from 'react';
import { Bell, CheckCircle2, Clock, ExternalLink, Info, Lock, LogOut } from 'lucide-react';
import { CajaTurnoDTO } from '@/types/caja';
import { formatPEN, generarEnlaceWhatsApp } from '@/shared/utils';
import { Button, EstadoBadge, Modal } from '@/components/ui';

interface ModalBloqueoTurnoPrevioProps {
  isOpen: boolean;
  turnoActivo: CajaTurnoDTO | null;
  /** Devuelve true si el aviso quedó registrado */
  onNotificarAdmin: () => Promise<boolean>;
  contactoAdministracion?: { nombre: string; telefono: string } | null;
  onCerrarSesion: () => void;
}

/** Tiempo transcurrido desde la apertura; vacío si la fecha no es válida. */
const tiempoAbierto = (fechaApertura: string): string => {
  const minutos = Math.floor((Date.now() - new Date(fechaApertura).getTime()) / 60000);
  if (Number.isNaN(minutos) || minutos < 0) return '';
  if (minutos < 60) return `Abierto hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 48) return `Abierto hace ${horas} h`;
  return `Abierto hace ${Math.floor(horas / 24)} días`;
};

const Dato: React.FC<{ rotulo: string; valor: string }> = ({ rotulo, valor }) => (
  <div className="rounded-xl border border-aurea-champagne/70 p-3">
    <p className="text-xs text-aurea-navy/70">{rotulo}</p>
    <p className="font-serif font-bold text-xl tabular-nums">{valor}</p>
  </div>
);

export const ModalBloqueoTurnoPrevio: React.FC<ModalBloqueoTurnoPrevioProps> = ({
  isOpen,
  turnoActivo,
  onNotificarAdmin,
  contactoAdministracion = null,
  onCerrarSesion,
}) => {
  const [notificado, setNotificado] = useState<boolean>(false);
  const [isNotificando, setIsNotificando] = useState<boolean>(false);

  if (!turnoActivo) return null;

  const handleNotificar = async () => {
    setIsNotificando(true);
    const registrado = await onNotificarAdmin();
    setIsNotificando(false);
    if (registrado) {
      setNotificado(true);
    }
  };

  const numeroTurno = `#${String(turnoActivo.correlativo).padStart(3, '0')}`;
  const antiguedad = tiempoAbierto(turnoActivo.fecha_apertura);
  const saldoEsperado = turnoActivo.efectivo_actual ?? turnoActivo.monto_esperado;

  // El enlace de WhatsApp solo existe si la sede (o su propietario) tiene un celular registrado
  const whatsappUrl = contactoAdministracion
    ? generarEnlaceWhatsApp(
        contactoAdministracion.telefono,
        `Hola ${contactoAdministracion.nombre}, en la terminal de caja el Turno ${numeroTurno} de ${turnoActivo.cajero_nombre} quedó pendiente de cierre. Por favor ciérralo desde Flujo de caja para habilitar la apertura de turno.`
      )
    : '';

  return (
    <Modal
      abierto={isOpen}
      // No se puede descartar: la caja sigue bloqueada hasta que se cierre el turno anterior
      onCerrar={() => undefined}
      cerrable={false}
      icono={Lock}
      tono="error"
      etiqueta={`Turno ${numeroTurno}`}
      titulo="Turno pendiente de cierre"
      descripcion="No puedes abrir caja todavía"
      pie={
        <>
          <Button variant="outline" onClick={onCerrarSesion} leftIcon={<LogOut className="w-4 h-4" aria-hidden="true" />}>
            Cerrar sesión
          </Button>
          <Button
            onClick={handleNotificar}
            loading={isNotificando}
            disabled={notificado}
            leftIcon={<Bell className="w-4 h-4" aria-hidden="true" />}
          >
            {notificado ? 'Aviso enviado' : 'Avisar a la administración'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm">
          El turno de <strong>{turnoActivo.cajero_nombre}</strong> sigue abierto. Solo la administración puede cerrarlo.
        </p>
        {antiguedad && (
          <EstadoBadge tono="alerta" icono={Clock}>
            {antiguedad}
          </EstadoBadge>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Dato rotulo="Fondo inicial" valor={formatPEN(turnoActivo.monto_apertura)} />
          {turnoActivo.monto_ventas !== undefined && (
            <Dato
              rotulo={turnoActivo.total_ventas !== undefined ? `Ventas (${turnoActivo.total_ventas})` : 'Ventas'}
              valor={formatPEN(turnoActivo.monto_ventas)}
            />
          )}
          {saldoEsperado != null && <Dato rotulo="Saldo esperado" valor={formatPEN(saldoEsperado)} />}
        </div>

        {notificado ? (
          <div role="status" className="rounded-xl bg-estado-ok-50 border border-estado-ok-200 p-3 space-y-2 text-sm text-estado-ok-800">
            <p className="flex gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                <strong>{contactoAdministracion?.nombre ?? 'La administración de la sede'}</strong> recibió el aviso y
                resolverá el cierre del turno.
              </span>
            </p>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-tactil items-center gap-2 rounded-xl border border-estado-ok-300 bg-white px-4 font-semibold"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                Avisar por WhatsApp
              </a>
            )}
          </div>
        ) : (
          <p className="rounded-xl bg-champan-100 p-3 text-sm flex gap-2">
            <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            Avisa a la administración. Cuando cierre el turno podrás abrir el tuyo.
          </p>
        )}
      </div>
    </Modal>
  );
};
