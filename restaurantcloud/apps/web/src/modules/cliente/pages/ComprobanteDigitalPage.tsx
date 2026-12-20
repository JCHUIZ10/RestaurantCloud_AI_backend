import React, { useState, useEffect } from 'react';
import { usePollingSeguro } from '@/shared/hooks/usePollingSeguro';
import { useParams, useNavigate } from 'react-router-dom';
import { getComprobantePorToken } from '../services/mockComprobanteService';
import { apiGet } from '@/services/api/client';
import { IS_REAL_API } from '@/services/serviceAdapter';
import { ComprobanteTicketMobile } from '../components/ComprobanteTicketMobile';
import { ComprobanteFacturaA4 } from '../components/ComprobanteFacturaA4';
import { ComprobanteSidebarDesktop } from '../components/ComprobanteSidebarDesktop';
import { ComprobanteAnuladoBanner } from '../components/ComprobanteAnuladoBanner';
import { ComprobanteNotaCreditoBanner } from '../components/ComprobanteNotaCreditoBanner';
import { ComprobanteZeroDeadEnd } from '../components/ComprobanteZeroDeadEnd';
import { DemoComprobantesWidget } from '../components/DemoComprobantesWidget';
import type { ComprobantePublicoDTO } from '@/types/comprobante';
import { SoloDemo } from '@/components/ui/SoloDemo';
import { Skeleton } from '@/components/ui';
import { ROUTES } from '@/router/routes.constants';

/** Cada cuánto se revisa si el PDF ya está listo y hasta cuándo se insiste antes de avisar que demora. */
const INTERVALO_PDF_MS = 3000;
const ESPERA_MAX_PDF_MS = 60_000;

export const ComprobanteDigitalPage: React.FC = () => {
  const { token, numero } = useParams<{ token?: string; numero?: string; slug?: string }>();
  const navigate = useNavigate();

  // El token puede provenir de /c/:token o /sede/:slug/comprobante/:numero (o null en /comprobante)
  const tokenParam = token || numero || null;

  const [comprobante, setComprobante] = useState<ComprobantePublicoDTO | null>(null);
  const [cargando, setCargando] = useState<boolean>(!!tokenParam);
  const [errorMensaje, setErrorMensaje] = useState<string | null>(null);
  const [enlaceCopiado, setEnlaceCopiado] = useState<boolean>(false);
  const [esperaAgotada, setEsperaAgotada] = useState<boolean>(false);

  // Consulta reactiva del comprobante únicamente si existe un token en la ruta
  useEffect(() => {
    let isMounted = true;

    if (!tokenParam) {
      setCargando(false);
      setComprobante(null);
      setErrorMensaje(null);
      return;
    }

    setCargando(true);
    setErrorMensaje(null);
    setEsperaAgotada(false);

    const consulta = IS_REAL_API
      ? apiGet<ComprobantePublicoDTO>(`/public/comprobantes/${tokenParam}`)
      : getComprobantePorToken(tokenParam);

    consulta
      .then((res) => {
        if (!isMounted) return;
        if (res.exito && res.datos) {
          setComprobante(res.datos);
        } else {
          setComprobante(null);
          setErrorMensaje(
            res.errores?.[0]?.mensaje || 'No encontramos el comprobante solicitado.'
          );
        }
      })
      .catch((error: { response?: { status?: number } }) => {
        if (isMounted) {
          setComprobante(null);
          setErrorMensaje(
            error?.response?.status === 404
              ? null
              : 'Ocurrió un error al cargar el comprobante electrónico.'
          );
        }
      })
      .finally(() => {
        if (isMounted) setCargando(false);
      });

    return () => {
      isMounted = false;
    };
  }, [tokenParam]);

  // El PDF se genera en segundo plano: si el cliente llega justo tras el cobro, la página se actualiza sola.
  const pdfGenerando = IS_REAL_API && comprobante?.documento_digital?.estado === 'generando';

  useEffect(() => {
    if (!pdfGenerando) return;
    const temporizador = setTimeout(() => setEsperaAgotada(true), ESPERA_MAX_PDF_MS);
    return () => clearTimeout(temporizador);
  }, [pdfGenerando]);

  usePollingSeguro(
    async () => {
      const res = await apiGet<ComprobantePublicoDTO>(`/public/comprobantes/${tokenParam}`);
      if (!res.exito || !res.datos) throw new Error('Comprobante no disponible');
      return res.datos;
    },
    setComprobante,
    { intervaloMs: INTERVALO_PDF_MS, activo: pdfGenerando && !esperaAgotada && Boolean(tokenParam) }
  );

  const pdfDemorado = pdfGenerando && esperaAgotada;

  const handleCopiarEnlace = () => {
    navigator.clipboard.writeText(window.location.href);
    setEnlaceCopiado(true);
    setTimeout(() => setEnlaceCopiado(false), 2500);
  };

  const handleSelectDemoToken = (nuevoToken: string) => {
    navigate(ROUTES.COMPROBANTE_DIRECTO(nuevoToken));
  };

  // =========================================================================
  // ESTADO DE CARGA (SKELETON UX)
  // =========================================================================
  if (cargando) {
    return (
      <div className="w-full pb-16" aria-busy="true" aria-label="Cargando comprobante">
        {/* Móvil: forma del ticket */}
        <div className="block md:hidden px-4">
          <div className="w-full max-w-md mx-auto space-y-4">
            <div className="rounded-2xl border border-aurea-champagne/70 bg-white overflow-hidden shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
              <div className="bg-aurea-champagne/30 p-5 flex flex-col gap-3">
                <Skeleton className="h-5 w-3/4 bg-white/70" />
                <Skeleton className="h-3 w-full bg-white/70" />
                <Skeleton className="h-3 w-1/2 bg-white/70" />
                <Skeleton className="h-12 w-2/3 bg-white/70 mt-3" />
              </div>
              <div className="p-5 flex flex-col gap-4">
                <div className="flex justify-between">
                  <Skeleton className="h-10 w-1/2" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            </div>
            <Skeleton className="h-11 w-full" />
            <div className="grid grid-cols-2 gap-2.5">
              <Skeleton className="h-11" />
              <Skeleton className="h-11" />
            </div>
          </div>
        </div>

        {/* Tablet y escritorio: forma de la hoja A4 */}
        <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section className="lg:col-span-8 flex flex-col gap-6 rounded-xl border border-aurea-champagne/70 bg-white p-8 lg:p-10 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
              <div className="grid grid-cols-12 gap-6">
                <div className="col-span-7 flex flex-col gap-3">
                  <Skeleton className="h-10 w-10" />
                  <Skeleton className="h-8 w-4/5" />
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="h-4 w-2/5" />
                </div>
                <Skeleton className="col-span-5 h-28" />
              </div>
              <Skeleton className="h-24 w-full" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
              <div className="grid grid-cols-12 gap-6">
                <Skeleton className="col-span-7 h-16 w-4/5" />
                <div className="col-span-5 flex flex-col gap-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              </div>
            </section>
            <div className="lg:col-span-4">
              <Skeleton className="h-48 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ESTADO: NO ENCONTRADO O RUTA /comprobante (VISTA 4: ZERO DEAD-ENDS)
  // =========================================================================
  if (!comprobante) {
    return (
      <div className="w-full py-10 px-4 sm:px-6 relative">
        <ComprobanteZeroDeadEnd
          onBuscarCodigo={(codigo) => navigate(ROUTES.COMPROBANTE_DIRECTO(encodeURIComponent(codigo)))}
          mensajeError={errorMensaje}
          modoInicial={!tokenParam}
        />
        <SoloDemo>
          {!IS_REAL_API && (
            <DemoComprobantesWidget
              onSelectToken={handleSelectDemoToken}
              tokenActual={tokenParam || ''}
            />
          )}
        </SoloDemo>
      </div>
    );
  }

  // =========================================================================
  // VISTAS PRINCIPALES: DUALIDAD MOBILE (VISTA 1) Y DESKTOP (VISTA 2 Y 3)
  // =========================================================================
  return (
    <div className="w-full pb-16 relative">
      {/* Banner de Comprobante Anulado (Si corresponde) */}
      {comprobante.estado === 'anulado' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
          <ComprobanteAnuladoBanner
            notaCredito={comprobante.nota_credito}
            serieNumeroComprobante={comprobante.serie_numero}
          />
        </div>
      )}

      {/* Aviso de Nota de Crédito con el documento que modifica */}
      {comprobante.tipo === 'nota_credito' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
          <ComprobanteNotaCreditoBanner documentoAfectado={comprobante.documento_afectado} />
        </div>
      )}

      {/* DISPOSITIVOS MÓVILES (< 768px): VISTA 1 TICKET TÉRMICO DIGITAL */}
      <div className="block md:hidden px-4">
        <ComprobanteTicketMobile
          comprobante={comprobante}
          onCopiarEnlace={handleCopiarEnlace}
          enlaceCopiado={enlaceCopiado}
          pdfDemorado={pdfDemorado}
        />
      </div>

      {/* PANTALLAS DESKTOP Y TABLET (>= 768px): VISTA 2 HOJA TRIBUTARIA A4 + SIDEBAR */}
      <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Columna Izquierda: Hoja Tributaria Formal A4 (8 columnas) */}
          <section className="lg:col-span-8">
            <ComprobanteFacturaA4 comprobante={comprobante} />
          </section>

          {/* Columna Derecha: Sidebar de Gestión y Descargas (4 columnas, sticky) */}
          <div className="lg:col-span-4">
            <ComprobanteSidebarDesktop
              comprobante={comprobante}
              onCopiarEnlace={handleCopiarEnlace}
              enlaceCopiado={enlaceCopiado}
              pdfDemorado={pdfDemorado}
            />
          </div>
        </div>
      </div>

      {/* Widget Flotante de Demostración para Alternar Comprobantes en 1 Clic */}
      <SoloDemo>
        {!IS_REAL_API && (
          <DemoComprobantesWidget
            onSelectToken={handleSelectDemoToken}
            tokenActual={tokenParam || ''}
          />
        )}
      </SoloDemo>
    </div>
  );
};
