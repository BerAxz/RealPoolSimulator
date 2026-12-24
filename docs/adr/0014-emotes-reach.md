# ADR 0014 · Gestos, alcance de los brazos y ritmo de cuadros

Aceptada el 23 de diciembre de 2026. El propietario pide gestos para molestar al rival, quitar el parpadeo de luces, corregir los brazos que se estiran y ganar fluidez.

**Los gestos son dibujo.** Baile al estilo Gangnam, dedo de en medio, pantalones abajo y tiza al taco. No cambian posición, puntería, tiro ni turno. La tiza no altera la fricción del taco, porque no hay un modelo validado. Solo se permiten de pie y sin bola en la mano. Caminar o apuntar los corta en el acto.

**Movimientos propios.** Las coreografías son funciones del tiempo en emotes.ts. No se incluyen música ni animaciones de terceros. Al bajar los pantalones quedan calzoncillos con corazones.

**Protocolo 4.** player.pose incluye emote, con name y take, o null. take distingue repetir un gesto de mantenerlo. Cada equipo lo reproduce con su reloj, así que no viajan cuadros. Sigue sin revisión ni efecto en la partida.

**Vista propia.** Durante el gesto la cámara sale al pasillo para verse. El bot contesta una vez, si no es su turno.

**Extremidades de largo fijo.** Antes un hueso se alargaba si la mano no llegaba. Ahora el cuerpo da unos pasos, se inclina y elige dónde sujetar la culata. Si aun así no alcanza, la mano se separa del taco. El palo del puente sale hacia la mano que lo sostiene. Solo cambia el dibujo, no el alcance permitido ni el tiro.

**Fondo guardado igual a la pantalla.** El fondo se guardaba en color lineal y los halos y sombras se mezclan en color codificado, por lo que las luces cambiaban cada vez que la cámara paraba. Ahora se guarda en sRGB. benchmarks/flicker.mjs lo comprueba.

**Sin cola de cuadros.** queue.ts deja como mucho dos cuadros pendientes en la gráfica. Antes se acumulaban y el navegador se detenía para vaciarlos. El contacto del taco se dibuja siempre. La física conserva 480 Hz y todos sus contactos.

Se probó a simplificar los materiales de la sala en el estilo Realista. Se descartó porque cambiaba el aspecto de forma visible.
