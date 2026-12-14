import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle, Building2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/router/routes.constants';
import { saasTenantsService } from '@/services/serviceAdapter';
import { hoyLocalStr, sumarMesesStr } from '@/shared/utils';
import { primerPasoInvalido } from '../components/onboarding/validacionPasos';
import {
  borrarBorradorOnboarding,
  guardarBorradorOnboarding,
  leerBorradorOnboarding,
} from '../components/onboarding/borradorOnboarding';
import { OnboardingStepper } from '../components/onboarding/OnboardingStepper';
import { Paso1EmpresaRuc } from '../components/onboarding/Paso1EmpresaRuc';
import { Paso2TitularPropietario } from '../components/onboarding/Paso2TitularPropietario';
import { Paso3PlanSaaS } from '../components/onboarding/Paso3PlanSaaS';
import { Paso4PagoBancario } from '../components/onboarding/Paso4PagoBancario';
import { Paso5TenantActivado } from '../components/onboarding/Paso5TenantActivado';
import { ResumenExpedienteSticky } from '../components/onboarding/ResumenExpedienteSticky';
import type {
  AltaManualTenantRequestDTO,
  AltaManualTenantResponseDTO,
  OrigenPagoSaaS,
  PlanSaaSDTO,
} from '@/types/saasTenants';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';

type CicloFacturacion = AltaManualTenantRequestDTO['ciclo_facturacion'];

/**
 * Precio de lista del plan (catálogo de la API) para el ciclo elegido: es el monto que se
 * sugiere cobrar. null si el catálogo aún no cargó o el plan no existe.
 */
const calcularMontoSugerido = (
  planes: PlanSaaSDTO[],
  planId: number,
  ciclo: CicloFacturacion
): number | null => {
  const plan = planes.find((p) => p.id === planId);
  if (!plan) return null;
  return ciclo === 'anual' ? plan.precio_anual : plan.precio_mensual;
};

/** Fin del periodo contratado a partir de su inicio (fechas locales, no UTC). */
const calcularFinPeriodo = (fechaInicio: string, ciclo: CicloFacturacion): string =>
  sumarMesesStr(fechaInicio, ciclo === 'anual' ? 12 : 1);

const crearFormularioInicial = (): AltaManualTenantRequestDTO => {
  const hoy = hoyLocalStr();
  return {
    ruc: '',
    razon_social: '',
    propietario_nombre: '',
    propietario_email: '',
    propietario_telefono: '',
    plan_id: 2,
    ciclo_facturacion: 'anual',
    fecha_inicio: hoy,
    fecha_fin_periodo: calcularFinPeriodo(hoy, 'anual'),
    // Se completa con el precio del plan en cuanto carga el catálogo
    monto_cobrado_pen: 0,
    origen_pago: 'transferencia_bancaria',
    numero_operacion: '',
    fecha_operacion: hoy,
    // Vacía a propósito: la nota la redacta quien verificó el abono, no se presupone
    nota_administrativa: '',
    tipo_alta: 'pagada',
  };
};

export const SaasTenantOnboardingPage: React.FC = () => {
  const navigate = useNavigate();

  const [pasoActual, setPasoActual] = useState<number>(1);
  const [pasoMaximoAlcanzado, setPasoMaximoAlcanzado] = useState<number>(1);

  // Recupera el borrador de hoy si es válido; si no, empieza de cero
  const [formData, setFormData] = useState<AltaManualTenantRequestDTO>(
    () => leerBorradorOnboarding() ?? crearFormularioInicial()
  );

  const [cargando, setCargando] = useState<boolean>(false);
  const [errorSubmit, setErrorSubmit] = useState<string | null>(null);
  const [resultado, setResultado] = useState<AltaManualTenantResponseDTO | null>(null);

  // Auto-guardado en sessionStorage para prevenir pérdida por refresh accidental
  useEffect(() => {
    if (pasoActual < 5) {
      guardarBorradorOnboarding(formData);
    }
  }, [formData, pasoActual]);

  // Catálogo de planes: única fuente de precios, nombres y límites
  const [planes, setPlanes] = useState<PlanSaaSDTO[]>([]);
  const [cargandoPlanes, setCargandoPlanes] = useState(true);
  const [errorPlanes, setErrorPlanes] = useState<string | null>(null);

  const cargarPlanes = useCallback(async () => {
    setCargandoPlanes(true);
    setErrorPlanes(null);
    try {
      const res = await saasTenantsService.listarPlanes();
      if (res.exito && res.datos.length > 0) {
        setPlanes(res.datos);
        // Un formulario nuevo (monto 0) toma el precio de lista del plan elegido
        setFormData((prev) => {
          if (prev.monto_cobrado_pen > 0) return prev;
          const sugerido = calcularMontoSugerido(res.datos, prev.plan_id, prev.ciclo_facturacion);
          return sugerido === null ? prev : { ...prev, monto_cobrado_pen: sugerido };
        });
      } else {
        setErrorPlanes(res.errores?.[0]?.mensaje || 'No hay planes activos disponibles para el alta.');
      }
    } catch {
      setErrorPlanes('No se pudo cargar el catálogo de planes.');
    } finally {
      setCargandoPlanes(false);
    }
  }, []);

  useEffect(() => {
    cargarPlanes();
  }, [cargarPlanes]);

  const montoSugerido = calcularMontoSugerido(planes, formData.plan_id, formData.ciclo_facturacion);
  const nombrePlanSeleccionado = planes.find((p) => p.id === formData.plan_id)?.nombre ?? null;

  const actualizarCampos = (nuevosCampos: Partial<AltaManualTenantRequestDTO>) => {
    setFormData((prev) => {
      const actualizado = { ...prev, ...nuevosCampos };

      if (nuevosCampos.plan_id !== undefined || nuevosCampos.ciclo_facturacion !== undefined) {
        // El monto sigue al plan solo si no se escribió a mano: un monto pactado se conserva
        const montoSugeridoAnterior = calcularMontoSugerido(planes, prev.plan_id, prev.ciclo_facturacion);
        const montoSugeridoNuevo = calcularMontoSugerido(
          planes,
          actualizado.plan_id,
          actualizado.ciclo_facturacion
        );
        const montoSeguiaAlPlan =
          prev.monto_cobrado_pen === 0 || prev.monto_cobrado_pen === montoSugeridoAnterior;
        if (montoSeguiaAlPlan && montoSugeridoNuevo !== null) {
          actualizado.monto_cobrado_pen = montoSugeridoNuevo;
        }
      }

      // Al cambiar de ciclo se recalcula el fin desde el inicio elegido (no desde hoy)
      if (
        nuevosCampos.ciclo_facturacion !== undefined &&
        nuevosCampos.ciclo_facturacion !== prev.ciclo_facturacion
      ) {
        const inicio = actualizado.fecha_inicio || hoyLocalStr();
        actualizado.fecha_inicio = inicio;
        actualizado.fecha_fin_periodo = calcularFinPeriodo(inicio, actualizado.ciclo_facturacion);
      }

      return actualizado;
    });
  };

  const handleIrAPaso = (pasoDestino: number) => {
    if (pasoDestino > pasoMaximoAlcanzado) return;
    // No se puede avanzar desde el stepper si un paso anterior quedó inválido tras editarlo:
    // se lleva al usuario a ese paso para que lo corrija
    const invalido = pasoDestino > 1 ? primerPasoInvalido(formData, pasoDestino - 1) : null;
    setPasoActual(invalido ?? pasoDestino);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const avanzarPaso = (siguiente: number) => {
    setPasoActual(siguiente);
    setPasoMaximoAlcanzado((prev) => Math.max(prev, siguiente));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitFinal = async () => {
    // Revalidar todo el expediente: un paso pudo quedar inválido al volver atrás y editarlo
    const pasoInvalido = primerPasoInvalido(formData);
    if (pasoInvalido !== null) {
      setErrorSubmit(`Revisa el paso ${pasoInvalido}: hay datos incompletos o inválidos antes de confirmar el alta.`);
      setPasoActual(pasoInvalido);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setCargando(true);
    setErrorSubmit(null);
    try {
      const res = await saasTenantsService.registrarAltaManualB2B(formData);
      if (res.exito) {
        setResultado(res.datos);
        setPasoActual(5);
        borrarBorradorOnboarding();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setErrorSubmit(
          res.errores?.[0]?.mensaje || 'No se pudo completar el asentamiento del nuevo tenant.'
        );
      }
    } catch (err: any) {
      const msg = mensajeDeErrorApi(
        err,
        'No se pudo conectar con el servidor para registrar el alta. Revisa tu conexión e inténtalo de nuevo.'
      );
      setErrorSubmit(msg);
    } finally {
      setCargando(false);
    }
  };

  const handleVerExpediente = (empresaId: string) => {
    navigate(`${ROUTES.SAAS_TENANTS}?expediente=${empresaId}`);
  };

  const handleVolverBandeja = () => {
    navigate(ROUTES.SAAS_TENANTS);
  };

  return (
    <div className={`w-full space-y-5 ${pasoActual < 5 ? 'pb-16 md:pb-0' : ''}`}>
      <PageHeader
        titulo="Alta manual de empresa"
        icono={Building2}
        descripcion="Registra una empresa con pago verificado o en prueba gratuita y entrega su enlace"
        acciones={
          <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} onClick={handleVolverBandeja}>
            Volver a la bandeja
          </Button>
        }
      />

      {/* Stepper Wizard Dual (PC / Móvil) */}
      {pasoActual < 5 && (
        <OnboardingStepper
          pasoActual={pasoActual}
          pasoMaximo={pasoMaximoAlcanzado}
          onSelectPaso={handleIrAPaso}
        />
      )}

      {errorSubmit && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-estado-error-200 bg-estado-error-50 px-4 py-3 text-sm text-estado-error-800"
        >
          <p className="flex items-center gap-2.5 font-semibold">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            {errorSubmit}
          </p>
          <Button variant="ghost" size="sm" onClick={() => setErrorSubmit(null)}>
            Cerrar
          </Button>
        </div>
      )}

      {pasoActual === 5 && resultado ? (
        <Paso5TenantActivado
          resultado={resultado}
          formData={formData}
          nombrePlan={nombrePlanSeleccionado}
          onVerExpediente={handleVerExpediente}
          onVolverBandeja={handleVolverBandeja}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
          <section aria-label="Formulario del Paso Activo" className="min-w-0">
            {pasoActual === 1 && (
              <Paso1EmpresaRuc
                ruc={formData.ruc}
                razonSocial={formData.razon_social}
                onChange={({ ruc, razonSocial }) => {
                  actualizarCampos({
                    ...(ruc !== undefined && { ruc }),
                    ...(razonSocial !== undefined && { razon_social: razonSocial }),
                  });
                }}
                onSiguiente={() => avanzarPaso(2)}
              />
            )}

            {pasoActual === 2 && (
              <Paso2TitularPropietario
                propietarioNombre={formData.propietario_nombre}
                propietarioEmail={formData.propietario_email}
                propietarioTelefono={formData.propietario_telefono}
                onChange={({ propietarioNombre, propietarioEmail, propietarioTelefono }) => {
                  actualizarCampos({
                    ...(propietarioNombre !== undefined && { propietario_nombre: propietarioNombre }),
                    ...(propietarioEmail !== undefined && { propietario_email: propietarioEmail }),
                    ...(propietarioTelefono !== undefined && {
                      propietario_telefono: propietarioTelefono,
                    }),
                  });
                }}
                onAnterior={() => avanzarPaso(1)}
                onSiguiente={() => avanzarPaso(3)}
              />
            )}

            {pasoActual === 3 && (
              <Paso3PlanSaaS
                planes={planes}
                cargandoPlanes={cargandoPlanes}
                errorPlanes={errorPlanes}
                onReintentarPlanes={cargarPlanes}
                planId={formData.plan_id}
                ciclo={formData.ciclo_facturacion}
                fechaInicio={formData.fecha_inicio}
                fechaFinPeriodo={formData.fecha_fin_periodo}
                onChange={({ planId, ciclo, fechaInicio, fechaFinPeriodo }) => {
                  actualizarCampos({
                    ...(planId !== undefined && { plan_id: planId }),
                    ...(ciclo !== undefined && { ciclo_facturacion: ciclo }),
                    ...(fechaInicio !== undefined && { fecha_inicio: fechaInicio }),
                    ...(fechaFinPeriodo !== undefined && { fecha_fin_periodo: fechaFinPeriodo }),
                  });
                }}
                onAnterior={() => avanzarPaso(2)}
                onSiguiente={() => avanzarPaso(4)}
              />
            )}

            {pasoActual === 4 && (
              <Paso4PagoBancario
                tipoAlta={formData.tipo_alta ?? 'pagada'}
                razonSocial={formData.razon_social}
                nombrePlan={nombrePlanSeleccionado}
                fechaFinPeriodo={formData.fecha_fin_periodo}
                onIrAPlan={() => avanzarPaso(3)}
                montoCobrado={formData.monto_cobrado_pen}
                montoSugerido={montoSugerido}
                origenPago={formData.origen_pago}
                numeroOperacion={formData.numero_operacion}
                fechaOperacion={formData.fecha_operacion}
                notaAdministrativa={formData.nota_administrativa}
                propietarioNombre={formData.propietario_nombre}
                cargando={cargando}
                onChange={({
                  tipoAlta,
                  montoCobrado,
                  origenPago,
                  numeroOperacion,
                  fechaOperacion,
                  notaAdministrativa,
                }) => {
                  actualizarCampos({
                    ...(tipoAlta !== undefined && { tipo_alta: tipoAlta }),
                    ...(montoCobrado !== undefined && { monto_cobrado_pen: montoCobrado }),
                    ...(origenPago !== undefined && { origen_pago: origenPago as OrigenPagoSaaS }),
                    ...(numeroOperacion !== undefined && { numero_operacion: numeroOperacion }),
                    ...(fechaOperacion !== undefined && { fecha_operacion: fechaOperacion }),
                    ...(notaAdministrativa !== undefined && { nota_administrativa: notaAdministrativa }),
                  });
                }}
                onAnterior={() => avanzarPaso(3)}
                onSubmit={handleSubmitFinal}
              />
            )}
          </section>

          <div className="min-w-0">
            <ResumenExpedienteSticky
              pasoActual={pasoActual} pasoMaximo={pasoMaximoAlcanzado}
              formData={formData}
              nombrePlan={nombrePlanSeleccionado}
            />
          </div>
        </div>
      )}
    </div>
  );
};
