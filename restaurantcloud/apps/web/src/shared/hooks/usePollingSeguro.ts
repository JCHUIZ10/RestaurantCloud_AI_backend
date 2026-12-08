import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useEnLinea } from './useEnLinea';

export interface OpcionesPollingSeguro {
  /** Espera entre el final de una consulta y el inicio de la siguiente. */
  intervaloMs: number;
  /** Con `false` no consulta (por ejemplo, mientras la caja está cerrada). */
  activo?: boolean;
  /** Fallos seguidos a partir de los cuales se considera que no hay conexión. */
  fallosParaSinConexion?: number;
}

export interface PollingSeguro {
  /** Verdadero tras varios fallos seguidos o si el navegador está sin red. */
  sinConexion: boolean;
  /** Consulta ahora, salvo que ya haya una consulta en curso. */
  refrescar: () => void;
  /**
   * Descarta las respuestas de las consultas ya iniciadas. La página la llama tras una acción
   * o una recarga propia, para que una respuesta anterior no pise datos más nuevos.
   */
  invalidar: () => void;
}

/**
 * Consulta periódica para las pantallas operativas (KDS, Mozo, Caja):
 * - nunca solapa consultas: la siguiente se programa cuando termina la anterior;
 * - descarta respuestas iniciadas antes de `invalidar()`;
 * - se pausa con la pestaña oculta y consulta al volver o al recuperar la red;
 * - expone `sinConexion` para avisar al usuario en vez de mostrar datos viejos en silencio.
 *
 * `consultar` debe lanzar un error si la respuesta no es válida; `aplicar` recibe solo respuestas vigentes.
 */
export function usePollingSeguro<T>(
  consultar: () => Promise<T>,
  aplicar: (datos: T) => void,
  { intervaloMs, activo = true, fallosParaSinConexion = 3 }: OpcionesPollingSeguro
): PollingSeguro {
  const enLinea = useEnLinea();
  const [fallosSeguidos, setFallosSeguidos] = useState(0);

  // Las funciones de la página cambian en cada render: se leen siempre en su última versión.
  const consultarRef = useRef(consultar);
  const aplicarRef = useRef(aplicar);
  useLayoutEffect(() => {
    consultarRef.current = consultar;
    aplicarRef.current = aplicar;
  });

  const epocaRef = useRef(0);
  const enCursoRef = useRef(false);
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  /** Ejecuta una consulta. Devuelve `false` si no se lanzó porque ya había una en curso. */
  const consultarUnaVez = useCallback(async (): Promise<boolean> => {
    if (enCursoRef.current) return false;
    enCursoRef.current = true;
    const epoca = epocaRef.current;
    try {
      const datos = await consultarRef.current();
      if (!montadoRef.current) return true;
      setFallosSeguidos(0);
      if (epoca === epocaRef.current) aplicarRef.current(datos);
    } catch {
      if (montadoRef.current) setFallosSeguidos((n) => n + 1);
    } finally {
      enCursoRef.current = false;
    }
    return true;
  }, []);

  useEffect(() => {
    if (!activo) return;
    let cancelado = false;
    let temporizador: ReturnType<typeof setTimeout> | null = null;

    const visible = () => document.visibilityState === 'visible';

    const programar = () => {
      if (cancelado || !visible() || temporizador !== null) return;
      temporizador = setTimeout(() => {
        temporizador = null;
        void ejecutar();
      }, intervaloMs);
    };

    const ejecutar = async () => {
      if (cancelado) return;
      await consultarUnaVez();
      programar();
    };

    const alCambiarVisibilidad = () => {
      if (visible()) {
        // Al volver a la pestaña se consulta enseguida; si había una en curso, al terminar se reprograma sola.
        if (temporizador !== null) {
          clearTimeout(temporizador);
          temporizador = null;
        }
        if (!enCursoRef.current) void ejecutar();
      } else if (temporizador !== null) {
        clearTimeout(temporizador);
        temporizador = null;
      }
    };

    programar();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      cancelado = true;
      if (temporizador !== null) clearTimeout(temporizador);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [activo, intervaloMs, consultarUnaVez]);

  // Al recuperar la red se consulta enseguida en vez de esperar al siguiente ciclo.
  const enLineaPrevioRef = useRef(enLinea);
  useEffect(() => {
    if (activo && enLinea && !enLineaPrevioRef.current) void consultarUnaVez();
    enLineaPrevioRef.current = enLinea;
  }, [activo, enLinea, consultarUnaVez]);

  const refrescar = useCallback(() => {
    void consultarUnaVez();
  }, [consultarUnaVez]);

  const invalidar = useCallback(() => {
    epocaRef.current += 1;
  }, []);

  return {
    sinConexion: activo && (!enLinea || fallosSeguidos >= fallosParaSinConexion),
    refrescar,
    invalidar,
  };
}
