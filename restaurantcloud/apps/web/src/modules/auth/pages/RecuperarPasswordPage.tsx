import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle, Check, Clock, Eye, EyeOff, Inbox, KeyRound, Loader2, Lock, LogIn, Mail, ShieldCheck, Smartphone, UserRound,
} from 'lucide-react';
import { PasosOnboarding, type PasoOnboarding } from '@/components/ui/PasosOnboarding';
import { ROUTES } from '@/router/routes.constants';
import { PanelAyuda, type Consejo, type TipoIlustracion } from '../components/recuperar/PanelAyuda';
import { ErrorRecuperacion, recuperacionService } from '../services/recuperacionService';

// CU-AUTH-02. Los plazos por defecto solo rigen hasta la primera respuesta del backend.
const SEGUNDOS_CODIGO = 600;
const INTENTOS = 3;

const PASOS: PasoOnboarding[] = [
  { titulo: 'Correo', descripcion: 'Tu cuenta', icono: Mail },
  { titulo: 'Código', descripcion: 'Verificación', icono: ShieldCheck },
  { titulo: 'Contraseña', descripcion: 'Nueva clave', icono: Lock },
  { titulo: 'Listo', descripcion: 'Acceso', icono: Check },
];

const reloj = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const BOTON =
  'w-full min-h-tactil py-3.5 px-6 rounded-2xl bg-marino text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-aurea-navy/25 transition duration-200 hover:-translate-y-0.5 hover:brightness-125 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cobre-600';
const CAMPO =
  'w-full h-12 pl-11 pr-11 rounded-2xl border bg-white text-sm text-aurea-navy placeholder:text-tinta-400 focus:outline-none focus:border-aurea-navy focus:ring-4 focus:ring-tinta-100';
const ENLACE = 'min-h-tactil text-sm font-bold text-aurea-navy hover:underline disabled:text-tinta-400 disabled:no-underline';
const ROTULO = 'block mb-1.5 text-sm font-bold text-aurea-navy';

const Encabezado: React.FC<{ etiqueta: string; titulo: string; children: React.ReactNode; exito?: boolean }> = ({ etiqueta, titulo, children, exito }) => (
  <header className="space-y-2">
    <p className={`inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wider ${exito ? 'bg-estado-ok-100 text-estado-ok-700' : 'bg-tinta-100 text-tinta-800'}`}>
      {etiqueta}
    </p>
    <h1 className="!font-serif !font-normal text-3xl leading-tight text-aurea-navy">{titulo}</h1>
    <p className="text-sm text-tinta-500">{children}</p>
  </header>
);

const Aviso: React.FC<{ icono: React.ReactNode; titulo: string; children: React.ReactNode }> = ({ icono, titulo, children }) => (
  <div className="flex gap-3 rounded-2xl border border-tinta-200 bg-tinta-50 px-4 py-3 text-aurea-navy">
    <span className="mt-0.5 shrink-0">{icono}</span>
    <p className="text-xs leading-relaxed text-tinta-500">
      <span className="block text-sm font-bold text-aurea-navy">{titulo}</span>
      {children}
    </p>
  </div>
);

const Alerta: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p role="alert" className="flex items-center gap-2 text-sm font-bold text-estado-error-700">
    <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
    {children}
  </p>
);

const Cargando: React.FC<{ texto: string }> = ({ texto }) => (
  <>
    <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
    {texto}
  </>
);

export const RecuperarPasswordPage: React.FC = () => {
  const [paso, setPaso] = useState(1);
  const [correo, setCorreo] = useState('');
  const [digitos, setDigitos] = useState<string[]>(Array(6).fill(''));
  const [intentos, setIntentos] = useState(INTENTOS);
  // Se guardan instantes límite: los contadores siguen exactos aunque la pestaña quede en segundo plano.
  const [venceEn, setVenceEn] = useState(0);
  const [reenvioEn, setReenvioEn] = useState(0);
  const [ahora, setAhora] = useState(() => Date.now());
  const [duracion, setDuracion] = useState(SEGUNDOS_CODIGO);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [sacudidas, setSacudidas] = useState(0);
  const [resetToken, setResetToken] = useState('');
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [cambiadaEl, setCambiadaEl] = useState('');
  const casillas = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (paso !== 2) return;
    const id = window.setInterval(() => setAhora(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [paso]);

  const segundosHasta = (instante: number) => Math.max(0, Math.ceil((instante - ahora) / 1000));
  const vigencia = segundosHasta(venceEn);
  const espera = segundosHasta(reenvioEn);

  const irA = (siguiente: number) => {
    setError('');
    setPaso(siguiente);
  };

  /** Ejecuta una llamada al backend, sin envíos dobles, y entrega su error a quien la pidió. */
  const llamar = async (accion: () => Promise<void>, alFallar?: (fallo: ErrorRecuperacion) => void) => {
    if (enviando) return;
    setEnviando(true);
    setError('');
    try {
      await accion();
    } catch (fallo) {
      if (!(fallo instanceof ErrorRecuperacion)) throw fallo;
      setError(fallo.message);
      alFallar?.(fallo);
    } finally {
      setEnviando(false);
    }
  };

  const pedirCodigo = () =>
    llamar(
      async () => {
        const datos = await recuperacionService.solicitarOtp(correo);
        const inicio = Date.now();
        setAhora(inicio);
        setVenceEn(inicio + datos.expira_en_segundos * 1000);
        setReenvioEn(inicio + datos.cooldown_reenvio_segundos * 1000);
        setDuracion(datos.expira_en_segundos);
        setDigitos(Array(6).fill(''));
        setIntentos(INTENTOS);
        setSacudidas(0);
        setPaso(2);
      },
      ({ detalles }) => {
        if (!detalles.reintentar_en_segundos) return;
        setAhora(Date.now());
        setReenvioEn(Date.now() + detalles.reintentar_en_segundos * 1000);
      },
    );

  const enviarCorreo = (e: React.FormEvent) => {
    e.preventDefault();
    void pedirCodigo();
  };

  const escribir = (indice: number, valor: string) => {
    const numeros = valor.replace(/\D/g, '');
    const siguientes = [...digitos];
    if (!numeros) siguientes[indice] = '';
    // Admite pegar el código completo en cualquier casilla
    numeros.slice(0, 6 - indice).split('').forEach((n, k) => (siguientes[indice + k] = n));
    setDigitos(siguientes);
    setError('');
    if (numeros) casillas.current[Math.min(5, indice + numeros.length)]?.focus();
  };

  const codigoBloqueado = intentos === 0 || vigencia === 0;

  const verificar = (e: React.FormEvent) => {
    e.preventDefault();
    void llamar(
      async () => {
        const datos = await recuperacionService.verificarOtp(correo, digitos.join(''));
        setResetToken(datos.reset_token);
        setClave('');
        setRepetida('');
        setPaso(3);
      },
      ({ codigo, detalles }) => {
        // Un fallo de red o de límite no consume el código: se conserva lo digitado.
        if (!codigo.startsWith('OTP_')) return;
        if (codigo === 'OTP_INVALIDO') setIntentos(detalles.intentos_restantes ?? 0);
        if (codigo === 'OTP_BLOQUEADO_INTENTOS') setIntentos(0);
        if (codigo === 'OTP_EXPIRADO') setVenceEn(0);
        setSacudidas((n) => n + 1);
        setDigitos(Array(6).fill(''));
      },
    );
  };

  const larga = clave.length >= 8;
  const coincide = clave.length > 0 && clave === repetida;
  const conSimbolo = /[^\p{L}\p{N}]/u.test(clave);
  const fortaleza = [larga, /\p{L}/u.test(clave) && /\d/.test(clave), conSimbolo, clave.length >= 12].filter(Boolean).length;
  const nivel = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Muy buena'][fortaleza];
  const colorNivel = fortaleza < 2 ? 'bg-estado-error-500' : fortaleza < 3 ? 'bg-estado-alerta-500' : 'bg-estado-ok-500';

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!larga || !coincide) return;
    void llamar(
      async () => {
        await recuperacionService.restablecer({ reset_token: resetToken, password: clave, password_confirmation: repetida });
        setCambiadaEl(new Date().toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }));
        setResetToken('');
        setClave('');
        setRepetida('');
        setPaso(4);
      },
      // El mensaje se mantiene al volver al paso 1 para explicar por qué se reinicia.
      ({ codigo }) => codigo === 'RESET_TOKEN_INVALIDO' && setPaso(1),
    );
  };

  const ayudas: Record<number, { tipo: TipoIlustracion; titulo: string; consejos: Consejo[] }> = {
    1: {
      tipo: 'correo',
      titulo: 'Así de simple',
      consejos: [
        { icono: Mail, titulo: 'Escribe tu correo', detalle: 'El mismo con el que ingresas.' },
        { icono: Inbox, titulo: 'Recibe un código', detalle: 'Llega a tu bandeja de entrada.' },
        { icono: KeyRound, titulo: 'Crea tu clave', detalle: 'Y vuelves a entrar.' },
      ],
    },
    2: {
      tipo: 'codigo',
      titulo: '¿No te llega?',
      consejos: [
        { icono: Inbox, titulo: 'Revisa el spam', detalle: 'A veces se esconde allí.' },
        { icono: Mail, titulo: 'Confirma el correo', detalle: <button type="button" onClick={() => !enviando && irA(1)} className="min-h-tactil underline">Cambiar correo</button> },
        { icono: Clock, titulo: 'Espera un minuto', detalle: 'Luego puedes reenviarlo.' },
      ],
    },
    3: {
      tipo: 'clave',
      titulo: 'Una buena clave',
      consejos: [
        { icono: ShieldCheck, titulo: 'Mezcla', detalle: 'Letras, números y símbolos.' },
        { icono: KeyRound, titulo: 'Que sea única', detalle: 'No la uses en otros sitios.' },
        { icono: Smartphone, titulo: 'Es personal', detalle: 'No la compartas en el turno.' },
      ],
    },
    4: {
      tipo: 'listo',
      titulo: '¡Todo en orden!',
      consejos: [
        { icono: ShieldCheck, titulo: 'Cuenta protegida', detalle: 'Con tu nueva clave.' },
        { icono: LogIn, titulo: 'Siguiente paso', detalle: 'Inicia sesión como siempre.' },
      ],
    },
  };

  return (
    <div className="flex-1 flex flex-col">
      <PasosOnboarding pasos={PASOS} actual={paso} />

      <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4 py-8">
        <div
          key={paso}
          className="w-full max-w-4xl flex flex-col lg:flex-row overflow-hidden rounded-3xl bg-white shadow-[0_18px_44px_rgb(11_35_64/0.14)] animate-entra motion-reduce:animate-none"
        >
          <PanelAyuda {...ayudas[paso]} />

          <section className="flex-1 px-6 sm:px-11 py-9 flex flex-col justify-center [&_form>*]:animate-sube [&_form>*]:motion-reduce:animate-none">
            {paso === 1 && (
              <form onSubmit={enviarCorreo} className="space-y-5">
                <Encabezado etiqueta="PASO 1 DE 4" titulo="¿Olvidaste tu contraseña?">Tranquilo, la recuperas en un momento.</Encabezado>
                <div>
                  <label htmlFor="correo-recuperacion" className={ROTULO}>Correo electrónico</label>
                  <div className="relative">
                    <Mail aria-hidden="true" className="absolute left-4 top-4 size-4 text-aurea-navy" />
                    <input id="correo-recuperacion" type="email" required autoComplete="email" value={correo} maxLength={100} autoFocus disabled={enviando} onChange={(e) => setCorreo(e.target.value)} placeholder="ejemplo@restaurante.pe" className={`${CAMPO} border-tinta-200`} />
                  </div>
                </div>
                {error && <Alerta>{error}</Alerta>}
                <button type="submit" disabled={enviando} className={BOTON}>
                  {enviando ? <Cargando texto="Enviando código…" /> : 'Enviar código'}
                </button>
                <Aviso icono={<UserRound aria-hidden="true" className="size-5" />} titulo="¿Eres parte del equipo y no tienes tu correo?">
                  Pide a tu administrador que restablezca tu clave.
                </Aviso>
                <Link to={ROUTES.LOGIN} className={`${ENLACE} flex items-center justify-center`}>Volver a iniciar sesión</Link>
              </form>
            )}

            {paso === 2 && (
              <form onSubmit={verificar} className="space-y-5">
                <Encabezado etiqueta="PASO 2 DE 4" titulo="Revisa tu correo">
                  Si <strong>{correo}</strong> tiene cuenta, recibirá un código de 6 dígitos.
                </Encabezado>
                {/* La clave vuelve a montar las casillas para repetir la sacudida en cada fallo */}
                <div key={sacudidas} className={`flex gap-2 ${sacudidas ? '!animate-shake motion-reduce:!animate-none' : ''}`}>
                  {digitos.map((digito, i) => (
                    <input
                      key={i}
                      ref={(el) => { casillas.current[i] = el; }}
                      value={digito}
                      autoFocus={i === 0}
                      inputMode="numeric"
                      autoComplete={i === 0 ? 'one-time-code' : 'off'}
                      aria-label={`Dígito ${i + 1} de 6`}
                      disabled={codigoBloqueado || enviando}
                      onChange={(e) => escribir(i, e.target.value)}
                      onFocus={(e) => e.target.select()}
                      onKeyDown={(e) => {
                        if (e.key === 'Backspace' && !digito && i > 0) casillas.current[i - 1]?.focus();
                      }}
                      className={`h-14 sm:h-16 w-full min-w-0 flex-1 rounded-2xl border-2 text-center text-2xl font-bold text-aurea-navy focus:outline-none focus:border-tinta-800 focus:ring-4 focus:ring-tinta-100 disabled:opacity-50 ${
                        error ? 'border-estado-error-300 bg-estado-error-50' : digito ? 'border-tinta-800 bg-tinta-100' : 'border-tinta-100 bg-tinta-50'
                      }`}
                    />
                  ))}
                </div>
                {error && <Alerta>{error}</Alerta>}
                <div className={`flex items-center gap-4 rounded-2xl border px-4 py-3 ${codigoBloqueado ? 'border-estado-error-200 bg-estado-error-50' : 'border-estado-ok-200 bg-estado-ok-50'}`}>
                  <div
                    className="grid size-[66px] shrink-0 place-items-center rounded-full"
                    style={{ background: `conic-gradient(#10b981 ${(vigencia / duracion) * 360}deg, #d1fae5 0)` }}
                  >
                    <span className="grid size-[52px] place-items-center rounded-full bg-white text-sm font-bold text-aurea-navy">{reloj(vigencia)}</span>
                  </div>
                  <div className="text-xs text-aurea-navy">
                    <p className="text-sm font-bold">{codigoBloqueado ? 'El código ya no sirve' : 'El código sigue activo'}</p>
                    <p className="flex items-center gap-2">
                      Te quedan {intentos} {intentos === 1 ? 'intento' : 'intentos'}
                      <span aria-hidden="true" className="flex gap-1">
                        {Array.from({ length: INTENTOS }, (_, i) => (
                          <span key={i} className={`size-2 rounded-full ${i < intentos ? 'bg-estado-ok-500' : 'bg-tinta-200'}`} />
                        ))}
                      </span>
                    </p>
                  </div>
                </div>
                <button type="submit" disabled={enviando || codigoBloqueado || digitos.some((d) => !d)} className={BOTON}>
                  {enviando ? <Cargando texto="Un momento…" /> : 'Verificar código'}
                </button>
                <button type="button" disabled={enviando || espera > 0} onClick={() => void pedirCodigo()} className={`${ENLACE} w-full`}>
                  {espera > 0 ? `Reenviar código en ${reloj(espera)}` : 'Reenviar código'}
                </button>
              </form>
            )}

            {paso === 3 && (
              <form onSubmit={guardar} className="space-y-4">
                <Encabezado etiqueta="PASO 3 DE 4" titulo="Crea tu contraseña">Elige una que recuerdes y que nadie adivine.</Encabezado>
                <div>
                  <label htmlFor="clave-nueva" className={ROTULO}>Nueva contraseña</label>
                  <div className="relative">
                    <Lock aria-hidden="true" className="absolute left-4 top-4 size-4 text-aurea-navy" />
                    <input id="clave-nueva" type={verClave ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} disabled={enviando} value={clave} onChange={(e) => setClave(e.target.value)} className={`${CAMPO} border-tinta-200`} />
                    <button type="button" onClick={() => setVerClave((v) => !v)} aria-label={verClave ? 'Ocultar contraseña' : 'Ver contraseña'} className="absolute right-1 top-0.5 grid size-11 place-items-center text-tinta-500">
                      {verClave ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {clave && (
                    <div className="mt-2 flex items-center gap-1.5">
                      {[0, 1, 2, 3].map((i) => (
                        <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i < fortaleza ? colorNivel : 'bg-tinta-100'}`} />
                      ))}
                      <span className="ml-1.5 text-xs font-bold text-aurea-navy">{nivel}</span>
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor="clave-repetida" className={ROTULO}>Repite la contraseña</label>
                  <div className="relative">
                    <Lock aria-hidden="true" className="absolute left-4 top-4 size-4 text-aurea-navy" />
                    <input id="clave-repetida" type={verClave ? 'text' : 'password'} autoComplete="new-password" required maxLength={72} disabled={enviando} value={repetida} onChange={(e) => setRepetida(e.target.value)} className={`${CAMPO} ${coincide ? 'border-estado-ok-400 bg-estado-ok-50' : 'border-tinta-200'}`} />
                    {coincide && <Check aria-hidden="true" className="absolute right-4 top-3.5 size-5 text-estado-ok-600 animate-pop motion-reduce:animate-none" />}
                  </div>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {[
                    { ok: larga, texto: '8 caracteres o más' },
                    { ok: coincide, texto: 'Las dos coinciden' },
                    { ok: conSimbolo, texto: 'Un símbolo (recomendado)' },
                  ].map(({ ok, texto }) => (
                    <li key={texto} className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${ok ? 'border-estado-ok-200 bg-estado-ok-100 text-estado-ok-700' : 'border-dashed border-tinta-200 bg-tinta-50 text-tinta-500'}`}>
                      {ok && <Check aria-hidden="true" className="size-3.5" />}
                      {texto}
                    </li>
                  ))}
                </ul>
                {error && <Alerta>{error}</Alerta>}
                <button type="submit" disabled={enviando || !larga || !coincide} className={BOTON}>
                  {enviando ? <Cargando texto="Actualizando contraseña…" /> : 'Guardar contraseña'}
                </button>
              </form>
            )}

            {paso === 4 && (
              <div className="space-y-5">
                <Encabezado etiqueta="COMPLETADO" titulo="¡Contraseña actualizada!" exito>Ya puedes volver a tu turno.</Encabezado>
                <dl className="divide-y divide-tinta-100 rounded-2xl border border-tinta-100">
                  <div className="flex items-center gap-4 px-4 py-3">
                    <Mail aria-hidden="true" className="size-5 shrink-0 text-tinta-800" />
                    <div className="min-w-0">
                      <dt className="text-xs text-tinta-400">Cuenta</dt>
                      <dd className="truncate text-sm font-bold text-aurea-navy">{correo}</dd>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 px-4 py-3">
                    <Clock aria-hidden="true" className="size-5 shrink-0 text-tinta-800" />
                    <div>
                      <dt className="text-xs text-tinta-400">Cambio realizado</dt>
                      <dd className="text-sm font-bold text-aurea-navy">{cambiadaEl}</dd>
                    </div>
                  </div>
                </dl>
                <Link to={ROUTES.LOGIN} className={BOTON}>
                  <LogIn aria-hidden="true" className="size-4" />
                  Ir a iniciar sesión
                </Link>
                <Aviso icono={<ShieldCheck aria-hidden="true" className="size-5" />} titulo="¿No fuiste tú?">
                  Avisa a tu administrador de inmediato.
                </Aviso>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
