# Nochebuena y Nochevieja 2026: juegos en familia

Una web de juegos para las noches del 24 y del 31. **Un ordenador hace de servidor** y los demás entran con el navegador del móvil, sin instalar nada. La tele puede mostrar el tablero. Una vez instalado, no necesita internet, solo la wifi de casa.

Quien crea la sala elige a qué se juega, y puede cambiar entre partidas sin perder el ranking de la noche:

- **Duelo de generaciones**: concurso de Jóvenes contra Mayores (de 2 a 30 personas, 35 a 45 minutos).
- **El saco de palabras**: uno explica y su equipo adivina en voz alta, con frases, con una palabra y con mímica (de 4 a 30 personas, unos 25 minutos).
- **¿Quién lo dijo?**: cada uno responde en secreto a preguntas sobre su vida y los equipos adivinan de quién es cada respuesta (de 4 a 30 personas, 15 a 25 minutos).
- **Código Nochebuena**: el capitán da una pista de una palabra y su equipo busca las suyas en un tablero de 25, sin tocar el carbón (de 4 a 30 personas, 15 a 20 minutos por tablero).
- **El último en pie**: verdadero o falso para todos a la vez; quien falla cae y su casa se apaga en la tele (de 3 a 30 personas, unos 5 minutos por manga).
- **Bingo familiar**: cada uno lleva su cartón en el móvil y la tele saca las bolas del bombo; para todas las edades (de 2 a 30 personas, 6 a 10 minutos por cartón).
- **¿Quién de nosotros?**: sale una pregunta sobre la familia y todos votan a la vez a quién le pega más; puntúa coincidir con la mayoría (de 3 a 30 personas, 5 a 10 minutos).
- **La mentira**: inventáis finales falsos para una pregunta rara y hay que encontrar el verdadero (de 3 a 30 personas, 15 a 25 minutos).
- **Pinta y adivina**: una persona de cada equipo dibuja la misma palabra a la vez y gana el equipo que la adivine antes (de 4 a 30 personas, 15 a 25 minutos).

## Instalar (hazlo hoy, con internet)

### 1. Instala Node.js (versión 20 o posterior)

- **Windows y macOS:** entra en <https://nodejs.org>, descarga la versión **LTS** y pulsa «Siguiente» hasta el final.
- **Linux (Ubuntu, Debian):** `sudo apt install nodejs npm`. Si `node -v` muestra una versión menor que 20, usa el instalador de <https://nodejs.org>.

### 2. Descarga esta carpeta

En GitHub: botón verde **Code**, **Download ZIP**, y descomprímelo. En Windows usa «Extraer todo»; no lo abras dentro del ZIP.

### 3. Abre una terminal en la carpeta

- **Windows:** abre la carpeta en el Explorador, escribe `cmd` en la barra de direcciones y pulsa Intro.
- **macOS:** abre Terminal, escribe `cd ` (con un espacio), arrastra la carpeta a la ventana y pulsa Intro.
- **Linux:** clic derecho en la carpeta, «Abrir en una terminal».

### 4. Instala las piezas (solo la primera vez)

```bash
npm install --omit=dev
```

## Jugar

```bash
npm start
```

Verás un QR y varias direcciones. **No cierres esa ventana** en toda la noche.

1. En tu móvil u ordenador, abre la dirección «Para todos» y pulsa **Crear sala**. Quien la crea es el anfitrión y elige el juego.
2. Los demás escanean el QR de la sala o escriben la dirección y el código de 5 letras.
3. En el ordenador o la tele, abre la misma dirección, pulsa **Solo mostrar el tablero** y escribe el código. Enseña el tablero y los resultados, pero no juega ni cuenta como jugador. Puede ser el mismo ordenador que hace de servidor (`http://localhost:3000`).
4. Cada uno elige equipo, si el juego va por equipos (menos en Duelo de generaciones, el anfitrión también puede repartirlos al azar) y el anfitrión pulsa **Empezar la partida**.

El botón **?** explica el objetivo y las reglas en cualquier momento.

El botón de la corona abre los controles del anfitrión: pausar, saltar fase, dar 30 segundos, los controles propios de cada juego (cambiar la pregunta, ir más despacio, acortar la partida…), mover o expulsar jugadores, dar el mando a otra persona y cerrar la sala. En la sala de espera, lo de las personas está en **Gestionar**. El anfitrión juega sin ventaja: no ve nada oculto, sus cambios se anuncian a todos y, si salta una fase en la que alguien está jugando, quedan 5 segundos para terminar.

Los juegos salen en tarjetas, por equipos o todos contra todos; con **Cambiar de juego** se vuelven a ver. Antes de empezar también puede abrir los **Ajustes de la partida**. En Duelo de generaciones son la duración, el tiempo para pensar, qué pruebas salen, si hay apuestas y el **paso entre pruebas**: automático o «Cuando diga el anfitrión», que deja las respuestas en pantalla hasta que pulse **Continuar**. El sonido empieza apagado; se activa con el altavoz.

Cada persona recibe un dibujo navideño al entrar y puede cambiarlo en la sala, en **Cambiar mi nombre o mi dibujo**. El nombre se puede cambiar hasta que empiece el primer juego; después ya no, porque el ranking va con él. 

**Fotos en vez de dibujos.** En la sala, el anfitrión elige **Fotos de cada uno** en «Qué se ve de cada persona». A todos les sale **Ponte cara**: se hacen una foto o eligen una, centran la cara y la guardan. Quien no quiera sale con su dibujo. Las fotos no salen de vuestra wifi, están en `data/fotos` y se borran con la sala. El anfitrión puede quitar una foto en **Gestionar**.

En la tele, cada persona es una casa del pueblo nevado: la ventana se enciende mientras está conectada.

Para cerrar la noche, el anfitrión pulsa **Empezar la gala** en la sala (o **Acabar la noche con la gala** al terminar una partida). Va abriendo regalos: los premios de los juegos a los que habéis jugado y después el tercer, segundo y primer puesto. Al acabar se puede volver a la sala y seguir jugando.

Para apagar: `Ctrl + C` en la terminal. Las salas se guardan en `data/`. Si el servidor se reinicia, la partida vuelve **en pausa** y el anfitrión pulsa **Reanudar**.

### Ensayo de cinco minutos (muy recomendable)

Haz esto **antes** de que llegue la familia: arranca, entra con dos móviles por la wifi, crea una sala y juega un turno. Así descubres hoy los problemas de cortafuegos.

## Si algo no va

### Los móviles no cargan la página

Comprueba en este orden:

1. **Misma wifi.** El ordenador y los móviles en la misma red. Quita los datos móviles si el teléfono avisa de que «esta wifi no tiene internet».
2. **Dirección completa**, con `http://` y el número final: `http://192.168.1.37:3000`. No sirve `https://` ni `localhost` (eso solo funciona en el propio ordenador).
3. **Cortafuegos:**
   - **Windows:** la primera vez pregunta si permites Node.js. Marca **Redes privadas** y acepta. Si dijiste que no: Inicio, «Permitir una aplicación a través de Firewall de Windows», «Cambiar la configuración», busca *Node.js JavaScript Runtime* y marca «Privada». Comprueba también que tu wifi está como red **Privada** (Configuración, Red e Internet, Propiedades de la wifi).
   - **macOS:** Ajustes del Sistema, Red, Firewall. Si está activo, en Opciones permite las conexiones entrantes de `node`.
   - **Linux con ufw:** `sudo ufw allow 3000/tcp`
   - Los antivirus con cortafuegos propio (Norton, McAfee, Avast...) también pueden bloquear.
4. **Wifi de invitados.** Suele impedir que los dispositivos se vean entre sí («aislamiento de clientes» o «AP isolation»). Usad todos la wifi principal. Si no hay manera, crea un punto de acceso con un móvil y conecta a él el ordenador y los demás.

### El móvil no lee el QR de la terminal

Escribe a mano la dirección «Para todos», o abre `http://localhost:3000` en el ordenador y crea la sala: ahí sale un QR grande y nítido.

### El QR lleva a una dirección que no funciona (IP incorrecta)

Pasa con VPN, máquinas virtuales o si hay cable y wifi a la vez. Prueba las otras direcciones que muestra la terminal, y apaga la VPN. Para buscar la IP a mano: `ipconfig` en Windows, `ipconfig getifaddr en0` en macOS o `hostname -I` en Linux; suele empezar por `192.168.`. Luego copia `.env.example` como `.env` y escribe:

```
PUBLIC_URL=http://192.168.1.37:3000
```

Reinicia el servidor. Si el router cambia la IP a mitad de la noche, reinicia y volved a escanear: la sala sigue ahí, pero cada persona tendrá que entrar de nuevo con otro nombre, porque el navegador guarda la sesión por dirección.

### El ordenador se duerme y se corta todo

Enchúfalo y desactiva la suspensión esta noche:

- **Windows:** Configuración, Sistema, Energía, «Suspender»: Nunca. No bajes la tapa.
- **macOS:** en otra terminal, `caffeinate -d` mientras jugáis. No bajes la tapa.
- **Linux:** Configuración, Energía, «Suspensión automática»: No.

### Otros

| Qué pasa | Qué hacer |
|---|---|
| «El puerto 3000 ya está ocupado» | El servidor ya está abierto en otra ventana. Si no, pon `PORT=3001` en `.env` |
| «npm no se reconoce» | Node.js no está instalado o la terminal se abrió antes. Ciérrala y ábrela otra vez |
| En Windows, «la ejecución de scripts está deshabilitada» | Usa `cmd` en vez de PowerShell |
| A alguien se le apaga la pantalla | Al desbloquear vuelve solo a su sitio. Puede alargar el bloqueo automático en los ajustes del móvil |
| Alguien ha perdido su sesión y su nombre está ocupado | El anfitrión expulsa al «sin conexión» y esa persona vuelve a entrar |
| El anfitrión se ha ido | A los 60 segundos el control pasa a otra persona. Lo recupera al volver |
| Una fase se eterniza | Controles del anfitrión, «Saltar fase» |
| Un juego no aparece | Lee la terminal: dice qué archivo está mal |

## Cómo se juega a Duelo de generaciones

- Por turnos, un equipo vota una casilla pegada a su territorio y supera una prueba. Si falla en las tres primeras pruebas, el rival puede **robar** por la mitad de puntos.
- **Pruebas:** Pregunta cruzada, Diccionario trampa, Línea temporal, Duelo 1 contra 1 y Pista a pista.
- **Comodines** (se activan si los vota más de la mitad del equipo): 50/50, Tiempo extra y Escudo.
- Tres casillas esconden una sorpresa. Quien pierde por más de 500 puntos recibe un comodín extra, una vez.
- Al final: cinco preguntas de la **Última campanada** y recuento del pueblo (150 por fila o columna completa, 50 por casilla de la mayor zona unida).

Detalles que decidimos por sencillez:

- La casilla inicial de cada equipo no se puede atacar.
- En el robo del Diccionario trampa se usa **otra palabra**, porque los rivales ya conocían la primera.
- En Pista a pista gana el equipo con mayor porcentaje de aciertos en la pista; si empatan, el más rápido.
- **Línea temporal:** con cinco hechos es imposible acertar exactamente cuatro posiciones (si cuatro están bien, la quinta también). «4 de 5» equivale, por tanto, a acertarlo todo. Si os parece duro, elige «Amable, 3 de 5» en los ajustes de la partida.

### ¿Se repiten las preguntas?

No hasta que se agotan, aunque cambiéis de sala o reiniciéis el servidor: las preguntas (120 por generación) dan para unas doce partidas completas y las líneas temporales, para unas ocho. Después vuelven primero las que hace más tiempo que salieron.

El ordenador lo apunta en `data/historial.json`, sin nombres ni datos de nadie. Para empezar de cero, apaga el servidor y borra ese archivo.

### Cambiar preguntas y tiempos

Todo está en `games/duelo-generaciones/contenido/`, en JSON que se edita con el Bloc de notas (guarda en UTF-8). `ajustes.json` tiene los segundos de cada fase. Reinicia al terminar. Si falta una coma, el juego se desactiva y la terminal dice en qué archivo.

## Cómo se juega a El saco de palabras

- Dos equipos mezclados, Estrellas y Abetos. Por turnos, una persona ve palabras en su móvil y su equipo las adivina **en voz alta** antes de que acabe el tiempo. El reloj empieza cuando esa persona pulsa **Estoy listo**.
- Entre turnos y entre rondas el juego espera a que el anfitrión pulse el botón para seguir.
- Hay tres rondas: con frases, con **una sola palabra** y con **mímica**. Cada ronda acaba al vaciar el saco.
- Cada ronda trae palabras nuevas. En los ajustes se puede elegir «Las mismas en las tres»: la mímica es más fácil, porque ya las conocéis.
- Quien explica pulsa **¡Acertada!**, **Pasar** o **Deshacer**. Cada acierto es un punto para el equipo.
- El equipo rival ve la palabra para vigilar. Si lo vota más de la mitad, pita **falta** y la palabra vuelve al saco.
- Las palabras pueden ser las del juego, las que escribáis vosotros (anécdotas, motes, familiares) o mitad y mitad.
- En el ranking de la noche, cada persona suma 10 puntos por acierto de su equipo y 40 por cada uno que consigue explicando.

Las palabras están en `games/saco-de-palabras/contenido/palabras.json`. Tampoco se repiten hasta agotarse: hay 1199, para unas 22 partidas normales (18 palabras por ronda).

## Cómo se juega a ¿Quién lo dijo?

- Cada persona contesta en secreto entre una y cinco preguntas. Si una no le gusta, pulsa **Cambiar pregunta**.
- Sale una respuesta sin nombre y cada uno vota de quién es, entre seis personas como mucho. Se puede hablar con el equipo. El autor no vota y disimula.
- Al descubrirse, el autor cuenta la historia y el anfitrión pulsa **Siguiente respuesta**. En los ajustes se puede poner un reloj de 20 o 40 segundos.
- Cada equipo gana hasta 100 puntos según qué parte acierte. Si nadie del equipo rival descubre al autor, su equipo suma 50.
- En el ranking de la noche, cada persona suma 50 puntos por acierto y 150 si gana su equipo.
- El anfitrión puede quitar una respuesta que no venga a cuento: no se dice de quién era.

Con más de 12 personas, elige 20 o 30 respuestas para que salga más gente. Las 100 preguntas están en `games/quien-lo-dijo/contenido/preguntas.json`. Las respuestas solo se guardan en la copia de la sala, en vuestro ordenador, y se borran con ella.

## Cómo se juega a Código Nochebuena

- Hay 25 palabras a la vista: 9 del equipo que empieza, 8 del otro, 7 de nadie y una de **carbón**. Solo los capitanes ven en su móvil de quién es cada una.
- El capitán escribe una pista: **una sola palabra y un número** («mar, 3»). No vale una palabra del tablero ni una muy parecida. Piensa sin reloj: el tiempo para adivinar empieza cuando la da.
- Su equipo toca una palabra y pulsa **Votar**. Se destapa cuando la vota más de la mitad. Pueden destapar una más que el número, o **Plantarse**.
- Si la palabra es suya, siguen. Si es de nadie o del rival, se acaba el turno. Si es el carbón, pierden el tablero.
- Al acabar cada turno el juego se para. El anfitrión pulsa **Pasar el turno** cuando estéis listos.
- Gana quien destapa antes todas las suyas. Se puede jugar un tablero o al mejor de tres, con capitanes distintos.
- El anfitrión puede anular una pista que no valga, cambiar de capitán y dar más o menos tiempo.
- En el ranking de la noche, cada persona suma 25 puntos por palabra destapada de su equipo y 250 si gana.

Las 581 palabras están en `games/codigo-nochebuena/contenido/palabras.json`: dan para 23 tableros sin repetir. Es mejor con la tele encendida, para que todos miren el mismo tablero.

## Cómo se juega a El último en pie

1. Sale una frase y cada uno pulsa **Verdadero** o **Falso** en su móvil. La primera respuesta es la que vale.
2. Quien falla, o no contesta a tiempo, cae. Si fallan todos, se salvan todos.
3. Quienes han caído pueden apostar por quién ganará la manga (cuanto antes, más puntos) y tirar una bola de nieve por frase, que le tapa la pantalla un momento a alguien que aún no haya contestado.
4. Gana la manga quien quede en pie y en la siguiente vuelven todos.

Cada acierto vale 10 puntos y ganar una manga, 100. En los ajustes se eligen las mangas, las vidas, el tiempo por frase y si pasa de frase el anfitrión o sola. Hay 169 frases en `games/ultimo-en-pie/contenido/frases.json`. Es buen juego para empezar, porque no hacen falta equipos.

## Cómo se juega al Bingo familiar

1. Cada uno recibe un cartón de 15 números y puede cambiarlo antes de empezar.
2. La tele saca una bola cada 7 segundos. Quien tenga el número lo toca en su móvil.
3. Al completar una fila se pulsa **¡Línea!** (100 puntos) y al completar el cartón, **¡Bingo!** (300 puntos). El juego lo comprueba; equivocarse no penaliza.

Con **Que se marque solo**, el cartón se rellena sin ayuda, pero hay que cantar. El anfitrión puede ir más despacio o más deprisa desde la corona. Si en la tele activas el sonido, el ordenador canta los números en voz alta cuando tiene una voz en español instalada. En `games/bingo/contenido/apodos.json` se cambian los apodos, como «los dos patitos».

## Cómo se juega a ¿Quién de nosotros?

1. Sale una pregunta, como «¿Quién se dormiría en plena película?», y seis caras de la sala. Se van turnando.
2. Todos votan a la vez, en unos 12 segundos. El voto es secreto: solo se ve cuántos tiene cada cara.
3. Quien vota a la persona más votada gana 100 puntos; quien vota a la segunda, 50. La última pregunta vale doble.

Al acabar, cada uno ve en su móvil para qué lo ha elegido la familia. Es el juego más rápido y luce más con las fotos de cada uno. En los ajustes se eligen las preguntas, cuántas caras salen (o todo el mundo), el tiempo y si pasa solo o cuando diga el anfitrión. Hay 118 preguntas en `games/quien-de-nosotros/contenido/preguntas.json`; puedes añadir las vuestras.

## Cómo se juega a La mentira

1. Sale una frase a medias, rara pero real. Hasta seis personas inventan un final creíble; se van turnando. Los demás pueden escribir el verdadero, si lo saben, por 50 puntos.
2. Se mezclan las mentiras con la verdad y vota todo el mundo. Nadie puede votar la suya.
3. Se destapan una a una: quién la escribió y quién ha picado. La verdad sale la última.

Encontrar la verdad vale 100 puntos. Una mentira vale hasta 200, según qué parte de la gente pique. Las 95 preguntas están en `games/la-mentira/contenido/preguntas.json`, con sus trampas de relleno.

## Cómo se juega a Pinta y adivina

1. Sale una persona de cada equipo y las dos ven la misma palabra. El reloj empieza cuando ambas pulsan **Ya estoy**.
2. Dibujan con el dedo, a la vez, y los dos dibujos se ven en directo en la tele y en los móviles. No valen letras, números ni gestos.
3. Los demás **escriben** lo que creen que es, sin límite de intentos. La primera respuesta correcta da el punto a su equipo.

Dan igual las tildes, las mayúsculas y los artículos, y si falta una letra sale «¡Casi!». En los ajustes se eligen las palabras, el tiempo y la dificultad («Fácil» va bien con niños). Hay 416 palabras en `games/pinta-y-adivina/contenido/palabras.json`. Se juega mucho mejor con la tele encendida.

## La ruleta de los regalos

Para el amigo invisible. En la portada, pulsa **La ruleta de los regalos** (o abre `http://localhost:3000/ruleta` en el ordenador).

1. Escribe los nombres, uno por línea o separados por comas.
2. Pulsa **Girar la ruleta**. Sale una persona al azar, todas con la misma probabilidad, y ya no vuelve a salir.
3. **Devolver a...** mete otra vez a la última persona. **Empezar de cero** las mete a todas.

Los nombres se guardan en ese navegador y con esa dirección, así que siguen ahí si recargas. No hace falta crear una sala.

## Decoración de Nochevieja

Del 26 de diciembre al 6 de enero la web se viste sola de Nochevieja: cielo azul, fuegos artificiales y otros saludos. Depende de la fecha de cada dispositivo y no hay que tocar nada.

Si algún día no tenéis tele para las uvas, `http://localhost:3000/campanadas` enseña la cuenta atrás en un reloj cuyas horas son doce uvas. Suenan los cuartos, que no se comen, y después una campanada cada tres segundos. Al terminar, fuegos y feliz año.

- Pulsa **Ensayar** para probarlo entero en un minuto, y activa el sonido antes de las doce.
- Usa la hora del ordenador. Si las sigues también por televisión, la emisión puede llegar con unos segundos de retraso: ajústalo con **−1 s** y **+1 s**, que valen hasta que cierres esa pantalla.

## Configuración (.env)

Es opcional; copia `.env.example` como `.env`. No hay contraseñas ni claves.

`FORCE_HTTPS=false` es lo correcto en casa. Si lo pones en `true` **necesitas un certificado** (`TLS_CERT_FILE` y `TLS_KEY_FILE`): el servidor hablará solo HTTPS y no arrancará sin ellos. Con un certificado casero, cada móvil mostraría un aviso de seguridad.

Esto está pensado para la wifi de casa: no lo publiques en internet.

## Para desarrollar

```bash
npm install
```

```bash
npm test
```

`npm test` incluye partidas completas jugadas por bots con 2, 10 y 30 jugadores (4, 10 y 30 en los otros tres juegos). Tarda menos de un minuto. Para añadir juegos, lee [CREAR_JUEGO.md](CREAR_JUEGO.md).
