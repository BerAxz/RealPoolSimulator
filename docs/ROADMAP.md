# Etapas y puertas de aceptación

Cada fila requiere una rama feature independiente y las verificaciones comunes de AGENTS.md. Las etapas 0 y 1 cuentan con evidencia local. La entrega solicitada de etapa 02 se limita al entorno y al diagnóstico. La entrega 03 solicitada cubre los controles de §12 etapa 2. La aceptación completa sigue abierta por la evaluación humana y de red. La numeración de filas conserva la del SRS.

| Etapa | Entrega | Puerta específica del SRS §12 |
|---|---|---|
| 0 | Repositorio, decisiones, SI, fuentes, protocolo, CI | Instalación limpia, build y pruebas mínimas locales reproducibles |
| 1 | Laboratorio de esfera, paño, impactos, bandas, troneras y rack | T-01 a T-07 según alcance inicial, perfilado desde el primer fixture y evidencia pendiente explícita si faltan mediciones |
| 2 · entorno | Escena, worker, vistas y diagnóstico | Escala, geometría, rotación, interpolación, caída, eventos, independencia del FPS y verificación web |
| 2 · controles locales (entrega 03) | Movimiento, postura, alineación, gesto y calibrador | T-08, 09, 14, 21, 22 y tiro real con mouse |
| 3 · entrega 04 local | Práctica, reglas, ayudas, bola en mano, HUD, audio y tutorial | T-10, 20, 25, partida local y ejercicios |
| 4 · entrega 05 local | Bot, búsqueda y preparación | T-13 y partidas completas por dificultad |
| 5 | Autoridad, consenso, reconexión y despliegue TLS | T-11, 12, 15, 19 y dos conexiones independientes |
| 6 | Calibración, efectos avanzados, repetición, arte, accesibilidad y optimización | T-16, 17, 18, 23, 24 y revisión P1 documentada |

El motor precede a los consumidores. Ejecutar las partes aplicables de pruebas transversales desde que existan los módulos. Mantener abiertos los apartados P1 de pruebas tempranas hasta verificarlos en etapa 6. Desde la revisión 1.3 del SRS, bola 9, colores, números, cutthroat y espectadores son P1, entregados en la etapa 14. P2 conserva bola 10, otras mesas, torneos y móvil para planificación futura. Fuera de v1 quedan apuestas, monetización, clasificación y voz.

La entrega 04 implementa la fila 3 de §12 en local. La partida de prueba está en fixtures/local-match.json. La validación humana, la latencia en hardware objetivo y los aspectos remotos permanecen abiertos. La entrega 05 añade el bot local de la fila 4. Ver [modelo](BOT_AI.md) y T-13 en el [informe](TEST_REPORT.md). La entrega 06 implementa la fila 5. Ver [protocolo](NETWORK_PROTOCOL.md), pruebas de red y [despliegue](DEPLOYMENT.md). La validación pública sobre Internet queda abierta.

La entrega 07 cubre física avanzada y herramientas de calibración de la fila 6. T-16 y T-18 siguen abiertos para datos medidos. Ver [procedimiento](CALIBRATION.md). No cierra repetición general, arte, accesibilidad ni los objetivos de rendimiento de la misma fila.

La etapa 17 entrega snooker y carambolas, P1 desde la revisión 1.7 del SRS, cada uno con su mesa. Ver [ADR 0019](adr/0019-snooker-carom.md).

La etapa 18 entrega el tiro a banda, el tutorial de los modos, las cuentas con amigos y la búsqueda pública, P1 desde la revisión 1.8 del SRS. Ver [ADR 0020](adr/0020-lag-accounts-search.md).

La etapa 24 entrega el juego en el navegador de un teléfono, P1 desde la revisión 1.9 del SRS. Ver [ADR 0025](adr/0025-phone.md).

La etapa 25 entrega los juegos de bolas por partida y los tacos con relieve, P1 desde la revisión 1.10 del SRS. Ver [ADR 0026](adr/0026-ball-sets-carved-cues.md).

La etapa 26 entrega el modo Poderes con sus ocho poderes, P1 desde la revisión 1.11 del SRS y completo en la 1.12. Ver [ADR 0027](adr/0027-powers.md).

La etapa 27 entrega troneras redondas, tiza, regla al alcance del brazo, toques opcionales, jugadores en línea, menú nuevo, azotea con tráfico y dos poderes más con rastros, P1 desde la revisión 1.13 del SRS. Ver [ADR 0028](adr/0028-chalk-traces-city.md).

La etapa 28 entrega el tanque con su mina, el reparto de poderes sin repetir, un menú más sobrio, los avisos del teléfono fuera del centro y los cuatro escenarios rehechos, P1 desde la revisión 1.14 del SRS. Ver [ADR 0029](adr/0029-tank-deck-crowd.md).

La etapa 29 entrega la creación de partidas en una página, la práctica que se repone sola, el marcador centrado en el teléfono, la regla a una mano y las líneas de ayuda en 3D, P1 desde la revisión 1.15 del SRS. Ver [ADR 0030](adr/0030-one-hand-ruler-ghost-lines.md).

La etapa 30 entrega la portada con la bola 3D y los menús interiores a juego, dentro de UX-01 y sin cambiar el SRS. Ver [ADR 0031](adr/0031-front-page-ball.md).

La etapa 31 entrega música, ambiente y público grabados, dentro de AUD-02 y AUD-03 y sin cambiar el SRS. Ver [ADR 0032](adr/0032-recorded-music.md).
