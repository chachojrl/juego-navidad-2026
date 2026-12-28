import '../public/js/tema.js';
import QRCode from 'qrcode';
import { crearApp } from './app.js';
import { direcciones, urlBase } from './red.js';

/** QR con colores de fondo: los bloques de texto dejan huecos entre líneas en la Terminal de macOS y no se leen. */
function qrTerminal(texto) {
  const { size, data } = QRCode.create(texto, { errorCorrectionLevel: 'L' }).modules; const M = 3; let r = '';
  for (let y = -M; y < size + M; y++) {
    for (let x = -M; x < size + M; x++) r += (x >= 0 && y >= 0 && x < size && y < size && data[y * size + x]) ? '\x1b[48;5;16m  ' : '\x1b[48;5;231m  ';
    r += '\x1b[0m\n';
  }
  return r;
}

async function arrancar() {
  const a = await crearApp();
  const puerto = await a.escuchar();
  const esquema = a.cfg.forzarHttps ? 'https' : 'http';
  const principal = urlBase({ cfg: a.cfg, puerto });
  const otras = direcciones().map((d) => ({ ...d, url: `${esquema}://${d.ip}:${puerto}` })).filter((d) => d.url !== principal);

  console.log(`\n🎄  ${globalThis.fiesta().titulo.toUpperCase()} — el servidor está en marcha\n`);
  console.log(qrTerminal(principal));
  console.log(`   Para todos (misma wifi):   ${principal}`);
  console.log(`   En este ordenador:         ${esquema}://localhost:${puerto}`);
  for (const o of otras) console.log(`   Si la primera no va:       ${o.url}   (${o.nombre})`);
  if (!direcciones().length) console.log('   ⚠️  No detecto ninguna red. Conecta este ordenador a la wifi y reinicia.');
  console.log(`\n   Juegos: ${[...a.juegos.values()].map((j) => j.manifiesto.nombre).join(', ') || 'ninguno'}`);
  for (const f of a.fallidos) console.log(`   ⚠️  Desactivado "${f.id}": ${f.error}`);
  if (a.recuperadas) console.log(`   Salas recuperadas: ${a.recuperadas} (las partidas vuelven en pausa)`);
  console.log('\n   No cierres esta ventana. Para apagar: Ctrl+C\n');

  let cerrando = false;
  const salir = async () => {
    if (cerrando) return; cerrando = true;
    console.log('\nGuardando las salas…');
    setTimeout(() => process.exit(0), 2000).unref();
    await a.cerrar(); process.exit(0);
  };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, salir);
  process.on('unhandledRejection', (e) => console.error('Error no controlado:', e));
  process.on('uncaughtException', (e) => { console.error('Error no controlado:', e); });
}

arrancar().catch((e) => {
  if (e.code === 'EADDRINUSE') console.error(`\n❌ El puerto ${e.port} ya está ocupado. ¿Está el servidor abierto en otra ventana? Si no, pon PORT=3001 en el archivo .env.\n`);
  else console.error(`\n❌ No se pudo arrancar: ${e.message}\n`);
  process.exit(1);
});
