# Real Pool Simulator

Proyecto de simulación de pool 3D para escritorio. La etapa 01 incorpora un motor físico y un laboratorio por consola. El cliente de diagnóstico y el servidor de salud siguen independientes. Aún no se puede jugar.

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
| packages/physics, rules, protocol, bot, prediction, shared | Motor físico y cinco módulos reservados |
| assets, fixtures, benchmarks | Reservas de recursos, escenarios reproducibles y mediciones |
| tests | Unitarias, integración HTTP y E2E |
| docs, .github/workflows | Especificación, decisiones, evidencias y CI |

Empezar por [estado](docs/DEVELOPMENT_STATUS.md), [arquitectura](docs/ARCHITECTURE.md), [plan](docs/ROADMAP.md) y [contribución](docs/CONTRIBUTING.md). La versión integrada se encuentra en develop. No hay despliegue de producción.

## Laboratorio de física · etapa 01

```sh
npm run lab
npm run lab -- fixtures/draw.json --speed 2.5 --height -0.012 --out lab-output/draw
npm run lab -- fixtures/cut.json --hz 960 --stride 1 --seconds 0.5
npm run benchmark
npm run stress
```

El primer comando ejecuta el saque de fixtures/break.json. Abrir lab-output/trajectory.svg localmente tras generarlo. La carpeta de salida se excluye de Git y cada ejecución en ella reemplaza los tres archivos. El SVG representa XY en mm con círculos iniciales translúcidos y finales numerados. trajectory.csv contiene tick, segundos, ID, estado, p, v, ω y q. shot.json contiene estado previo, comando, eventos, muestras, snapshot final e indicador de reposo. El programa registra todos los ticks con eventos y además uno cada 8 ticks por defecto. Usar --stride 1 para máxima resolución.

Editar una copia de un fixture. Se admite seed para rack o balls con id, x, y, v y w opcionales para velocidad y giro, profile para coeficientes y strike para la blanca quieta. Los argumentos --angle (rad), --speed (m/s), --side y --height (m) ajustan el comando. Para una bola ya lanzada, omitir strike y sus argumentos. El límite por defecto son 60 s simulados. Un corte temporal conserva la dinámica pendiente. Otros ejemplos en fixtures/jaw.json y fixtures/side.json.

Ver [modelo](docs/PHYSICS_MODEL.md), [API](docs/ARCHITECTURE.md) y [mediciones](docs/TEST_REPORT.md). npm run benchmark compara frecuencias y oráculos. npm run stress ejecuta T-07 con 1000 saques completos. Ninguna prueba requiere Python para consumir los valores guardados.
