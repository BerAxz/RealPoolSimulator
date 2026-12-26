# ADR 0025 · Jugar en el teléfono

26 de diciembre de 2026. UX-03, RF-02, RF-06 a RF-09, UX-01, UX-02, RNF-04 y T-33. SRS 1.9, a petición del propietario del producto.

## Reconocer el teléfono

touch.ts lo decide una vez, al abrir la página: hay pantalla táctil y, además, el puntero principal es un dedo o el navegador se presenta como teléfono o tableta. Un portátil con pantalla táctil sigue con teclado y ratón, porque su puntero principal es el ratón. No hay página ni dirección aparte.

## Controles

pad.ts dibuja la palanca, el taco, la inclinación y los botones, y solo traduce dedos. Quien decide sigue siendo Player, el mismo que con teclado y ratón, así que alcance, obstáculos, turnos y permisos no tienen una segunda versión.

- **Palanca**: su centro es el punto donde cae el dedo. Hasta el 85 % camina, a fondo corre. Son los mismos 1,55 y 2,85 m/s del teclado.
- **Vista**: deslizar sobre la mesa. Al apuntar, un dedo lento gira más fino. No hay botones de cámara, salvo la vista desde arriba, que es otra vista y no un movimiento.
- **Taco**: se apoya el dedo en el taco dibujado, se baja para retirarlo y se sube para golpear.
- **Bola blanca**: tocar pone el punto de golpe y arrastrar lo mueve poco a poco, siempre dentro del límite del modelo.
- **Botones**: solo los que sirven en ese momento. Con más de cuatro, el resto espera en **Más**. Actúan al apoyar el dedo, porque el navegador no envía un clic mientras otro dedo sujeta la palanca. **Chat** espera al toque completo: el teléfono solo abre su teclado así.

## La barra no elige la potencia

El SRS prohíbe elegir la potencia con una barra (§1.1). El carril del taco es solo el sitio por donde pasa el dedo. Cada posición, con la hora que le puso la pantalla, entra en el mismo medidor Stroke que usa el ratón, incluidas las intermedias que el navegador agrupa en un fotograma. Cuenta la velocidad al cruzar el contacto, no cuánto se retiró. Soltar sin cruzarlo no golpea. Con la fuerza inicial, el carril de 233 px es el recorrido completo de 35 cm y el taco dibujado va pegado al dedo.

Alternativa descartada: retirar y soltar para disparar, como en otros juegos de teléfono. La fuerza dependería de una distancia y el golpe saldría al soltar, dos cosas que el SRS excluye.

## Pausa y pantalla

No se captura el puntero. El juego tiene el control desde que se pulsa Jugar hasta la pausa, que se abre con su botón, con el gesto de volver del teléfono o al salir de la página. Volver no abandona la partida: antes de jugar se añade una entrada al historial y retroceder la gasta.

Se pide pantalla completa y orientación horizontal donde existen. Safari en iPhone no las ofrece a una página, así que ahí no se muestran sus botones y el juego funciona también en vertical.

Los menús son los mismos. En horizontal, la portada va en dos columnas. En vertical, las opciones pasan a una fila que se desliza, con la página debajo. Los textos que nombran teclas tienen su versión para dedos.

En el teléfono se empieza con los personajes de baja resolución, por la batería. Se puede cambiar en Ajustes.
