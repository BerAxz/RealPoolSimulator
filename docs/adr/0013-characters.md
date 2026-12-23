# ADR 0013 · Personajes, mano y agarre

Aceptada el 23 de diciembre de 2026. El propietario pide ver al otro jugador mientras recorre la mesa y apunta, ver la propia mano y elegir entre agarre normal y cerrado.

**Postura aparte de la partida.** player.pose lleva posición, mirada, apuntado y aspecto. El servidor valida límites y zona caminable y lo reenvía solo al rival. No tiene revisión, no se guarda y ninguna decisión lo lee. El tiro sigue validándose con su propio body. Se envía como máximo cada 66 ms si cambia y una vez por segundo si no. Tiene cuota propia y el exceso se descarta. El protocolo pasa a 3 para que un cliente antiguo pida actualizar.

**El cliente reconstruye el taco.** Se transmite el apuntado, no la geometría. Cada equipo calcula el taco con su propia blanca. Una geometría imposible no se dibuja.

**Modelos generados.** Cuerpo, ropa y manos se esculpen con funciones de distancia y se convierten en una malla con huesos. No hay recursos de terceros. Se crean en un worker, y sin ellos se juega igual, como pide VIS-09.

**El agarre es visual.** Normal apoya el taco sobre el pulgar. Cerrado lo rodea con el índice. No cambia puntería, impulso ni dispersión, porque no existe un modelo validado que lo relacione con el tiro.

**Mano tras el golpe.** El taco y la mano permanecen durante la pausa de 0,7 s. Si la blanca se detiene o vuelve, el taco se retira. No impulsa ninguna bola.

**El bot camina.** Su figura rodea la mesa a 1,9 m/s antes de preparar el tiro. La orden ya está decidida y no cambia. Su turno dura hasta unos segundos más.
