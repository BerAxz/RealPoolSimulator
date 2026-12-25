# ADR 0018 · El escenario es de la partida

Aceptada el 24 de diciembre de 2026. Sustituye en parte al [ADR 0017](0017-venues-cues-chat.md), que dejaba el escenario a cada pantalla. El propietario pide que se elija al crear la partida, que lo vean los dos y que cada uno pueda escoger su taco desde el inicio.

**El escenario va en los ajustes de la sala.** Quien crea la sala lo envía al crearla y puede cambiarlo antes de empezar, como el modo de juego. Cambiarlo pide confirmar de nuevo, igual que los demás ajustes. Durante la partida no cambia. Jugadores y espectadores dibujan el de la sala. La preferencia guardada de cada uno no se toca y vuelve al salir. Sigue siendo solo dibujo y no llega al motor.

**El taco es de cada persona.** Un mismo selector aparece al preparar la partida, en la sala y en la pausa. No pasa por los ajustes ni pide confirmar: viaja en la postura, así que los demás lo ven al momento. Los espectadores no tienen taco. En partidas de varios en un mismo equipo hay un solo taco compartido.

**El dibujo llega a la parte delantera del taco.** Al apuntar en primera persona solo se ve la flecha, y el dibujo estaba en la culata, detrás de la vista. Ahora la flecha repite el dibujo del antebrazo, salvo los 12 cm junto a la suela. Clásico conserva la madera lisa. Medidas y golpe no cambian.

**Efecto sin mantener una tecla.** Muchos portátiles apagan el panel táctil mientras hay una tecla pulsada, y Q con el dedo no movía nada. Si Q se suelta sin haber movido el ratón, el ajuste sigue activo hasta otra Q o un clic. Las flechas hacen lo mismo sin ratón. Mantener Q sigue funcionando.

**Protocolo 8.** settings añade venue y la creación de sala acepta venue opcional. Cliente y servidor deben desplegarse juntos.
