# Salas privadas · contrato v1

El [esquema ejecutable](../packages/protocol/src/index.ts) define Packet, Action, State y Update. Un origen sirve HTTPS y WSS. HTTP y WS se admiten en desarrollo sobre loopback. El servidor compara Origin completo en POST y upgrade y autentica por cookie antes de aceptar el socket. Una sesión tiene un asiento y un socket simultáneo. Una sala admite dos jugadores, tres en cutthroat, y hasta 12 espectadores. Se descartan datos de clientes sobre resultados, ayudas de un tiro, reloj y estado físico mediante esquemas estrictos.

## HTTP

| Método y ruta | Entrada JSON y autorización | Respuesta |
|---|---|---|
| POST /api/v1/sessions | name de 1 a 24 caracteres tras recortar, letras, números, espacios, punto, guion y guion bajo | Cookie opaca de 256 bits HttpOnly SameSite Strict, Secure y prefijo __Host- en HTTPS. roomId si ya está sentado, null en alta |
| POST /api/v1/rooms | Sesión libre, enviar {} | roomId aleatorio de 128 bits, invite de 192 bits y code hexadecimal de diez caracteres |
| POST /api/v1/rooms/join | Sesión libre e invite con token o código en mayúsculas | roomId. La comprobación y ocupación del segundo asiento son sincrónicas |
| GET /api/v1/rooms/:id | Miembro | State individualizado, sin credenciales de sesión |
| GET /health/live y /health/ready | Público | status ok cuando atiende Fastify |

Códigos HTTP 400 por datos inválidos, 403 por origen o acceso, 404 por invitación no disponible, 413 por tamaño, 415 por tipo, 429 por cuota y 503 por capacidad. Invitación válida 15 minutos o hasta ocupar ambos asientos. El enlace usa el fragmento #join=, que el cliente retira al leer. Solo el anfitrión puede recuperar la invitación mientras está solo. Compartirla por un canal privado.

## WebSocket /ws/v1

Mensajes de texto JSON. Ejemplo de comando de saque con datos ilustrativos.

```json
{
  "protocolVersion": 11,
  "roomId": "00000000000000000000000000000001",
  "matchId": "00000000000000000000000000000002",
  "turnId": 1, "revision": 7, "settingsRevision": 1,
  "action": {
    "type": "shot.commit",
    "shotId": "d228d77f-174b-46f1-847b-d63ae3c74dc3",
    "body": {"x": -1.74, "y": 0},
    "cmd": {"azimuthRad": 0, "cueSpeedMps": 4, "elevationRad": 0.12, "contactModel": "supported"}
  }
}
```

Cada acción cita el último estado. revision es la secuencia global de mutaciones y presencia. turnId avanza al armar y al resolver cada tiro, incluso si repite jugador. matchId es null en espera y cambia en cada armado. Los contadores son enteros seguros no negativos. El servidor serializa la aceptación antes de despachar al hilo físico. Un UUID ya aceptado o una revisión obsoleta provocan rechazo y reenvío del estado vigente, sin nuevo impulso.

| Acción | Condición y efecto |
|---|---|
| room.settings | J1 en espera envía settings con mode (eight, nine, colors, numbers o cutthroat), aimGuide OFF, BASIC o EXTENDED, breaker de 0 a 3, venue y balls. Incrementa settingsRevision y borra confirmaciones |
| room.ready | Cada jugador envía ready booleano. Las confirmaciones vigentes de todos los asientos, conectados, inician el rack con [reglas fijas](WPA_RULES_MATRIX.md) |
| ball.place, ball.spot | Jugador activo coloca la blanca con x,y, y puede recolocarla hasta el tiro, en la región adjudicada o solicita reposición previa de id habilitado |
| match.choose | choice de las opciones adjudicadas accept, head, again o pass |
| shot.commit | Solo en turno y reposo, con ambos conectados. Sin canto desde el protocolo 2. La postura se valida atómicamente con el golpe |
| match.resume | Cualquier miembro solicita estado completo aun con revisión antigua. La apertura del socket ya lo envía |
| match.resign, room.leave | Rendición, diferida si hay tiro. En espera o al final room.leave cierra la sala |
| match.rematch | Tras el resultado abre negociación de nuevo. Ambos deben confirmar para jugar |

X longitudinal, Y transversal, Z arriba. Metros, segundos y radianes. Azimut desde +X hacia +Y entre −π y π. Velocidad 0,05–8 m/s. Elevación 0–π/15 con apoyo para ángulo positivo. Desplazamientos opcionales tipOffsetXMeter a la derecha y tipOffsetZMeter hacia arriba, norma máxima 0,45 radios. Se verifican ubicación caminable, alcance y barrido del taco.

## Estado, orden y recuperación

- room.state incluye asiento propio, jugadores en orden J1/J2, presencia, listos, configuración, revisión, grace en segundos, match, placed, moving, shotId, call y snapshot. Un estado en movimiento confirma aceptación. El primero en reposo tras el tiro contiene la adjudicación. También se publica ante desconexión.
- physics.snapshot incluye protocolVersion, matchId, turnId, shotId, revision, snapshot, checksum y eventos del lote. snapshot.tick es el tick del servidor relativo al golpe y snapshot.version identifica física. El snapshot contiene perfil, quiet, hasta 16 bolas ordenadas por id (0 blanca), estado, pocket, p XYZ, v m/s, w rad/s, q xyzw y eventos pendientes. Los eventos del lote se consumen una vez. El estado inicial de impacto puede incluir el evento aún pendiente.
- checksum se obtiene por FNV-1a de 32 bits en ocho dígitos hexadecimales sobre JSON.stringify(snapshot) sin espacios, caracteres ASCII y orden de campos emitido por PhysicsWorld.snapshot. El receptor conserva el orden de claves. Diagnostica diferencias de estado. La autenticidad del transporte depende de TLS.
- Cada 20 ticks a 480 Hz se publica un lote, con último lote parcial al parar. El cliente interpola posiciones y orientaciones durante el intervalo entre ticks recibidos. Ignora revisiones antiguas, tiros distintos y ticks repetidos. Una huella incorrecta solicita estado completo. Puede haber saltos con ráfagas TCP. No se extrapola el resultado.
- error lleva code INVALID_MESSAGE por formato o ACTION_REJECTED por dominio, más message. Cierre 4000 por fin de sala, 4001 por asiento ocupado o inaccesible. Ping de transporte cada 10 s. Falta de pong al siguiente ciclo cierra la conexión. El cliente reintenta hasta 40 veces con espera creciente limitada a 2,5 s. La cookie recupera el asiento. La ausencia se mide desde el cierre detectado, barrido cada segundo. Después de 90 s por defecto se adjudica abandono, respetando el resultado de un tiro ganador en curso.

## Límites y seguridad

Cuerpos HTTP hasta 1024 bytes, entrada WS hasta 2048 bytes sin compresión. Se termina el socket con cola saliente superior a 512 KiB. Ventanas de un minuto con 180 solicitudes API por IP, 30 altas por IP, 12 intentos de entrada por IP y 6 por sesión, 180 mensajes por sesión y 720 por IP. Límites de 10 salas, 2048 sesiones y 10000 contadores. Tras 4096 entradas del diario se bloquean nuevas jugadas. Un fallo del hilo, más de 65536 eventos o más de 120 s simulados cierra la sala.

Sesiones libres caducan en 15 minutos. Salas inactivas caducan en una hora o cinco minutos tras el resultado. El diario de semilla, perfil, configuración, comandos y decisiones vive en RAM hasta revancha o cierre. No se recoge movimiento crudo y las posturas no se guardan. Los límites son locales a la instancia y pueden afectar a redes NAT. Una persona con la invitación puede ocupar el asiento libre. Un cliente modificado puede fabricar un gesto plausible o calcular ayudas propias. La autoridad garantiza la validación del comando y la adjudicación oficial dentro del modelo implementado.

Referencia de diseño para origen, sesión, cuotas y mensajes en la [guía WebSocket de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html).

## Entrega 07 · rps-physics-2

En la ruta v1, experimental es obligatorio en room.settings y vale false al crear sala. Un cambio invalida los dos listos. Se congela al comenzar y puede revisarse antes de la revancha. Desplegar ambos extremos juntos. El servidor fija snapshot.profile.dynamic en 0 o 1. Solo el segundo permite contactModel dynamic hasta 80°. El perfil determina los impulsos, incluso si el comando usa la cota supported, de 45° desde rps-physics-3. El cliente no envía perfiles ni eventos físicos.

AIRBORNE identifica vuelo y OFF_TABLE la baja definitiva. Los eventos jump y bed documentan despegue inicial y reacciones del paño. liner marca el revestimiento y off alimenta al árbitro. Las alturas z y otherZ permiten localizar el contacto 3D. Conservar version, perfil y componentes verticales en restauración y checksum.

Protocolo 2, 23 de diciembre de 2026. Se retira call y ball.place se admite de nuevo hasta el tiro. Ante ACTION_REJECTED el cliente pide match.resume, como máximo cada 2 s. Ver [ADR 0011](adr/0011-uncalled-shots.md).

Protocolo 4, 23 de diciembre de 2026. player.pose añade emote, null u objeto con name (dance, finger, trousers o chalk) y take, entero de 0 a 999 que cambia en cada repetición. Ver [ADR 0014](adr/0014-emotes-reach.md).

Protocolo 3, 23 de diciembre de 2026. Se añade player.pose en ambos sentidos, con type y pose y sin sobre de acción. pose contiene x, y, yaw, pitch, crouch de 0 a 1, aim o null (azimuthRad, elevationRad, tipOffsetXMeter, tipOffsetZMeter, stroke y rest), grip open o closed, left y outfit. El servidor exige una posición caminable y lo reenvía al otro miembro sin revisión, diario ni respuesta. Cuotas por minuto de 1200 posturas por sesión y 4800 por IP, cuyo exceso se descarta, y 2400 mensajes totales por sesión, cuyo exceso cierra el socket. No se reenvía si la cola del receptor supera 64 KiB. Ver [ADR 0013](adr/0013-characters.md).

Protocolo 5, 23 de diciembre de 2026. Ver [ADR 0015](adr/0015-modes-spectators.md).

- Se retiran experimental, manualAxisExtensionEnabled y overheadCameraEnabled. El servidor fija siempre profile.dynamic en 1 y admite contactModel dynamic. Lo dicho arriba sobre negociarlos queda como historia.
- rooms/join acepta watch opcional. Con watch, o con el código de espectador, se entra a mirar. El código llega en room.state.watch y vale mientras la sala exista.
- room.state añade viewers y seat vale null para un espectador. Match añade mode, scores, fouls, respot y gone. player.pose lleva seat hacia el cliente.
- room.viewers anuncia los nombres al entrar o salir alguien. No cambia revision.
- ink.draw lleva stroke, color de 0 a 5 y de 1 a 48 puntos en metros sobre el paño. ink.clear borra lo propio. El servidor los descarta si vienen de un jugador y los reenvía, con author, solo a espectadores. Máximo 600 trozos por mesa, 900 mensajes por minuto y sesión y 3600 por IP. Un rack nuevo envía ink.clear con author null.
- En cutthroat, room.leave o la ausencia de un jugador lo deja fuera y la partida sigue entre los otros dos.

Protocolo 6, 24 de diciembre de 2026. emote.name admite también fart y ouch. El segundo no se elige: lo envía el cliente de quien recibe una bola que salió de la mesa. Ver [ADR 0016](adr/0016-rails-jokes.md).

Protocolo 7, 24 de diciembre de 2026. Ver [ADR 0017](adr/0017-venues-cues-chat.md).

- La postura añade stick, entero de 0 a 31, el dibujo del taco.
- chat.say con text, de 1 a 140 caracteres sin controles ni marcas de dirección. No lleva sobre de acción ni cambia revision. El servidor lo reenvía con id, name, own y watcher. El de un jugador llega a toda la sala y el de un espectador solo a los espectadores.
- Al conectar se reciben hasta 30 mensajes anteriores, solo los que esa persona podía leer. No se guardan en disco y desaparecen con la sala.
- Máximo 30 mensajes por minuto y sesión y 120 por IP. El exceso responde error CHAT_REJECTED y no cierra el socket.

Protocolo 8, 24 de diciembre de 2026. settings añade venue (club, arena, sotano o azotea) y POST rooms acepta venue opcional, club si falta. Otro valor responde 400. Ver [ADR 0018](adr/0018-room-venue.md).

Protocolo 9, 25 de diciembre de 2026. Ver [ADR 0019](adr/0019-snooker-carom.md).

- settings.mode admite snooker y carom. El servidor fija profile.table según el modo, y valida postura, alcance y colocación con las medidas de esa mesa.
- Match añade run, stage, free y swap. En carom, con swap las bolas 0 y 1 llegan ya intercambiadas.
- ball.place en snooker solo vale dentro de la D. En carom no hay bola en mano. No se admite mientras haya una elección pendiente.
- Los puntos de ink.draw llegan a ±1,79 y ±0,89 m.

Protocolo 10, 25 de diciembre de 2026. Ver [ADR 0020](adr/0020-lag-accounts-search.md).

- settings.breaker admite 0, tiro a banda, que es el valor inicial. Match añade phase lag y lag, una distancia en metros por asiento, null si falta y -1 si es nulo. Al decidirse cambia matchId y llega el rack. Tras una revancha, breaker es el asiento de quien perdió.
- room.state añade matched, cierto mientras se espera a los jugadores de una partida pública. Empieza sin room.ready en cuanto todos conectan. Si falta alguien 15 s, la sala se cierra.
- Los rayados se conservan entre racks. Hasta 6000 puntos por autor y 20000 por mesa; al superarlos se pierden las líneas más antiguas. ink.draw puede llegar al reconectar con hasta 1000 puntos.

| Ruta | Entrada | Respuesta |
|---|---|---|
| GET /api/v1/account | Cookie de cuenta | name, o null sin sesión |
| POST /api/v1/accounts | name de 3 a 20 letras, números, punto, guion o guion bajo, y password de 8 a 128 | name y cookie de 30 días. 409 si el nombre existe, sin distinguir mayúsculas |
| POST /api/v1/accounts/login | name y password | name y cookie, o 401 |
| POST /api/v1/accounts/logout | {} | name null. Cierra esa sesión |
| POST /api/v1/accounts/delete | password | Borra cuenta, sesiones y amistades |
| POST /api/v1/match | mode, o any, y venue y balls opcionales. Sesión de juego | roomId o null, y waiting. Repetir cada 2 s; 7 s sin repetir salen de la cola |
| POST /api/v1/match/stop | {} | roomId si la partida se encontró justo antes |

La cookie de cuenta es HttpOnly, SameSite Strict y Secure con prefijo __Host- en HTTPS. Por minuto: 5 altas y 10 entradas por IP, 30 entradas por nombre.

/ws/v1/social exige cuenta y el mismo origen. Entrada: friend.add con name, friend.answer con id y accept, friend.remove y friend.invite con id. Salida: social.state con friends (online, playing u offline), incoming y outgoing; social.invite con name, mode e invite; y social.notice con text. Un mensaje inválido cierra el socket. Máximo 8 páginas por cuenta, 60 mensajes por minuto y 20 solicitudes o invitaciones.

Desde la etapa 21, POST /api/v1/accounts responde también 400 si el nombre mezcla alfabetos, 422 si la contraseña es fácil de adivinar y 503 si hay demasiadas contraseñas en proceso. Se añaden por hora 20 altas y 60 entradas por red. Los errores no llevan cuerpo. El protocolo de partida sigue siendo el 10. Ver [ADR 0022](adr/0022-account-security.md).

Protocolo 11, 26 de diciembre de 2026. settings añade balls (clasicas, television, campeonato, salon, marmol, granito, galaxia o dragon). POST rooms y POST match aceptan balls opcional, clasicas si falta. Otro valor responde 400. Lo cambia el anfitrión antes de empezar, como venue. Al buscar partida se usan el escenario y las bolas de quien esperaba primero. Ver [ADR 0026](adr/0026-ball-sets-carved-cues.md).

Protocolo 12, 28 de diciembre de 2026. mode acepta powers en sala y en búsqueda. match añade power, el poder del siguiente golpe o null. Durante un tiro con poder, snapshot añade power con su clase, edad, sitio, rumbo y marcas (qué bola, dónde y en qué tick actúa), y una bola puede llevar k. El servidor decide qué poder se juega: el cliente no lo envía.

Protocolo 13, 29 de diciembre de 2026. settings añade pokes. player.pose añade rule: punta, rumbo y altura del taco usado como regla, o null. state añade chalk, de 0 a 1 por asiento, y match añade trace, lo que dejó el último poder. Entradas nuevas sin revisión: {"type":"cue.chalk"} y {"type":"player.poke"}, hasta 240 por minuto. Salidas: cue.chalk con seat y level, y player.poked con seat y by. El servidor ignora toques seguidos y rechaza los de una partida que no los permite.

POST /api/v1/lobby recibe page, un UUID al azar de la página abierta, y responde online y searching por modo. Cada página cuenta durante 50 s y se guardan como máximo 5000. Ver [ADR 0028](adr/0028-chalk-traces-city.md).

Protocolo 14, 29 de diciembre de 2026. power y trace admiten tank, el tanque y su mina. match añade drawn, los poderes que ya salieron de la baraja. Ver [ADR 0029](adr/0029-tank-deck-crowd.md).

Protocolo 15, 29 de diciembre de 2026. rule de player.pose añade held, metros de la punta a la única mano que sostiene el taco, de 0,3 a 1,47, y hand, su altura sobre el paño, de 0 a 0,9. height pasa a admitir de 0 a 0,5. Ver [ADR 0030](adr/0030-one-hand-ruler-ghost-lines.md).
