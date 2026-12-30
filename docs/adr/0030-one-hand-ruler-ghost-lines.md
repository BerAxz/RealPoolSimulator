# 0030 · Regla a una mano, líneas fantasma y partida en una página

29 de diciembre de 2026. SRS 1.15, a petición del propietario del producto. GUI-04, GUI-08, ALI-02, ALI-03, CAM-08, MOD-01, UX-01, UX-03, T-33 y T-35.

## Regla a una mano

Antes el taco se sostenía horizontal con las dos manos. Ahora se imita a quien mide ángulos en una mesa real: de pie, con la culata en una mano y la punta hacia el paño.

El estado es la mano, no la punta. Su posición se guarda respecto a los pies y nunca pasa de 0,60 m desde el hombro ni atraviesa el cuerpo. La muñeca gira hasta 0,75 rad y a partir de ahí gira el cuerpo. La mano va a 0,32 m sobre el paño y a 1,30 m de la punta como máximo. Cuando el brazo ya no se recoge más, la mano se desliza por el taco hasta 0,45 m. Con el clic mantenido, o con las flechas a los lados, el taco gira sobre la punta.

La punta sube lo justo para que el taco pase por encima de bolas y bandas. Es una medida de seguridad del dibujo: no elige bolas ni troneras, no ajusta la dirección y no crea tiros. Medidas de diseño, sin ensayo ergonómico.

## Líneas fantasma

Las líneas eran de un píxel y estaban pegadas al paño. Ahora son tubos de 5 mm de radio a la altura del centro de las bolas, grises y translúcidos, que se ocultan detrás de lo que tengan delante. Los puntos son los mismos de la predicción, que ya eran centros. Si la primera línea acaba en una bola se dibuja la blanca en ese lugar, el marcador de contacto que permitía GUI-04. La prolongación de la regla (L) usa el mismo dibujo y sigue sin marcar contactos.

## Práctica que se repone

Al terminar un tiro sin bolas numeradas se carga la última mesa preparada: la del ejercicio, la que se acomodó o la que se abrió. Si esa mesa solo tenía la blanca, se carga la completa. El tiro queda en el historial, así que R lo deshace. El tutorial y las partidas no cambian.

## Partida en una página

Las cuatro pestañas de aspecto se sustituyen por cuatro tarjetas bajo las opciones de la partida. Cada una cambia con sus flechas y al tocarla despliega su página, una a la vez. En una sala ya creada, el escenario y las bolas siguen en las opciones que se acuerdan. Los ajustes, el estilo y la pausa conservan sus pestañas.

## Protocolo 15

player.pose.rule añade held, la distancia de la punta a la mano, y hand, su altura. Cliente y servidor deben desplegarse juntos.
