# Rival local de bola 8

La IA de la entrega 05 juega en el asiento 2. La sesión web decide cuándo le corresponde actuar y mantiene el mismo perfil de 480 Hz, geometría, interfaz de impacto y adjudicador que usa el humano. La entrada de búsqueda contiene snapshot, Match, nivel y semilla. No recibe la guía humana, el historial del ratón ni acciones futuras. No consulta servicios externos.

## Generación

1. El motor de reglas resuelve la mesa abierta, grupo y disponibilidad de la 8. En el saque se ensayan tres direcciones desde X = −0,70 m. En una decisión de saque el bot toma mano de cabecera si se ofrece y acepta la posición en otro caso. Solicita la primera reposición permitida por la regla 1.6. Para mano ordinaria propone posiciones detrás de objetivos a 28 o 56 cm y alternativas fijas. Cada posición debe superar place. El muestreo se interrumpe al reunir suficientes opciones.
2. Para cada objetivo O y boca H se define u = (H − O) / ‖H − O‖. El centro buscado de la blanca es G = O − 2 R u. La dirección de entrada v va desde la blanca hasta G. Se descartan cortes con v·u inferior a 0,24 y centros fuera de los límites del paño. openLane recorta la proyección de cada posible obstáculo al segmento y comprueba una separación mínima de un diámetro. Se revisan tanto la entrada como la salida de la numerada.
3. Sea c = v·u, d la distancia a G y l el recorrido hasta H, en metros. La estimación inicial en m/s es min(3,6, √(0,32 d + (0,30 + 0,47 l)/c²)). La calidad geométrica c²/(0,55 + d + 0,7 l) favorece recorridos cortos y cortes suaves. Son heurísticas de muestreo y ordenación. El solver determina los contactos, la velocidad efectiva, la captura y el reposo.
4. Se incluyen seguridades a bola vista, salidas con blanca a banda mediante reflexión sobre el plano desplazado un radio y variantes de velocidad, compensación angular y efecto. Con el perfil supported se elige la elevación máxima compartida de 12°. Se exploran offsets verticales de +8 y −7 mm, laterales de ±6 mm y hasta +11 mm en escapes obstruidos. stance busca pies en posiciones transitables. reachable y clearStroke validan la postura y el barrido de taco completo. Las mismas funciones se usan en primera persona.
5. Si no hay un tiro nominal legal se exploran hasta 720 direcciones espaciadas 0,5° con como máximo tres rebotes aproximados. La estimación amortigua la componente normal por 0,78 solo para ordenar las hipótesis. Se vuelven a simular desde el principio con las bandas físicas reales. Se evalúan hasta 12 escapes y 10 variaciones angulares. Reintentar usa otro conjunto de velocidades, ángulos y efecto lateral. Con límite explícito de candidatos se omite la reserva.

## Elección y ejecución

Cada intento crea un PhysicsWorld sobre copias y el perfil original. Se procesan bloques de 32 ticks hasta reposo, abandono o un horizonte de 24 segundos simulados. Se drenan eventos en cada bloque y se descartan trayectorias incompletas o con más de 2048 eventos. Se rechazan las faltas, scratches y derrotas detectados en la simulación nominal.

Adjudicar una victoria vale 1000 puntos, conservar turno 100 y declarar seguridad 10 si se cede turno. Se suma siete veces la calidad geométrica y se descuentan 70 por dejar la blanca a menos de 125 mm de una boca o a menos de 100 mm de otra bola. En medio y difícil se proyecta la mejor ruta directa accesible para el siguiente jugador desde la disposición final. Si sigue el bot añade la calidad de esa opción y una preferencia moderada por el centro. Si sigue el contrario resta su oportunidad. El peso de posición escala ambos términos. Es una estimación geométrica de una jugada posterior. No hay árbol exhaustivo de partidas, probabilidad calibrada ni simulación de la respuesta completa del oponente.

| Nivel | Intentos ordinarios máximos | Error angular máximo | Error relativo de velocidad | Peso de posición |
|---|---:|---:|---:|---:|
| Fácil | 3 | 0,029 rad | 23 % | 0 |
| Medio | 7 | 0,008 rad | 10 % | 20 |
| Difícil | 15 | 0,0015 rad | 3 % | 50 |

El generador congruencial de 32 bits usa multiplicador 1664525 e incremento 1013904223. La semilla inicial de tiro se deriva de la del rack multiplicando por 1879. Cada tiro añade 11743. Después de elegir, dos muestras uniformes perturban azimut y velocidad. En saque la dispersión angular se escala por 0,45. La velocidad se limita a 8 m/s. Si el gesto perturbado pierde el alcance o choca con un obstáculo del taco se conserva el gesto nominal físicamente admisible. No se ensaya el resultado del error para decidir si conviene aplicarlo. Puede haber fallos y faltas reales.

## Recursos, límites y reproducción

Un worker por decisión, con una solicitud y un resultado. La búsqueda web verifica un plazo cooperativo de 1750 ms entre bloques y candidatos. Si se agota, puede devolver el mejor resultado ya terminado. El cliente termina el worker a los 3000 ms o inmediatamente al cancelar la partida. Se liberan las copias al terminar. Los límites son de recuento, horizonte y concurrencia, sin cuota estricta del heap del navegador. El hilo principal comprueba la identidad del worker, turno, mano, alcance y canto. La política de guías permanece congelada y oculta durante la observación.

En las pruebas por semilla se utiliza el presupuesto de candidatos sin reloj de pared. En un equipo lento el plazo web puede modificar cuántas opciones terminan. Ninguna búsqueda modifica la frecuencia, perfil ni mundo de juego. Un estado sin solución comprobada informa al jugador y permite reintentar o acordar estancamiento. El bot puede pasar por alto una solución factible. Los límites de puente, alcance y banda afectan también al humano.

Ejecutar `npm run benchmark:bot` para los 24 cortes por nivel y tres partidas de regresión entre bots. Tras compilar, `node benchmarks/bot.mjs medium 30` permite cambiar nivel y semilla. La prueba tiene un máximo de 100 tiros y falla si se agota sin ganador o si el bot no encuentra tiro. Las partidas predeterminadas son ejemplos reproducibles seleccionados de partidas que alcanzaron la 8. Para comparar dificultad se usa el conjunto común de cortes. Ver [resultados y limitaciones](TEST_REPORT.md).

En el perfil experimental el bot comprueba poses para elevación de 0,09 rad. En juego difícil añade hasta tres alternativas de 0,55 rad a la cola limitada y conserva el criterio de simulación aislada. No hay planificación exhaustiva de massé.

Para reproducir partidas experimentales ejecutar `node benchmarks/bot.mjs hard --3d` después de compilar. También se admiten easy y medium. Si la postura de escape ordinaria queda bloqueada se comprueban elevaciones desde 0,32 a 1,28 rad y se estima rapidez axial para conservar componente horizontal, limitada a 4 m/s. Para la ocho en la boca de una tronera se ensaya como embocada en lugar de seguridad. El motor y el árbitro siguen evaluando el resultado antes de aceptar el candidato.

Desde la revisión 1.2 el plan no lleva canto. La adjudicación simulada cuenta cualquier bola del grupo. Si la primera búsqueda falla, se repite sola con otras salidas antes de preguntar.

La figura del bot camina alrededor de la mesa hasta su tiro. El recorrido empieza con la orden ya aceptada y no la modifica.

Desde la etapa 14 el bot juega también bola 9, colores, números y cutthroat, donde ocupa los asientos 2 y 3. La búsqueda es la misma: el adjudicador del modo decide qué bolas son legales y puntúa el resultado. No hay estrategia específica ni ajuste de niveles para esos modos.

En colores y números no hay triángulo que abrir. El primer tiro se busca como cualquier otro, con la blanca en tres sitios detrás de la línea de saque.

Desde la etapa 16 las partidas contra el bot empiezan con la física 3D. El p95 de selección medido en Node pasa a 506, 733 y 1055 ms en fácil, medio y difícil, por debajo de los 2 s.

Desde la etapa 17 el bot juega snooker y carambolas con el mismo buscador y el equipo de cada mesa. En snooker valora el color por sus puntos, coloca la blanca en la D y, si no hay embocada clara, roza una bola legal para defender. En carambolas prueba rutas directas y por banda con varios efectos, simula cuatro veces más candidatos y no juega a defender. En snooker suele agotar los 1,75 s de búsqueda, porque hay 22 bolas. Al sufrir una falta siempre juega él: no hace repetir al rival.

Si a los 1,75 s no hay ningún tiro legal, por ejemplo en un equipo muy cargado, sigue hasta 4 s más y juega el primero que encuentre. La pantalla lo da por perdido a los 9 s.

Desde la etapa 18 el bot juega el tiro a banda. Busca con el motor la velocidad que deja la bola junto a la banda y le añade el error de su nivel.

Desde la etapa 26, con un poder en la mano el bot prueba las direcciones con más bolas simulando el poder completo y elige la que más puntos da. Fácil prueba una, medio tres y difícil seis. Ver packages/bot/src/powers.ts.

Desde la etapa 27 el bot también usa turbinas y mesa inclinada, y sus pruebas tienen en cuenta el rastro del poder anterior. No gasta tiza ni falla por ella.

Desde la etapa 28 el bot también usa el tanque, y sus pruebas tienen en cuenta la mina.
