# Estado al 14 de diciembre de 2026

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

## Riesgos y siguiente etapa

Sin bloqueos para iniciar el laboratorio cuando se autorice. Faltan geometría de troneras, datos experimentales, masa efectiva, hardware de referencia, edición WPA, decisiones de cámara contra bot y hosting. Revisar [cuestiones abiertas](KNOWN_ISSUES.md). El rendimiento del rack, la repetibilidad y la compatibilidad de entrada requieren pruebas.

La siguiente rama prevista es feature/01-laboratorio desde develop. Empezar con perfil versionado, esfera y paño, fixtures analíticos y perfilado. Completar la puerta T-01–07 según [roadmap](ROADMAP.md). Etapa 1 sin iniciar.
