# 0029 · Tanque, reparto de poderes, menú y público

29 de diciembre de 2026. SRS 1.14, a petición del propietario del producto. FIS-17, REG-15, UX-01, UX-03, VIS-15, VIS-16, T-33 y T-34.

## Tanque

Baja en paracaídas sobre la blanca, dispara tres cañonazos y al final lanza la blanca con el golpe del jugador. El primero sigue la línea del taco y los otros se abren siete grados a cada lado: ninguno busca bolas. Cada uno rompe dos como máximo y aparta las cercanas. Deja una mina donde cayó el último. Salta una sola vez, cuando una bola en movimiento pasa por encima, y no rompe nada. Todo se resuelve en el motor (spells.ts) y la animación solo lo dibuja.

En 40 tiros simulados por poder da 5,30 puntos de media, entre los 4,68 de la mesa inclinada y los 6,27 de los ninjas.

## Reparto

Antes cada poder se sorteaba por separado. La probabilidad era la misma, pero en una partida corta unos se repetían y otros no salían. Ahora es una baraja común a los dos jugadores: salen los once antes de repetir y el primero de una baraja nunca es el último de la anterior. La baraja viaja en el estado de la partida.

## Menú

El propietario rechazó el menú con las opciones como bolas. Ahora son solo textos sobre la mesa, que sigue a la vista, con una bola que marca la opción elegida. El de la etapa 26 sigue en respaldos/menu-anterior.

## Avisos en el teléfono

Avisos y poder van arriba a la izquierda, uno bajo otro. El centro queda libre para apuntar. En ordenador no cambian.

## Público y salas

Las personas se esculpen con las mismas formas que los jugadores, en siete posturas y ocho peinados. Hacerlo al abrir la gran final costaba casi cinco segundos, así que tools/crowd.mjs lo hace una vez y guarda apps/web/public/models/crowd.bin, de 469 KB, que solo se pide en ese local. Hay tres niveles de detalle según la fila. El resultado es el mismo cada vez que se ejecuta. Si no llega, las butacas quedan vacías y la partida sigue.

Las ventanas de la ciudad simulan una habitación en el propio material, sin geometría. Las texturas de ladrillo y hormigón se calculan al entrar. En Bajo y sin tarjeta gráfica se quita el relieve de suelos y paredes.

## Protocolo 14

match añade drawn y los valores nuevos tank en power y trace. Cliente y servidor deben desplegarse juntos.
