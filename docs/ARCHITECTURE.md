# Arquitectura modular

Vite compila el laboratorio Three.js y el worker de simulación. Fastify gestiona salud, sesiones, API y WebSocket. physics expone un módulo ESM puro. Web consume physics, rules, prediction, bot y shared. Protocol aporta los esquemas Zod y tipos de red. La tabla incluye dependencias futuras.

| Módulo | Consume | Responsabilidad |
|---|---|---|
| shared | physics | Geometría de alcance, colocación del cuerpo y barrido del taco |
| physics | Ninguno actualmente | Estado, integración, contactos, snapshots y eventos |
| rules | physics | Adjudicación pura con eventos de dominio |
| protocol | tipos de physics y rules, Zod | Esquemas de transporte, versión y validación |
| bot | physics, rules, shared | Evaluar copias con semilla y plazo inyectado |
| prediction | physics | Previsión aislada por revisión y presupuesto |
| web | Los anteriores | Adaptadores de entrada, interfaz, workers, escena, audio y cliente WS |
| server | protocol, physics, rules, shared | Autorización por asiento, sala y simulación oficial |

Al enlazar módulos declarar dependencias de workspace y referencias TS explícitas. Las bibliotecas compilan con ES2023 sin tipos ambientales de navegador o Node. Mantener clocks y aleatoriedad externos al motor. Compartir eventos de dominio sin importar sockets, DOM ni Three.js desde física, reglas o IA.

## Flujo previsto

1. Entrada relativa con tiempo monotónico alimenta el gesto fuera del render. Solo el cruce válido genera un comando en SI.
2. En práctica, el worker local valida y simula. En red la sesión valida y deduplica antes del impacto. Cada tick conserva orden estable. Eventos alimentan reglas, sonido y registro. Al reposo se adjudica una vez.
3. Presentación interpola snapshots por tiempo simulado. Separar workers de guía y bot, cancelar por revisión y aislar salas con límites medidos. No escribir de vuelta desde el render.
4. Guardar versiones, semilla, perfil, ajustes, comandos y eventos. El mismo build debe reproducir el resultado independientemente de ayudas y calidad. Entre runtimes comparar con tolerancias documentadas y reconciliar con el servidor.

## Operación futura

Un proceso lógico de autoridad con salas aisladas en memoria. Docker y Caddy sirven estáticos, HTTP y WSS bajo el mismo origen. El benchmark de diez salas se limita al servidor. Reiniciar el nodo puede perder partidas. Redis, persistencia y migración de sesiones requieren otra decisión.

Ver [ADR de stack](adr/0001-stack.md), [motor](adr/0002-motor.md), [red](NETWORK_PROTOCOL.md), [asistencia](AIM_ASSISTANCE.md) y [presupuestos](PERFORMANCE_BUDGET.md).

## API disponible desde la etapa 01

```ts
import { PhysicsWorld } from "@rps/physics"

const world = PhysicsWorld.create({}, 42)
world.applyCueStrike({ azimuthRad: 0.007, cueSpeedMps: 7 })
world.step(480)
const events = world.drainEvents()
const copy = PhysicsWorld.restore(world.snapshot())
```

Construir con npm run build:ts antes de importar desde Node. También se admite new PhysicsWorld([ball(0, x, y, v, w)], perfilParcial). Las funciones de fábrica copian y ordenan cuerpos. step recibe un número entero de ticks, nunca tiempo de render. Para un instante t en segundos ejecutar hasta floor(t × hz), reteniendo la deuda si hay retraso. El llamador gestiona el reloj y el calendario de comandos. isAtRest permite detener el avance.

snapshot devuelve una copia independiente, serialize produce JSON, restore reconstruye un mundo desde una copia confiable incluyendo eventos pendientes. Drenar en orden y separar reintentos de red fuera del motor. En eventos ball el campo other identifica otra bola, en rail/jaw/liner un segmento y en fall/lip/pocket una tronera. El laboratorio y benchmark importan el paquete compilado. El cliente y la prueba E2E lo cargan en Chromium.

## Etapa 02 · frontera de presentación

El hilo web administra cámara, DOM, WebGL y reloj de reproducción. simulation.worker.ts posee la única instancia activa de PhysicsWorld. playback.ts convierte fixtures en mundos y devuelve dos estados consecutivos, fracción temporal, eventos y revisión. Los mensajes se copian mediante postMessage. La escena no recibe el mundo. Un reinicio incrementa revisión y descarta respuestas de la anterior. Una solicitud activa por revisión limita la cola.

El tiempo visible acumulado por requestAnimationFrame se convierte a ticks objetivo según el multiplicador de reproducción. En cada respuesta el worker avanza al techo de ese instante con un límite de 240 ticks por lote y retiene la deuda en el objetivo del cliente. Se detiene en el primer tick de reposo. Si no alcanza el instante solicitado presenta el último estado disponible sin extrapolar. Al cambiar la visibilidad se reinicia la referencia temporal. El motor siempre usa 480 Hz.

El paquete de física se construye antes de dev, test y typecheck. apps/web declara dependencia de workspace y referencia de proyecto TS. Vite separa Three Core, WebGL, worker y aplicación para caché independiente. [ADR 0003](adr/0003-webgl.md) y [recursos](RENDERING.md).

## Entrada y primera persona

apps/web/src/player/input.ts convierte eventos y preferencias en acciones de control.ts. stroke.ts estima el cruce sin DOM ni render. geometry.ts resuelve alcance, obstáculos, pose y proyección. La escena recibe PlayerView en SI y el motor solo recibe Strike. playback.ts reserva el escenario −1 para juego manual. El primer comando tiene secuencia 1 y cada reinicio cambia la revisión. El cliente mantiene una solicitud en vuelo por revisión. El laboratorio conserva sus propios fixtures. Ver [ADR 0004](adr/0004-player-controls.md) y [controles](CAMERA_CONTROLS.md).

## Entrega 04 · juego local

[ADR 0005](adr/0005-local-gameplay.md) fija el ciclo de tiro. El estado de la partida se compone de la fase deportiva de Match, el tiro activo y la colocación pendiente. El menú configura el rack. start y layout establecen saque y formación. La confirmación de mano habilita el tiro sin borrar la restricción de cabecera del turno. begin congela la disposición. finish solo recibe reposo, adjudica y abre opciones, turno o fin. El menú de pausa y la cámara son estados de interacción separados. En salas privadas, Room suspende la aceptación de comandos entre tiros durante la ausencia de un miembro.

Los datos opcionales x, y, otherX, otherY en los eventos son centros físicos en metros. withinTick mide segundos desde el inicio del tick del solver. Se conserva la dinámica de rps-physics-1. Hasta la etapa 13, el audio usaba osciladores locales para impactos, caídas y rodadura según el último frame activo. El worker de guías no se conecta a sonido, reglas ni simulación activa. Los escenarios guardados en cada uno de los tres espacios de localStorage se validan al recuperar. Se almacenan id, X, Y y orientación de las bolas presentes, sin datos de usuario ni trazas del ratón.

## Entrega 05 · rival local

packages/bot se compila como ESM independiente y consume physics, rules y shared. Las restricciones de postura y taco se trasladaron a packages/shared. El cliente importa estos mismos símbolos en player/geometry.ts. game.ts asigna el turno al asiento 2 y gestiona saque y mano. opponent.ts crea un worker de búsqueda por decisión, descarta respuestas de workers anteriores y prepara el taco. Durante ese intervalo se bloquean golpes y previsión humana. El render consume BotView y el movimiento de las bolas solo procede del worker de simulación.

La preparación dura 450 ms de alineación, 100 ms de estabilización y 450 ms de retirada hasta 0,16 m. El avance usa s = 0,16 ((t/T)² − 1) en metros, con T = 0,32 / velocidad en segundos. Así se alcanza el punto de contacto de cuePose a la velocidad del comando. El controlador consume la preparación al primer cruce y la sesión usa la misma secuencia y revisión que para los tiros humanos. Ver [ADR 0006](adr/0006-bot.md).

## Entrega 07

[ADR 0008](adr/0008-advanced.md) define el perfil experimental. El servidor decide el perfil del rack antes de crear el mundo. Las copias de bot y predicción conservan esa selección. La capa de audio consume contactos y excluye rodadura aérea. El calibrador CLI importa solamente el motor compilado y escribe en lab-output. El oráculo de Python queda fuera de la aplicación.

hud.ts dibuja marcador, avisos, elecciones y teclas a partir de Match y no decide nada. game.ts mantiene la bola en mano como dato de presentación hasta que place la acepta. Ver [ADR 0011](adr/0011-uncalled-shots.md).

## Etapa 14

packages/rules/src/modes.ts reúne asientos, meta y triángulo de cada modo. index.ts adjudica todos a partir de los mismos eventos. En el servidor, Room separa asientos y espectadores. En la web, ink.ts dibuja los rayados, sketch.ts convierte el trazo en mensajes y acoustics.ts calcula las muestras de sonido que sound.ts reproduce y sitúa en el espacio según los eventos. Ninguno interviene en la simulación. Ver [ADR 0015](adr/0015-modes-spectators.md).

## Etapa 15

modes.ts da también la posición inicial junto a la banda, que settle usa para reponer. En la web, flight.ts dibuja las bolas que ya salieron de la mesa a partir de su última velocidad y avisa de a quién golpean. stance.ts elige sitio para mano, codo y extensor entre las bolas. Ambos leen el estado y no lo escriben. Ver [ADR 0016](adr/0016-rails-jokes.md).

## Etapa 16

venues.ts describe cada escenario y scene.ts cambia de uno a otro liberando lo que ya no usa. sticks.ts pinta los tacos y table.ts los aplica a la misma geometría. music.ts separa la composición, que es pura, de su reproducción. chat.ts muestra los mensajes. Ninguno lee ni escribe la simulación. game.ts repone la mesa del último tiro a partir del historial que ya guardaba. Ver [ADR 0017](adr/0017-venues-cues-chat.md).

## Etapa 18

lag.ts, en rules, resuelve el tiro a banda y es puro como el resto. En el servidor, accounts.ts es lo único que escribe en disco, queue.ts empareja sin conocer la red y app.ts une ambos con las salas. En la web, course.ts describe las situaciones del tutorial y game.ts las juega con el árbitro normal; friends.ts lleva cuenta, amigos e invitaciones; dialog.ts sustituye las preguntas del navegador. Ver [ADR 0020](adr/0020-lag-accounts-search.md).

## Etapa 24

En la web, touch.ts decide una vez si la página está en un teléfono y pad.ts dibuja los controles en pantalla. pad.ts no conoce la partida: entrega dirección, recorrido del dedo con su hora y acciones a input.ts, que las pasa al mismo Player y al mismo Stroke que el teclado y el ratón.

## Etapa 25

En la web, balls.ts describe y pinta los juegos de bolas. scene.ts, hud.ts y el menú leen de ahí el juego puesto. lathe.ts reúne los pinceles de los tacos, sticks.ts la lista y carved.ts los tallados. En el servidor, balls viaja junto a venue desde app.ts y queue.ts hasta los ajustes de la sala. Ni el motor ni las reglas los conocen. Ver [ADR 0026](adr/0026-ball-sets-carved-cues.md).
