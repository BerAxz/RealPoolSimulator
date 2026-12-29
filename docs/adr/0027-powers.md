# ADR 0027 · Modo Poderes

28 de diciembre de 2026. FIS-16, REG-15, VIS-15, AUD-04 y T-34. SRS 1.11, a petición del propietario del producto.

## El poder vive en el motor

La blanca crece, el tigre rompe bolas y el golpe las aparta. Todo eso cambia dónde queda cada bola, así que lo calcula packages/physics y no la escena. Un poder es una parte más del estado: lleva su edad en ticks, su sitio y su rumbo, viaja en el snapshot y se puede restaurar a mitad. Bot, servidor y repetición obtienen lo mismo sin código aparte.

Que la escena moviera las bolas se descartó. En sala cada jugador habría visto una mesa distinta.

No es física real. Son reglas de un modo arcade escritas en las mismas unidades y con el mismo paso. Una bola tiene un multiplicador de radio opcional. Sin él, las cuentas son las de antes y la prueba de la mesa de pool lo comprueba bit a bit.

## Siempre a partir del taco

El jugador golpea como en cualquier tiro. El rumbo del poder es el de la blanca tras ese golpe. Nada lo corrige.

- Blanca gigante: 1 s quieta, 0,5 s para crecer hasta tres veces su radio, cae con un golpe que empuja alrededor, rueda y se encoge. Mientras es grande no cabe en las troneras. Rompe las bolas que aplasta contra una banda.
- Golpe del tigre: ruge 2 s, corre por la línea y vuelve tras la primera banda. Rompe hasta seis bolas y aparta las demás. La blanca sale después.

## Equilibrio

Cada bola vale un punto, embocada, rota o fuera. Los límites se ajustaron con partidas entre bots de nivel medio: unos 5 puntos por blanca gigante y 6 por tigre. Una partida ronda los 70 tiros.

El poder se sortea con los propios eventos del tiro. Nadie lo conoce antes y cliente y servidor sacan el mismo.

## Efectos

Van en apps/web/src/powers, en un archivo aparte que solo se pide al jugar este modo. Leen el estado del motor y no escriben en él.

- El tigre es un modelo con esqueleto de vinish.dev, CC BY 4.0, sin cambios en el archivo. El fuego de su contorno y la aparición se añaden al dibujarlo.
- Las bolas rotas son trozos cortados de la propia bola, con su dibujo por fuera y resina por dentro.
- Humo y llamas son pequeños volúmenes con ruido e iluminación, no puntos.
- Los sonidos se calculan, como el resto. Los rugidos grabados consultados exigían cuenta o tenían condiciones de publicación contradictorias.

Todo se dibuja una vez fuera de la vista al empezar, para que el primer poder no detenga la imagen. Con movimiento reducido la cámara no tiembla.

## Protocolo 12

mode acepta powers y los snapshots pueden llevar power. Cliente y servidor deben desplegarse juntos.
