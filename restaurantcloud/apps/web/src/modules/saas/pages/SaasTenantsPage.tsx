import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Plus, RefreshCw } from 'lucide-react';
import { ROUTES } from '@/router/routes.constants';
import { saasTenantsService } from '@/services/serviceAdapter';
import {
  Button,
  EstadoError,
  ListaResponsive,
  ModalConfirmacion,
  PageHeader,
  Paginacion,
  Skeleton,
  useToast,
} from '@/components/ui';
import { KpisSupervisionSaas } from '@/modules/saas/components/tenants/KpisSupervisionSaas';
import { FiltrosTenantsBar } from '@/modules/saas/components/tenants/FiltrosTenantsBar';
import { columnasTenants } from '@/modules/saas/components/tenants/TenantsTablaDesktop';
import { TenantCardMobile } from '@/modules/saas/components/tenants/TenantCardMobile';
import { ModalExpedienteTenant } from '@/modules/saas/components/tenants/ModalExpedienteTenant';
import { ModalReactivarEmpresa } from '@/modules/saas/components/tenants/ModalReactivarEmpresa';
import { EstadoVacioTenants } from '@/modules/saas/components/tenants/EstadoVacioTenants';
import { esEnGracia } from '@/modules/saas/components/tenants/tenantFormato';
import type {
  TenantItemDTO,
  TenantDetailResponseDTO,
  MetricasSaaSResumenDTO,
  ParametrosFiltroTenants,
} from '@/types/saasTenants';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';

/** El backend exige una justificación de al menos 15 caracteres (SaasTenantController@suspender) */
const MOTIVO_SUSPENSION_MIN = 15;
const MOTIVO_SUSPENSION_MAX = 500;

export const SaasTenantsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // El acceso por rol (admin_saas) lo garantizan RequireRole en el router y role:admin_saas en la API.

  // Estado de Filtros
  const [filtros, setFiltros] = useState<ParametrosFiltroTenants>({
    tab_estado: 'todos',
    plan_id: 'todos',
    buscar: '',
    pagina: 1,
    por_pagina: 15,
  });

  // Texto del buscador: se aplica a filtros.buscar tras 300 ms sin escribir
  const [textoBusqueda, setTextoBusqueda] = useState('');

  // Estado de Datos
  const [tenants, setTenants] = useState<TenantItemDTO[]>([]);
  const [metricas, setMetricas] = useState<MetricasSaaSResumenDTO | undefined>(undefined);
  const [totalFilas, setTotalFilas] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [errorRed, setErrorRed] = useState<string | null>(null);

  // Solo la respuesta de la petición más reciente actualiza la vista
  const peticionIdRef = useRef(0);

  // Modal Expediente 360° y Toasts
  const [empresaSeleccionadaId, setEmpresaSeleccionadaId] = useState<string | null>(null);
  const [expedienteDetalle, setExpedienteDetalle] = useState<TenantDetailResponseDTO | null>(null);
  const [cargandoExpediente, setCargandoExpediente] = useState(false);
  // Id del expediente pedido más recientemente: evita respuestas cruzadas y reaperturas por la URL
  const expedienteSolicitadoRef = useRef<string | null>(null);

  // Acciones del expediente (reenviar cobro / suspender / reactivar) y sus confirmaciones
  const [ejecutandoAccion, setEjecutandoAccion] = useState(false);
  const [empresaASuspender, setEmpresaASuspender] = useState<string | null>(null);
  const [motivoSuspension, setMotivoSuspension] = useState('');
  const [reactivando, setReactivando] = useState(false);

  const { mostrar: mostrarToast } = useToast();

  // Carga de Datos desde el Servicio
  const cargarDatos = useCallback(async () => {
    const peticionId = ++peticionIdRef.current;
    const esVigente = () => peticionId === peticionIdRef.current;

    const mostrarError = (mensaje: string) => {
      // No dejar datos de una carga anterior junto al aviso de error
      setTenants([]);
      setMetricas(undefined);
      setTotalFilas(0);
      setTotalPaginas(1);
      setErrorRed(mensaje);
    };

    setCargando(true);
    setErrorRed(null);
    try {
      const res = await saasTenantsService.listarTenants(filtros);
      if (!esVigente()) return;
      if (res.exito) {
        setTenants(res.datos.tenants);
        setMetricas(res.datos.metricas);
        setTotalFilas(res.datos.total_filas ?? res.datos.tenants.length);
        setTotalPaginas(Math.max(1, res.datos.total_paginas ?? 1));
      } else {
        mostrarError(res.errores?.[0]?.mensaje || 'Error al obtener la lista de tenants.');
      }
    } catch (err: any) {
      if (!esVigente()) return;
      mostrarError(
        mensajeDeErrorApi(err, 'Fallo en la comunicación con el servicio SaaS Hub.')
      );
    } finally {
      if (esVigente()) setCargando(false);
    }
  }, [filtros]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Aplica la búsqueda tras 300 ms sin escribir y vuelve a la primera página
  useEffect(() => {
    const temporizador = setTimeout(() => {
      setFiltros((prev) =>
        prev.buscar === textoBusqueda ? prev : { ...prev, buscar: textoBusqueda, pagina: 1 }
      );
    }, 300);
    return () => clearTimeout(temporizador);
  }, [textoBusqueda]);

  // Cualquier cambio de filtro que no sea de página vuelve a la página 1
  const handleFiltrosChange = useCallback((cambios: Partial<ParametrosFiltroTenants>) => {
    setFiltros((prev) => ({ ...prev, ...cambios, pagina: cambios.pagina ?? 1 }));
  }, []);

  const handleCerrarExpediente = useCallback(() => {
    expedienteSolicitadoRef.current = null;
    setEmpresaSeleccionadaId(null);
    setExpedienteDetalle(null);
    setCargandoExpediente(false);
    setSearchParams(
      (prev) => {
        if (!prev.has('expediente')) return prev;
        const siguientes = new URLSearchParams(prev);
        siguientes.delete('expediente');
        return siguientes;
      },
      { replace: true }
    );
  }, [setSearchParams]);

  // Manejador de apertura de Expediente 360° (Vista 2)
  const handleVerExpediente = useCallback(
    async (empresaId: string) => {
      expedienteSolicitadoRef.current = empresaId;
      const esVigente = () => expedienteSolicitadoRef.current === empresaId;

      setEmpresaSeleccionadaId(empresaId);
      setExpedienteDetalle(null);
      setCargandoExpediente(true);
      try {
        const res = await saasTenantsService.obtenerExpedienteTenant(empresaId);
        if (!esVigente()) return;
        if (res.exito) {
          setExpedienteDetalle(res.datos);
        } else {
          mostrarToast(res.errores?.[0]?.mensaje || 'No se pudo cargar el expediente de la empresa.', 'alerta');
          handleCerrarExpediente();
        }
      } catch (err: any) {
        if (!esVigente()) return;
        mostrarToast(
          mensajeDeErrorApi(err, 'Error al conectar con la base de datos de auditoría.'),
          'alerta'
        );
        handleCerrarExpediente();
      } finally {
        if (esVigente()) setCargandoExpediente(false);
      }
    },
    [mostrarToast, handleCerrarExpediente]
  );

  // Apertura automática si viene el query param ?expediente=EMP-XXXXX o UUID
  const expedienteEnUrl = searchParams.get('expediente');
  useEffect(() => {
    if (expedienteEnUrl && expedienteEnUrl !== expedienteSolicitadoRef.current) {
      handleVerExpediente(expedienteEnUrl);
    }
  }, [expedienteEnUrl, handleVerExpediente]);

  // Acciones operativas dentro del Expediente
  const handleReenviarNotificacion = async (empresaId: string) => {
    if (ejecutandoAccion) return;
    setEjecutandoAccion(true);
    try {
      const res = await saasTenantsService.reenviarNotificacionCobro(empresaId);
      if (res.exito) {
        mostrarToast(res.datos.mensaje);
      } else {
        mostrarToast(res.errores?.[0]?.mensaje || 'Error al despachar el correo de recordatorio.', 'alerta');
      }
    } catch (err: any) {
      mostrarToast(
        mensajeDeErrorApi(err, 'Error al despachar el correo de recordatorio.'),
        'alerta'
      );
    } finally {
      setEjecutandoAccion(false);
    }
  };

  // Abre la confirmación; la suspensión real ocurre en handleConfirmarSuspension
  const handleSolicitarSuspension = (empresaId: string) => {
    setMotivoSuspension('');
    setEmpresaASuspender(empresaId);
  };

  const handleCancelarSuspension = () => {
    if (ejecutandoAccion) return;
    setEmpresaASuspender(null);
    setMotivoSuspension('');
  };

  const motivoSuspensionLimpio = motivoSuspension.trim();

  const handleConfirmarSuspension = async () => {
    if (!empresaASuspender || motivoSuspensionLimpio.length < MOTIVO_SUSPENSION_MIN || ejecutandoAccion) return;
    setEjecutandoAccion(true);
    try {
      const res = await saasTenantsService.suspenderEmpresaPreventiva(empresaASuspender, motivoSuspensionLimpio);
      if (res.exito) {
        setEmpresaASuspender(null);
        setMotivoSuspension('');
        mostrarToast('Empresa suspendida preventivamente. Sesiones revocadas.');
        handleCerrarExpediente();
        cargarDatos();
      } else {
        mostrarToast(res.errores?.[0]?.mensaje || 'No se pudo suspender la empresa.', 'alerta');
      }
    } catch (err: any) {
      mostrarToast(mensajeDeErrorApi(err, 'No se pudo suspender la empresa.'), 'alerta');
    } finally {
      setEjecutandoAccion(false);
    }
  };

  const handleConfirmarReactivacion = async (nota: string) => {
    if (!expedienteDetalle || ejecutandoAccion) return;
    setEjecutandoAccion(true);
    try {
      const res = await saasTenantsService.reactivarEmpresa(expedienteDetalle.empresa_id, nota);
      if (res.exito) {
        setReactivando(false);
        mostrarToast('Empresa reactivada. Ya puede volver a ingresar.');
        handleCerrarExpediente();
        cargarDatos();
      } else {
        mostrarToast(res.errores?.[0]?.mensaje || 'No se pudo reactivar la empresa.', 'alerta');
      }
    } catch (err) {
      mostrarToast(mensajeDeErrorApi(err, 'No se pudo reactivar la empresa.'), 'alerta');
    } finally {
      setEjecutandoAccion(false);
    }
  };

  const conFiltros =
    filtros.tab_estado !== 'todos' || (filtros.plan_id ?? 'todos') !== 'todos' || Boolean(filtros.buscar);

  // Sustituye a las filas sin desmontar los filtros (el buscador conserva el foco)
  const sinFilas = errorRed ? (
    <EstadoError mensaje={errorRed} onReintentar={cargarDatos} />
  ) : tenants.length > 0 ? undefined : cargando ? (
    <div className="p-4 space-y-3" role="status" aria-label="Cargando empresas">
      {[1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-14" />
      ))}
    </div>
  ) : (
    <EstadoVacioTenants
      tabActiva={filtros.tab_estado}
      conFiltros={conFiltros}
      onVerTodas={() => {
        setTextoBusqueda('');
        handleFiltrosChange({ tab_estado: 'todos', plan_id: 'todos', buscar: '' });
      }}
      onRecargar={cargarDatos}
    />
  );

  return (
    <div className="w-full space-y-5">
      <PageHeader
        titulo="Empresas y suscripciones"
        icono={Building2}
        descripcion="Estado de cobro de los restaurantes clientes y altas corporativas."
        acciones={
          <>
            <Button
              variant="outline"
              className="hover:bg-cobre-100 hover:border-cobre-500"
              onClick={cargarDatos}
              leftIcon={
                <RefreshCw
                  className={`w-4 h-4 text-cobre-600 ${cargando ? 'motion-safe:animate-spin' : ''}`}
                  aria-hidden="true"
                />
              }
            >
              Actualizar
            </Button>
            <Button
              onClick={() => navigate(ROUTES.SAAS_TENANT_NUEVO)}
              className="hover:bg-tinta-700 hover:shadow-lg hover:shadow-aurea-navy/30 transition-all motion-safe:hover:-translate-y-0.5"
              leftIcon={<Plus className="w-4 h-4 text-aurea-copper" aria-hidden="true" />}
            >
              Nueva alta manual
            </Button>
          </>
        }
      />

      <KpisSupervisionSaas metricas={metricas} cargando={cargando} />

      <ListaResponsive
        etiqueta="Empresas clientes"
        tablaDesde="xl"
        filas={tenants}
        columnas={columnasTenants(handleVerExpediente)}
        claveFila={(t) => t.empresa_id}
        claseFila={(t) =>
          esEnGracia(t)
            ? 'bg-estado-alerta-50/60 hover:bg-estado-alerta-100/80 shadow-[inset_4px_0_0_theme(colors.amber.500)] xl:shadow-none [&>td:first-child]:shadow-[inset_4px_0_0_theme(colors.amber.500)]'
            : 'hover:bg-champan-100 [&:hover>td:first-child]:shadow-[inset_4px_0_0_theme(colors.cobre.500)]'
        }
        tarjeta={(t) => <TenantCardMobile tenant={t} onVerExpediente={handleVerExpediente} />}
        cabecera={
          <FiltrosTenantsBar
            filtros={filtros}
            onFiltrosChange={handleFiltrosChange}
            valorBusqueda={textoBusqueda}
            onBusquedaChange={setTextoBusqueda}
            metricas={metricas}
          />
        }
        vacio={sinFilas}
        pie={
          totalFilas > 0 ? (
            <div className="[&_button:enabled:hover]:bg-cobre-100 [&_button:enabled:hover]:border-cobre-500">
              <Paginacion
                pagina={filtros.pagina ?? 1}
                totalPaginas={totalPaginas}
                totalRegistros={totalFilas}
                limite={filtros.por_pagina ?? 15}
                onCambiarPagina={(pagina) => handleFiltrosChange({ pagina })}
                onCambiarLimite={(por_pagina) => handleFiltrosChange({ por_pagina })}
                unidad="empresas"
                opcionesLimite={[15, 30, 50]}
              />
            </div>
          ) : undefined
        }
      />

      {/* Modal Expediente 360° (Vista 2) */}
      {empresaSeleccionadaId && (
        <ModalExpedienteTenant
          expediente={expedienteDetalle}
          cargando={cargandoExpediente}
          // Con la confirmación abierta, Escape solo debe cerrar la confirmación
          onClose={empresaASuspender || reactivando || ejecutandoAccion ? () => undefined : handleCerrarExpediente}
          onReenviarNotificacion={handleReenviarNotificacion}
          onSuspenderPreventivo={handleSolicitarSuspension}
          onReactivar={() => setReactivando(true)}
          cargandoAccion={ejecutandoAccion}
        />
      )}

      {reactivando && expedienteDetalle && (
        <ModalReactivarEmpresa
          expediente={expedienteDetalle}
          cargando={ejecutandoAccion}
          onCerrar={() => setReactivando(false)}
          onConfirmar={handleConfirmarReactivacion}
        />
      )}

      {/* Confirmación de suspensión preventiva con motivo obligatorio */}
      <ModalConfirmacion
        abierto={empresaASuspender !== null}
        onCerrar={handleCancelarSuspension}
        onConfirmar={handleConfirmarSuspension}
        titulo="Suspensión preventiva"
        textoConfirmar="Suspender empresa"
        tono="alerta"
        cargando={ejecutandoAccion}
        deshabilitarConfirmar={motivoSuspensionLimpio.length < MOTIVO_SUSPENSION_MIN}
        mensaje={
          <div className="space-y-3">
            <p>
              Se suspenderá de inmediato el acceso de este restaurante y se revocarán sus sesiones activas.
              Indica el motivo; quedará registrado en la auditoría.
            </p>
            <div>
              <label htmlFor="motivo-suspension" className="block text-xs font-semibold text-aurea-navy mb-1">
                Motivo de la suspensión <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="motivo-suspension"
                value={motivoSuspension}
                onChange={(e) => setMotivoSuspension(e.target.value)}
                maxLength={MOTIVO_SUSPENSION_MAX}
                rows={3}
                disabled={ejecutandoAccion}
                placeholder="Ej.: Riesgo de fraude detectado en el último cobro"
                className="w-full px-3 py-2 rounded-xl bg-white border border-aurea-copper/25 text-sm text-aurea-navy placeholder:text-aurea-navy/40 focus:outline-none focus:ring-2 focus:ring-aurea-copper/50 resize-none disabled:opacity-60"
              />
              <p className="mt-1 flex justify-between gap-3 text-xs text-aurea-navy/60 tabular-nums">
                <span>Mínimo {MOTIVO_SUSPENSION_MIN} caracteres</span>
                <span>
                  {motivoSuspension.length}/{MOTIVO_SUSPENSION_MAX}
                </span>
              </p>
            </div>
          </div>
        }
      />
    </div>
  );
};
