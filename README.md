# Real Pool Simulator

Jugar online: <https://realpool.baalro.me> (versión de develop, actualizada sola).

Proyecto de simulación de pool 3D para escritorio, que también se juega en el teléfono. El laboratorio 3D de la etapa 02 permite reproducir e inspeccionar tiros del motor físico en WebGL 2. Funciona localmente sin servidor de partida. La etapa 03 añade tiro manual y recorrido en primera persona. Hay práctica, tutorial, partidas en el mismo equipo, rival local con tres dificultades y salas online con espectadores. Se juega a bola 8, bola 9, colores, números y cutthroat.

## Física 3D

Todas las mesas usan desde el principio la física 3D, que permite saltos. En local se puede desactivar antes de iniciar la mesa. En las salas online está siempre activa. En el laboratorio hay escenarios de salto, massé, curvatura y salida de mesa. Tras instalar, usa `npm run lab -- fixtures/jump.json --out lab-output/jump`, `npm run benchmark:advanced`, `npm run stress -- 1000 3d` y `npm run calibrate`. Ver [modelo](docs/PHYSICS_MODEL.md) y [datos y gráficos](docs/CALIBRATION.md). La comparación con una mesa real sigue pendiente.

## Instalación

Usar Node 22.22.2 y npm 10.9.7 desde la raíz. Con nvm, ejecutar primero `nvm install`.

```sh
npm ci --engine-strict
npx playwright install chromium --only-shell
npm run check
```

En Linux compatible sin bibliotecas del navegador usar `npx playwright install --with-deps chromium --only-shell`. Requiere acceso al registro npm y al CDN de Playwright.

## Ejecución

- `npm run dev` sirve la web en la dirección que imprime Vite, normalmente http://127.0.0.1:5173.
- `npm run dev:server` compila y arranca el servicio. En otra terminal probar `curl http://127.0.0.1:3000/health/live`. HOST y PORT se pueden configurar en un archivo local .env según .env.example.
- `npm run build` genera apps/web/dist y salidas ESM en dist por workspace de Node. Tras compilar, `node apps/server/dist/index.js` inicia el servidor.
- `npm run check` encadena lint, format:check, typecheck, test, build y test:e2e. Para corregir estilo usar `npm run format`. Playwright sirve el último build, volver a compilar tras cambios.

## Jugar con un amigo

En un servidor ya publicado basta un navegador con WebGL 2, en un ordenador con teclado y ratón o en un teléfono. Para probar en el mismo equipo ejecuta `npm run dev:server` y `npm run dev` en terminales distintas y abre http://127.0.0.1:5173 en dos perfiles de navegador. El enlace local solo funciona en el propio equipo. Para Internet consulta el [despliegue HTTPS/WSS](docs/DEPLOYMENT.md).

Para jugar con cualquiera, elige **Jugar online** y pulsa **Buscar partida**. Empieza sola al encontrar rival. Para jugar con alguien concreto, crea una sala privada:

1. Elige **Jugar online**, escribe tu nombre y pulsa **Crear sala**. Comparte el enlace o el código antes de 15 minutos, o invita a tus amigos en línea.
2. Tu rival abre el enlace, o pega el código en **Jugar online**, y pulsa **Entrar en la sala**.
3. El anfitrión elige modo, escenario, bolas, quién saca y la línea de puntería. El taco como regla (V y L), los saltos y la vista desde arriba (O) están siempre activos. Todos pulsan **¡Estoy listo!**. Cada cambio requiere volver a confirmar.
4. Pulsa **Jugar** para tomar el control. Mientras tira tu rival puedes caminar y mirar.
5. Si pierdes conexión, conserva el perfil de navegador. El asiento se recupera automáticamente. Por defecto hay 90 segundos desde que el servidor detecta la ausencia. Puedes rendirte en la sala o proponer revancha tras el resultado.

### Cuenta y amigos

La cuenta es opcional. Créala con **Entrar o crear cuenta**, arriba a la derecha del menú. Agrega amigos por el nombre exacto de su cuenta. Cuando acepten, verás si están en línea y podrás invitarlos. La contraseña no se puede recuperar.

### Chat

Escribe a la derecha, bajo el marcador, o pulsa **Intro** sin soltar el ratón. Lo que escriben los jugadores lo lee toda la sala. Lo que escriben los espectadores solo lo leen los espectadores.

### Ver una partida

En la sala, abre **Invitar espectadores** y comparte ese enlace o código. También se puede pegar en **Jugar online** y pulsar **Ver como espectador**. Los espectadores rayan la mesa arrastrando con el ratón. Los jugadores no ven los rayados.

## Tacos, bolas y escenarios

**Tacos, bolas y escenarios**, en el menú, ofrece dieciocho tacos, ocho de ellos con incrustaciones y relieve, ocho juegos de bolas y cuatro sitios donde jugar: el club, una gran final con mesa azul, un sótano y una azotea. Solo cambia el aspecto. También se eligen al preparar cada partida. Pulsa la miniatura de una sala para ver su recorrido. Arrastra el taco 3D o usa las flechas para girarlo y pulsa o usa Intro para cambiar el zoom. En Ajustes → Tu jugador eliges personaje por su retrato, y si los quieres en alta o en baja resolución. En una sala, el escenario y las bolas los elige quien la crea, hasta que empieza la partida, y los ven todos. Snooker y carambolas usan siempre sus propias bolas. Cada uno elige su taco en la sala o en la pausa, y los demás lo ven. La música de cada sitio se regula en **Ajustes**.

## Modos

| Modo | Cómo se gana |
|---|---|
| Bola 8 | Mete tu grupo y después la 8 |
| Bola 9 | Toca primero la más baja. Mete la 9 en un tiro legal |
| Colores | Las bolas empiezan junto a las bandas. Completa cuatro parejas del mismo color. Tras meter una, busca su compañera |
| Números | Las bolas empiezan junto a las bandas. Toca primero la más baja. Cada bola suma su número, cada falta da puntos al rival y se gana con 61 |
| Cutthroat | Tres jugadores con cinco bolas cada uno. Gana el último con bolas en la mesa |
| Snooker | En su mesa. Mete una roja, después un color, y así. Sin rojas, los colores de menor a mayor valor. Gana quien suma más puntos |
| Carambolas | En una mesa sin troneras. Toca con tu bola las otras dos en el mismo tiro. Gana quien llega a 15 |
| Poderes | Arcade, con 28 bolas. Mete cualquiera y tu siguiente golpe lleva un poder al azar. Cada bola vale 1 punto y gana quien llega a 50 |

En snooker no se canta: la primera bola que tocas es la que juegas, y arriba aparece cuál toca. Tras una falta del rival puedes jugar o hacer que repita. En carambolas el primer jugador lleva la bola blanca y el segundo la amarilla.

En Poderes golpeas igual que siempre y el poder sale por la línea de tu taco. La blanca gigante crece y arrolla. El tigre corre, vuelve al llegar a la banda y destroza hasta seis bolas. El tiro de fuego quema las que toca. Los ninjas golpean las cercanas a tu línea y el kraken se las lleva a las troneras. El agujero negro se abre donde la blanca encuentra la primera bola. La ventisca congela tu línea y la blanca rompe el hielo. El trueno salta de bola en bola. Las turbinas tiran de las bolas cercanas a las troneras y la mesa inclinada las hace rodar a una esquina. El tanque baja en paracaídas, dispara tres cañonazos en tu línea y lanza la blanca al final. Los once salen por igual. Algunos poderes dejan algo para el siguiente golpe. Con diez bolas o menos la mesa se rellena.

## Jugar en local

Elige en el menú **Contra el bot**, **En este equipo**, **Práctica libre** o **Tutorial**, que enseña a tirar y las reglas de cada modo. El saque se decide con un tiro a banda, o eliges quién saca. En la revancha saca quien perdió. El ratón queda capturado durante toda la partida. Esc abre la pausa, con todos los ajustes a la vista.

Se juega en pantalla completa para que Ctrl + W no cierre la pestaña. Funciona en los navegadores que prestan el teclado al juego. En los demás agáchate con **Z**. Para salir de la pantalla completa mantén pulsado Esc. Se puede apagar en Ajustes → Controles.

- **Blanca en mano.** Sigue el centro de tu vista. Un clic la deja. Con el anillo rojo no cabe ahí. B vuelve a tomarla antes de tirar.
- **Reglas de bola 8.** Sin cantar. La primera bola que metas en un tiro legal tras el saque decide si juegas con lisas o rayadas. Sigues tirando mientras metas alguna de las tuyas. Al terminar tu grupo, mete la 8 en cualquier tronera. La 8 antes de tiempo o con falta pierde. Detalle en la [matriz de reglas](docs/WPA_RULES_MATRIX.md).
- **Marcador.** Arriba aparecen las bolas de cada jugador, con las metidas marcadas, y de quién es el turno.
- **Saque irregular.** El juego ofrece las opciones con las teclas 1, 2 y 3.
- **Ayuda.** Las teclas del momento salen a la izquierda. H las oculta.

### Práctica libre

Pulsa **R** para repetir el tiro: las bolas vuelven a donde estaban y tú también. Sirve aunque sigan rodando, y cada vez que la pulsas retrocede un tiro más.

Pulsa **M** o **Acomodar bolas** para ver la mesa desde arriba. Arrastra las bolas adonde quieras y toca un número de la bandeja para poner o quitar esa bola.

Elige un ejercicio. Haz clic en una bola para tomarla y otra vez para dejarla. Puedes agregar, quitar, deshacer, repetir el tiro y guardar tres mesas. G cambia la línea de puntería.

### El bot

El rival se ejecuta localmente sin servicios de IA externos. Consulta [algoritmo y límites](docs/BOT_AI.md). Para reproducir T-13 ejecuta `npm run benchmark:bot`. La comparación usa los mismos 24 cortes en cada nivel y tres partidas completas seleccionadas.

## Tiro manual

Usa WASD y ratón para caminar y mirar. Mantén Shift para correr y Ctrl o Z para agacharte. Al apuntar o usar el taco como regla, Shift afina el ajuste. Pulsa E para apuntar, mantén el botón izquierdo y mueve el ratón hacia atrás y hacia delante. La velocidad al tocar la blanca determina el tiro. Suelta antes del contacto para cancelar. Esc libera el ratón. Pulsa Q y mueve el ratón, o usa las flechas, para el efecto. Usa la rueda para elevación, Alt para mirar, C para inspección y V para alineación manual. La vista desde arriba (O) y la prolongación están activas desde el principio. Fuera de las salas se pueden apagar en Ajustes. Consulta [controles y calibración](docs/CAMERA_CONTROLS.md).

## Jugar en el teléfono

Abre la misma dirección. El juego reconoce el teléfono y muestra sus controles. Mejor en horizontal.

- **Caminar y mirar.** La palanca de la izquierda camina, y a fondo corre. Desliza el dedo sobre la mesa para mirar.
- **Tirar.** Mira a la blanca y toca **Apuntar**. Desliza para girar el taco, más despacio para afinar. Pon el dedo en el taco de la derecha, bájalo y súbelo. La fuerza es la velocidad del dedo al llegar a la bola. Si lo levantas antes, no hay tiro.
- **Efecto.** Toca o arrastra el punto en la bola blanca. **+** y **−** inclinan el taco.
- **Pausa.** Con su botón o con el gesto de volver.

Si el golpe sale muy fuerte o muy suave, usa **Ajustar a mi dedo en 3 golpes** en Ajustes → Controles. En iPhone no hay pantalla completa, porque Safari no la ofrece a las páginas.

## Laboratorio 3D

Ejecutar `npm run dev`, abrir la dirección de Vite en un navegador de escritorio con WebGL 2 y añadir `?lab` a la dirección y pulsar **Laboratorio** para elegir un escenario. El selector ofrece saque inicial, retroceso, corte, tronera lateral y rechazo de mandíbula. Cada prueba comienza con el comando o las condiciones iniciales del fixture.

| Control | Función |
|---|---|
| Ejecutar tiro o espacio fuera de los controles | Iniciar, pausar, continuar o repetir la prueba |
| Flecha circular o R | Restaurar el escenario |
| Vista de cámara | General, cenital, saque o detalle de la tronera lateral |
| Arrastrar y rueda | Girar la vista de laboratorio y ajustar encuadre |
| Diagnóstico o D | Colisionadores, vectores, eventos, FPS, frecuencia nominal y selección de bola |
| Avanzar un tick | Inspeccionar 1/480 s por pulsación en pausa |
| Ajustes | Perfil gráfico y reproducción a 1×, 0,5×, 0,25× o 0,1× |
| Esc | Cerrar el panel abierto |

Para observar una caída elegir Tronera lateral, vista Tronera y reproducción a 0,1×. En diagnóstico, verde marca la geometría, ámbar la velocidad y magenta la velocidad angular. Se muestran valores del último tick en SI y quaternion xyzw. Los FPS pueden caer a cero en pausa al dejar de dibujar la escena estática. La simulación se detiene al ocultar la pestaña.

`npm run benchmark:web` mide un saque en Chromium sin interfaz visible. Para medir Auto ejecutar `npm run benchmark:web -- Auto`. Revisar [el informe](docs/TEST_REPORT.md) y [el inventario visual](docs/RENDERING.md). Si se modifica el motor durante desarrollo, volver a ejecutar `npm run build:ts` para regenerar su paquete ESM.

## Directorios

| Ruta | Contenido |
|---|---|
| apps/web, apps/server | Cliente Vite y proceso Fastify |
| packages/physics, rules, protocol, bot, prediction, shared | Física, reglas, bot, predicción y geometría compartida. Contratos de red en protocol |
| assets, fixtures, benchmarks | Reservas de recursos, escenarios reproducibles y mediciones |
| tests | Unitarias, integración HTTP y E2E |
| docs, .github/workflows | Especificación, decisiones, evidencias y CI |

Empezar por [estado](docs/DEVELOPMENT_STATUS.md), [arquitectura](docs/ARCHITECTURE.md), [plan](docs/ROADMAP.md) y [contribución](docs/CONTRIBUTING.md). La versión integrada se encuentra en develop. No hay despliegue de producción.

## Laboratorio de física · etapa 01

```sh
npm run lab
npm run lab -- fixtures/draw.json --speed 2.5 --height -0.012 --out lab-output/draw
npm run lab -- fixtures/cut.json --hz 960 --stride 1 --seconds 0.5
npm run benchmark
npm run stress
```

El primer comando ejecuta el saque de fixtures/break.json. Abrir lab-output/trajectory.svg localmente tras generarlo. La carpeta de salida se excluye de Git y cada ejecución en ella reemplaza los tres archivos. El SVG representa XY en mm con círculos iniciales translúcidos y finales numerados. trajectory.csv contiene tick, segundos, ID, estado, p, v, ω y q. shot.json contiene estado previo, comando, eventos, muestras, snapshot final e indicador de reposo. El programa registra todos los ticks con eventos y además uno cada 8 ticks por defecto. Usar --stride 1 para máxima resolución.

Editar una copia de un fixture. Se admite seed para rack o balls con id, x, y, v y w opcionales para velocidad y giro, profile para coeficientes y strike para la blanca quieta. Los argumentos --angle (rad), --speed (m/s), --side y --height (m) ajustan el comando. Para una bola ya lanzada, omitir strike y sus argumentos. El límite por defecto son 60 s simulados. Un corte temporal conserva la dinámica pendiente. Otros ejemplos en fixtures/jaw.json y fixtures/side.json.

Ver [modelo](docs/PHYSICS_MODEL.md), [API](docs/ARCHITECTURE.md) y [mediciones](docs/TEST_REPORT.md). npm run benchmark compara frecuencias y oráculos. npm run stress ejecuta T-07 con 1000 saques completos. Ninguna prueba requiere Python para consumir los valores guardados.
