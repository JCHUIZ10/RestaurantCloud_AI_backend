import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, ShieldAlert, MessageCircle, Utensils, ClipboardPaste, AlertCircle, QrCode, Lightbulb } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/router/routes.constants';
import { IS_REAL_API } from '@/services/serviceAdapter';
import { extraerCodigoComprobante } from '../utils/extraerCodigoComprobante';

interface ComprobanteZeroDeadEndProps {
  onBuscarCodigo: (codigo: string) => void;
  mensajeError?: string | null;
  modoInicial?: boolean;
}

/** Lo que el comensal suele confundir con su código: la serie y el número impresos en el ticket (B001-18). */
const PARECE_SERIE_NUMERO = /^[A-Za-z]{1,2}\d{3}-\d{1,8}$/;

const PASOS = [
  { titulo: 'Busca el código QR de tu ticket', detalle: 'Está al final del comprobante que recibiste.' },
  { titulo: 'Mira el enlace que aparece bajo el QR', detalle: 'El código es lo que va después de «/c/», una combinación larga de letras y números.' },
  { titulo: 'Cópialo y pégalo arriba', detalle: 'Sirve el código solo o el enlace completo.' },
] as const;

export const ComprobanteZeroDeadEnd: React.FC<ComprobanteZeroDeadEndProps> = ({
  onBuscarCodigo,
  mensajeError,
  modoInicial = false,
}) => {
  const [codigoInput, setCodigoInput] = useState<string>('');
  const [aviso, setAviso] = useState<string | null>(null);

  const esSerieNumero = IS_REAL_API && PARECE_SERIE_NUMERO.test(codigoInput.trim());

  const avisoVisible = esSerieNumero
    ? 'Ese parece el número de tu boleta (serie y número). Para consultarla necesitamos el código del enlace, que es más largo. Mira los pasos de abajo.'
    : aviso;

  const handleCambio = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCodigoInput(e.target.value);
    setAviso(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const codigo = extraerCodigoComprobante(codigoInput);
    if (!codigo) {
      setAviso('Escribe o pega el código de tu comprobante para continuar.');
      return;
    }
    if (esSerieNumero) return;
    onBuscarCodigo(codigo);
  };

  const handlePegar = async () => {
    try {
      const texto = await navigator.clipboard.readText();
      if (texto.trim()) {
        setCodigoInput(texto.trim());
        setAviso(null);
      } else {
        setAviso('No hay nada copiado todavía. Copia primero el código o el enlace de tu ticket.');
      }
    } catch {
      setAviso('No pudimos leer lo copiado. Mantén pulsado el campo y elige «Pegar».');
    }
  };

  const notaPrivacidad = (
    <div className="flex items-start gap-2.5 text-left text-xs font-sans">
      <ShieldAlert className="w-4 h-4 text-aurea-copper shrink-0 mt-0.5" />
      <p className="text-[12px] text-aurea-navy/65 leading-relaxed">
        <span className="font-semibold text-aurea-navy">Por tu privacidad,</span> el comprobante solo se consulta con su código único. No se puede buscar por nombre, DNI, RUC ni por el número de la boleta.
      </p>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-lg md:max-w-4xl mx-auto bg-white rounded-3xl p-5 sm:p-8 md:p-10 border-2 border-aurea-copper/25 shadow-xl space-y-5 md:space-y-8"
    >
      {/* Encabezado */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-[#FFF9F0] border-2 border-aurea-copper/40 flex items-center justify-center mx-auto shadow-sm">
          <Search className="w-7 h-7 text-aurea-copper" />
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl text-aurea-navy font-bold leading-tight">
          Consultar Comprobante
        </h2>
        <p className="font-sans text-sm text-aurea-navy/70 leading-relaxed max-w-sm mx-auto">
          Descarga tu boleta o factura con el código que aparece en tu ticket.
        </p>
      </div>

      {/* Móvil: una columna (formulario, guía, privacidad). Desde tablet: formulario a la izquierda y guía a la derecha. */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-x-10 md:gap-y-6 md:items-start">
      <div className="space-y-5 md:col-start-1 md:row-start-1">
      {/* Resultado de una búsqueda fallida: separado de las instrucciones para que se note */}
      {!modoInicial && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-left">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-900 leading-relaxed">
            {mensajeError ||
              'No encontramos un comprobante con ese código. Revisa que esté completo o consulta los pasos de abajo.'}
          </p>
        </div>
      )}

      {/* Formulario */}
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <label htmlFor="codigo-comprobante" className="block text-sm font-semibold text-aurea-navy">
          Código o enlace de tu comprobante
        </label>
        <div className="flex gap-2">
          <input
            id="codigo-comprobante"
            type="text"
            value={codigoInput}
            onChange={handleCambio}
            placeholder={IS_REAL_API ? 'Pega el código o enlace' : 'Ej: B001-0012894 o token-boleta-demo'}
            aria-label="Código del comprobante"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="min-w-0 flex-1 px-3.5 py-3 rounded-xl bg-[#FFF9F0]/60 border-2 border-aurea-copper/25 text-sm font-mono text-aurea-navy placeholder:font-sans placeholder:text-aurea-navy/45 focus:outline-none focus:border-aurea-copper focus:ring-2 focus:ring-aurea-copper/20 transition-all"
          />
          <button
            type="button"
            onClick={handlePegar}
            className="shrink-0 px-3 rounded-xl border-2 border-aurea-copper/30 bg-white text-aurea-navy text-sm font-semibold hover:bg-aurea-champagne/20 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4 text-aurea-copper" />
            <span>Pegar</span>
          </button>
        </div>

        {avisoVisible && (
          <p role="status" className="flex items-start gap-2 text-xs text-amber-800 leading-relaxed">
            <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{avisoVisible}</span>
          </p>
        )}

        <button
          type="submit"
          className="w-full py-3.5 rounded-xl bg-aurea-navy text-white font-semibold text-sm hover:bg-aurea-navy/90 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4 text-aurea-copper" />
          <span>Consultar comprobante</span>
        </button>

        {!IS_REAL_API && (
          <p className="text-[11px] text-aurea-navy/50 font-sans text-center">
            Prueba con los demos: <span className="font-mono font-bold text-aurea-copper">B001-0012894</span> o <span className="font-mono font-bold text-aurea-copper">F001-0004521</span>
          </p>
        )}
      </form>
      <div className="hidden md:block">{notaPrivacidad}</div>
      </div>

      {/* Dónde está el código */}
      <section aria-labelledby="donde-codigo" className="rounded-2xl bg-[#FFF9F0] border border-aurea-copper/20 p-4 md:p-5 space-y-4 md:col-start-2 md:row-start-1">
        <h3 id="donde-codigo" className="font-serif text-lg text-aurea-navy font-bold">
          ¿Dónde está mi código?
        </h3>

        {/* Ilustración del ticket, con el código resaltado */}
        <div aria-hidden="true" className="mx-auto w-full max-w-[17rem] rounded-xl bg-white border border-dashed border-aurea-navy/25 px-4 py-3 shadow-sm">
          <div className="space-y-1.5 mb-3">
            <div className="h-1.5 w-2/3 rounded bg-aurea-navy/15 mx-auto" />
            <div className="h-1.5 w-1/2 rounded bg-aurea-navy/10 mx-auto" />
            <div className="h-1.5 w-3/5 rounded bg-aurea-navy/10 mx-auto" />
          </div>
          <div className="flex justify-center">
            <QrCode className="w-14 h-14 text-aurea-navy" strokeWidth={1.5} />
          </div>
          <p className="mt-2 text-center font-mono text-[10px] leading-snug text-aurea-navy/60 break-all">
            restaurante.pe/c/
            <span className="font-bold text-aurea-navy bg-aurea-copper/25 rounded px-0.5">4a08fba5-485e-4f15-84a8-d821dc91d497</span>
          </p>
          <p className="mt-1.5 text-center text-[10px] font-sans font-semibold text-aurea-copper">▲ Este es tu código</p>
        </div>

        <ol className="space-y-3">
          {PASOS.map((paso, i) => (
            <li key={paso.titulo} className="flex items-start gap-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-aurea-navy text-white text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <div className="text-sm leading-snug">
                <p className="font-semibold text-aurea-navy">{paso.titulo}</p>
                <p className="text-aurea-navy/65 text-[13px] mt-0.5">{paso.detalle}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Nota de privacidad: en móvil va tras la guía */}
      <div className="md:hidden">{notaPrivacidad}</div>

      </div>

      {/* Alternativas y contacto */}
      <div className="pt-4 border-t border-aurea-copper/15 space-y-2">
        <p className="text-center text-xs text-aurea-navy/60">¿No encuentras tu código? Escríbenos y te ayudamos.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <a
            href="https://wa.me/51987654321"
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>Ayuda por WhatsApp</span>
          </a>

          <Link
            to={ROUTES.CARTA_DEMO}
            className="py-2.5 px-3 rounded-xl bg-white hover:bg-aurea-champagne/20 text-aurea-navy border border-aurea-copper/30 font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Utensils className="w-4 h-4 text-aurea-copper" />
            <span>Carta Digital ÁUREA</span>
          </Link>
        </div>
      </div>
    </motion.div>
  );
};
