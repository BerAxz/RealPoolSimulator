# Bola 8 local · edición congelada

[WPA Rules of Play](https://www.wpapool.com/wp-content/uploads/2026/01/2026.01.02-WPA-Rules.pdf#page=18), efectiva 2025-09-15, archivo 2026.01.02, SHA256 c502e2ae7ffd11cea3bec8ec84bd62ffd7cffc22b6f5595470ae092bd1bf2fe2. Secciones 1.2–7, 1.13, 2.7, 3 y 4.1–11. Interpretación propia para REG-01–06 y T-10.

| Sección | Hecho | Decisión local |
|---|---|---|
| 4.1–2 | Tiro a banda dentro del juego, ver al final | O elegir sacador, semilla para el triángulo, blanca estrictamente detrás de la línea |
| 4.3 a–d | Sin canto ni grupo. Embocada o cuatro numeradas distintas a banda | Continúa si emboca legalmente. Si insuficiente, rival acepta o rearma con cualquiera |
| 4.3 e–f | Cae la 8 | Sacador elige reponer o repetir. Con falta decide y juega el rival con blanca detrás o nuevo saque |
| 4.3 g–h | Salida o falta en saque | Reponer solo la 8. Rival acepta posición o toma mano detrás. Sin blanca pasa directamente a mano |
| 4.4–6 | Mesa abierta, luego grupo | Desviación aprobada en [ADR 0011](adr/0011-uncalled-shots.md). Sin canto. La primera numerada embocada en tiro legal decide el grupo y cualquiera del grupo conserva el turno |
| 4.7–10 | Ocho fuera, anticipada o con falta | Pierde salvo saque. Ocho legal gana en cualquier tronera. Otras faltas dan mano libre |
| 1.13 y 4.11 | Estancamiento aceptado por ambos | Rearmar con sacador original |

## Aplicación y límites

- §1.5 y 1.6. La reposición busca el punto de pie y las tangencias del eje largo hacia el pie primero, después hacia la cabecera. Separa la blanca 0,1 mm. Con mano detrás y todas las legales en esa zona se ofrece reponer la más próxima a la línea, a elección en empate. La colocación exige confirmación y rechaza solapes, la línea misma en saque, bocas y exteriores.
- §2.7 y 3.1–3.3. Cuenta numeradas distintas a banda o mandíbula. Se presume que ninguna está declarada pegada a banda. El solver aporta el orden por tick y segundos dentro del tick. En igualdad se admite el contacto legal y la banda simultánea. La salida se admite como hecho reglamentario off. El perfil físico actual la impide. Se prueban esos casos mediante eventos sintéticos.
- §3.11. Para la mano restringida, se comprueba la posición previa de la primera objetivo y si la blanca alcanzó la línea en un contacto anterior o en ese instante. El perfil P0 solo admite apoyo y trayectoria plana entre contactos. Revisar la detección al añadir curvas o salto.
- §4.3. Si coinciden saque insuficiente y otra falta, se reúnen las opciones aplicables. Se omite aceptar posición cuando la blanca ya no existe en el paño. La 8 caída se repone provisionalmente antes de elegir. Rearmar reemplaza esa disposición. Al faltar contacto se informa también del fallo.
- §4.4. Con mesa abierta y un grupo agotado, tocar primero la 8 reclama ese grupo. Se evalúa la habilitación antes del tiro, incluso si se emboca la última propia junto a la 8.
- §1.13, 4.9–11. Sin árbitro presencial se admite la vía de acuerdo inmediato de ambos para estancamiento. No se arbitran falta de progreso tras advertencia, conducta, tiempo de juego, pie, ropa, tiza ni plantilla. El sistema excluye tocar bolas durante el tiro, empujar o aplicar un segundo impulso. No modela contacto prolongado de la suela ni faltas arbitrales por dobles contactos muy próximos.
- Los dos asientos comparten teclado y ratón. En la revancha saca quien perdió. Se entiende que ambos la aceptan al pulsarla. Se confía en los usuarios del equipo.

La tabla es una interpretación implementada con pruebas en tests/unit/rules.test.ts y tests/integration/game.test.ts. No constituye certificación de la WPA.

## Rival local de la entrega 05

El bot usa las mismas opciones de choose y el mismo adjudicador. En una elección de saque prefiere mano restringida si está disponible y acepta la posición en otro caso. Puede solicitar la primera reposición legal de cabecera. El humano puede proponer estancamiento entre tiros o revancha al final y el bot acepta por política local. El agotamiento del cálculo no constituye una falta.

Entrega 07. El evento off activa las reglas de salida. OFF_TABLE queda excluida de objetivos y obstáculos. Reponer la ocho en el saque y adjudicar derrota si sale en juego normal. El vuelo por sí mismo no es falta.

## Otros modos · etapa 14

Interpretación propia para REG-07–10 y T-26, probada en tests/unit/modes.test.ts. Solo bola 9 parte de WPA. Los otros tres son reglas de la casa. Ningún modo canta. Las faltas dan mano en toda la mesa.

| Modo | Primer contacto | Sigue tirando | Falta | Gana |
|---|---|---|---|---|
| Bola 9 | La más baja | Al embocar cualquiera | La 9 embocada se repone. Tres seguidas pierden. Saque insuficiente es falta | La 9 en tiro legal |
| Colores | La compañera, si hay una pareja abierta | Al embocar una numerada que no sea la 8 | Las embocadas vuelven a su sitio en la banda | Cuatro parejas |
| Números | La más baja | Al embocar cualquiera, suma su número | Pillo: puntos para el rival. Las embocadas vuelven a su sitio en la banda | 61 puntos, o la última bola con empate a 60 |
| Cutthroat | Una rival, salvo en el saque | Al embocar una rival | A cada rival vuelven las suyas de ese tiro o una perdida antes | Último con bolas |

Desde la etapa 15 colores y números empiezan junto a las bandas y sin saque insuficiente. En números no hace falta llevar una bola a banda. El pillo vale la mitad, hacia arriba, de la bola tocada por error o de la que tocaba. Fuentes y diferencias en [ADR 0016](adr/0016-rails-jokes.md).

Desviaciones de bola 9. Sin push-out y sin aviso previo a la tercera falta.

## Snooker y carambolas · etapa 17

REG-11, REG-12 y T-29, probadas en tests/unit/tables.test.ts. No proceden de WPA. Fuentes en las referencias 7 y 8 del [SRS](SRS.md).

| Modo | Primer contacto | Sigue tirando | Falta | Gana |
|---|---|---|---|---|
| Snooker | Una roja, un color o el color más bajo, según toque | Al embocar lo que tocaba | De 4 a 7 puntos al rival, que juega o hace repetir. Bola libre si queda tapado | Más puntos al caer la negra |
| Carambolas | La roja en la salida, después cualquiera | Al tocar las dos | Bola fuera: las tres a su sitio y pasa el turno | 15 carambolas |

Simplificaciones de snooker: no se declara color, no hay regla de miss, no se sanciona tapar con la bola libre y en empate empieza quien no sacó, sin sorteo. Simplificaciones de carambolas: sin zonas limitadas, sin entrada de igualada y sin opciones con bolas pegadas.

## Tiro a banda · §1.2

Desde la revisión 1.8 el saque se decide dentro del juego. Se cumple: ida a la banda del fondo y vuelta, una sola vez, sin bandas laterales, sin cruzar de lado, sin embocar ni salir, y gana la más cercana a la banda de cabecera. Diferencias: se tira por turnos y no a la vez, el ganador saca y no puede cederlo, y se considera empate una diferencia menor de 1 mm. Vale igual en todos los modos. La revancha la saca quien perdió, por decisión del propietario, y sustituye a la alternancia anterior.
