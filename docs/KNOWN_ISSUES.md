# Riesgos y cuestiones abiertas

No hay defectos jugables evaluables en etapa 0. Los siguientes puntos siguen abiertos. Ninguna propuesta modifica el SRS.

| Referencia | Incertidumbre o conflicto | Resolución propuesta y evidencia requerida |
|---|---|---|
| §1.2 y §14 | P0 prescribe bola 8, mesa de 9 pies, WASD y salas sin cuenta pero §14 los llama propuestas | Mantener alcance P0 y confirmar decisiones de producto antes de congelar perfiles y controles |
| RF-12 y CAM-04 | La lista de permisos cenitales de RF-12 omite bot, CAM-04 lo incluye | Proponer desactivada inicialmente y permiso explícito contra bot sujeto a confirmación antes de T-22 |
| §2.1, ALI-01 y CAM-05 | V podría cancelar directamente o exigir cancelar primero | Exigir cancelación explícita previa, probar que no hay comando residual |
| RF-17, RF-19 y FIS-09 | Umbral de tiro suave, masa efectiva, elevación y offset seguro sin determinar | Calibrar varios ratones y bloquear impactos fuera del dominio validado, separar caída en tronera de salto inducido |
| FIS-05/06/14 y §12 | T-05 aparece en etapa 1 y medición avanzada en etapa 6. Faltan repisas, radios, materiales y mesa medida | Adquirir geometría antes de T-06, comparar referencia inicial y mantener abierta validación real con datos independientes |
| REG-01–04 | Edición WPA y excepciones no fijadas | Congelar fuente y completar matriz antes de etapa 3 |
| NET-01/08 y RNF-05 | Límites de frecuencia básicos exigidos antes de P1 | Aplicar mínimos desde primera exposición, ampliar detección y métricas en P1. Definir expiración, retención, TLS y hosting |
| NET-03/05 | Reintentos tras reconexión y caída de proceso | Definir vida de deduplicación y política de reinicio, probar cortes antes y después de aceptación |
| RNF-03/14/16 | Contactos simultáneos y coste de 480 Hz con CCD | Comparar pasos y eventos, controlar energía y colas desde etapa 1. Sin garantía bit a bit entre plataformas |
| RNF-04/10/12–15 | Sin hardware, presupuesto, datos de Safari o capacidad de hosting | Seleccionar equipos y medir antes de afirmar compatibilidad o rendimiento |
| §11.1 y §13 | Sin licencia del proyecto, assets, manual ni despliegue | Resolver derechos antes de distribución y completar entregables al existir juego y servidor de partida |

Playwright advirtió que el sistema local carece de soporte oficial y usó la compilación compatible de Ubuntu 24.04 x64. Chromium headless pasó el arranque. Falta ejecución alojada de CI y matriz de navegadores. El primer formateo alteró Markdown y se corrigió restaurando la fuente y fijando su huella.

## Actualización de etapa 01

- La masa efectiva, el límite de offset y las geometrías de repisa ya tienen hipótesis explícitas. No hay mediciones de mesa real. Faltan radio de nariz, bisel y validación del rebote a alta velocidad.
- La caída usa pérdida de apoyo irreversible y paredes disipativas. En una caída simultánea el modelo proyecta conservadoramente los pares cercanos sobre XY. La cuerda de CCD aproxima trayectorias aceleradas y el orden de fricción puede influir en grupos simultáneos. Ampliar barridos rasantes y comparar dispersión del rack con vídeo.
- El perfil P0 restringe a taco horizontal y centros apoyados salvo caída. No hay saltos, salidas, massé, squirt, swerve, miscue ni throw avanzado validado. No se emite fuera de mesa. Faltan alcance y colisiones del cuerpo del taco en etapa 2.
- Un tick alcanzó 4.56 ms en el benchmark de 480 Hz. Investigar asignaciones y latencia de cola al integrar workers. Mantener el paso exacto. El máximo no permite afirmar cumplimiento continuo de RNF-14.
- Los snapshots corresponden a datos internos confiables. Versionar y validar esquemas externos antes de conexión en red. Drenar eventos durante sesiones largas. El oráculo de software y Chromium no sustituyen la matriz de navegadores o capturas reales.

## Etapa 02 · entorno

- Render por software con p95 superior al objetivo. El perfil Bajo reduce el búfer a 0.75 de la escala CSS a DPR 1. Auto elige un perfil base por ancho y usa caché durante el tiro. No hay todavía ajuste dinámico por tiempo de GPU. Falta probar equipos reales y Firefox, Edge y Safari.
- La simulación mantiene deuda de ticks ante retraso. Un navegador saturado puede omitir visualmente instantes de contacto entre dibujos. Para inspeccionar usar velocidad reducida o avanzar un tick. Los eventos de la interfaz se limitan a los cinco últimos.
- El panorama de reflejos es sintético. Las sombras de contacto proyectadas aproximan la oclusión de las bolas. No hay reflejos dinámicos de objetos entre sí. Las costuras y el revestimiento no representan geometría medida.
- Si se pierde el contexto se solicita recargar. En la etapa 02 la escena era de laboratorio. La postura, locomoción, puntería, gesto y alineación quedaron para la etapa 03.

## Etapa 03 · controles

- Evidencia de escritorio con Chromium automatizado. Falta evaluación humana de comodidad, latencia, sensibilidad, movimientos agrupados por el sistema, dispositivos, otros navegadores y posibles oclusiones en posturas extremas. La captura requiere permiso del navegador. No se ofrece remapeo general todavía.
- La envolvente conservadora puede impedir un tiro junto a banda incluso con inclinación máxima. No hay puente mecánico, salto, massé, miscue ni modelado de manos. La aproximación con apoyo necesita comparación experimental.
- Los permisos, la deduplicación y el alcance son locales. Pendientes autoridad de red, turnos, repetición CAM-07 y bola en mano. Tras embocar la blanca se requiere reiniciar. Cambiar de entorno reinicia la mesa.

## Entrega 04 · juego local

La edición WPA, la mano y los turnos locales resuelven las incidencias anteriores en este ámbito. Ver [excepciones deportivas](WPA_RULES_MATRIX.md). El motor admite hechos de salida en las reglas, aunque la física P0 no produce salidas. La restricción conservadora del taco puede dejar sin tiro una posición pegada a banda o congestionada. No se corrige la posición automáticamente. Se puede acordar estancamiento o empezar otra práctica.

El almacenamiento tiene tres espacios de disposición por origen y depende del permiso del navegador. Los cambios de ejercicio reinician el historial. La repetición usa el reloj desde cero. Las confirmaciones locales de dos jugadores confían en el uso compartido del equipo. Sin autoridad de red, bot, rival remoto, consenso en línea ni reconexión.

La previsión se oculta mientras cambia la pose si el worker no alcanza a responder. El coste de WebGL por software limita el tiempo de respuesta observado, especialmente con sombras altas. No se ha validado RNF-15 en equipo de referencia. El audio es sintético, limitado a diez eventos por lote y una aproximación de rodadura por velocidad. Falta evaluación humana de sonido, ergonomía y legibilidad en ventanas pequeñas.

## Entrega 05 · rival local

- La búsqueda es finita. En pruebas exploratorias algunas semillas dejaron la blanca en la repisa, detrás de un grupo cerrado o muy cerca de banda. Una postura o salida físicamente válida puede quedar fuera del muestreo. El segundo intento cambia las alternativas de banda y efecto. Si también falla, se puede acordar estancamiento o salir de la modalidad. No se concede mano ni se recoloca una bola por un fallo de búsqueda.
- La geometría de bola fantasma y el espejo de banda aproximan ángulos. El solver puede rechazar la hipótesis. No hay estrategia de combinaciones exhaustivas ni evaluación de varias respuestas consecutivas. El indicador de oportunidad usa la disposición nominal. En el tiro real se permiten fallos tras perturbar la ejecución.
- El plazo de navegador puede interrumpir una búsqueda antes de agotar sus intentos. La evaluación determinista en Node usa presupuesto de trabajo. No se garantiza la misma decisión bajo cargas distintas cuando vence el plazo. El conteo de candidatos y eventos limita trabajo y datos retenidos. Falta medir el máximo real de memoria.
- El maniquí es procedural y visual. El alcance de pies y taco está comprobado, pero no se simulan anatomía, puentes con dedos, colisión de extremidades ni desplazamiento entre posturas. La cámara puede ocultar parte del cuerpo. Pendiente evaluación en GPU física y con personas.

## Entrega 06 · red

- Se resolvieron en el [contrato](NETWORK_PROTOCOL.md) los plazos de sesión, deduplicación, cuotas y reinicio de nodo. El despliegue es de un proceso con estado volátil. Las salas y las invitaciones se pierden al reiniciarlo. La sesión del navegador se comparte entre pestañas del mismo perfil.
- El cliente no extrapola por encima del último tick recibido. Un corte puede congelar temporalmente la vista y la reanudación puede verse como un salto. No se transmite el avatar ni la preparación continua del rival. El menú de sala ofrece rendición y revancha. Falta negociación de estancamiento en red.
- Un cliente modificado puede sintetizar entradas o calcular guías. Las cuotas no garantizan disponibilidad ante saturación distribuida. Faltan telemetría operativa completa, validación pública de TLS, dos proveedores de Internet, medición sostenida y prueba humana.

## Entrega 07 · dominio experimental

- Sin datos de una mesa real para T-16/18. No promover parámetros optimizados sobre rodadura ideal. Incertidumbres de masa de punta, restitución del paño, fricción y geometría del revestimiento dominan los tiros altos.
- Arista y repisa rígidas, CCD con cuerdas durante vuelo, fin de seguimiento en madera exterior, sin retorno ni bolas acumuladas. No se modelan pifias, flexión de la flecha ni faltas que requieran observar contacto prolongado. La restitución fija puede exagerar saltos a gran elevación.
- Bot y guía prueban el perfil compartido sin buscar exhaustivamente tiros aéreos. Prueba completa de partida en perfil normal y de revancha con un tiro experimental. Pendientes partidas completas experimentales con usuarios y hardware objetivo.
- Actualizar simultáneamente cliente y servidor. Los snapshots rps-physics-1 son incompatibles. No se ofrece conversión de replays antiguos.
- En la entrega 07 el p95 de 8 solicitudes de guías alcanzó 4243,6 ms con SwiftShader y procesos competidores. Supera RNF-15. El valor previo de 1186,6 ms tampoco cumplía. La diferencia de carga impide atribuir el aumento al modelo físico. Repetir en GPU dedicada con perfiles y cargas iguales.

## Corrección 08 · taco y rack

- Resueltos la restricción conservadora del taco junto a banda o bolas (entregas 03 y 04) y el reparto irreal del saque.
- El perfil ordinario mantiene fricción entre bolas constante y sin squirt. El experimental incluye ambos efectos.
- Bandas, fricción y rodadura siguen sin medirse en una mesa real.

## Corrección 09 · menú, cámara y render

- La ganancia de 0,4 mm por unidad y la pausa de 0,7 s son valores de diseño. No se han probado con un ratón físico ni con usuarios.
- El puente es visual. Puede atravesar bolas cercanas y el maniquí del bot lo sustituye por el brazo estirado.
- En Bajo, Auto y Cartoon las bolas y el taco no proyectan sombra dinámica, solo la de contacto. Alto y Ultra la conservan.
- FPS medidos en una gráfica integrada y tramos de segundos. Faltan la prueba de 30 minutos, otros equipos y navegadores.
- El bot puede cometer una falta deliberada si no halla salida legal con su presupuesto. No demuestra que no exista.

## Corrección 10 · interfaz de juego

- La regla sin canto se aparta de WPA por decisión del propietario. Una bola del grupo embocada por suerte conserva el turno.
- Los niveles del bot se ajustaron con canto y no se han recalibrado.
- En salas, los nombres repetidos se distinguen solo por el lado del marcador. El propio aparece como Tú.
- La interfaz no se ha probado con usuarios ni con un ratón físico.
- Una bola encajada entre otra y una boca podía abortar el tiro con Contact convergence. Desde la pasada 128, un par en contacto con ambas bolas por debajo de 1 mm/s se detiene. El umbral es de diseño, no medido. Ese tick excepcional tardó 0,39 s en Node. Con más velocidad aún puede agotarse el nuevo límite de 512 pasadas.

## Etapa 11 · despliegue

- Un solo servidor y un máximo de 10 salas. Un reinicio termina las partidas en curso.
- La construcción comparte los dos núcleos del servidor con las partidas abiertas.
- La dirección depende del registro A de realpool.baalro.me y de renovar el dominio. Los enlaces antiguos de sslip.io ya no funcionan.

## Etapa 12 · personajes

- Los personajes no chocan entre sí. Si uno ocupa el sitio del otro, deja de dibujarse a menos de 0,36 m de la vista.
- El rival se ve con el retraso de la red más un intervalo de envío, hasta 180 ms. Un golpe rápido llega con pocas posturas intermedias.
- Al bajar la vista solo se dobla el cuerpo hasta un límite. Los dedos no se adaptan a cada bola cercana, la mano solo busca un hueco.
- El personaje añade unos 2,5 ms por cuadro a 1920×1080 en la gráfica integrada de referencia.
- El agarre no influye en el tiro. No hay modelo validado para ello.
- El laboratorio y la partida de dos en un mismo equipo no muestran un segundo personaje.

## Etapa 13 · gestos y movimiento

- En algún tiro permitido, muy lateral y con poco espacio, la mano trasera puede quedar separada del taco. La prueba admite hasta el 2 % de las posturas recorridas con más de 3 cm.
- En primera persona el antebrazo tiene largo real. La parte alta de la manga aún se alarga bajo la vista en los tiros más largos.
- Los gestos no se pueden silenciar ni tienen límite propio, solo la cuota de posturas.
- El rival ve empezar el gesto con el retraso de la red. Si reconecta a mitad, lo ve desde el principio.
- El parpadeo y las paradas se midieron en una sola gráfica integrada.

## Etapa 14 · modos, espectadores y sonido

- El fallo de Zen no se ha reproducido en Zen. En Firefox 161 con el botón sin informar, la versión anterior no golpea y la nueva sí. Que esa sea la causa en el equipo afectado es una deducción.
- En un navegador que nunca informa del botón, soltarlo fuera de la ventana puede no detectarse hasta soltar, perder el foco o pulsar Esc.
- El sonido se ha comprobado con números, no de oído ni frente a grabaciones de una mesa.
- Bola 9 no tiene push-out. Colores, números y cutthroat son reglas de la casa.
- El bot solo se ajustó para bola 8. En los demás modos juega legal, sin estrategia propia. En cutthroat una sola figura representa a los dos bots.
- Los saltos en salas usan el perfil 3D, sin validar con una mesa real.
- Quien tenga el código de espectador puede entrar mientras la sala exista. No se puede expulsar a un espectador.
- Un jugador puede abrir otra sesión y mirar los rayados como espectador.
- Una página abierta con el protocolo 4 debe recargarse tras actualizar el servidor.

## Etapa 15 · bandas, pillos y personajes

- La colocación junto a las bandas procede de fuentes informales y la de colores no tiene fuente. El valor de los pillos sale de un reglamento chileno de 2009. Pueden variar según el lugar.
- En primera persona la manga aún puede rozar una bola con la mesa muy llena, en torno al 1,5 % de las posturas medidas y como mucho 15 mm.
- Mientras el personaje se agacha con el extensor, el taco baja unas décimas de segundo después que el extensor.
- El vuelo tras salir de la mesa es aproximado: una persona es un cilindro y no hay choques con taburetes ni con el taco.
- Cada cliente dibuja su propio vuelo. Con retraso de red, dos jugadores pueden ver el rebote en sitios algo distintos. Quien recibe el golpe decide si reacciona.
- Los espectadores no reciben pelotazos, porque los jugadores no los ven.
- Una página abierta con el protocolo 5 debe recargarse tras actualizar el servidor.

## Etapa 16 · escenarios, tacos, música y chat

- Las cuatro mesas juegan igual. No representan diferencias de paño ni de bandas.
- La música se ha comprobado con números, no de oído.
- El chat no tiene filtro de palabras, ni forma de silenciar o expulsar a alguien. Se pierde al cerrarse la sala.
- Los jugadores no saben que hay mensajes de espectadores. Un jugador puede leerlos si abre otra sesión como espectador.
- La física 3D, ahora activa desde el principio, sigue sin validar con una mesa real. El bot tarda más en pensar con ella.
- Repetir el tiro llega hasta donde alcanza el historial de la mesa. Cambiar de ejercicio lo vacía.
- Una página abierta con el protocolo 7 o anterior debe recargarse tras actualizar el servidor.
- En partidas de varios en un mismo equipo todos comparten el taco.
- En ventanas de unos 640 px de ancho el chat tapa una esquina del panel de pausa.
- Con panel táctil, si el sistema lo apaga mientras hay una tecla pulsada, tampoco se puede girar la vista caminando con WASD. Solo el efecto tiene alternativa. La causa se dedujo de la configuración del equipo afectado, no se reprodujo con su panel.

## Etapa 17 · snooker y carambolas

- Troneras y altura de banda de snooker, y todos los coeficientes de ambas mesas, son provisionales. No se han comparado con mesas reales. El paño calefactado de carambolas debería rodar más.
- Snooker no tiene regla de miss, ni declaración de color, ni sanción por tapar con la bola libre. En empate no hay sorteo.
- Carambolas es solo la modalidad libre a 15, sin zonas limitadas ni entrada de igualada. No hay tres bandas.
- Práctica, tutorial y laboratorio siguen en la mesa de pool. Para probar las otras a solas, elige «En este equipo».
- El extensor llega más lejos en la mesa de snooker, porque es más ancha.
- Con el taco alto y a 7 m/s una bola puede saltar la banda en las tres mesas.
- Una página abierta con el protocolo 8 o anterior debe recargarse tras actualizar el servidor.

## Etapa 18 · saque, tutorial, cuentas y búsqueda

- No hay recuperación de contraseña, porque no se guarda correo. Tampoco cambio de nombre ni de contraseña.
- Un invitado puede usar el nombre de una cuenta ajena. Solo la lista de amigos garantiza quién es quién.
- No se puede bloquear a alguien. Se puede rechazar su solicitud, pero puede enviar otra.
- Crear una cuenta o pedir amistad revela si un nombre existe.
- La búsqueda no mira nivel ni idioma. Con pocas personas conectadas puede no encontrar rival.
- El límite sigue en 10 salas en total. Con todas ocupadas, la búsqueda espera.
- Las cuentas no tienen copia de seguridad automática. Ver [despliegue](DEPLOYMENT.md).
- node:sqlite es experimental en Node 22 y muestra un aviso al arrancar.
- El tiro a banda es por turnos: el segundo ve dónde quedó el primero.
- El bloqueo al cambiar de partida se reprodujo simulando la pérdida de foco, no en el equipo donde se vio.
- En el tutorial de modos, el rival no tira.
- Una página abierta con el protocolo 9 o anterior debe recargarse tras actualizar el servidor.

## Personajes y puente · 26 de diciembre de 2026

- La manga propia de la etapa 13 ya conserva la longitud del brazo. El hombro bajo la cámara se aproxima y puede quedar adelantado en tiros largos.
- La horquilla tiene patas de altura variable. El modelo comprueba posiciones discretas y volúmenes aproximados. En mesas congestionadas puede quedar algún roce, cambiar el apoyo al apuntar o faltar alcance para sostener el mango. La bajada del taco y el extensor se resuelven por separado.
- La marcha recta tiene apoyo fijo a ritmo constante. En giros cerrados y cambios de velocidad aún puede deslizarse un pie. Falta validación con jugadores y captura de movimiento.

## Etapa 21 · cuentas y seguridad

- El modo de permisos de Node se puede evitar desde un Worker. La protección firme es la del contenedor.
- El despliegue corre como root y confía en develop. Proteger la rama y la cuenta de GitHub.
- No se puede cambiar la contraseña ni cerrar todas las sesiones de una vez.
- La prueba de actualización se hizo en x64. El servidor es ARM.

## Etapa 22 · personajes, recorridos y carrera

- Los personajes conservan una estilización visible. No hay captura facial ni simulación de tejidos. Los retratos tienen iluminación de estudio.
- Los videos muestran pool en estilo Realista. Las miniaturas son estáticas y los recorridos dependen del soporte de WebM VP9 y de la política de reproducción del navegador. La vista 3D del taco usa luz de estudio.
- El visor lee píxeles al girar o ampliar y puede tener latencia en equipos lentos. No se midió el coste de arranque en cada GPU ni se certifica un FPS mínimo.
- La carrera del rival se infiere de las posiciones. Las variaciones de red pueden modificar el ritmo visible. El giro fino de Shift al caminar se sustituye por carrera.

## Etapa 23 · pantalla única, personajes y Ctrl + W

- En una pestaña normal ninguna página puede impedir Ctrl + W. Safari y los Firefox anteriores no prestan el teclado: ahí quedan la tecla Z, el aviso y la pregunta al cerrar. El navegador solo pregunta si ya hubo algún clic o tecla.
- La protección se probó en Chromium con el préstamo del teclado simulado. Falta probar el atajo físico en Chrome, Edge, Opera, Brave y Firefox.
- La figura detallada tarda unos segundos en aparecer. Mientras tanto se ve la simple.
- Con una figura detallada a la vista la escena se dibuja siempre, aunque nadie se mueva, porque respira. Gasta más batería que la simple.
- En Alto a 1920 × 1080, una gráfica Intel UHD baja de unos 50 a 41 FPS con una figura detallada a la vista. Auto no varía. No se midió con tres figuras a la vez.
- La ropa sigue a los huesos, con arrugas esculpidas. No hay simulación de tejidos. Con el brazo muy levantado se ve el borde del chaleco junto a la axila.
- La cara y el cuerpo son modelos propios, sin captura de personas. Falta la opinión de jugadores.

## Etapa 24 · teléfono

- Probado con un teléfono simulado en Chromium, con toques reales del navegador. Falta probar en teléfonos Android y iPhone de verdad: tacto de la palanca y del taco, teclado del chat, temperatura, batería y fotogramas por segundo.
- Safari en iPhone no permite pantalla completa ni fijar la orientación a una página. Se juega con la barra del navegador a la vista, y hay que girar el teléfono a mano.
- En vertical se puede jugar, pero la vista desde arriba y acomodar bolas quedan pequeñas. Horizontal es mejor.
- El teléfono se reconoce al abrir la página. Conectar un ratón a una tableta no cambia los controles hasta recargar, y entonces solo si el navegador deja de presentarse como táctil.
- La finura del golpe depende de cuántas posiciones por segundo mida la pantalla. No se comparó con la de un ratón.
- Tras un golpe muy rápido, el navegador puede tomar el primer toque en un menú como el que frena el dedo. Hay que tocar otra vez. Los botones de la partida no se ven afectados.

## Etapa 25 · bolas y tacos con relieve

- El relieve es luz sobre una superficie lisa. El contorno del taco no cambia, y muy de cerca y de perfil se nota.
- La primera vez que se usa un taco tallado se tarda entre 0,16 y 0,33 s en pintarlo en el equipo de pruebas. En equipos lentos puede notarse un tirón. Los juegos de mármol y granito tardan algo más de 0,1 s.
- Los colores de cada juego se separan con una medida de color, no con personas. No se comprobó con daltonismo. Salón 1920 y Galaxia son los más apagados: para distinguir mejor, Clásicas o Campeonato.
- Una página abierta antes de actualizar usa el protocolo 10 y no puede entrar en salas hasta recargarla.
- Falta la opinión de jugadores y ver los juegos en teléfonos reales.

## Etapa 26 · modo Poderes

- Los sonidos se comprobaron por su forma de onda, no de oído. Todos son sintetizados y falta la opinión de quien lo escuche.
- El equilibrio se ajustó con bots, no con personas. La ventisca da menos puntos que los demás y depende más de la puntería.
- Durante unos 8 s al empezar una partida de este modo hay tirones cortos en el equipo de pruebas, el mayor de 0,65 s, mientras se preparan los efectos. En equipos lentos será más.
- El tigre pesa 2,4 MB. Si no ha llegado cuando se gana, el poder actúa igual pero sin verse el animal.
- El tigre no pisa con cada pata en su marca, y atraviesa la banda al salir.
- Con muy pocos fotogramas por segundo un poder corto puede verse a saltos. El resultado del tiro no cambia.
- Los ninjas pueden atravesar bolas y otros ninjas con el cuerpo. Solo su taco golpea.
- No se midió en teléfonos ni en la gráfica Intel.

## Etapa 27

- La fricción de la tiza, su gasto y el radio de las troneras no están medidos en un equipo real.
- Los toques y la tiza no se guardan al cerrar la sala.
- El número de personas en línea cuenta páginas abiertas: dos pestañas suman dos. Una página cerrada tarda hasta 50 s en restarse.
- La mesa inclinada se dibuja con más ángulo que el que usa el motor.
- El equilibrio de los dos poderes nuevos y de los rastros se ajustó sin jugadores.
- En la azotea el tráfico impide reutilizar el fondo guardado y gasta más batería.
- Una página abierta antes de actualizar usa el protocolo 12 y no puede entrar en salas hasta recargarla.
- Falta probar el menú nuevo en teléfonos reales.
- Preparar los diez poderes al empezar una partida de este modo tarda unos 25 s en segundo plano en el equipo de pruebas, antes 17 s con ocho. El mayor parón, 1,6 s, es como el anterior. Un poder que llega antes entra sin esperar.
- Bajo y los equipos sin tarjeta gráfica usan una luz media en lugar de cada lámpara. Aun así, sin tarjeta gráfica las salas nuevas tardan entre un 30 y un 50 % más en dibujarse.

- Sin tarjeta gráfica los locales de la etapa 28 tardan entre un 4 y un 24 % más en dibujarse que los de la 27, y la gran final unos 2 s más en abrirse.
- El público de la gran final no se mueve.
- El equilibrio del tanque se ajustó con tiros simulados, sin jugadores.
- Una página abierta antes de actualizar usa el protocolo 13 y no puede entrar en salas hasta recargarla.
- Las pruebas unitarias de mesas pueden superar su límite de 5 s si se ejecutan todas a la vez en un equipo cargado.

- El alcance del brazo, el giro de la muñeca y la altura de la mano de la regla son medidas de diseño, iguales para todos los personajes. En el teléfono no se puede girar sobre la punta: se camina o se gira la muñeca.
- La otra mano de quien mide cuelga a su lado y no se apoya en la banda.
- El taco de la regla sube solo para no atravesar bolas ni bandas. En un grupo muy cerrado la punta puede quedar alta y hay que mirar desde arriba.
- Una página abierta antes de actualizar usa el protocolo 14 y no puede entrar en salas hasta recargarla.

- La pausa conserva la letra y los tonos anteriores, distintos de los del menú.
- La letra del menú es un TTF de 643 KB sin comprimir a WOFF2. Mientras se descarga, el menú se ve en Arial.

## Etapa 31 · grabaciones

- Las condiciones de redistribución de los audios generados con ChatGPT no se han comprobado. Hay que hacerlo antes de publicar.
- Los originales WAV no están en Git. Solo existen en el equipo del propietario y sin ellos no se pueden rehacer los MP3.
- El nivel de la música y del público se fijó con medidas, no de oído. El del ambiente sigue la recomendación que trajo el propietario.
- Una canción ocupa unos 58 MB de memoria mientras suena. No se ha medido en teléfonos.
