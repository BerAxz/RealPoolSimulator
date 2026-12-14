# Informe de pruebas · etapa 0

14 de diciembre de 2026. Linux x64, Node 22.22.2, npm 10.9.7, Playwright 1.66.0 y Chromium Headless Shell 160.0.8195.19. Ejecución local sobre un directorio temporal vacío poblado con git archive de 3c1b406. Las modificaciones posteriores son documentales y de atributos Git.

| Verificación | Resultado observado |
|---|---|
| npm ci --engine-strict | Salida 0, 103 paquetes añadidos, auditoría npm sin vulnerabilidades reportadas |
| npm run lint y npm run format:check | Pasaron, 37 y 36 archivos respectivamente |
| npm run typecheck | tsc --noEmit sin errores |
| npm test | Vitest 4/4 en dos archivos. Igualdad binaria, SHA-256 original, cobertura de enlaces de requisitos e inyección HTTP |
| npm run build | tsc -b y Vite correctos. HTML 0.33 kB y JS 0.78 kB antes de gzip para la página de diagnóstico |
| npm run test:e2e | Playwright 1/1 en Chromium. Título y mensaje de arranque del bundle servido por Vite preview |
| node apps/server/dist/index.js y curl -fsS http://127.0.0.1:3000/health/live | Respuesta JSON con status ok |

La secuencia agregada npm run check terminó con código 0. La primera comparación entre copias por sí sola permitió que ambas cambiaran al formatear. Se restauraron los bytes del commit raíz y se añadió prueba independiente de huella. La descarga de Chromium usó la variante Ubuntu por aviso de plataforma y hubo avisos de variables de color de consola.

Sin ejecución remota de GitHub Actions. T-01 a T-25 pendientes. Sin evidencia de jugabilidad, física, WPA, multijugador, WebGL2, hardware objetivo, otros navegadores o presupuestos. Los tamaños de diagnóstico no validan RNF-13.
