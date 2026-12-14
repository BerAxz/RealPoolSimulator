# Real Pool Simulator

Proyecto de simulación de pool 3D para escritorio. La etapa 0 entrega un cliente de diagnóstico y un servidor de salud independientes. Aún no se puede jugar.

## Instalación

Usar Node 22.22.2 y npm 10.9.7 desde la raíz. Con nvm, ejecutar primero `nvm install`.

```sh
npm ci --engine-strict
npx playwright install chromium --only-shell
npm run check
```

En Linux compatible sin bibliotecas del navegador usar `npx playwright install --with-deps chromium --only-shell`. Requiere acceso al registro npm y al CDN de Playwright.

## Ejecución

- `npm run dev` sirve la web en la dirección que imprime Vite, normalmente http://localhost:5173.
- `npm run dev:server` compila y arranca el servicio. En otra terminal probar `curl http://127.0.0.1:3000/health/live`. HOST y PORT se pueden configurar en un archivo local .env según .env.example.
- `npm run build` genera apps/web/dist y salidas ESM en dist por workspace de Node. Tras compilar, `node apps/server/dist/index.js` inicia el servidor.
- `npm run check` encadena lint, format:check, typecheck, test, build y test:e2e. Para corregir estilo usar `npm run format`. Playwright sirve el último build, volver a compilar tras cambios.

## Directorios

| Ruta | Contenido |
|---|---|
| apps/web, apps/server | Cliente Vite y proceso Fastify |
| packages/physics, rules, protocol, bot, prediction, shared | Seis módulos reservados, aún sin API |
| assets, fixtures, benchmarks | Recursos con licencia, escenarios reproducibles y mediciones futuras |
| tests | Unitarias, integración HTTP y E2E |
| docs, .github/workflows | Especificación, decisiones, evidencias y CI |

Empezar por [estado](docs/DEVELOPMENT_STATUS.md), [arquitectura](docs/ARCHITECTURE.md), [plan](docs/ROADMAP.md) y [contribución](docs/CONTRIBUTING.md). La versión integrada se encuentra en develop. No hay despliegue de producción.
