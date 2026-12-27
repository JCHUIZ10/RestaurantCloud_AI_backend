"""Lectura de variables de entorno (ficha del servicio, sección 6)."""

from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    port: int = 8002
    # Conexión con el usuario de la aplicación, sin privilegios de administración.
    database_url: str | None = None
    # En lugar de DATABASE_URL, si la base no admite conexiones externas (hosting): dirección completa de la
    # API privada del núcleo que guarda los resultados, y su secreto HMAC (PRONOSTICO_BD_SECRETO del núcleo).
    resultados_url: str | None = None
    resultados_secreto: str | None = None
    resultados_timeout_segundos: float = Field(default=15, gt=0)
    # Secreto HMAC compartido con el núcleo para las rutas /interno.
    secreto_interno: str
    zona_horaria: str = "America/Lima"
    # Antigüedad máxima aceptada del X-Timestamp de una petición firmada.
    firma_tolerancia_segundos: int = 300
    # Raíz del repositorio de modelos. El esquema elige el adaptador: file:// hoy, gs:// en la etapa 8.
    modelos_repositorio: str
    # En QA con bucket público de solo lectura se activa MODELOS_GCS_ANONIMO=true;
    # en producción (Cloud Run) permanece false para exigir credenciales IAM/ADC.
    modelos_gcs_anonimo: bool = False
    modelos_gcs_timeout_segundos: float = Field(default=10.0, gt=0)
    # ms-analítica: de allí sale la serie de ventas.
    analitica_url: str
    analitica_secreto: str
    analitica_timeout_segundos: float = 10
    # Días de historial que se piden (máximo 730, el límite de ms-analítica). Las variables miran como
    # mucho 63 días atrás, así que 365 da el mismo pronóstico que todo el historial.
    ventana_historial_dias: int = Field(default=365, ge=70, le=730)
    pais_feriados: str = "PE"
    # Cada cuánto, como mucho, se relee el puntero vigente.json de un local, y cuántos locales se guardan en memoria.
    modelos_revisar_segundos: int = Field(default=60, ge=0)
    modelos_max_en_memoria: int = Field(default=50, ge=1)

    @model_validator(mode="after")
    def _exigir_una_base(self):
        if bool(self.database_url) == bool(self.resultados_url):
            raise ValueError("Define DATABASE_URL o RESULTADOS_URL, solo una de las dos.")
        if self.resultados_url and not self.resultados_secreto:
            raise ValueError("RESULTADOS_URL necesita RESULTADOS_SECRETO.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
