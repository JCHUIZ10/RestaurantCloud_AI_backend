import React from 'react';
import { Building2, CheckCircle2, AlertCircle, ArrowRight, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn, validarRucModulo11 } from '@/shared/utils';
import { validarPaso1 } from './validacionPasos';
import { PanelPaso } from './PanelPaso';
import { AYUDA, BORDE, CAMPO, ERROR_CAMPO, ETIQUETA } from './estilos';

interface Paso1EmpresaRucProps {
  ruc: string;
  razonSocial: string;
  onChange: (fields: { ruc?: string; razonSocial?: string }) => void;
  onSiguiente: () => void;
}

export const Paso1EmpresaRuc: React.FC<Paso1EmpresaRucProps> = ({ ruc, razonSocial, onChange, onSiguiente }) => {
  const rucFeedback: { valido: boolean; mensaje?: string; tipoLabel?: string } =
    ruc.trim().length === 11
      ? validarRucModulo11(ruc)
      : { valido: false, mensaje: 'Debe ingresar exactamente 11 dígitos numéricos.' };

  const esValido = validarPaso1({ ruc, razon_social: razonSocial });

  return (
    <PanelPaso
      icono={Building2}
      titulo="Empresa"
      descripcion="Datos legales con los que se registra la empresa."
      pie={
        <Button className="ml-auto" disabled={!esValido} onClick={onSiguiente}>
          Continuar al propietario
          <ArrowRight className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        </Button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="alta-ruc" className={ETIQUETA}>RUC (11 dígitos)</label>
          <input
            id="alta-ruc"
            type="text"
            inputMode="numeric"
            maxLength={11}
            value={ruc}
            onChange={(e) => onChange({ ruc: e.target.value.replace(/\D/g, '') })}
            placeholder="ej. 20603849206"
            className={cn(CAMPO, 'font-mono', rucFeedback.valido ? 'border-estado-ok-500 bg-estado-ok-50 font-bold' : BORDE)}
          />
          {rucFeedback.valido ? (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-estado-ok-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {rucFeedback.tipoLabel} · RUC válido
            </p>
          ) : ruc.length > 0 ? (
            <p className={ERROR_CAMPO}>
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              {rucFeedback.mensaje}
            </p>
          ) : (
            <p className={AYUDA}>20: persona jurídica · 10, 15 o 17: persona natural</p>
          )}
        </div>

        <div>
          <label htmlFor="alta-razon-social" className={ETIQUETA}>Razón social</label>
          <input
            id="alta-razon-social"
            type="text"
            value={razonSocial}
            onChange={(e) => onChange({ razonSocial: e.target.value })}
            placeholder="ej. Cevichería Puerto Marino S.A.C."
            className={cn(CAMPO, BORDE, 'font-semibold')}
          />
          <p className={AYUDA}>Como figura en SUNAT</p>
        </div>
      </div>

      <p className="flex items-start gap-2.5 rounded-xl bg-champan-100/60 px-4 py-3 text-sm text-aurea-navy/80">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-cobre-500" aria-hidden="true" />
        El propietario registrará sus sedes desde su panel, después de activar la cuenta.
      </p>
    </PanelPaso>
  );
};
