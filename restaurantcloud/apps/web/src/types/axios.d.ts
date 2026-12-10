import 'axios';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    /** La petición ya se reintentó tras un 401: si vuelve a fallar se rechaza sin otro intento. */
    _reintentado?: boolean;
  }
}
