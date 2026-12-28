# Cómo añadir un juego

El núcleo (`server/` y `public/`) se ocupa de salas, jugadores, conexión, relojes, copias de seguridad y ranking. Un juego solo aporta sus reglas y sus pantallas. **No hace falta tocar el núcleo.**

## En cinco pasos

1. Copia `games/_plantilla` como `games/mi-juego` (minúsculas, números y guiones).
2. En `manifest.json`, pon en `"id"` **el mismo nombre que la carpeta**.
3. Edita `servidor.js` (reglas) y `cliente/` (pantallas).
4. Prueba con `node --test games/mi-juego/tests/*.test.js`.
5. Reinicia el servidor. El juego sale en el catálogo del anfitrión.

Si algo está mal, el servidor arranca igual, desactiva ese juego y dice el motivo en la ventana. Las carpetas que empiezan por `_` se ignoran.

## Archivos

| Archivo | Para qué |
|---|---|
| `manifest.json` | Nombre, descripción, mínimo de jugadores, duración, opciones y equipos |
| `servidor.js` | Exporta `crear(ctx)`. Aquí se decide **todo**: puntos, turnos y resultados |
| `cliente/jugador.js` | Pantalla del móvil. Exporta `crearVista(api)` |
| `cliente/tele.js` | Pantalla de la tele. Exporta `crearVista(api)` |
| `cliente/estilos.css` | Estilos |
| `contenido/*.json` | Datos. Llegan al servidor como `ctx.contenido.<archivo>` y **nunca** se publican |
| `tests/*.test.js` | Pruebas; `npm test` las encuentra solas |

Solo la carpeta `cliente/` es accesible desde el navegador. No pongas ahí respuestas ni secretos.

## manifest.json

- `opciones`: cada una con `id`, `etiqueta`, `defecto` y `valores` (`[{ "valor", "etiqueta" }]`). El valor elegido llega en `ctx.opciones.<id>`.
  - Con `"tipo": "varias"` se pueden marcar varios valores: `defecto` es una lista y `minimo` fija cuántos deben quedar.
- `ayuda` (muy recomendable): `{ "objetivo": "...", "resumen": ["..."], "secciones": [{ "titulo": "...", "puntos": ["..."] }] }`. Sale en la sala, en la tele antes de empezar y en el botón **?**.
- `controles` (opcional): botones propios para el anfitrión, `[{ "id", "etiqueta", "ayuda" }]`. Necesitan los métodos `getHostControls` y `onHostAction`.
- `premios` (opcional): premios para la gala final, `[{ "id", "titulo", "uno", "varios" }]`. `uno` y `varios` son la unidad («acierto», «aciertos»). Se suman los de todas las partidas; con `"mejor": true` cuenta solo la mejor. Lo que ha hecho cada persona se entrega en `getResults().meritos`.
- `duracionCorta` (opcional): para la tarjeta del juego, como `"15-20 min"`. Si además pones un dibujo en `cliente/icono.svg` (160 × 90, con fondo), sale en la tarjeta. La sala agrupa sola los juegos: con `equipos`, en «Por equipos»; sin ellos, en «Todos contra todos».
- `equipos` (opcional): `[{ "id", "nombre", "icono" }]`. Si existe, la sala muestra el selector de equipo y el anfitrión puede mover gente. `minPorEquipo` fija el mínimo por equipo. Los iconos están en `public/js/iconos.js`. Con `"color": "#ffc247"` (claro, porque lleva texto oscuro encima) das color a cada equipo en la sala. Con `"equiposAlAzar": true` el anfitrión puede repartirlos por sorteo.

## Contrato del servidor

`crear(ctx)` devuelve un objeto con estos doce métodos, todos obligatorios:

| Método | Cuándo se llama |
|---|---|
| `init()` | Al crear la partida. Prepara el estado |
| `start()` | Justo después. Arranca la primera fase |
| `onAction(id, tipo, datos)` | Alguien hace algo. Devuelve `{ ok: true }` o `{ error: 'mensaje' }` |
| `onTimeout()` | Se acaba el tiempo de la fase **o el anfitrión la salta** |
| `onPlayerJoin(id)` | Entra alguien con la partida en marcha |
| `onPlayerLeave(id, definitivo)` | Se va o lleva unos segundos desconectado |
| `onPlayerReconnect(id)` | Vuelve |
| `getPublicState()` | Lo que ve todo el mundo, incluida la tele |
| `getPlayerState(id)` | Lo que ve solo esa persona |
| `serialize()` | Estado en JSON para la copia de seguridad |
| `restore(datos)` | Recupera ese estado tras un reinicio |
| `getResults()` | Al terminar: `{ jugadores: [{ id, puntos, gana }] }` para el ranking. Con `premios`, añade `meritos: { idPremio: { idJugador: numero } }` |

Métodos opcionales:

- `onTeamChange(id)`: el anfitrión ha cambiado a alguien de equipo.
- `hasPending()`: `true` si queda gente por jugar en la fase. Entonces, al saltar, el núcleo deja 5 segundos.
- `getHostControls()`: lista de `id` de `controles` que se pueden usar ahora.
- `onHostAction(id)`: ejecuta uno y devuelve `{ ok: true, aviso: 'Texto que verá toda la sala' }`.

Si una fase no tiene reloj, el anfitrión ve un botón **Continuar** que llama a `onTimeout()`. Si lo que se espera es a un jugador, devuelve `sinReloj: true` en `getPublicState()` y ese botón no sale. Con `continuar: 'Siguiente ronda'` cambias su texto. En las fases muy cortas, `sinCuenta: true` quita la cuenta atrás de los últimos cinco segundos.

También se puede exportar `heredar(memoria, historial)`, que rellena el historial con las salas guardadas la primera vez que se crea.

También se puede exportar `validarContenido(contenido)`, que lanza un error si los JSON están mal.

### Lo que ofrece `ctx`

- `jugadores()` y `jugador(id)`: `{ id, nombre, equipo, conectado }`.
- `opciones`, `contenido` y `memoria` (objeto que se conserva entre partidas de la misma sala, útil para no repetir preguntas).
- `historial`: objeto que comparten **todas las salas** de este juego y se conserva al reiniciar. No guardes en él nombres ni datos de jugadores.
- `iniciarTiempo(ms)`, `ampliarTiempo(ms)`, `pararTiempo()` y `transcurrido()`. Hay un solo reloj por partida y la pausa ya está resuelta.
- `cambio()`: avisa de que hay que enviar el nuevo estado.
- `efecto({ tipo, ... })`: suceso puntual para animaciones y sonidos. Lo reciben todos: sin secretos.
- `terminar()`: fin de la partida.
- `azar()`, `limpiarTexto(texto, max)` y `clave(texto)` (para comparar sin tildes ni mayúsculas).

## Contrato de las pantallas

`crearVista(api)` devuelve `{ pintar(estado), efecto(e)?, desmontar()? }`.

- `pintar` recibe `{ sala, juego, yo }` y devuelve la pantalla **entera** hecha con `h('etiqueta', { atributos }, ...hijos)`. El núcleo solo cambia lo que sea distinto, así que no se pierde el foco ni lo que se está escribiendo.
- `data-k` identifica un elemento entre repintados. Úsalo en listas y pon uno distinto por fase para que se cree de nuevo.
- `api` (móvil): `enviar(tipo, datos)`, `repintar()`, `sonidos`, `confeti`, `menosMovimiento()`, `avisar(texto)` y `elegirEquipo(id)`.
- `h` escribe siempre texto, nunca HTML. No uses `innerHTML` ni atributos `style`; la política de seguridad bloquea los estilos en línea. Para valores variables, `vars: { '--ancho': '50%' }`.

## Reglas de oro

1. **Máquina de estados.** Guarda la fase y rechaza cualquier acción que no le toque.
2. **No te fíes del navegador.** Comprueba en `onAction` quién lo pide y qué manda.
3. **Nada secreto en `getPublicState`.** Tampoco pistas, como un orden que delate la solución.
4. **Toda fase con reloj**, y con un resultado sensato si nadie hace nada.
5. **Estado en JSON puro**: sin `Map`, fechas, funciones ni clases.
6. **Porcentajes y no totales** si los equipos pueden ser desiguales.
7. No uses en el navegador funciones que exijan HTTPS (`crypto.randomUUID`, portapapeles, Wake Lock, service workers).

`games/duelo-generaciones` es un ejemplo completo con equipos, votaciones y cinco pruebas en módulos separados. `games/saco-de-palabras` es más corto y enseña información distinta a cada equipo: buen punto de partida.

## Cifras que suben solas

En las vistas, `cifra(valor)` de `/js/dom.js` pinta un número que corre hasta su valor nuevo. Úsalo para los marcadores.
