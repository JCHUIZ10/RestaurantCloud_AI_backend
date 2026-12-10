import type { ComponentType } from 'react';
import {
  BarChart3,
  Building2,
  CalendarCheck2,
  Clock,
  CreditCard,
  FileX2,
  Flame,
  FolderTree,
  LayoutGrid,
  Package,
  Receipt,
  Tag,
  TrendingUp,
  Truck,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { ROUTES } from '@/router/routes.constants';

type Icono = ComponentType<{ className?: string }>;

export interface EnlaceMenu {
  label: string;
  /** Nombre abreviado para el menú contraído */
  corto?: string;
  href: string;
  icon: Icono;
}

export interface GrupoMenu {
  label: string;
  corto: string;
  icon: Icono;
  enlaces: EnlaceMenu[];
}

// Consola Global SaaS (Catálogo de Planes diferido para próximo entregable)
export const LINKS_SAAS: EnlaceMenu[] = [
  { label: 'Supervisión de tenants', corto: 'Tenants', href: ROUTES.SAAS_TENANTS, icon: Building2 },
];

// Consola Propietario (Resumen General diferido para próxima unidad)
export const LINKS_PROPIETARIO: EnlaceMenu[] = [
  { label: 'Mis sedes', corto: 'Sedes', href: ROUTES.PROPIETARIO_SEDES, icon: Building2 },
  { label: 'Predicción', href: ROUTES.PROPIETARIO_PREDICCION, icon: TrendingUp },
  { label: 'Administradores', corto: 'Admins', href: ROUTES.PROPIETARIO_ADMINISTRADORES, icon: Users },
  { label: 'Suscripción', corto: 'Plan', href: ROUTES.PROPIETARIO_SUSCRIPCION, icon: CreditCard },
];

// Consola Admin de Local, agrupada por área de trabajo.
export const GRUPOS_ADMIN: GrupoMenu[] = [
  {
    label: 'Salón y reservas',
    corto: 'Salón',
    icon: LayoutGrid,
    enlaces: [
      { label: 'Plano de mesas', href: ROUTES.ADMIN_PLANO_MESAS, icon: LayoutGrid },
      { label: 'Horario y feriados', href: ROUTES.ADMIN_HORARIO, icon: Clock },
      { label: 'Políticas de reserva', href: ROUTES.ADMIN_POLITICAS_RESERVA, icon: CalendarCheck2 },
    ],
  },
  {
    label: 'Carta',
    corto: 'Carta',
    icon: UtensilsCrossed,
    enlaces: [
      { label: 'Categorías del menú', href: ROUTES.ADMIN_CATEGORIAS, icon: FolderTree },
      { label: 'Productos y recetas', href: ROUTES.ADMIN_CARTA, icon: UtensilsCrossed },
      { label: 'Planificar la semana', href: ROUTES.ADMIN_PLANIFICAR_SEMANA, icon: TrendingUp },
      { label: 'Promociones', href: ROUTES.ADMIN_PROMOCIONES, icon: Tag },
    ],
  },
  {
    label: 'Inventario',
    corto: 'Inventario',
    icon: Package,
    enlaces: [
      { label: 'Insumos e inventario', href: ROUTES.ADMIN_INVENTARIO, icon: Package },
      { label: 'Proveedores', href: ROUTES.ADMIN_PROVEEDORES, icon: Truck },
      { label: 'Compras', href: ROUTES.ADMIN_COMPRAS, icon: Receipt },
    ],
  },
  {
    label: 'Caja y reportes',
    corto: 'Caja',
    icon: Wallet,
    enlaces: [
      { label: 'Reportes de ventas', href: ROUTES.ADMIN_REPORTES_VENTAS, icon: BarChart3 },
      { label: 'Flujo de caja y cierres Z', href: ROUTES.ADMIN_FLUJO_CAJA, icon: CreditCard },
      { label: 'Métodos de pago', href: ROUTES.ADMIN_METODOS_PAGO, icon: Wallet },
      { label: 'Auditoría de anulaciones', href: ROUTES.ADMIN_ANULACIONES, icon: FileX2 },
    ],
  },
  {
    label: 'Equipo y cocina',
    corto: 'Equipo',
    icon: Users,
    enlaces: [
      { label: 'Personal de sede', href: ROUTES.ADMIN_PERSONAL, icon: Users },
      { label: 'Tiempos de cocina', href: ROUTES.ADMIN_CONFIGURACION_KDS, icon: Flame },
    ],
  },
];
