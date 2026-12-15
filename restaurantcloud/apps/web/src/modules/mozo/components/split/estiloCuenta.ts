/** Color que identifica a cada cuenta en los dos pasos del reparto. */
const ESTILOS = [
  { cabecera: 'bg-tinta-50', numero: 'bg-aurea-navy text-aurea-champagne', filete: 'border-l-aurea-navy' },
  { cabecera: 'bg-cobre-50', numero: 'bg-cobre-600 text-white', filete: 'border-l-cobre-600' },
  { cabecera: 'bg-champan-100', numero: 'bg-cobre-800 text-aurea-champagne', filete: 'border-l-cobre-800' },
  { cabecera: 'bg-tinta-100', numero: 'bg-tinta-500 text-white', filete: 'border-l-tinta-500' },
];

export const estiloCuenta = (numero: number) => ESTILOS[(numero - 1) % ESTILOS.length];
