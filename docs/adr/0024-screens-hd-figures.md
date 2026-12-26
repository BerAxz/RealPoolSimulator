# ADR 0024 · Una sola pantalla, personajes de alta resolución y Ctrl + W

26 de diciembre de 2026. RF-02, RF-09, CAM-01, VIS-04, VIS-07, VIS-09, UX-01, UX-02 y RNF-07.

## Pantalla única

Crear partida, jugar online, cuenta, tacos, tutorial, ajustes y pausa usan la misma pantalla: opciones a la izquierda con la bola y el taco de la portada, contenido a la derecha. La portada no cambia. screen.ts decide qué opciones tiene cada sitio y rig.ts mueve el taco. Los selectores siguen siendo la fuente de cada elección, también los que dependen de la sala. segments.ts muestra sus valores a la vista sin sustituirlos.

Esc abre la pausa con todo a la vez: continuar, ejercicios o sala, imagen y sonido, controles, teclas, jugador, taco, ayudas y salida. No hace falta pasar por el engranaje.

## Personajes

Hay dos familias y se elige entre ellas en Ajustes. Las figuras anteriores son ahora las de baja resolución. Sus piezas, colores y movimiento no cambian. Las de alta resolución están en figure/hd y conservan los mismos cuatro atuendos.

- Se esculpen en el mismo worker con campos de distancia y una malla proyectada sobre la superficie exacta. Cada vértice lleva color, rugosidad, tipo de tejido y la luz que dejan pasar los pliegues. Todo es procedural, como pide [ADR 0013](0013-characters.md).
- Parten de la misma postura de stance.ts. El taco, las manos, los pies y el puente están donde los pone esa postura. La figura detallada solo añade respiración, mirada, parpadeo, expresiones, inercia del tronco y cabello con muelles y una cadena de puntos.
- Ese movimiento se calcula con el reloj del dibujo. No llega al motor, a la red ni al golpe.
- Mientras se esculpe la figura detallada se ve la simple. Si el navegador no puede crearla, quedan las simples.
- La sombra usa una copia ligera dentro de la misma malla, algo por debajo de la superficie.
- Se empieza en alta resolución, salvo si el navegador dibuja sin tarjeta gráfica. La elección se guarda en el equipo.

Alternativa descartada: modelos de terceros con captura de movimiento. Habría que justificar su licencia, pesan varios megabytes y no comparten la postura que coloca las manos en el taco.

## Ctrl + W

Una página no puede desactivar ese atajo en una pestaña normal. Se combinan cuatro medidas.

1. Al jugar se pide la pantalla completa y el teclado con Keyboard Lock donde existe, y con la opción keyboardLock en Firefox reciente. Ahí Ctrl + W llega al juego. Esc pausa y mantenerlo pulsado sale.
2. Z agacha igual que Ctrl. La ayuda en pantalla muestra Z cuando el atajo sigue siendo del navegador.
3. Si se pulsa Ctrl sin esa protección, el juego lo avisa una vez.
4. Con una partida en marcha el navegador pregunta antes de cerrar.

La pantalla completa se puede apagar en Ajustes. Quien sale de ella a mano no vuelve a entrar sin pedirlo. La tabla de controles del SRS es provisional y reasignable, así que añadir Z no la contradice.
