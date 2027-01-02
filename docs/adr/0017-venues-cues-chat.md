# ADR 0017 · Escenarios, tacos, música, chat y repetir el tiro

Aceptada el 24 de diciembre de 2026. La elección del escenario por pantalla quedó sustituida por el [ADR 0018](0018-room-venue.md) y la música calculada, por el [ADR 0032](0032-recorded-music.md). El propietario pide volver a la posición anterior en práctica, tacos y escenarios elegibles, cada uno con otra mesa, música, chat en las salas y las ayudas activas desde el principio.

**Las mesas solo cambian de aspecto.** Paño, madera, patas y sala son dibujo. Medidas, troneras, fricción y bandas son las mismas en los cuatro escenarios, porque no hay datos medidos de mesas distintas y una diferencia inventada restaría precisión. El menú lo dice.

**El escenario es de cada pantalla y el taco lo ven todos.** Cada jugador elige dónde juega sin negociar con la sala. El taco viaja en la postura, como el aspecto del personaje. Los diez tacos tienen el mismo grosor y no cambian el tiro.

**Todo se genera en el código.** Los dibujos de los tacos, los escenarios y la música son originales. Las fotografías de tacos y mesas de torneo consultadas en la red solo sirvieron de orientación sobre colores y zonas. No se incorpora ningún archivo ajeno.

**Música.** Cada escenario tiene un tema con su compás y su armonía. compose es puro: el mismo compás da siempre las mismas notas. Suena por debajo de los golpes, no en el menú ni en el laboratorio, y tiene volumen propio.

**Chat.** Los jugadores escriben para toda la sala. Lo que escribe un espectador solo llega a los espectadores, por la misma razón que los rayados: podría ser un consejo durante la partida. El servidor pone el nombre, limita el texto a 140 caracteres sin controles ni marcas de dirección y conserva en memoria los últimos mensajes para quien vuelve. La web los muestra como texto, nunca como HTML.

**Repetir el tiro.** R en práctica repone la mesa anterior al último tiro y devuelve a la persona a su sitio y dirección. Vale con las bolas en movimiento y retrocede más si se repite. Repone el estado guardado y no simula hacia atrás. No existe contra el bot, en partidas ni en salas.

**Ayudas activas.** Saltos, vista desde arriba y taco como regla empiezan activos en todos los modos. Una preferencia guardada con la versión anterior era el valor de fábrica, no una elección, por lo que se activa una vez. Quien las apague después conserva su elección. El laboratorio y sus fixtures mantienen cada uno su perfil.

**Protocolo 7.** La postura añade stick y se añade chat.say. Cliente y servidor deben desplegarse juntos.
