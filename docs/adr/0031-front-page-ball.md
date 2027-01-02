# 0031 · Portada con una bola y menús a juego

2 de enero de 2027. SRS 1.15 sin cambios, a petición del propietario del producto. UX-01, UX-03 y RNF-07.

## Portada

Se probaron siete rondas de prototipos. Queda la de las palabras grandes sobre la mesa que gira y una sola bola. orb.ts la dibuja como una esfera iluminada en un lienzo WebGL pequeño, aparte del de la mesa. Toma el número y el color de la opción señalada. Al elegir, el taco la golpea y rueda sin deslizar por encima de las letras, 0,8 s en total. Las medidas se toman una vez antes del golpe y después solo cambian transformaciones.

Es adorno: no usa el motor físico ni lo toca. Con movimiento reducido no hay golpe y la opción se abre al momento. Sin WebGL la bola es un degradado.

## Por dentro

La bola no espera en ninguna pantalla interior. Las pestañas son palabras, con una línea del color del taco bajo la abierta. Solo se ve cruzar la bola de rig.ts al cambiar de página en el ordenador. Distribución, opciones y nombres son los de la etapa 29.

Se descartaron una hoja clara y bloques de color liso, porque rompían con la mesa de fondo.

## Alcance

menu.css cuelga entero de la clase home del documento, salvo la bola y su taco, que viven dentro de la portada. La partida, los controles táctiles y la pausa conservan su aspecto por decisión del propietario.

## Letra

Archivo, variable en peso y anchura, con licencia SIL OFL 1.1. Se sirve desde el propio juego, con su licencia al lado, para no enviar las visitas a otro servicio. Mientras llega se usa Arial.
