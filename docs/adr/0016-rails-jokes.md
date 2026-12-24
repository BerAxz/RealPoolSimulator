# ADR 0016 · Bolas en las bandas, pillos, brazos y pelotazo

Aceptada el 24 de diciembre de 2026. El propietario pide que colores y números empiecen con las bolas en las bandas, un gesto nuevo, que el personaje no atraviese bolas con el extensor y una animación cuando una bola que salta golpea a quien está delante.

**Bolas frente a los diamantes.** Colores y números no usan triángulo. Las quince bolas empiezan junto a la banda, frente a los quince diamantes que no están en la banda de cabecera. La 1 va en el centro de la banda de pie, las impares siguen por un lado y las pares por el otro. Es la salida descrita para el pool "con pillo" chileno en dos fuentes informales, un juego publicado en GitHub (victorvidalv/my-pool) y una respuesta de Yahoo. Ambas dejaron de estar disponibles y solo se conocen por el resumen de un buscador. Para colores no se encontró fuente y se usa la misma salida.

**Dos milímetros de separación.** Con medio milímetro o menos el motor examina todas las bolas contra la banda en cada paso y un tiro tarda unas diez veces más. Con dos milímetros el coste es el normal. El motor no se cambia por ello.

**Sin saque flojo.** No hay triángulo que abrir, así que no se exige llevar cuatro bolas a banda ni se ofrece repetir. La blanca debe cruzar la línea de saque antes de tocar una bola que esté detrás de ella.

**Pillos.** En números, una falta da al rival la mitad, redondeada hacia arriba, del valor de la bola que tocó por error o, si no tocó ninguna, de la que debía tocar. Procede del [reglamento de FESIN de 2009](http://fesin9.blogspot.com/2009/05/reglamento-pool-2009.html), que también pide 61 y devuelve la bola mal embocada a su sitio inicial. No se copia entero: aquí la falta da mano en toda la mesa y no se exige llevar una bola a banda.

**Brazos y extensor.** Son dibujo y no cambian el tiro. La mano apoyada y el extensor prueban varios sitios y ángulos y toman el primero sin bolas. El codo gira lo mínimo para que el brazo pase libre. Si una bola vuelve después del golpe, taco, mano y extensor se levantan. Con las bolas quietas el taco conserva su línea exacta.

**Pelotazo.** El motor retira la bola en el borde de la mesa y ahí termina la partida para ella. flight.ts dibuja el resto con gravedad, suelo, paredes y personas, y no devuelve nada al motor, a las reglas ni al servidor. Quien recibe el golpe lo detecta en su propia pantalla y lo envía como gesto ouch, que no aparece en la lista. No sustituye física por animación, porque empieza donde el motor ya no simula.

**Protocolo 6.** Se añaden los gestos fart y ouch. Cliente y servidor deben desplegarse juntos.
