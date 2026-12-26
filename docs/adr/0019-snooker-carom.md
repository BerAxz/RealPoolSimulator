# ADR 0019 · Snooker y carambolas con mesa propia

Aceptada el 25 de diciembre de 2026. El propietario pide los dos modos y una mesa nueva para cada uno. El SRS pasa a la revisión 1.7.

**La mesa es parte del perfil físico.** `profile.table` vale 0 en pool, 1 en snooker y 2 en carambolas. De ahí salen medidas, bandas, troneras, radio y masa. Hay un solo motor y las mismas ecuaciones. La versión sigue siendo rps-physics-3: la mesa de pool da los mismos resultados bit a bit, con una prueba que lo vigila, y los snapshots anteriores, sin ese campo, se leen como pool.

**Medidas de reglamento, coeficientes de pool.** Superficie, bolas, marcas y altura salen de los reglamentos citados en el SRS. No hay fuente medida para la plantilla de las troneras de snooker, la altura de su banda ni la fricción de sus paños, así que las mandíbulas parten de Pooltool y los coeficientes son los de pool. Todo queda como provisional en [incidencias](../KNOWN_ISSUES.md).

**Snooker sin cantar.** El juego no canta tiros desde la revisión 1.2. La primera bola tocada cuenta como la elegida. Tras una falta, quien la sufre juega o hace repetir, y tiene bola libre si no ve ninguna legal. No está la regla de «miss», que exige un árbitro que valore la intención.

**Carambolas libres a 15.** Es la modalidad más sencilla. El motor golpea siempre la bola 0, de modo que la 0 es la blanca de quien tira, la 1 la del rival y la 2 la roja. Al pasar el turno se intercambian los números 0 y 1, y la pantalla conserva los colores.

**La pantalla tiene una mesa a la vez.** bed.ts guarda la actual, y cámara, jugador, figuras, sonido y dibujo toman de ahí las medidas. El paño está siempre a altura cero: si la mesa es más alta, baja la sala. El snooker lleva siempre paño verde para distinguir sus bolas en cualquier escenario.

**Protocolo 9.** mode admite snooker y carom, y los rayados llegan a los bordes de la mesa mayor. Cliente y servidor deben desplegarse juntos.

Práctica y laboratorio siguen con la mesa de pool.
