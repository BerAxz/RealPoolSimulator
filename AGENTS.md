# Instrucciones permanentes

Al iniciar cada sesión leer primero, en orden, AGENTS.md, docs/SRS.md completo, docs/ROADMAP.md y docs/DEVELOPMENT_STATUS.md. Revisar luego docs/KNOWN_ISSUES.md, los ADR pertinentes y git status. El SRS raíz es la fuente primaria. Conservar su copia íntegra y verificar la huella. Una revisión aprobada exige actualizar ambas, sus referencias y la prueba de integridad de forma explícita.

Priorizar siempre en este orden

1. Precisión física.
2. Realismo del golpeo.
3. Realismo de cámara y movimiento.
4. Rendimiento.
5. Calidad gráfica.

Nunca sustituir física por animaciones, corregir puntería automáticamente ni reducir precisión, contactos o ticks para ganar FPS. Un solo motor puro en SI. Mantener separado el estado de presentación. Bloquear efectos sin modelo validado. No declarar completos requisitos sin evidencia ni relajar pruebas para esconder fallos.

Trabajar exclusivamente en la etapa autorizada, con rama feature desde develop. Asociar cada cambio a requisitos y criterios. Antes de integrar, ejecutar npm ci, instalar Chromium según README y ejecutar npm run check, pruebas de aceptación y benchmarks aplicables. Revisar el diff y contenido rastreado. Actualizar matriz, decisiones, informe de pruebas, estado, changelog, riesgos y limitaciones en cada etapa. Registrar entorno, fallos y omisiones. Aplicar docs/CONTRIBUTING.md y §11.1 del SRS. Dejar commits pequeños y coherentes. No publicar, crear remotos ni hacer push sin autorización. No incorporar secretos, artefactos o recursos sin derechos de redistribución.
