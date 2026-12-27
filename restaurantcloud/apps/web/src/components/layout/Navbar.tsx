import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogIn, ArrowRight, Sparkles, LayoutGrid, Tag, BookOpen } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ROUTES } from '@/router/routes.constants';
import { conBase } from '@/shared/utils/rutaBase';

// Las anclas (/#seccion) usan <a> nativo para conservar el scroll; las rutas usan Link
const EnlaceNav: React.FC<{
  href: string;
  className?: string;
  'aria-current'?: 'location';
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  children: React.ReactNode;
}> = ({ href, ...props }) =>
  href.includes('#') ? <a href={href} {...props} /> : <Link to={href} {...props} />;

const navLinks = [
  { label: 'Funciones', href: '/#modulos', Icono: LayoutGrid },
  { label: 'IA', href: '/#ia', Icono: Sparkles },
  { label: 'Planes', href: '/#planes', Icono: Tag },
  { label: 'Carta demo', href: '/sede/aurea-miraflores/carta', Icono: BookOpen },
];

const SECCIONES = ['modulos', 'ia', 'planes'];

// La portada contrae el header al desplazarse: las variantes group-data-[compact=true]/header describen esa forma.
const SUAVE = 'duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none';
const FOCO = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-cobre-600';

const HEADER = [
  'group/header sticky top-0 z-50 h-[84px] max-md:h-[72px] isolate pointer-events-none',
  "before:content-[''] before:absolute before:inset-0 before:-z-10 before:bg-aurea-ivory/[0.92] before:backdrop-blur-[14px]",
  'before:border-b before:border-cobre-400/25 before:transition-opacity before:duration-300 data-[compact=true]:before:opacity-0',
].join(' ');

const BARRA = [
  'relative flex items-center justify-between w-full max-w-[1320px] h-[84px] mx-auto px-8 gap-6',
  'border border-transparent pointer-events-auto',
  'transition-[width,max-width,height,transform,border-radius,background-color,box-shadow,border-color]',
  SUAVE,
  'max-[1099px]:px-4 max-[1099px]:gap-3 max-md:h-[72px]',
  // Forma compacta
  'group-data-[compact=true]/header:w-[calc(100%-2rem)] group-data-[compact=true]/header:max-w-[920px]',
  'group-data-[compact=true]/header:h-16 group-data-[compact=true]/header:translate-y-2.5',
  'group-data-[compact=true]/header:px-3.5 group-data-[compact=true]/header:gap-3 group-data-[compact=true]/header:rounded-[20px]',
  'group-data-[compact=true]/header:border-cobre-400/35 group-data-[compact=true]/header:bg-aurea-ivory/95',
  'group-data-[compact=true]/header:backdrop-blur-lg',
  'group-data-[compact=true]/header:shadow-[0_10px_30px_-4px_rgb(11_35_64/0.12),0_2px_8px_-1px_rgb(11_35_64/0.05)]',
  'max-[1099px]:group-data-[compact=true]/header:max-w-[720px]',
  'max-md:group-data-[compact=true]/header:max-w-[400px] max-md:group-data-[compact=true]/header:h-14',
  'max-md:group-data-[compact=true]/header:translate-y-2 max-md:group-data-[compact=true]/header:px-3',
].join(' ');

const MARCA = `flex shrink-0 items-center gap-2 group-data-[compact=true]/header:gap-0 ${FOCO}`;
const NOMBRE_MARCA = [
  'max-w-[110px] overflow-hidden font-sans text-xl max-md:text-[19px] font-semibold tracking-widest text-aurea-navy',
  'transition-[max-width,opacity]',
  SUAVE,
  'max-[1099px]:hidden max-md:inline',
  'group-data-[compact=true]/header:max-w-0 group-data-[compact=true]/header:opacity-0',
].join(' ');

const BOTON = [
  'inline-flex items-center gap-2 h-[46px] rounded-xl text-sm font-bold whitespace-nowrap',
  'group-data-[compact=true]/header:h-10 group-data-[compact=true]/header:px-3 group-data-[compact=true]/header:text-[13px]',
  'max-[1099px]:px-[11px] max-[1099px]:text-[13px]',
  FOCO,
].join(' ');

// Bloque de navegación; aria-current marca dónde está la persona
const BLOQUE = [
  'border border-cobre-100 bg-cobre-50 text-aurea-navy [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-cobre-600',
  'transition-[transform,background-color,border-color,box-shadow] duration-200 motion-reduce:transition-none',
  'hover:-translate-y-0.5 hover:bg-cobre-100 hover:border-cobre-200',
  'aria-[current]:border-aurea-navy aria-[current]:bg-marino aria-[current]:text-aurea-ivory [&_svg]:aria-[current]:text-champan-200',
  'aria-[current]:shadow-[inset_0_-3px_0_theme(colors.cobre.400),0_8px_18px_rgb(11_35_64/0.28)]',
].join(' ');

const ENLACE = `${BOTON} ${BLOQUE} px-4 max-[1099px]:[&_svg]:hidden`;
const ENLACE_MENU = `flex w-full items-center gap-2 h-[46px] px-4 rounded-xl text-base font-bold ${BLOQUE} ${FOCO}`;

const LLAMADA = [
  BOTON,
  'px-5 bg-aurea-navy text-aurea-ivory shadow-[0_4px_12px_rgb(11_35_64/0.18)] [&_svg]:size-4 [&_svg]:text-cobre-400',
  'aria-[current]:shadow-[inset_0_-3px_0_theme(colors.cobre.400),0_8px_18px_rgb(11_35_64/0.28)] max-[1099px]:[&_svg]:hidden',
].join(' ');

const GRUPO = 'flex items-center max-md:hidden max-[1099px]:gap-1.5';

export const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [seccionActiva, setSeccionActiva] = useState<string | null>(null);
  const pendingScroll = useRef<(() => void) | null>(null);
  const reduceMotion = useReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();
  const isLanding = location.pathname === '/';
  const esActivo = (href: string) => isLanding && href === `/#${seccionActiva}`;
  const enLogin = location.pathname === ROUTES.LOGIN;
  const enRegistro = location.pathname === ROUTES.REGISTRO;

  useEffect(() => {
    if (!isLanding) {
      pendingScroll.current = null;
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      // Separate entry/exit thresholds avoid flicker near the top of the page.
      setIsCompact((compact) => window.scrollY > (compact ? 24 : 80));
      // Sección que cruza el primer tercio de la pantalla: es la que se está leyendo
      const linea = window.innerHeight * 0.35;
      const actual = SECCIONES.find((id) => {
        const caja = document.getElementById(id)?.getBoundingClientRect();
        return caja !== undefined && caja.top <= linea && caja.bottom > linea;
      });
      setSeccionActiva(actual ?? null);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(frame);
      pendingScroll.current = null;
    };
  }, [isLanding]);

  const scrollAfterMenuClose = (action: () => void) => {
    pendingScroll.current = null;
    if (isOpen) {
      // Removing a focused menu link can interrupt a running browser scroll.
      pendingScroll.current = action;
      setIsOpen(false);
    } else {
      action();
    }
  };

  const handleMenuExit = () => {
    const action = pendingScroll.current;
    pendingScroll.current = null;
    action?.();
  };

  const handleHomeClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!isLanding) {
      setIsOpen(false);
      return;
    }
    event.preventDefault();
    scrollAfterMenuClose(() => {
      if (location.hash) navigate('/', { preventScrollReset: true });
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  };

  const handleSectionClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!href.startsWith('/#')) {
      pendingScroll.current = null;
      setIsOpen(false);
      return;
    }
    event.preventDefault();
    const sectionId = href.slice(2);
    if (isLanding) {
      const section = document.getElementById(sectionId);
      scrollAfterMenuClose(() => {
        navigate(href, { preventScrollReset: true });
        if (section) {
          section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        }
      });
    } else {
      scrollAfterMenuClose(() => {
        navigate(href);
      });
    }
  };

  return (
    <header data-compact={isLanding && isCompact} className={HEADER}>
      <div className={BARRA}>
        {/* Use the existing app artwork, rather than reconstructing its identity. */}
        <Link to="/" aria-label="AUREA, ir al inicio" onClick={handleHomeClick} className={MARCA}>
          <img src={conBase('/favicon.ico')} alt="" width={32} height={32} className="h-8 w-8 object-contain" />
          <span aria-hidden="true" className={NOMBRE_MARCA}>AUREA</span>
        </Link>

        {/* Navegación Desktop */}
        <nav className={`${GRUPO} gap-6 group-data-[compact=true]/header:gap-1.5`}>
          {navLinks.map(({ label, href, Icono }) => (
            <EnlaceNav
              key={label}
              href={href}
              aria-current={esActivo(href) ? 'location' : undefined}
              onClick={(event) => handleSectionClick(event, href)}
              className={ENLACE}
            >
              <Icono aria-hidden="true" />
              <span>{label}</span>
            </EnlaceNav>
          ))}
        </nav>

        {/* Acciones Rápidas Desktop */}
        <div className={`${GRUPO} gap-3 group-data-[compact=true]/header:gap-2`}>
          <Link
            to={ROUTES.LOGIN}
            aria-current={enLogin ? 'page' : undefined}
            onClick={() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' })}
            className={ENLACE}
          >
            <LogIn aria-hidden="true" />
            <span>Iniciar Sesión</span>
          </Link>

          <Link
            to={ROUTES.REGISTRO}
            aria-current={enRegistro ? 'page' : undefined}
            onClick={() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' })}
            className={`${LLAMADA} group`}
          >
            <span>Crear Restaurante</span>
            <ArrowRight aria-hidden="true" className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Botón Hamburguesa Móvil */}
        <div className="hidden max-md:flex items-center gap-2">
          <Link
            to={ROUTES.LOGIN}
            onClick={() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' })}
            className="p-2 text-xs font-semibold text-aurea-navy bg-aurea-champagne/40 rounded-lg border border-aurea-copper/30"
          >
            Login
          </Link>

          <button
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label="Abrir menú"
            aria-expanded={isOpen}
            aria-controls="public-mobile-menu"
            className="p-2.5 rounded-lg text-aurea-navy hover:bg-aurea-champagne/40 transition-colors focus:outline-none"
          >
            {isOpen ? <X className="w-6 h-6 text-aurea-copper" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Menú Lateral / Drawer Móvil */}
      <AnimatePresence onExitComplete={handleMenuExit}>
        {isOpen && (
          <motion.div
            id="public-mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.25 }}
            className="md:hidden absolute top-[calc(100%+8px)] inset-x-3 max-h-[calc(100dvh-6rem)] overflow-y-auto pointer-events-auto rounded-[20px] border border-cobre-400/30 bg-aurea-ivory shadow-[0_16px_36px_rgb(11_35_64/0.14)] px-4 pt-3 pb-6 space-y-4"
          >
            <nav className="flex flex-col space-y-3">
              {navLinks.map(({ label, href, Icono }) => (
                <EnlaceNav
                  key={label}
                  href={href}
                  aria-current={esActivo(href) ? 'location' : undefined}
                  onClick={(event) => handleSectionClick(event, href)}
                  className={ENLACE_MENU}
                >
                  <Icono aria-hidden="true" />
                  <span>{label}</span>
                </EnlaceNav>
              ))}
            </nav>

            <div className="pt-3 border-t border-aurea-copper/20 flex flex-col gap-2.5">
              <Link
                to={ROUTES.REGISTRO}
                onClick={() => {
                  setIsOpen(false);
                  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold text-aurea-ivory bg-aurea-navy shadow-md"
              >
                <Sparkles className="w-4 h-4 text-aurea-copper" />
                Registrar Restaurante (Prueba Gratis)
              </Link>

              <Link
                to={ROUTES.LOGIN}
                onClick={() => {
                  setIsOpen(false);
                  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold text-aurea-navy border border-aurea-navy/20 hover:bg-aurea-champagne/20"
              >
                <LogIn className="w-4 h-4 text-aurea-copper" />
                Acceso para Propietarios y Personal
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
