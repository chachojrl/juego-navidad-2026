import { almacen } from './dom.js';

/** Conexión con reintentos. `alConectar` se llama en cada conexión, también tras un corte. */
export function conectar(alConectar) {
  const socket = window.io({ reconnectionDelay: 500, reconnectionDelayMax: 3000, timeout: 8000 });
  const pedir = (evento, datos = {}) => new Promise((ok) => {
    if (!socket.connected) { ok({ ok: false, error: 'Sin conexión con el servidor. Reintentando…', corte: true }); return; }
    let hecho = false; const fin = (r) => { if (!hecho) { hecho = true; clearTimeout(t); ok(r); } };
    const t = setTimeout(() => fin({ ok: false, error: 'El servidor no contesta. Inténtalo otra vez.', corte: true }), 8000);
    socket.emit(evento, datos, fin);
  });
  if (alConectar) { socket.on('connect', alConectar); if (socket.connected) alConectar(); }
  // Al desbloquear el móvil no se espera al siguiente reintento.
  const despertar = () => { if (!document.hidden && !socket.connected && socket.active) { socket.disconnect(); socket.connect(); } };
  document.addEventListener('visibilitychange', despertar);
  window.addEventListener('online', despertar);
  return { socket, pedir };
}

const k = (codigo) => `nochebuena:sesion:${codigo}`;
export const sesion = {
  leer: (codigo) => almacen(k(codigo)),
  guardar: (codigo, datos) => { almacen(k(codigo), datos); almacen('nochebuena:ultima', { codigo, nombre: datos.nombre }); },
  borrar: (codigo) => { almacen(k(codigo), null); const u = almacen('nochebuena:ultima'); if (u && u.codigo === codigo) almacen('nochebuena:ultima', null); },
  ultima: () => almacen('nochebuena:ultima'),
};
/** "ab c-23" -> "ABC23" */
export const limpiarCodigo = (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
export const codigoDeRuta = () => limpiarCodigo(decodeURIComponent(location.pathname.split('/')[2] || ''));
