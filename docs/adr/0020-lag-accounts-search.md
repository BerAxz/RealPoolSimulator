# ADR 0020 · Tiro a banda, tutorial de modos, cuentas y búsqueda

Aceptada el 25 de diciembre de 2026. La pide el propietario. El SRS pasa a la revisión 1.8.

**El tiro a banda es una fase de la partida.** `phase` vale `lag` y se simula con el mismo motor y la mesa del modo. La bola 0 es siempre la de quien tira. Las ya jugadas quedan donde pararon con el número de su asiento. Se tira por turnos y no a la vez, porque hay un solo ratón en el mismo equipo y un tiro por turno en red. Solo se compara la distancia final a la banda de cabecera, medida por el motor. Es la opción inicial y se puede sustituir por un sacador fijo.

**En la revancha saca quien perdió.** `loser` lo calcula para local y servidor. El servidor lo deja escrito en los ajustes de la sala, donde el anfitrión puede cambiarlo.

**El tutorial usa las reglas de verdad.** Cada situación es una mesa y un estado de partida. El jugador tira y el árbitro normal decide. No hay guiones ni bolas animadas. Se muestra la línea larga, porque aquí se aprenden reglas y no puntería.

**Cuentas con node:sqlite.** Un solo nodo y pocos datos no justifican otro servicio ni otra dependencia. Exige Node 22.13 o posterior. Se guardan nombre, scrypt con sal (N 32768), huella SHA-256 de cada sesión, que dura 30 días, y amigos. No se pide correo, así que no hay recuperación de contraseña. La sesión de juego sigue aparte: la cuenta solo pone el nombre. Un invitado juega a todo, salvo con lista de amigos.

**Los amigos van por su propio socket.** `/ws/v1/social` no toca salas, revisiones ni partidas. La presencia solo llega a amigos aceptados.

**La búsqueda se repite por HTTP.** El navegador pregunta cada 2 s y a los 7 s de silencio sale de la cola. Así una pestaña cerrada no deja a nadie esperando a un fantasma. Orden de llegada, sin nivel ni clasificación. La partida empieza cuando todos están conectados. Si alguien no llega en 15 s, la sala se cierra.

**Los rayados duran más.** Antes se borraban en cada rack y al pasar de 600 trozos. Ahora cada línea se guarda entera, con límite por puntos, y solo se borra al cambiar de mesa, al irse su autor o cuando este la borra.

**La sombra de las bandas es una sola.** Se calcula por distancia al caucho y sigue la forma de la mesa, en lugar de una tira por banda que acababa en corte.

**Diálogos propios.** El `confirm` del navegador quita el foco a la página mientras se pide el ratón. En la versión anterior, un `blur` en ese momento dejaba la partida sin panel ni control. Ahora la pregunta es del juego, y perder el foco siempre reabre el panel.

**Protocolo 10.** Cliente y servidor deben desplegarse juntos.
