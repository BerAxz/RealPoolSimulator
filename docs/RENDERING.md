# Entorno 3D · alcance y recursos

Todo el contenido visual se genera en apps/web. Una unidad de escena equivale a un metro. El origen es el centro del paño con suelo 0.762 m más abajo. El grupo estático rota −π/2 sobre X. Para cada bola, transform.ts aplica (x,y,z) → (x,z,−y) y (qx,qy,qz,qw) → (qx,qz,−qy,qw). Es una rotación propia que conserva lateralidad. Usar lerp entre centros y slerp entre quaternions de los ticks contiguos. La orientación inicial de la impresión está en la geometría. Ninguna textura deriva giro de la distancia recorrida.

## Procedencia

| Recurso | Origen y construcción |
|---|---|
| Paño y gomas | materials.ts, ruido determinista y trama en Canvas 2D. Superficie de table.ts triangulada según las mandíbulas hasta el límite de apoyo |
| Mesa y troneras | table.ts y shapes.ts, extrusiones de contornos, cajas biseladas, cilindros, diamantes, patas, molduras y costuras originales. Las seis aperturas se derivan de pockets y segments de physics |
| Bolas | scene.ts y materials.ts, esfera compartida de 28.575 mm de radio, resina con capa transparente, franjas, números opuestos y marcas 6/9 pintados localmente |
| Taco y tiza | table.ts, cilindros y troncos de cono originales, punta, férula, arce, juntas, empuñadura y tope. Longitud total 1.47 m. Tiza sobre el borde |
| Sala | room.ts, suelo de tablones, muros, paneles, taburetes, soportes, tacos, apliques, lámparas y cartel vectorial original. Espacio aproximado de 8.8 × 6.86 m |
| Materiales e iluminación | materials.ts y scene.ts, vetas generadas por semilla, latón y madera PBR, panorama HDR sintético de difusores y ventanas, luz hemisférica, foco con sombras PCF y relleno local |
| UI e instrumental | index.html y style.css, logotipo y símbolos SVG propios, tipografías del sistema. diagnostics.ts usa líneas, malla alámbrica y flechas Three.js |
| Utilidades geométricas | Three.js y RoundedBoxGeometry de sus addons. Licencia MIT distribuida en three-LICENSE.txt. Sin fotografías ni archivos de terceros adicionales en esa etapa |

La altura de nariz de referencia es 0.635 diámetros. Las cubiertas tienen espesor y una separación visual submilimétrica para evitar parpadeos. El centro pierde apoyo en la repisa del motor. La bola sigue z durante FALLING y se oculta al llegar a POCKETED. La superficie inferior está bajo la profundidad de captura. El revestimiento y las costuras son decorativos. No alteran el colisionador. Los números y franjas usan materiales de bola que comparten su quaternion.

El taco en espera se eleva ligeramente para despejar la banda. Se retira al ejecutar la prueba. El comando horizontal lo proporciona el fixture. No se anima un golpe ni se implementa el contacto manual. Las lámparas físicas se ocultan en vistas altas para no bloquear la inspección.

## Calidad y mantenimiento

| Perfil | Tope de píxeles por píxel CSS | Mapa de sombra | Segmentos ecuatoriales |
|---|---|---|---|
| Bajo | 0.75 | Contacto proyectado | 20 |
| Medio | 1 | 1024 | 32 |
| Alto | 1.5 | 2048 | 48 |
| Ultra | 2 | 4096 | 64 |
| Auto inicial | Medio bajo 800 px de ancho y Alto en el resto | Fondo reutilizado durante el tiro | Según perfil |

El DPR efectivo respeta el dispositivo. En Bajo y Auto con caché, backdrop.ts guarda color lineal y profundidad, compone las bolas y sus sombras de contacto sobre el fondo y conserva la oclusión. La iluminación ambiental es aproximada y los reflejos proceden del panorama sintético. Los presets no tocan masas, geometría física, comandos ni paso temporal. La caché se invalida al mover la cámara. Fuera de reproducción se dibuja por cambios.

Se reutilizan geometrías por dimensiones y materiales por superficie. La salida de página sin caché de navegación termina el worker y libera geometrías, texturas, materiales, destino de caché, mapa de sombras y renderer. Si se pierde WebGL se informa de la necesidad de recargar. En diagnóstico los vectores se acotan a 0.6 m y los valores numéricos permanecen sin esa limitación. La información de colisión se ordena por tick, con identificadores de bola o segmento según el evento.

## Primera persona

El taco dinámico termina en una esfera procedural de radio 6 mm. Su centro en coordenadas físicas es p_blanca + tip + s d. El eje local +Z del modelo apunta hacia la empuñadura, en dirección −d. La transformación del grupo es la misma que la de la mesa. En el cruce se dibuja s=0 antes de solicitar el avance al worker. La cámara invalida la caché al cambiar pose o FOV. La referencia usa una línea procedural a 0,6 mm sobre el paño para evitar parpadeo. Sin recursos externos nuevos.

## Corrección 09

merge.ts funde las mallas fijas por material. En Bajo, Auto y Cartoon la sombra de la sala se calcula una vez y las bolas usan sombra de contacto. Con la cámara quieta se reutiliza el fondo. En movimiento se dibuja directamente. Auto baja la resolución interna hasta el 70 %. cartoon.ts cambia materiales y añade contorno a las bolas. El logotipo y favicon.svg son trazados originales sin tipografías externas.

## Personajes y manos

figure/sculpt.ts convierte conos redondeados en mallas cerradas. body.ts y hand-model.ts definen las piezas y figure.worker.ts las crea fuera del hilo principal. stance.ts coloca las articulaciones de cada postura y rig.ts mueve los huesos. Cada personaje usa tres mallas con piel. Las manos vistas de lejos tienen menos detalle que la propia. avatar.ts solo lee vistas de presentación. Ver [ADR 0013](adr/0013-characters.md).

emotes.ts describe cada gesto como desplazamientos del cuerpo y de las manos, que stance.ts resuelve con las mismas extremidades. El fondo reutilizado se guarda con la codificación de la pantalla. Ver [ADR 0014](adr/0014-emotes-reach.md).

## Escenarios y tacos

venues.ts construye la gran final, el sótano y la azotea, y room.ts el club. Cada uno define paño, madera, patas, luces y ambiente. Los muebles ocupan los mismos sitios en todos, donde no se puede caminar. Al cambiar se liberan geometrías, materiales y texturas del anterior. Los dibujos de los tacos se pintan en Canvas 2D al usarlos y se comparten entre personajes. Todo es original. Ver [ADR 0017](adr/0017-venues-cues-chat.md).

Desde la revisión 1.6, en una sala se dibuja el escenario de sus ajustes y no el guardado en el equipo. Ver [ADR 0018](adr/0018-room-venue.md).

## Juegos de bolas y relieve

balls.ts describe ocho juegos para la mesa de pool y los pinta en Canvas 2D sobre la bola desenrollada, con el mismo dibujo para la escena, el marcador y la miniatura del menú. carved.ts pinta ocho tacos en color, altura y pulido. De la altura sale el mapa de normales, y del pulido, el de rugosidad y metal. La malla no cambia. En el teléfono las texturas del taco van a la mitad. Todo es original. Ver [ADR 0026](adr/0026-ball-sets-carved-cues.md).

## Mesas por modo

table.ts dibuja la mesa que diga bed.ts a partir de los mismos segmentos y troneras que usa el motor. Al cambiar de modo se rehacen mesa y sala, se cambia el juego de bolas, y luz y cámaras se alejan en proporción. En snooker el paño es siempre verde. Ver [ADR 0019](adr/0019-snooker-carom.md).

La sombra bajo las bandas es una sola textura de 1536×768 sobre la forma del paño. Su intensidad depende de la distancia al caucho, así que dobla con las mandíbulas y no se corta en las troneras. Solo se calcula cerca de cada tramo: la mesa se construye dentro de un clic y, si tarda unos segundos, el navegador ya no entrega el ratón.

## Etapa 22 · inventario de vistas previas

Recursos propios generados con la escena y los personajes de este repositorio, sin fotografías ni audio externo. Los cuatro retratos WebP de 224 × 224 en apps/web/public/players muestran los atuendos en el orden de outfits con fondo transparente. Se obtuvieron renderizando el avatar de pie con cámara de 35°, luz frontal y contraluz. Los cuatro WebM VP9 de apps/web/public/tours y sus portadas WebP proceden de Chromium y FFmpeg. Cada clip muestra una mesa de pool en Realista con su sala. La cámara recorre un ciclo de cinco segundos entre dos posiciones mediante un coseno y vuelve al inicio. Son 80 cuadros a 16 FPS, 512 × 224, sin pista de audio. Los doce archivos, grabados otra vez en la etapa 27, suman 995.276 bytes y no forman parte del JS inicial. Al cambiar los modelos o el escenario, revisar también las previsualizaciones.

## Etapa 23 · personajes de alta resolución

figure/hd contiene la segunda familia de personajes. clay.ts esculpe con campos de distancia. head.ts, hair.ts, cloth.ts y hands.ts dan forma a cada parte y people.ts reúne lo que distingue a cada persona. build.ts une las piezas y añade la copia ligera para las sombras. material.ts amplía MeshStandardMaterial con poros, tejidos y luz suavizada en la piel. A distancia no calcula ese detalle, porque un píxel ya abarca más que el dibujo. puppet.ts mueve los huesos sobre la postura de stance.ts, con muelles y cadena de motion.ts y las caras de mood.ts.

| Pieza de Clásico | Triángulos | Copia para la sombra | Tiempo en Node (ms) |
|---|---:|---:|---:|
| Cabeza y torso | 159.861 | 11.422 | 2.430 |
| Piernas | 38.182 | 8.147 | 348 |
| Mano vista de lejos | 16.338 | 3.470 | 216 |
| Mano propia | 43.472 | 3.608 | 484 |
| Manga propia | 20.702 | 1.727 | 183 |

Los retratos high-0 a high-3 en apps/web/public/players, WebP de 336 × 336 con fondo transparente, se obtuvieron dibujando estas mismas figuras de pie. Recursos propios, sin fotografías.

Los menús comparten screen.ts y screen.css. rig.ts dibuja la bola y el taco, que en la pausa esperan junto a la opción abierta. La portada usa orb.ts desde la etapa 30.

## Poderes · etapa 26

| Recurso | Origen | Licencia |
|---|---|---|
| apps/web/public/models/tiger.glb | "Tiger", vinish.dev, 61 765 triángulos, 32 huesos, 2,4 MB | CC BY 4.0, con aviso junto al archivo |
| Fragmentos, humo, fuego, grietas, marcas y círculo | powers/shards.ts, smoke.ts, giant.ts y tiger.ts | Propios |
| Cometa y quemadura, ninjas, tentáculos, agujero, hielo y rayos | powers/fire.ts, ninjas.ts, kraken.ts, hole.ts, ice.ts y thunder.ts, con piezas comunes en kit.ts | Propios |
| Sonidos | powers/voice.ts | Propios |

show.ts reúne los efectos, atenúa la sala mientras actúa un poder y devuelve luz y cámara a su estado en cada fotograma. Mientras hay efectos no se usa el fondo guardado. Los ninjas se esculpen con figure/sculpt.ts, como los jugadores. El agujero negro copia la imagen ya dibujada y la curva a su alrededor.

## Etapa 27

| Recurso | Origen | Licencia |
|---|---|---|
| Calles, edificios, autos y semáforos de la azotea | city.ts | Propios |
| Luz de lámparas y esquinas | glow.ts | Propios |
| Turbinas y manos de piedra | powers/fans.ts y powers/tilt.ts | Propios |
| Barra, botellas, alfombra, escalera, caldera, diana y gradas | room.ts y venues.ts | Propios |

El tráfico mantiene la imagen en movimiento en la azotea, salvo desde la vista superior.

## Etapa 28

| Recurso | Origen | Licencia |
|---|---|---|
| Público de la gran final | figure/public.ts, tools/crowd.mjs y public/models/crowd.bin | Propios |
| Palmeras, plataneras, arbustos y macetas | plants.ts | Propios |
| Taburetes, cajas de botellas, máquina de juegos y láminas | props.ts | Propios |
| Edificios con ventanas y tiendas por dentro, árboles y rótulos | city.ts | Propios |
| Tanque, mina y sus sonidos | powers/tank.ts y powers/voice.ts | Propios |

Tras cambiar figure/public.ts hay que ejecutar node tools/crowd.mjs para rehacer el público. Los sonidos de los poderes se calculan en voice.worker.ts para no detener la imagen.

## Líneas de ayuda · etapa 29

apps/web/src/ghost.ts dibuja las líneas como tubos de diez caras con un material propio, sin luces ni sombras. La transparencia depende de lo cerca que está cada punto del eje visto desde la cámara, así que el borde es suave también al mirar la línea a lo largo. Escriben sobre memoria reservada una vez, con 180 puntos como máximo, y no tapan nada en profundidad.

## Menús · etapa 30

| Recurso | Origen | Licencia |
|---|---|---|
| apps/web/public/fonts/Archivo.ttf | Archivo, The Archivo Project Authors, del repositorio google/fonts, 643 KB | SIL OFL 1.1, en OFL.txt junto al archivo |
| Bola de la portada | orb.ts | Propia |

La bola usa un segundo contexto WebGL y solo se dibuja al cambiar de opción o durante el golpe.

## Sonidos grabados · etapa 31

| Recurso | Origen | Licencia |
|---|---|---|
| apps/web/public/sounds | 18 audios generados por el propietario con ChatGPT, convertidos con tools/sounds.mjs | Por confirmar antes de publicar |

Para rehacerlos hacen falta los WAV en assets/sounds y ffmpeg: `node tools/sounds.mjs`. Si cambia la duración de un bucle hay que actualizarla en music.ts.
