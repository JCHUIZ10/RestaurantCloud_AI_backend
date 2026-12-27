import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Store,
  X,
} from 'lucide-react';
import { ROUTES } from '@/router/routes.constants';
import { ETIQUETA_ROL, homeDeRol, iniciales } from '@/router/accesoPorRol';
import { useAuthStore } from '@/stores/authStore';
import { useCerrarSesion } from '@/shared/hooks/useCerrarSesion';
import { cn } from '@/shared/utils';
import { CampanaNotificaciones } from '@/components/notificaciones/CampanaNotificaciones';
import { IS_REAL_API } from '@/services/serviceAdapter';
import { BuscadorSecciones, type SeccionBuscable } from './BuscadorSecciones';
import { GRUPOS_ADMIN, LINKS_PROPIETARIO, LINKS_SAAS, type EnlaceMenu, type GrupoMenu } from './menuConsola';
import { conBase } from '@/shared/utils/rutaBase';

// Breakpoint lg de Tailwind: decide dónde se monta la campana para no duplicar su sondeo
const CONSULTA_ESCRITORIO = '(min-width: 1024px)';
// Preferencia del menú contraído, recordada en este navegador
const CLAVE_CONTRAIDO = 'menu_contraido';

function useEsEscritorio() {
  const [esEscritorio, setEsEscritorio] = useState(() => window.matchMedia(CONSULTA_ESCRITORIO).matches);
  useEffect(() => {
    const mq = window.matchMedia(CONSULTA_ESCRITORIO);
    const alCambiar = (e: MediaQueryListEvent) => setEsEscritorio(e.matches);
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, []);
  return esEscritorio;
}

// Botón o enlace del menú contraído: icono con su nombre corto debajo
const CLASE_CONTRAIDO =
  'w-full min-h-14 flex flex-col items-center justify-center gap-1 px-1 rounded-xl text-xs font-semibold text-center leading-tight transition-colors';

export const DashboardLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [contraido, setContraido] = useState(() => localStorage.getItem(CLAVE_CONTRAIDO) === '1');
  const [buscando, setBuscando] = useState(false);
  const [gruposAbiertos, setGruposAbiertos] = useState<string[]>([]);
  // Panel flotante con los enlaces de un grupo cuando el menú está contraído
  const [flotante, setFlotante] = useState<{ grupo: GrupoMenu; top: number } | null>(null);
  const refFlotante = useRef<HTMLDivElement>(null);
  const refDisparador = useRef<HTMLButtonElement | null>(null);
  const location = useLocation();
  const usuario = useAuthStore((s) => s.usuario);
  const cerrarSesion = useCerrarSesion();

  const enAdminLocal = location.pathname.startsWith('/admin');
  const esEscritorio = useEsEscritorio();
  const rol = usuario?.rol;

  // Menú según rol (regla NV5); el propietario que entra a una sede ve el menú de administración
  const consolaSaas = rol === 'admin_saas';
  const consolaPropietario = rol === 'propietario' && !enAdminLocal;
  // Solo la administración de sede tiene menú suficiente para necesitar buscador
  const enConsolaSede = !consolaSaas && !consolaPropietario;
  const grupos = enConsolaSede ? GRUPOS_ADMIN : [];
  const sueltos = consolaSaas ? LINKS_SAAS : consolaPropietario ? LINKS_PROPIETARIO : [];

  // Administración y propietario tienen bandeja; el administrador SaaS no tiene empresa ni sede. Solo con la API real.
  const conBandeja = IS_REAL_API && (rol === 'admin_local' || rol === 'propietario');

  const supervisando = rol === 'propietario' && enAdminLocal;
  const home = homeDeRol(rol);

  const esActivo = (href: string) =>
    location.pathname === href || location.pathname.startsWith(`${href}/`);

  const grupoActivo = grupos.find((g) => g.enlaces.some((e) => esActivo(e.href)));

  const secciones: SeccionBuscable[] = grupos.length
    ? grupos.flatMap((g) => g.enlaces.map((e) => ({ ...e, grupo: g.label })))
    : sueltos;

  // Al navegar se cierran las capas y se despliega el grupo de la página actual (ajuste durante el render)
  const [rutaVista, setRutaVista] = useState('');
  if (rutaVista !== location.pathname) {
    setRutaVista(location.pathname);
    setSidebarOpen(false);
    setFlotante(null);
    const actual = grupoActivo?.label;
    if (actual && !gruposAbiertos.includes(actual)) setGruposAbiertos([...gruposAbiertos, actual]);
  }

  // Ctrl K (o Cmd K) abre el buscador; Escape cierra el menú móvil
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (enConsolaSede && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSidebarOpen(false);
        setFlotante(null);
        setBuscando(true);
      } else if (e.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [enConsolaSede]);

  // El panel flotante recibe el foco y se cierra con Escape o al pulsar fuera
  useEffect(() => {
    if (!flotante) return;
    refFlotante.current?.querySelector('a')?.focus();
    const alPulsarFuera = (e: PointerEvent) => {
      const destino = e.target as Node;
      if (!refFlotante.current?.contains(destino) && !refDisparador.current?.contains(destino)) setFlotante(null);
    };
    const alPulsarTecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setFlotante(null);
      refDisparador.current?.focus();
    };
    document.addEventListener('pointerdown', alPulsarFuera);
    window.addEventListener('keydown', alPulsarTecla);
    return () => {
      document.removeEventListener('pointerdown', alPulsarFuera);
      window.removeEventListener('keydown', alPulsarTecla);
    };
  }, [flotante]);

  const alternarContraido = () => {
    localStorage.setItem(CLAVE_CONTRAIDO, contraido ? '0' : '1');
    setContraido(!contraido);
    setFlotante(null);
  };

  const alternarGrupo = (label: string) =>
    setGruposAbiertos((abiertos) =>
      abiertos.includes(label) ? abiertos.filter((g) => g !== label) : [...abiertos, label]
    );

  const alternarFlotante = (grupo: GrupoMenu, boton: HTMLButtonElement) => {
    refDisparador.current = boton;
    const alto = 64 + grupo.enlaces.length * 44;
    const top = Math.max(8, Math.min(boton.getBoundingClientRect().top, window.innerHeight - alto - 8));
    setFlotante((actual) => (actual?.grupo.label === grupo.label ? null : { grupo, top }));
  };

  const enlaceSuelto = (item: EnlaceMenu) => {
    const Icon = item.icon;
    const activo = esActivo(item.href);
    return (
      <Link
        key={item.href}
        to={item.href}
        onClick={() => setSidebarOpen(false)}
        aria-current={activo ? 'page' : undefined}
        className={cn(
          'min-h-tactil flex items-center gap-3 px-3 rounded-xl text-sm font-medium transition-colors',
          activo
            ? 'bg-aurea-copper text-aurea-navy font-semibold'
            : 'text-white/80 hover:bg-white/10 hover:text-white'
        )}
      >
        <Icon className={cn('w-4 h-4 shrink-0', activo ? 'text-aurea-navy' : 'text-aurea-copper')} />
        <span>{item.label}</span>
      </Link>
    );
  };

  const navegacion = (
    <nav aria-label="Navegación principal" className="flex-1 min-h-0 px-3 py-2 space-y-1 overflow-y-auto">
      {sueltos.map(enlaceSuelto)}
      {grupos.map((grupo) => {
        const Icon = grupo.icon;
        const abierto = gruposAbiertos.includes(grupo.label);
        const actual = grupo === grupoActivo;
        return (
          <div key={grupo.label}>
            <button
              type="button"
              onClick={() => alternarGrupo(grupo.label)}
              aria-expanded={abierto}
              className="w-full min-h-tactil flex items-center gap-3 px-2 rounded-xl text-sm font-semibold text-white text-left hover:bg-white/10 transition-colors"
            >
              <span
                className={cn(
                  'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                  actual ? 'bg-aurea-copper/25 text-aurea-champagne' : 'bg-white/5 text-aurea-copper'
                )}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span className={cn('flex-1', actual && 'text-aurea-champagne')}>{grupo.label}</span>
              <ChevronDown
                className={cn(
                  'w-4 h-4 shrink-0 text-white/50 motion-safe:transition-transform motion-safe:duration-200',
                  !abierto && '-rotate-90'
                )}
                aria-hidden="true"
              />
            </button>
            {abierto && (
              <ul className="ml-7 my-1 pl-3 border-l border-aurea-copper/30 space-y-0.5 motion-safe:animate-fadeIn">
                {grupo.enlaces.map((item) => {
                  const activo = esActivo(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        to={item.href}
                        onClick={() => setSidebarOpen(false)}
                        aria-current={activo ? 'page' : undefined}
                        className={cn(
                          'min-h-tactil lg:min-h-9 flex items-center px-3 rounded-lg text-sm transition-colors',
                          activo
                            ? 'bg-aurea-copper text-aurea-navy font-semibold'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        )}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );

  const navegacionContraida = (
    <nav
      aria-label="Navegación principal"
      onScroll={() => setFlotante(null)}
      className="flex-1 min-h-0 px-1.5 py-2 space-y-1 overflow-y-auto"
    >
      {supervisando && (
        <Link
          to={ROUTES.PROPIETARIO_SEDES}
          aria-label="Volver a mis sedes"
          title="Volver a mis sedes"
          className={cn(CLASE_CONTRAIDO, 'mb-2 border border-aurea-copper/40 text-aurea-champagne hover:bg-white/10')}
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>Mis sedes</span>
        </Link>
      )}
      {sueltos.map((item) => {
        const Icon = item.icon;
        const activo = esActivo(item.href);
        return (
          <Link
            key={item.href}
            to={item.href}
            title={item.label}
            aria-current={activo ? 'page' : undefined}
            className={cn(CLASE_CONTRAIDO, activo ? 'bg-aurea-copper text-aurea-navy' : 'text-white hover:bg-white/10')}
          >
            <Icon className={cn('w-5 h-5', activo ? 'text-aurea-navy' : 'text-aurea-copper')} />
            <span>{item.corto ?? item.label}</span>
          </Link>
        );
      })}
      {grupos.map((grupo) => {
        const Icon = grupo.icon;
        const activo = grupo === grupoActivo;
        const abierto = flotante?.grupo.label === grupo.label;
        return (
          <button
            key={grupo.label}
            type="button"
            title={grupo.label}
            onClick={(e) => alternarFlotante(grupo, e.currentTarget)}
            aria-expanded={abierto}
            aria-current={activo ? 'true' : undefined}
            className={cn(
              CLASE_CONTRAIDO,
              activo ? 'bg-aurea-copper text-aurea-navy' : 'text-white hover:bg-white/10',
              abierto && !activo && 'bg-white/10'
            )}
          >
            <Icon className={cn('w-5 h-5', activo ? 'text-aurea-navy' : 'text-aurea-copper')} />
            <span>{grupo.corto}</span>
          </button>
        );
      })}
    </nav>
  );

  const marca = (compacta: boolean) => (
    <Link
      to={home}
      aria-label={compacta ? 'ÁUREA, ir al inicio' : undefined}
      className={cn('flex items-center gap-2 min-w-0', !compacta && 'flex-1')}
    >
      <img src={conBase('/logo-aurea-oscuro.svg')} alt="" width={40} height={40} className="w-10 h-10 shrink-0" />
      {!compacta && <span className="flex-1 text-center font-serif text-xl tracking-wider text-aurea-champagne truncate">ÁUREA</span>}
    </Link>
  );

  // Tarjeta solo en administración de sede: rótulo, sede y, para el propietario, la salida de la sede
  const sede = enAdminLocal ? usuario?.local?.nombre : undefined;
  const contexto = enConsolaSede && (
    <div className="mx-3 my-3 rounded-xl border border-aurea-copper/30 bg-white/5 overflow-hidden shrink-0">
      <div className="px-3 py-2.5 flex items-center gap-3">
        {sede && (
          <span className="w-9 h-9 rounded-full bg-aurea-copper/20 flex items-center justify-center shrink-0" aria-hidden="true">
            <Store className="w-4 h-4 text-aurea-champagne" />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium text-aurea-copper truncate">Administración de sede</p>
          {sede && <p className="font-serif text-lg leading-tight text-aurea-champagne truncate">{sede}</p>}
        </div>
      </div>
      {supervisando && (
        <Link
          to={ROUTES.PROPIETARIO_SEDES}
          onClick={() => setSidebarOpen(false)}
          className="min-h-tactil flex items-center justify-center gap-2 border-t border-aurea-copper/30 text-sm font-semibold text-aurea-champagne hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Volver a mis sedes</span>
        </Link>
      )}
    </div>
  );

  const botonBuscar = (compacto: boolean) => (
    <button
      type="button"
      onClick={() => {
        setSidebarOpen(false);
        setFlotante(null);
        setBuscando(true);
      }}
      aria-label={compacto ? 'Buscar sección' : undefined}
      aria-keyshortcuts="Control+K"
      title="Buscar sección (Ctrl K)"
      className={cn(
        'min-h-tactil flex items-center rounded-xl text-sm text-white/70 hover:bg-white/10 transition-colors shrink-0',
        compacto ? 'mx-1.5 mt-2 justify-center' : 'mx-3 gap-2 px-3 border border-aurea-copper/30 bg-white/5'
      )}
    >
      <Search className={cn('text-aurea-copper', compacto ? 'w-5 h-5' : 'w-4 h-4')} aria-hidden="true" />
      {!compacto && (
        <>
          <span className="flex-1 text-left">Buscar sección</span>
          <kbd className="font-sans text-xs border border-white/20 rounded-md px-1.5">Ctrl K</kbd>
        </>
      )}
    </button>
  );

  const etiquetaRol = supervisando ? 'Propietario · supervisando' : usuario && ETIQUETA_ROL[usuario.rol];

  // Pie de la sidebar: identidad del usuario y salida
  const pieSesion = (compacto: boolean) => (
    <div
      className={cn(
        'border-t border-white/10 flex items-center gap-2 py-3 shrink-0',
        compacto ? 'flex-col px-1.5' : 'px-3'
      )}
    >
      {usuario && (
        <span
          className="w-9 h-9 rounded-full bg-aurea-champagne flex items-center justify-center font-bold text-sm text-aurea-navy border border-aurea-copper/50 shrink-0"
          title={compacto ? `${usuario.nombre} · ${etiquetaRol}` : undefined}
          aria-hidden="true"
        >
          {iniciales(usuario.nombre)}
        </span>
      )}
      {!compacto && (
        <span className="flex-1 min-w-0 leading-tight">
          <span className="block text-sm font-semibold text-white truncate">{usuario?.nombre}</span>
          <span className="block text-xs text-aurea-champagne/80 truncate">{etiquetaRol}</span>
        </span>
      )}
      <button
        type="button"
        onClick={cerrarSesion}
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
        className="min-h-tactil min-w-tactil flex items-center justify-center rounded-xl text-estado-error-200 hover:bg-estado-error-500/10 hover:text-estado-error-100 transition-colors shrink-0"
      >
        <LogOut className="w-5 h-5" aria-hidden="true" />
      </button>
    </div>
  );

  const IconoContraer = contraido ? PanelLeftOpen : PanelLeftClose;
  const seccionActual = secciones.find((e) => esActivo(e.href))?.label;

  return (
    <div className="min-h-dvh flex bg-aurea-ivory text-aurea-navy">
      {/* Sidebar escritorio: abierta o contraída a una franja de iconos */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col bg-gradient-to-b from-aurea-navy to-tinta-950 text-aurea-ivory border-r border-aurea-copper/30 shrink-0 sticky top-0 h-dvh z-40 motion-safe:transition-[width] motion-safe:duration-200',
          contraido ? 'w-[5.5rem]' : 'w-[17rem]'
        )}
      >
        {/* La campana conserva su posición en el árbol al contraer, para no reabrir su canal */}
        <div
          className={cn(
            'flex items-center gap-1 border-b border-white/10 shrink-0',
            contraido ? 'flex-col py-3' : 'h-16 px-2.5'
          )}
        >
          {marca(contraido)}
          {/* Avisos del personal: siempre a la vista; se monta en un solo sitio según el ancho para no abrir dos canales */}
          {conBandeja && esEscritorio && <CampanaNotificaciones variante="oscura" />}
          <button
            type="button"
            onClick={alternarContraido}
            aria-label={contraido ? 'Expandir menú' : 'Contraer menú'}
            title={contraido ? 'Expandir menú' : 'Contraer menú'}
            className="min-h-tactil min-w-9 flex items-center justify-center rounded-xl text-aurea-copper hover:bg-white/10 transition-colors shrink-0"
          >
            <IconoContraer className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {contraido ? (
          <>
            {enConsolaSede && botonBuscar(true)}
            {navegacionContraida}
          </>
        ) : (
          <>
            {contexto}
            {enConsolaSede && botonBuscar(false)}
            {navegacion}
          </>
        )}
        {pieSesion(contraido)}

        {contraido && flotante && (
          <div
            ref={refFlotante}
            role="group"
            aria-label={flotante.grupo.label}
            style={{ top: flotante.top }}
            className="fixed left-[5.75rem] w-64 rounded-xl border border-aurea-champagne bg-white p-2 text-aurea-navy shadow-2xl"
          >
            <p className="px-3 py-1 font-serif text-lg">{flotante.grupo.label}</p>
            <ul>
              {flotante.grupo.enlaces.map((item) => {
                const Icon = item.icon;
                const activo = esActivo(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      to={item.href}
                      onClick={() => setFlotante(null)}
                      aria-current={activo ? 'page' : undefined}
                      className={cn(
                        'min-h-tactil flex items-center gap-3 px-3 rounded-lg text-sm transition-colors',
                        activo ? 'bg-cobre-100 font-semibold' : 'hover:bg-cobre-50'
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0 text-cobre-600" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {/* Barra mínima solo en móvil/tablet: en escritorio la sidebar ya cumple esta función */}
        <header className="lg:hidden h-14 bg-white/90 backdrop-blur-md border-b border-aurea-copper/20 px-2 sm:px-4 flex items-center justify-between gap-2 sticky top-0 z-30">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
              aria-expanded={sidebarOpen}
              className="min-h-tactil min-w-tactil flex items-center justify-center rounded-lg text-aurea-navy hover:bg-aurea-champagne/40"
            >
              <Menu className="w-6 h-6" aria-hidden="true" />
            </button>
            <span className="font-semibold text-sm sm:text-base truncate">{seccionActual}</span>
          </div>
          {conBandeja && !esEscritorio && <CampanaNotificaciones variante="clara" />}
        </header>

        {/* Drawer móvil */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Menú">
            <div
              className="fixed inset-0 bg-aurea-navy/50 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-72 max-w-[85%] h-dvh bg-gradient-to-b from-aurea-navy to-tinta-950 text-white flex flex-col shadow-2xl">
              <div className="h-16 flex items-center justify-between gap-2 px-4 border-b border-white/10 shrink-0">
                {marca(false)}
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Cerrar menú"
                  className="min-h-tactil min-w-tactil flex items-center justify-center rounded-lg hover:bg-white/10"
                >
                  <X className="w-5 h-5 text-aurea-copper" aria-hidden="true" />
                </button>
              </div>
              {contexto}
              {enConsolaSede && botonBuscar(false)}
              {navegacion}
              {pieSesion(false)}
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {enConsolaSede && buscando && <BuscadorSecciones secciones={secciones} onCerrar={() => setBuscando(false)} />}
    </div>
  );
};
