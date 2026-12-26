# ADR 0026 · Juegos de bolas y tacos con relieve

26 de diciembre de 2026. VIS-12, VIS-14, NET-07 y T-28. SRS 1.10, a petición del propietario del producto.

## El juego de bolas es de la partida

Sigue lo decidido para el escenario en el [ADR 0018](0018-room-venue.md). Quien crea la sala lo envía al crearla, puede cambiarlo antes de empezar y cada cambio pide confirmar de nuevo. Jugadores y espectadores dibujan el de la sala. Al buscar partida se juega con las de quien esperaba primero. La preferencia de cada uno se guarda en su equipo y vuelve al salir. Es solo dibujo y no llega al motor.

Que cada uno viera las suyas se descartó: con franjas o colores distintos en cada pantalla, «la rosa» no sería la misma bola para los dos.

Solo se aplica a la mesa de pool. En snooker y carambolas el color de la bola es parte de la regla.

## Qué se puede cambiar

Cada juego da nueve colores, el de fondo de las rayadas y un acabado. Conserva siempre número, pareja de lisa y rayada, negra y blanca. Una prueba mide la distancia entre todos los colores de cada juego, y entre cada franja y su fondo, para que ninguno se confunda. El marcador usa los mismos colores que la mesa.

Los ocho juegos son originales. Se tomaron como orientación estilos que existen: los colores de las finales por televisión, con la 4 rosa y las rayadas sobre negro, los aros alrededor del número de los torneos, y los acabados de mármol, granito y resina antigua. No se copian marcas, logotipos ni dibujos.

## Tacos con relieve

Los ocho tacos nuevos se pintan en tres capas a la vez: color, altura y pulido. De la altura sale un mapa de normales, y del pulido, dónde brilla como metal, laca o cuero. La forma del taco sigue siendo la misma, así que alcance, obstáculos y golpe no cambian.

Tallar la malla se descartó. Habría dado bordes reales, pero multiplica los triángulos de un objeto que se ve a 20 cm del ojo y haría que el taco dibujado dejara de coincidir con el que comprueba los obstáculos.

Los pinceles comunes pasan de sticks.ts a lathe.ts, y los tacos tallados viven en carved.ts. Se añaden al final de la lista: el número de cada taco ya elegido no cambia.

## Protocolo 11

settings añade balls. La creación de sala y la búsqueda lo aceptan de forma opcional. Cliente y servidor deben desplegarse juntos.
