# ADR 0010 · Menú animado, cámara tras el golpe, puente y render

Aceptada el 22 de diciembre de 2026 a petición del propietario del producto.

**Menú y UX-01.** UX-01 pide una presentación sobria. El propietario pidió un menú principal vistoso y un estilo cartoon opcional. La excepción se limita al menú y a un estilo que se elige. Durante el juego se mantiene el HUD mínimo. La bola y el taco del menú son decoración en el DOM, no usan el motor y se omiten con movimiento reducido. El SRS no se modifica.

**Cámara (CAM-05).** El recorrido del ratón posterior al impacto giraba la vista. Durante 0,7 s tras el golpe se ignoran ratón y desplazamiento y la vista queda inmóvil. Después se incorpora con una transición más lenta. El comando ya está emitido y no cambia.

**Ganancia.** Inicial de 0,4 mm por unidad, antes 1. Las preferencias guardadas con el valor inicial antiguo pasan al nuevo. Las elegidas por el usuario se conservan. Mínimo de 0,1.

**Puente mecánico (RF-13).** Si la mano abierta no alcanza, se admite hasta 1,85 m a lo largo del taco y 1,02 m de lado, inclinándose sobre la banda. Cliente, bot y servidor comparten reach. No se limita la velocidad ni se altera el impacto. Los límites son de diseño, sin medir con personas.

**Bot.** Si ninguna salida simulada es legal, juega una que no pierda la partida aunque cometa falta. Antes la partida se detenía.

**Render.** Las mallas fijas se funden por material. Bajo, Auto y Cartoon calculan una sola vez la sombra de la sala y usan sombra de contacto en las bolas. Los apliques solo iluminan en Ultra. Auto reduce la resolución interna hasta el 70 % si no alcanza 60 Hz. Cartoon sustituye materiales y luces. Ningún modo cambia motor, geometría de colisión, ticks o entrada.

**Física 3D.** Sigue siendo optativa y visible desde el menú. Promoverla exige los datos medidos del ADR 0008, que no existen.
