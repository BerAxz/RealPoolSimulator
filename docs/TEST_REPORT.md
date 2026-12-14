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

# Etapa 01 · 14 de diciembre de 2026

Linux x64, Intel Core i5-11400H a 2.70 GHz, Node 22.22.2, npm 10.9.7. Perfil rps-physics-1. Resultados locales para la puerta inicial. Sin ensayos experimentales o CI alojada.

| Prueba | Evidencia y resultado |
|---|---|
| T-01 | Para 3 m/s de punta, predicción y simulación 3.9467680608365017 m/s. Momento con reacción del taco dentro de 10⁻¹² en SI |
| T-02 | Frontal y tres cortes con e=1, μ=0. Diferencia relativa de energía 0 en el corte a medio diámetro medido. Componentes del momento conservadas. Disipación y transferencia de giro con fricción |
| T-03 | Error absoluto de distancia al terminar deslizamiento 1.39×10⁻¹⁷ m. Parada de rodadura verificada. Posición tras 0.4 s difiere 4.44×10⁻¹⁶ m de Pooltool |
| T-04 | Signos opuestos de velocidad y giro longitudinal en draw y follow, parada central ideal y ortogonalidad en corte. Decaimiento axial de 1 rad/s en 0.1 s. En draw.json el contacto ocurre en tick 19 y la blanca ya retrocede en tick 40 |
| T-05 | Cinco impactos con normal 1 m/s, tangencial de 0 a 1 m/s y giro axial de −20, 0 o 20 rad/s. Desviaciones máximas frente a Pooltool de 0.0241° y 0.101% en rapidez, redondeadas al alza. Diferencia vectorial angular máxima 0.481 rad/s. Falta comprobar 3° y 10% con mesa real |
| T-06 | Caída antes de captura en las seis troneras, una sola captura por bola, tiro oblicuo, repisa en reposo y rechazo por mandíbula en x=0.045 m. Restauración durante caída |
| T-07 | 1000/1000 saques hasta reposo. 3 817 933 ticks, 114 355 eventos de impacto entre bolas, 239 capturas. Máxima penetración entre centros activos 9.998×10⁻¹⁰ m. Máximo incremento de energía observado 4.44×10⁻¹⁶ J. Sin NaN, inversión relativa indicativa de túnel ni timeout. Prueba adicional a 120 Hz con desplazamiento relativo de 0.167 m en un paso y ensayo contra banda |

La serie de [estrés](../benchmarks/stress.mjs) usa semillas 0–999, velocidades de taco de 3 a 8 m/s, azimut ±0.043 rad y offsets sinusoidales. Cuatro workers independientes. En cada tick se comprueban límites, normas, separación y energía mecánica con cero potencial en el fondo. Cada 240 ticks se restaura JSON. Un contacto físico puede producir varias ondas de impulso. La detección de túneles por inversión del vector relativo complementa las soluciones de referencia y no constituye prueba universal. La última revisión añadió verificaciones de restauración y separó cuerpos con distancia vertical ≥D. Se volvió a ejecutar la serie completa.

## Coste de step y convergencia

[Datos registrados](../benchmarks/baseline.json). npm run benchmark calienta dos saques a 480 Hz y mide cinco ejecuciones de break.json por frecuencia en un proceso Node, sin exportar cada tick. Percentiles sobre duración de step, incluyendo pausas del runtime. La última columna mide por separado el error XY de la bola objetivo del escenario cut.json a 0.5 s frente a 1920 Hz.

| Hz | Ticks | p95 µs | p99 µs | Máx. ms | ms por segundo simulado | Error µm |
|---|---|---|---|---|---|---|
| 240 | 11380 | 41.07 | 172.96 | 2.66 | 6.13 | 1.358 |
| 480 | 22765 | 32.37 | 95.63 | 4.56 | 9.87 | 0.583 |
| 960 | 45530 | 30.52 | 59.56 | 4.42 | 17.79 | 0.194 |
| 1920 | 91065 | 31.80 | 54.09 | 9.20 | 33.61 | referencia |

La convergencia observada corresponde a un corte controlado. No estima el error de un saque caótico. El p99 queda bajo 2.083 ms a 480 Hz, pero hubo picos superiores. No se midieron colas de workers, GPU, FPS reales ni salas concurrentes.

## Reproducción y fallos corregidos

- npm ci --engine-strict instaló 103 paquetes y reportó cero vulnerabilidades. Playwright usó su variante Linux de compatibilidad. TypeScript detectó en la primera revisión una comprobación con narrowing inválido tras mutación y luego una asignación a un campo readonly del snapshot en un test. Se corrigieron ambas. npm run check final pasó lint, formato, tipos, 30 pruebas Vitest, compilación y 2 E2E.
- El mismo comando dio JSON idéntico tras un segundo agrupando ticks a 30/60/144 FPS. Un saque completo restaurado desde tick 90 terminó con el mismo JSON. Playwright comparó un segundo de ESM en Chromium con Node, misma secuencia de eventos e igualdad a siete decimales en p,v,ω,q. No se ensayó input de mouse.
- Se ejecutaron break, draw, cut, jaw y side en el laboratorio. Se parsearon cinco SVG y se comprobó el conteo CSV contra muestras JSON. El escenario cut termina por tiempo a 240 ticks, los demás por reposo.
- La instalación Python directa de Pooltool falló por una dependencia de desarrollo Panda3D sin rueda disponible. Para regenerar la referencia aislada se usó Python 3.12.15, Pooltool 0.4.4, NumPy 2.5.5 y sustitución de la dependencia gráfica por Panda3D 1.10.16. Solo se llamaron rutinas numéricas. La comparación verifica implementaciones con supuestos compartidos. No valida los parámetros físicos.

```sh
ref=$(mktemp -d)
uv venv --python 3.12 "$ref/env"
echo 'panda3d==1.10.16' > "$ref/override"
uv pip install --python "$ref/env/bin/python" --overrides "$ref/override" pooltool-billiards==0.4.4 numpy==2.5.5
"$ref/env/bin/python" benchmarks/reference.py > "$ref/results.json"
```

Comparar los números con fixtures/pooltool.json tras parsear JSON. Las dependencias auxiliares de Python no son parte del lockfile npm. Las pruebas normales usan los datos versionados.

# Etapa 02 · entorno 3D · 14 de diciembre de 2026

Se comprobó el árbol de código d36df66 exportado con git archive a un directorio vacío. Node 22.22.2, npm 10.9.7, Linux x64, Chromium Headless Shell 160.0.8195.19 con SwiftShader. Sin ejecución alojada de GitHub Actions.

| Verificación | Resultado |
|---|---|
| npm ci --engine-strict | 111 paquetes instalados, 120 auditados, cero vulnerabilidades reportadas |
| npm run check | Lint y formato limpios, tipos y compilación correctos. 36/36 Vitest y 4/4 Playwright |
| Geometría a escala | Los extremos de segmentos coinciden con el contorno. Rayos a 1 mm a ambos lados de la línea de apoyo verifican paño y hueco en cada una de las seis troneras |
| Transformación e interpolación | Base ortonormal diestra, rotación con eje oblicuo, posición y slerp en t=0.5, snapshots originales conservados |
| Impacto y sincronización | Cambio de velocidad de la blanca al primer contacto del rack, centros visuales sobre el snapshot y separación sin solapamiento apreciable |
| Independencia del dibujo | Saque completo presentado a cadencias sintéticas de 30/60/144 FPS. Mismo JSON final de tick, cuerpos, quaternions y eventos |
| Caída | La malla sigue visible por debajo del paño al caer y se oculta al capturar. E2E lateral comprueba eventos, cero bolas visibles al reposo en tick 282 y una al reiniciar |
| Navegador | WebGL 2, 16 bolas iniciales, worker, avance de un tick, diagnóstico, perfil Bajo, cambio de cámara, reinicio y aviso por falta de WebGL 2. Se conserva la comparación del motor con Node |
| Regresión física | Corte a 240 ticks. 1000 saques de estrés hasta reposo, 3 817 933 ticks, 114 355 contactos y 239 capturas. Solapamiento máximo 9.998×10⁻¹⁰ m, sin NaN o túneles detectados |

La revisión de capturas reveló una relación de aspecto incorrecta en la cámara y solapamiento visual entre revestimiento y banda. Se actualiza aspect al redimensionar y se aplica offset de profundidad al material de goma. También se corrigieron avisos de accesibilidad, lint y tamaño de bloque. Se revisaron las vistas general, cenital, de saque y de tronera. Las pruebas de mallas cubren geometría y transformaciones, sin afirmar validación fotométrica o comparación automática de píxeles.

## Medición corta de un saque

Ejecutar npm run benchmark:web y npm run benchmark:web -- Auto. Intel Core i5-11400H, Chromium 160 sobre ANGLE Vulkan SwiftShader por CPU. Ventana 1280 × 720. Valores de una pasada, observando envíos de dibujo con tick positivo en el canvas hasta tick 4553. Incluyen el arranque del tiro. P95 se calcula sobre intervalos consecutivos de envío. No mide presentación física del monitor.

| Configuración | Búfer | Envíos | Tiempo ms | Envíos/s | p95 ms |
|---|---|---|---|---|---|
| Bajo previo a caché | 960 × 540 | 28 | 9958.5 | 2.81 | 451.1 |
| Bajo con caché | 960 × 540 | 360 | 9550.3 | 37.70 | 54.7 |
| Auto con caché durante el tiro | 1280 × 720 | 155 | 9576.9 | 16.18 | 54.6 |

El JS compilado, incluido el worker, suma 162 275 bytes al comprimir cada archivo con gzip localmente. Sin descargas externas de modelos o texturas. No se midió carga fría de producción, memoria sostenida, GPU física o red. Los intervalos p95 superan 33.3 ms. No declarar 30 FPS estables ni T-24 superada. La verificación del alcance gráfico no cierra la puerta de controles del SRS.

## Entrega 03 · 14 de diciembre de 2026

Linux x64, Node 22.22.2, npm 10.9.7, Chromium Headless Shell con SwiftShader. Directorio temporal vacío a partir de git archive de 287a7b5. Tras corregir tipos y lint de las nuevas pruebas, pasaron npm ci --engine-strict (0 vulnerabilidades informadas), instalación Chromium --only-shell y npm run check con lint, formato, tipos, 45 pruebas Vitest, compilación y 5 Playwright (22,7 s para E2E). Los cambios posteriores son documentales.

| Prueba | Observación reproducible |
|---|---|
| T-08 | Eventos cada 5 ms, retirada de 30 unidades y avances de 15. A 30, 60 y 144 FPS simulados, un impacto a 3 m/s con variación 0 %. Comando idéntico y bolas iguales en tick 480 frente a otra instancia del motor en Node con semilla 42 y comando serializado. Pendiente servidor de partida. |
| T-09 | Retirada adicional de 220 mm y avance de 5 mm por muestra dio 1 m/s. Con 10 mm y 20 mm por muestra dio 4 m/s. Sin segundo evento al repetir secuencia incluso en reposo. Playwright capturó el ratón, soltó, simuló blur, salió de Pointer Lock y recuperó captura. Tick 0 hasta el gesto válido. Ganancia doble dio 6 m/s en la traza base. |
| T-14 | Recorrido WASD cerrado en 78 actualizaciones, cuerpo válido en cada paso, bloqueo de mesa, pared y asiento. Cuatro posturas con blanca alcanzable sin trasladar los pies. Revisión visual de la postura inicial en Chromium a 960×640. |
| T-21 | Cuatro lados, desvío manual −0,346 rad. Producto cruzado plano del eje con los extremos de la proyección igual a cero a 12 decimales. Permiso desactivado oculta la línea, estado serializado de bolas idéntico y ningún comando. |
| T-22 | Alt y C con giro en ambos sentidos, lateralidad zurda, FOV 80°, altura 1,80 m y cenital restringida. Comando igual al de control y preparación bloqueada al inspeccionar. CAM-07 pendiente. |

RF-19 se contrastó con la tangencia y el impulso calculados, usando elevaciones de 0, 0,07 rad y 12°. Se probaron obstrucciones y rangos. Estas pruebas de geometría y las trazas sintéticas no certifican ergonomía humana, todos los ángulos posibles ni un ratón físico.

El laboratorio de corte terminó sus 240 ticks con un evento, todavía en movimiento. benchmarks/physics.mjs midió 27,52 µs p95 por tick a 480 Hz. benchmarks/web.mjs midió el laboratorio en Bajo a 1280×720, búfer 960×540, 451 cuadros enviados, 47,24 FPS y p95 de 25,2 ms. Es una muestra breve por software, sin acreditar el objetivo de hardware ni la latencia de mano. benchmarks/stress.mjs completó 1000 saques horizontales, 3 817 933 ticks y 114 355 contactos, con solapamiento máximo de 9,998×10⁻¹⁰ m y ganancia máxima de 4,44×10⁻¹⁶ J.
