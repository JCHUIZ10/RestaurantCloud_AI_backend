// Prueba de carga de solo lectura (plan P6, T1). Ver implementacion/doc-despliegue/etapa-6-pruebas-tecnicas/plan.md
// Uso (desde restaurantcloud/scripts/carga):
//   docker run --rm -v "$PWD:/guion" -w /guion -e VUS=10 -e CORREO=... -e CLAVE=... -e SALIDA=/guion/r.json grafana/k6:1.3.0 run carga-aurea.js
// No imprime ni guarda tokens.
import http from 'k6/http';
import { sleep, fail } from 'k6';
import exec from 'k6/execution';
import { Counter, Rate, Trend } from 'k6/metrics';

const API = `${__ENV.API || 'https://api.aurea.it.com'}/api/v1`;
const VUS = Number(__ENV.VUS || 10);
const SUBIDA = Number(__ENV.SUBIDA || 15);
const ESTABLE = Number(__ENV.ESTABLE || 120);

const duracion = new Trend('duracion', true); // M1
const errores = new Rate('errores'); // M2: 5xx o sin respuesta
const peticiones = new Counter('peticiones'); // M3
const limitadas = new Counter('limitadas'); // 429
const otras = new Counter('otras'); // resto de 4xx

const RUTAS = [
  { peso: 35, servicio: 'nucleo', nombre: 'productos', ruta: '/admin/productos', token: 'token' },
  { peso: 20, servicio: 'nucleo', nombre: 'pisos', ruta: '/admin/pisos', token: 'token' },
  { peso: 15, servicio: 'nucleo', nombre: 'me', ruta: '/auth/me', token: 'token' },
  { peso: 10, servicio: 'nucleo', nombre: 'planes', ruta: '/public/planes' },
  { peso: 10, servicio: 'analitica', nombre: 'resumen', ruta: '/analitica/ventas/resumen?desde=2026-11-20&hasta=2026-12-19', token: 'jwt' },
  { peso: 10, servicio: 'notificaciones', nombre: 'bandeja', ruta: '/notificaciones', token: 'jwt' },
];
const SERVICIOS = ['nucleo', 'analitica', 'notificaciones'];

// Los umbrales son los objetivos fijados en el plan y, a la vez, hacen que k6 calcule cada submétrica.
const umbrales = {
  errores: [{ threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '15s' }], // parada de seguridad
  'errores{fase:estable}': ['rate<0.01'],
  'peticiones{fase:estable}': ['count>0'],
  'duracion{fase:estable}': ['p(95)<1000'],
};
for (const s of SERVICIOS) umbrales[`duracion{fase:estable,servicio:${s}}`] = ['p(95)<1000'];
for (const r of RUTAS) umbrales[`duracion{fase:estable,ruta:${r.nombre}}`] = ['p(95)>=0'];

export const options = {
  scenarios: {
    carga: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [{ duration: `${SUBIDA}s`, target: VUS }, { duration: `${ESTABLE}s`, target: VUS }],
      gracefulRampDown: '5s',
    },
  },
  thresholds: umbrales,
  summaryTrendStats: ['count', 'avg', 'min', 'p(50)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  const r = http.post(`${API}/auth/login`, JSON.stringify({ correo: __ENV.CORREO, password: __ENV.CLAVE }), {
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  });
  if (r.status !== 200) fail(`login: ${r.status}`);
  const d = r.json('datos');
  return { token: d.token, jwt: d.jwt };
}

export default function (sesion) {
  let azar = Math.random() * 100;
  const r = RUTAS.find((x) => (azar -= x.peso) < 0) || RUTAS[0];
  const headers = { Accept: 'application/json' };
  if (r.token) headers.Authorization = `Bearer ${sesion[r.token]}`;

  const fase = exec.instance.currentTestRunDuration >= SUBIDA * 1000 ? 'estable' : 'subida';
  const tags = { fase, servicio: r.servicio, ruta: r.nombre };
  const res = http.get(`${API}${r.ruta}`, { headers, tags: { name: r.nombre } });

  peticiones.add(1, tags);
  errores.add(res.status === 0 || res.status >= 500, tags);
  if (res.status === 429) limitadas.add(1, tags);
  else if (res.status >= 400 && res.status < 500) otras.add(1, tags);
  if (res.status === 200) duracion.add(res.timings.duration, tags);

  sleep(2 + Math.random() * 2);
}

export function teardown(sesion) {
  http.post(`${API}/auth/logout`, null, { headers: { Authorization: `Bearer ${sesion.token}` } });
}

export function handleSummary(datos) {
  delete datos.setup_data; // contiene los tokens
  const m = datos.metrics;
  const v = (n) => (m[n] ? m[n].values : {});
  const ms = (x) => (x === undefined ? '-' : Math.round(x));
  let t = `\n=== ${VUS} usuarios · fase estable ${ESTABLE}s ===\n`;
  for (const [etiqueta, clave] of [['total', 'duracion{fase:estable}'], ...SERVICIOS.map((s) => [s, `duracion{fase:estable,servicio:${s}}`]), ...RUTAS.map((r) => [`  ${r.nombre}`, `duracion{fase:estable,ruta:${r.nombre}}`])]) {
    const d = v(clave);
    t += `${etiqueta.padEnd(18)} n=${String(d.count || 0).padStart(5)}  p50=${ms(d['p(50)'])} ms  p95=${ms(d['p(95)'])} ms  max=${ms(d.max)} ms\n`;
  }
  const n = v('peticiones{fase:estable}').count || 0;
  t += `rendimiento        ${(n / ESTABLE).toFixed(2)} peticiones/s (${n} en ${ESTABLE}s)\n`;
  t += `errores 5xx/red    ${((v('errores{fase:estable}').rate || 0) * 100).toFixed(2)} %\n`;
  t += `429: ${v('limitadas').count || 0} · otros 4xx: ${v('otras').count || 0}\n`;
  const salida = { stdout: t };
  if (__ENV.SALIDA) salida[__ENV.SALIDA] = JSON.stringify(datos, null, 1);
  return salida;
}
