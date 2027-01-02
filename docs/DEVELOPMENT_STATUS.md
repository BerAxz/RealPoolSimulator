# Estado al 22 de diciembre de 2026

## Corrección 08 · taco y saque

Rama feature/08-cue-clearance-and-rack desde develop 20c2f52, integrada en develop junto con la corrección 09. Corrige el bloqueo del taco y el reparto de energía del rack. Ver [ADR 0009](adr/0009-clearance-rack.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Pendiente de decisión: ganancia inicial del ratón, puente mecánico y perfil físico predeterminado.

# Estado al 16 de diciembre de 2026

## Entrega 07 · física avanzada experimental

Rama feature/advanced-physics desde develop 7798cd8. Alcance de física y calibración de la fila 6 del SRS. El perfil ordinario continúa por defecto. Para ensayar, seleccionar Física 3D experimental al crear mesa o aceptar esa configuración en una sala. Los snapshots requieren rps-physics-2.

- Motor SI compartido a 480 Hz con impulso transversal de punta, throw dependiente del deslizamiento, vuelo, rebote rugoso, contactos aéreos, repisa, salida y eventos. Swerve y massé emergen del movimiento y del giro.
- Integración de postura, reglas, predicción con altura, sonido, bot, permisos de sala y restauración. Los perfiles no cambian durante el rack.
- Nuevos escenarios jump, masse, swerve y off en fixtures, referencia numérica y series en fixtures/calibration. Herramientas en tools/calibrate.mjs y benchmarks/advanced.mjs y reference-advanced.py. Pruebas en tests/integration/advanced.test.ts y ampliación E2E de sala.
- Decisiones en [ADR 0008](adr/0008-advanced.md), [modelo](PHYSICS_MODEL.md) y [calibración](CALIBRATION.md). Ver [trazabilidad](REQUIREMENTS_TRACEABILITY.md) y [resultados](TEST_REPORT.md).
- Historial previo al cierre documental. 0c6d20a motor, dd7e33a integración, 928cb4a estabilidad, aabb5a2 calibración y oráculos, 92dbe77 rebote de repisa, 959552d escapes del bot, a177015 documentación y cf3d5e7 restauración por tick.
- Verificación local satisfactoria con instalación limpia, npm run check (72 Vitest y 10 Playwright), 2.000 saques, seis partidas de bot, oráculo Pooltool, calibración analítica, red con pérdida y HTTPS/WSS local. Integración por avance rápido en develop.
- Riesgos abiertos. No existen mediciones de mesa real. T-16 y T-18 solo cubren soluciones analíticas y software. T-17/24 y RNF-15 pendientes en hardware objetivo. Revisar rebotes y captura, flexibilidad del taco y extremos de elevación antes de considerar el perfil para uso predeterminado.
- Siguiente trabajo pendiente de autorización y de datos. Recoger sesiones independientes según el protocolo de calibración y repetir la comparación en hardware de referencia. Sin despliegue público ni promoción a main.

## Entrega 06 · salas privadas

Rama feature/online-multiplayer desde develop b8cb94c. Corresponde a la fila 5 de §12 del SRS. Integración local por avance rápido tras las verificaciones. main se mantiene estable. Sin publicación.

- d0379a3 incorpora el servidor autoritativo, apps/server/src/room.ts, shot.ts, esquemas de packages/protocol y dependencias.
- 847d378 conecta el menú, las ayudas, el gesto y la presentación de estados mediante apps/web/src/network.ts.
- 7b75a1d añade Dockerfile, .dockerignore, compose.yaml, Caddyfile y configuración de entorno.
- 56abdc3 añade tests/online.mjs, pruebas online de integración y E2E, benchmarks/online.mjs y tools/netem.sh.
- 3008c8e incorpora identificador de rack, huella de snapshot y códigos de error.
- 2c863e5 añade bloqueo TCP y tools/tls-smoke.sh con su cliente de dos navegadores.
- 3329662 documenta uso, [contrato](NETWORK_PROTOCOL.md), [despliegue](DEPLOYMENT.md), [decisión](adr/0007-online.md), riesgos y trazabilidad. El commit de cierre registra este estado y el [informe](TEST_REPORT.md).

La autoridad de un nodo conserva en RAM el asiento y el diario de partida. Simula a 480 Hz y publica a 24 Hz. Pasaron instalación limpia, npm run check con 62 Vitest y 10 Playwright, T-11/12/15/19, interrupción TCP, Docker con dos redes locales, laboratorio, 1000 saques, bot y diez salas concurrentes. Partida reproducible de 24 tiros con 8 legal, coincidencia tras cada tiro y golpe manual automatizado en revancha.

Siguen abiertos el ensayo humano con dos accesos reales a Internet, DNS y TLS públicos, observabilidad y capacidad sostenida en VPS. Reiniciar el servidor pierde partidas. El servidor no acredita el origen humano del gesto. Ver [incidencias](KNOWN_ISSUES.md). La siguiente fila del SRS contempla calibración y refinamiento. No se inició.

# Estado al 14 de diciembre de 2026

**Entrega 05 · rival local de bola 8.** Rama feature/bot-ai creada desde develop en ee78aeb. Corresponde a la fila 4 del SRS §12. Integración local por avance rápido después de las verificaciones. main conserva la base estable. Sin publicación.

## Trabajo realizado y decisiones

- d787b15 mueve la postura y geometría de golpe a packages/shared para compartir las comprobaciones del jugador. Actualiza workspaces, TypeScript y lockfile.
- 3ac5b4e crea packages/bot/src/routes.ts e implementa selectShot en index.ts. 9db708d añade variaciones angulares y de efecto para escapes. Búsqueda local y reproducible con perfiles físicos intactos.
- 203b22c conecta apps/web/src/bot.worker.ts, opponent.ts y avatar.ts con el menú, game.ts, index.ts y scene.ts. 1cb4175 ajusta las articulaciones, el puente y la semilla.
- 9020343 incorpora tests/unit/bot.test.ts, tests/e2e/bot.spec.ts, benchmarks/bot.mjs y bot-cuts.mjs, el script benchmark:bot y su ejecución en CI.
- f3864d7 actualiza README, avisos, arquitectura, matriz, ayudas, reglas, riesgos, plan y changelog. Añade [modelo de IA](BOT_AI.md) y [ADR 0006](adr/0006-bot.md). El commit de cierre conserva este estado y el [informe](TEST_REPORT.md).

## Verificación y riesgos

Pasaron la instalación limpia, npm run check con 60 pruebas Vitest y 9 Playwright, T-13 con tres partidas de regresión terminadas por 8 legal, 24 cortes comunes por dificultad, laboratorio, 1000 saques y mediciones. El p95 de selección en las partidas de Node fue inferior a 2 segundos. El rendimiento completo en navegador y hardware de referencia queda abierto.

Las partidas de regresión emplean semillas seleccionadas. El bot puede agotar el presupuesto ante un bloqueo o una blanca sobre la repisa. Se ofrece reintento o estancamiento por acuerdo. Ver [limitaciones](KNOWN_ISSUES.md). Faltan evaluación humana y validación estadística en más configuraciones. La siguiente área prevista es autoridad del servidor y salas privadas. No se ha iniciado.

## Archivo de entrega 04

**Entrega 04 · partida y práctica locales.** Rama feature/gameplay-and-practice desde develop en b562643. Corresponde al alcance local de la fila 3 de §12. Integración por avance rápido tras verificación. Sin cambios en main ni publicación.

## Trabajo y decisiones

- 28f4541 añade posiciones y tiempo dentro del tick a los eventos de packages/physics sin cambiar las ecuaciones.
- 0c3edd5 implementa packages/rules, dependencias de workspaces y [matriz WPA](WPA_RULES_MATRIX.md). b175eed completa la reposición de cabecera y exige seleccionar la tronera.
- e86aeb2 incorpora packages/prediction, guide.worker.ts, guides.ts y las líneas de scene.ts. Despacho limitado e invalidación por revisión.
- b804f05 conecta game.ts, sound.ts, reproducción, controlador, index y estilos. Incluye práctica, mano, turno, editor, historial y tutorial.
- 1057439 incorpora fixtures/local-match.json, rules.test.ts, game.test.ts y game.spec.ts. f9c0d6a añade benchmarks/guides.mjs, guides.test.ts, verificación del tutorial y controles de concurrencia de Playwright. e3bdbed corrige el seguimiento del gesto y la sincronización de la captura en pruebas.
- f703a46 registra [ADR 0005](adr/0005-local-gameplay.md), manual, arquitectura, matriz, plan, ayudas, controles, presupuesto, avisos y riesgos. El commit de cierre registra el estado y el [informe](TEST_REPORT.md).

## Evidencia, riesgos y continuidad

Instalación limpia, npm run check, 55 pruebas Vitest, 8 E2E Chromium, laboratorio de corte, benchmarks de física y navegador y 1000 saques. T-10 con una partida por comandos de 24 tiros hasta una 8 legal. T-19 y T-25 en práctica y dos asientos locales. T-20 en cuatro disposiciones de referencia y T-23 con cuatro perfiles y tres políticas.

Sigue abierta la latencia de guías en WebGL por software. Faltan hardware objetivo, otros navegadores, validación humana, faltas arbitrales y salidas físicas P1. [Incidencias](KNOWN_ISSUES.md). Sin bloqueo para continuar el desarrollo local. La próxima área del plan es bot, pendiente de autorización. No se han implementado bot ni sesiones de red.

## Archivo de etapa 03

**Etapa 03 · controles en primera persona verificados localmente.** Rama feature/player-controls creada desde develop en 9f6d593. Integración local por avance rápido tras las verificaciones. Sin cambios en main ni publicación.

- 28d3784 comparte el contacto esférico y la inclinación con apoyo en packages/physics/src/impact.ts e index.ts. Añade player/geometry.ts, stroke.ts y tests/unit/strike.test.ts.
- f82ce5e crea apps/web/src/player/control.ts e input.ts para estados, movimiento, preferencias, calibración y captura.
- 0368b17 conecta la escena, el taco, la interfaz, playback y el worker. Adapta el benchmark web y las pruebas del laboratorio al nuevo acceso.
- 287a7b5 incorpora tests/unit/player.test.ts y tests/e2e/player.spec.ts y eleva la vista mínima en alineación.
- 28df2cf incorpora [ADR 0004](adr/0004-player-controls.md), actualiza documentación, matriz y [controles](CAMERA_CONTROLS.md). El commit de cierre registra este estado y el [informe](TEST_REPORT.md).

Instalación limpia, build, lint, formato, tipos, 45 Vitest, 5 Playwright, laboratorio, benchmarks y 1000 saques superados. T-08/09/14/21/22 tienen evidencia local. Falta validar en equipos reales y en red. Riesgos de ergonomía, restricciones geométricas, ausencia de bola en mano y otras limitaciones en [incidencias](KNOWN_ISSUES.md).

La entrega 03 corresponde a los controles de la etapa 2 del SRS. La siguiente área prevista es práctica y reglas según §12, pendiente de autorización. No se ha iniciado.

## Archivo de etapa 02

**Etapa 02 · entorno 3D verificado localmente.** Entrega integrada en develop. main conserva la base inicial. Sin publicación ni remotos. La autorización de esta etapa excluye las mecánicas definitivas de movimiento y golpeo. La puerta completa del SRS §12 permanece abierta.

## Trabajo y archivos

- apps/web/index.html y src/index.ts, style.css y diagnostics.ts ofrecen cinco escenarios, cuatro vistas de inspección, pausa, avance por tick, controles gráficos, pantalla completa e instrumental.
- scene.ts, room.ts, shapes.ts, table.ts y materials.ts generan mesa y sala con recursos procedurales, PBR, sombras, reflejos, bolas y taco. backdrop.ts reutiliza color y profundidad de la escena estática en Bajo y durante el tiro en Auto.
- simulation.worker.ts, playback.ts y transform.ts integran el paquete físico sin cambiarlo. El worker entrega snapshots consecutivos a 480 Hz de simulación. Se interpolan posiciones y orientaciones a la cadencia del navegador.
- Se actualizaron manifiestos npm, lockfile, TypeScript, apps/web/vite.config.ts y el aviso de Three.js. Se añadieron benchmarks/web.mjs y tests/unit/scene.test.ts y se adaptó tests/e2e/start.spec.ts.
- README, changelog, avisos, arquitectura, ADR 0003, RENDERING, presupuesto, roadmap, matriz, informe y limitaciones actualizados.

## Evidencia y riesgos

Instalación limpia desde d36df66, npm run check con 36 pruebas Vitest y 4 Playwright, laboratorio de corte y los 1000 saques de estrés. Los resultados del saque no cambian entre cadencias simuladas de 30, 60 y 144 FPS. Comparación corta en Chromium SwiftShader con 37.70 envíos/s en Bajo y 16.18 en Auto. [Informe completo](TEST_REPORT.md). El p95 no acredita 30 FPS estables. Pendientes GPU física, validación prolongada y otros navegadores. Ver [limitaciones](KNOWN_ISSUES.md).

## Commits de feature/3d-environment

- 8716230 · dependencias y worker
- fa1e3dd · recursos y modelos
- 10a939a · vistas, interpolación y controles
- c860029 · perfiles de compilación y benchmark
- bfd15fe · caché de profundidad
- d36df66 · pruebas unitarias y E2E
- 744a29e · arquitectura, uso y procedencia
- fd9bd71 · resultados y matriz
- Cierre con «docs: cerrar el alcance gráfico de etapa 02». Consultar git log para el identificador.

## Trabajo posterior

Sin iniciar. Retomar el tramo de controles de etapa 02 cuando se autorice. Mantener T-08, T-09, T-14, T-21 y T-22 abiertas para el gesto, el movimiento y la cámara de jugador. No hay partida con reglas, bot ni multijugador.

## Archivo de etapa 01

**Etapa 01 verificada localmente.** Motor de laboratorio disponible en develop. Sin interfaz de juego, render 3D, reglas, bot o sesiones. El cliente web sigue siendo el diagnóstico de etapa 0. main conserva la base inicial y no existen remotos.

## Trabajo y decisiones de etapa 01

- packages/physics/src contiene model.ts, cloth.ts, table.ts, impact.ts, solver.ts e index.ts. Implementación especializada TypeScript float64 con unidades SI, orientación 3D, 480 Hz, paño por fases, CCD sobre cuerdas, grupos de contacto, integración incremental de bandas, repisas y gravedad. Eventos y snapshots versionados.
- tools/lab.mjs, fixtures de saque, retroceso, corte, mandíbula, lateral y referencia Pooltool. Exportación en lab-output excluida de Git. benchmarks/physics.mjs, baseline.json, stress.mjs y reference.py. Scripts y CI actualizados.
- tests/unit/physics.test.ts, tests/integration/physics.test.ts y tests/e2e/physics.spec.ts. Actualizados README, avisos, changelog, arquitectura, ADR 0002, roadmap, modelo, matriz, limitaciones e informe.

## Verificaciones

Instalación limpia npm ci --engine-strict, instalación de Chromium, npm run check, npm run lab, npm run benchmark y npm run stress. Pasaron 30 pruebas Vitest, 2 E2E y los 1000 saques completos. T-01–07 verificadas en el alcance inicial. P95 de 32.37 µs a 480 Hz, pico de 4.56 ms. Evidencia y fallos corregidos en [TEST_REPORT](TEST_REPORT.md). Revisión de [FIS-01 a FIS-14](REQUIREMENTS_TRACEABILITY.md). Sin ejecución remota ni mediciones de mesa real.

## Historial de feature/physics-engine

- bdf3d06 · modelos y oráculo
- 820598c · CCD, impulsos y mundo
- 8d4ceac · pruebas y estrés
- 41a37e5 · restauración, caída y convergencia
- 08f3f7a · laboratorio, fixtures y benchmarks
- ddeb78c · aislamiento del perfil en pruebas
- dbf5d8e · equivalencia Chromium y Node
- 08599c5 · documentación técnica
- dd90f1c · resultados y trazabilidad
- 783dd42 · cierre del laboratorio. Revisión final de formato registrada en git log.

## Límites y próxima etapa

Sin bloqueo para el siguiente entregable cuando se autorice. Investigar picos, límites de CCD rasante y caída conservadora. Se requieren mediciones reales de bandas, masa efectiva y geometría antes de validar fidelidad. Saltos, massé, fuera de mesa y efectos avanzados permanecen pendientes. Ver [riesgos](KNOWN_ISSUES.md). La etapa 2 de escena, cámara, postura, contacto geométrico del taco y gesto del mouse queda sin iniciar.

## Archivo de etapa 0

**Etapa 0 verificada localmente.** El repositorio está preparado para el laboratorio físico. No hay juego, escena, simulación, IA, reglas ni sesiones implementadas. La rama de integración es develop. main conserva el punto inicial estable. Sin repositorio remoto ni publicación.

## Trabajo y archivos

- Fuente original preservada, docs/SRS.md idéntico y docs/REQUIREMENTS_TRACEABILITY.md con 111 requisitos, 8 casos de uso y planificación de T-01 a T-25. Las pruebas de producto siguen pendientes.
- AGENTS.md, README.md, CHANGELOG.md y THIRD_PARTY_NOTICES.md en raíz. En docs se crearon ARCHITECTURE, ROADMAP, CONTRIBUTING, PHYSICS_MODEL, NETWORK_PROTOCOL, WPA_RULES_MATRIX, AIM_ASSISTANCE, CAMERA_CONTROLS, PERFORMANCE_BUDGET, KNOWN_ISSUES, TEST_REPORT y este estado en Markdown, más dos ADR.
- package.json y package-lock.json, tsconfig*.json, biome.json, vitest.config.ts, playwright.config.ts, .nvmrc, .gitignore, .gitattributes, .editorconfig, .env.example y .github/workflows/ci.yml.
- apps/web y apps/server con entradas mínimas, seis paquetes con manifiesto, configuración y entrada vacía. Reservas en assets, fixtures y benchmarks. Pruebas en tests/unit/srs.test.ts, tests/integration/server.test.ts y tests/e2e/start.spec.ts.

## Decisiones y evidencia

npm workspaces, ESM, TS estricto, Vite y DOM, Fastify, Biome, Vitest y Playwright. Three.js y el plugin WebSocket se evaluarán de nuevo al integrarlos. Diseño de física pura float64 en SI, eventos compartidos, copia para predicción y autoridad de servidor. Ver [arquitectura](ARCHITECTURE.md).

Instalación limpia con npm ci --engine-strict, npm run check completo, cuatro pruebas Vitest, una E2E Chromium y comprobación HTTP del servidor compilado satisfactorias. [Informe y límites](TEST_REPORT.md). CI alojada sin ejecutar.

## Historial local

- 3dd473a · inicialización y preservación de la fuente
- 0872a1e · estructura y compilación
- 5a4ff82 · CI y pruebas mínimas
- b817c75 · recuperación de Markdown original
- b355693 · huella y matriz verificable
- 3c1b406 · flujo y roadmap
- a43b1f2 · arquitectura, licencias y modelo
- 1121a3b · contratos y análisis de riesgos
- d91ef34 · informe y changelog
- Cierre de esta etapa con el commit «docs: cerrar estado de inicialización». Consultar git log --oneline para su identificador.

## Corrección 09 · 22 de diciembre de 2026

Rama feature/09-menu-camera-performance, creada desde la corrección 08. Integración local por avance rápido en develop tras la [verificación de cierre](TEST_REPORT.md). Sin publicación ni promoción a main. Decisiones en [ADR 0010](adr/0010-menu-camera-render.md). Pendientes calibración con mesa real, promoción del perfil 3D y pruebas con ratón físico y usuarios.

## Corrección 10 · 23 de diciembre de 2026

Rama feature/10-game-interface desde develop 7e8266e. Integración local por avance rápido en develop tras la [verificación de cierre](TEST_REPORT.md). Sin publicación ni promoción a main. Tiro sin canto, blanca en mano con la mirada, marcador y menús de juego. Revisión 1.2 del SRS por petición del propietario. Decisiones en [ADR 0011](adr/0011-uncalled-shots.md). En packages/physics solo cambia el cierre de contactos que antes abortaba el tiro. Pendientes las pruebas con ratón físico y usuarios.

## Etapa 11 · 23 de diciembre de 2026

Rama feature/11-deploy-pipeline desde develop. Repositorio publicado en GitHub por petición del propietario, con el correo de autor sustituido por la dirección noreply, lo que cambió los identificadores de los commits. Despliegue continuo de develop en [ADR 0012](adr/0012-continuous-deployment.md). Pendientes dos conexiones domésticas distintas y carga real.

## Etapa 12 · 23 de diciembre de 2026

Rama feature/12-characters desde develop ea4371d. Personaje del rival en salas, mano propia y dos agarres. Decisiones en [ADR 0013](adr/0013-characters.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). packages/physics no cambia. Pendientes dos conexiones domésticas, usuarios y ratón físico.

## Etapa 13 · 23 de diciembre de 2026

Rama feature/13-emotes desde develop feedbc0. Gestos, parpadeo, brazos y ritmo de cuadros. Decisiones en [ADR 0014](adr/0014-emotes-reach.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). packages/physics no cambia. Integrada por avance rápido en develop. Pendiente probar con usuarios, ratón físico y dos conexiones domésticas.

## Etapa 14 · 23 de diciembre de 2026

Rama feature/14-modes-spectators desde develop 5ef7a17. Golpe en Zen, cuatro modos, espectadores con rayado, ayudas fijas en salas, bolas colocables en práctica y sonido de contacto. Revisión 1.3 del SRS por petición del propietario. Decisiones en [ADR 0015](adr/0015-modes-spectators.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). packages/physics no cambia. Integrada por avance rápido en develop, sin publicar. Pendiente probar en Zen, escuchar el sonido con personas y jugar los modos nuevos entre varias conexiones domésticas.

## Etapa 15 · 24 de diciembre de 2026

Rama feature/15-rails-and-jokes desde develop de60da2. Colores y números junto a las bandas, pillos, gesto nuevo, brazos y extensor sin atravesar bolas y pelotazo. Revisión 1.4 del SRS por petición del propietario. Decisiones en [ADR 0016](adr/0016-rails-jokes.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). packages/physics no cambia. Pendiente confirmar las reglas con quien juega así y probar el pelotazo entre dos personas.

## Etapa 16 · 24 de diciembre de 2026

Rama feature/16-venues-cues-chat desde develop 90845dd. Repetir el tiro, tacos, escenarios, música, chat y ayudas activas desde el principio. Revisión 1.5 del SRS por petición del propietario. Decisiones en [ADR 0017](adr/0017-venues-cues-chat.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). packages/physics no cambia. Pendiente escuchar la música con personas y usar el chat entre varias conexiones domésticas.

Corrección en feature/16-room-venue desde develop 2b33cdd: el escenario pasa a ser de la partida y el taco se elige en ella. Revisión 1.6 del SRS por petición del propietario. Ver [ADR 0018](adr/0018-room-venue.md).

## Etapa 17 · 25 de diciembre de 2026

Rama feature/17-snooker-carom desde develop bd9a7a1. Snooker y carambolas con mesa y bolas propias, en local, contra el bot y en salas. Revisión 1.7 del SRS por petición del propietario. Decisiones en [ADR 0019](adr/0019-snooker-carom.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). packages/physics admite varias mesas y conserva bit a bit la de pool. Pendiente medir una mesa real de cada tipo y jugar los modos entre personas.

## Etapa 18 · 25 de diciembre de 2026

Rama feature/19-accounts-lag desde develop c0cc7c2. Tiro a banda, saque de quien perdió, tutorial de cada modo, cuentas, amigos, invitaciones y búsqueda de partida. Corrige el bloqueo al cambiar de partida, los rayados que desaparecían y las sombras de banda cortadas. Revisión 1.8 del SRS por petición del propietario. Decisiones en [ADR 0020](adr/0020-lag-accounts-search.md), [resultados](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). packages/physics no cambia. Pendiente probar cuentas y búsqueda entre varias conexiones domésticas.

## Personajes y puente · 26 de diciembre de 2026

Rama feature/20-player-motion desde develop dcbe94e. Postura, marcha, agarre en primera persona y extensor del rival y del bot. Ver [ADR 0021](adr/0021-player-motion.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). SRS 1.8, física y protocolo sin cambios.

## Etapa 21 · 26 de diciembre de 2026

Rama feature/21-account-security desde develop dcbe94e, en paralelo con la etapa 20. Corrige el registro de cuentas y refuerza el servidor. Decisiones en [ADR 0022](adr/0022-account-security.md).

## Etapa 22 · 26 de diciembre de 2026

Rama feature/22-club desde develop deff5cb, con los cuatro commits de cuentas y seguridad de la etapa 21. Nuevos personajes, paneles, visor, recorridos y carrera. Ver [ADR 0023](adr/0023-club.md), [inventario](RENDERING.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Sin cambios de SRS, motor ni protocolo de esta etapa.

## Etapa 23 · 26 de diciembre de 2026

Rama feature/23-screens-hd-players desde develop, a partir de 3bc7f0d. Pantalla única para menús y pausa, personajes de alta resolución junto a los anteriores y protección contra Ctrl + W. Decisiones en [ADR 0024](adr/0024-screens-hd-figures.md), [recursos](RENDERING.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). SRS 1.8, física y protocolo sin cambios. Pendiente probar con jugadores, en Firefox, Edge y Safari reales y medir T-24 completo.

## Etapa 24 · 26 de diciembre de 2026

Rama feature/24-phone desde develop, a partir de 41242bf. Juego en teléfonos con palanca, taco y botones en pantalla. SRS 1.9 (UX-03 y T-33). Decisiones en [ADR 0025](adr/0025-phone.md), [controles](CAMERA_CONTROLS.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Física, reglas, servidor y protocolo sin cambios. Pendiente probar con teléfonos reales y con jugadores.

## Etapa 25 · 26 de diciembre de 2026

Rama feature/25-ball-sets-carved-cues desde develop, a partir de 9059e46. Ocho juegos de bolas por partida y ocho tacos con relieve. SRS 1.10 (VIS-12, VIS-14, NET-07 y T-28) y protocolo 11: cliente y servidor se despliegan juntos y las páginas abiertas deben recargarse. Decisiones en [ADR 0026](adr/0026-ball-sets-carved-cues.md), [recursos](RENDERING.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Física, reglas y bot sin cambios. Pendiente la opinión de jugadores y verlo en teléfonos reales.

## Etapa 26 · 28 de diciembre de 2026

Rama feature/26-powers desde develop. Modo Poderes con ocho poderes. SRS 1.12 (FIS-16, REG-15, VIS-15, AUD-04 y T-34) y protocolo 12: cliente y servidor se despliegan juntos y las páginas abiertas deben recargarse. Decisiones en [ADR 0027](adr/0027-powers.md), [recursos](RENDERING.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). El propietario aprobó el estilo con los dos primeros. Pendiente su opinión sobre los otros seis, el sonido de oído y verlo en teléfonos reales.

## Etapa 27 · 29 de diciembre de 2026

Rama feature/27-arcade-and-menus desde develop, a partir de 9261e97. SRS 1.13, motor rps-physics-4 y protocolo 13: cliente y servidor se despliegan juntos y las páginas abiertas deben recargarse. Decisiones en [ADR 0028](adr/0028-chalk-traces-city.md), [recursos](RENDERING.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). El menú anterior está en respaldos/menu-anterior. Pendiente la opinión de jugadores, teléfonos reales y medir tiza y troneras en una mesa real.

## Etapa 28 · 29 de diciembre de 2026

Rama feature/28-menu-tank-venues desde develop, a partir de 880ab11. SRS 1.14 y protocolo 14: cliente y servidor se despliegan juntos y las páginas abiertas deben recargarse. Decisiones en [ADR 0029](adr/0029-tank-deck-crowd.md), [recursos](RENDERING.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Pendiente la opinión de jugadores y verlo en teléfonos reales.

## Etapa 29 · 29 de diciembre de 2026

Rama feature/29-setup-ruler-ghost desde develop, a partir de 4d2f473. SRS 1.15 y protocolo 15: cliente y servidor se despliegan juntos y las páginas abiertas deben recargarse. Decisiones en [ADR 0030](adr/0030-one-hand-ruler-ghost-lines.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Física, reglas y bot sin cambios. Pendiente la opinión de jugadores y verlo en teléfonos reales.

## Etapa 30 · 2 de enero de 2027

Rama feature/menu-mejorado desde develop, a partir de b842574. SRS 1.15 y protocolo 15 sin cambios. Solo cambia la presentación de los menús. Decisiones en [ADR 0031](adr/0031-front-page-ball.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Física, reglas, bot y servidor sin cambios. Pendiente verlo en teléfonos reales.

## Etapa 31 · 2 de enero de 2027

Rama feature/31-recorded-music desde develop, a partir de a1963aa. SRS 1.15 y protocolo 15 sin cambios. La música calculada se sustituye por grabaciones y se añaden ambiente, público y tiza. Decisiones en [ADR 0032](adr/0032-recorded-music.md), [recursos](RENDERING.md), [pruebas](TEST_REPORT.md) y [límites](KNOWN_ISSUES.md). Física, reglas, bot y servidor sin cambios. Pendiente escucharlo y confirmar los derechos de redistribución antes de publicar.
