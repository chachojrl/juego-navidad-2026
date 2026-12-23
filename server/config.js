import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lee un .env sencillo (CLAVE=valor). Lo que ya esté en el entorno tiene prioridad. */
export function leerEnv(archivo = path.join(RAIZ, '.env')) {
  const salida = {};
  let texto;
  try { texto = fs.readFileSync(archivo, 'utf8'); } catch { return salida; }
  for (const linea of texto.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m) salida[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return salida;
}

export function crearConfig(extra = {}) {
  const env = { ...leerEnv(), ...process.env };
  const puerto = Number(env.PORT || 3000);
  if (!Number.isInteger(puerto) || puerto < 0 || puerto > 65535) {
    throw new Error(`PORT debe ser un número entre 1 y 65535 (ahora vale "${env.PORT}").`);
  }
  return {
    puerto,
    host: env.HOST || '0.0.0.0',
    urlPublica: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
    dirDatos: path.resolve(RAIZ, env.DATA_DIR || 'data'),
    dirJuegos: path.join(RAIZ, 'games'),
    forzarHttps: /^(true|1|si|sí)$/i.test(env.FORCE_HTTPS || ''),
    certificado: env.TLS_CERT_FILE || '',
    clave: env.TLS_KEY_FILE || '',
    // Reglas de sala
    msGraciaDesconexion: 6_000,        // recargar la página no te saca de la ronda
    msRelevoAnfitrion: 60_000,
    msAvisoSalto: 5_000,        // margen al cerrar una fase con gente jugando
    msInactividad: 6 * 3600_000,
    maxSalas: 100,
    // Límites contra abusos
    maxCodigosFallidos: 12,            // por IP y minuto
    maxSalasPorIp: 20,                 // por IP y 10 minutos
    accionesPorSegundo: 12,
    rafagaAcciones: 40,
    // Solo para pruebas: divide la duración de todas las fases.
    aceleracion: 1,
    ...extra,
  };
}
