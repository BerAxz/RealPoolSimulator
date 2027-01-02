# Informe de pruebas · etapa 0

## Dominio propio · 24 de diciembre de 2026

Cambio de dirección pública a realpool.baalro.me, sin cambios de código. Node 22.22.2, Linux x64, 12 núcleos.

- npm ci, build, lint, formato y tipos correctos. 123 pruebas de Vitest y 22 de Playwright superadas (4 procesos, 4,5 min).
- En el servidor, certificado público de Let's Encrypt válido y redirección de HTTP. Dos contextos de Chromium desde un mismo equipo crearon sala, entraron por enlace, conectaron por WSS e iniciaron partida sin errores de consola.
- No se repitieron en local los bancos de resistencia y bot, que ejecuta CI. Sigue pendiente la prueba con dos accesos a Internet distintos.
- Redirección de baalro.me y www.baalro.me: 302 a realpool.baalro.me con ruta y consulta conservadas, en un Caddy local. npm run check completo sin fallos (123 Vitest, 22 Playwright).
- tools/tls-smoke.sh falla: busca el botón #menu, retirado al rediseñar el menú. Se comprobó aparte, con las imágenes nuevas, sala por enlace, WSS e inicio de partida entre dos navegadores. El tiro remoto de ese ensayo no se cubrió.
- Ensayo actualizado después al menú actual: cuatro ejecuciones correctas, tres de ellas simultáneas, con tiro remoto y mesa final idéntica en ambos navegadores. npm run check completo sin fallos (123 Vitest, 22 Playwright).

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

## Entrega 04 · validación local

14 de diciembre de 2026. Linux x64, Intel i5-11400H, Node 22.22.2, npm 10.9.7. Chromium Headless Shell 160.0.8195.19 con Playwright 1.66.0 y compilación de compatibilidad Ubuntu 24.04. La copia del SRS mantiene SHA-256 50fcdcedde705d3d8fc14df5d1f08514964455aa4f67a632027957f5770e5fa2.

### Pruebas deportivas y de asistencia

- T-10. Seis pruebas unitarias en rules.test.ts con alternativas legales e ilegales, faltas sintéticas, salida, línea, reposición y estancamiento. El test de integración reproduce fixtures/local-match.json con semilla 38 a través de simulation, la misma función que ejecuta el worker. Son 24 tiros desde saque hasta victoria legal de J1 con la 8 en la tronera 2. Se comprueban alcance de la postura, barrido del taco, colocaciones solo con mano, contacto, espera de reposo y adjudicación por eventos. Hay errores deliberados de contacto para ejercitar la recuperación con mano. Es una secuencia de comandos de prueba. En navegador se ejercitan dos turnos con gestos sintéticos, incluida la opción tras saque insuficiente.
- T-19 local. Se alternan las tres políticas en práctica, se guarda y recupera una disposición, se rechaza el solape y se conserva la posibilidad de deshacer y repetir después de cambiar la política. En el rack local G y el selector quedan bloqueados. Faltan bot, invitación y revisiones de red.
- T-20. La reproducción independiente en el mismo solver dio 0 mm de diferencia de centro en el primer evento de los cuatro casos. Corte con giro en tick 79, obstáculo en tick 8, banda en 109 e inicio de caída en 131. Se contrastaron también finales de los segmentos posteriores con los contactos o el horizonte de 420 ms. La referencia no es una medición de mesa ni del error en píxeles. La velocidad futura puede cambiar el resultado.
- T-25. En Chromium se lanzaron 120 pares de cambios de orientación y nivel, seguidos de OFF, preparación, cancelación y golpe. El tick no cambió antes de golpear. Con un worker controlado, 500 cambios mientras la primera respuesta estaba pendiente mantuvieron una solicitud en vuelo, se rechazó la respuesta retrasada y se envió la última orientación. También se descartó una respuesta tras cancelar. El test comprueba aislamiento y vigencia, sin acreditar un umbral de latencia ni turno remoto.

### Incidencias durante verificación

Se corrigieron tipos y marcado HTML detectados por las herramientas. La primera prueba de cambio de turno envió E antes de completarse el controlador de captura en Chromium. La espera comprueba el elemento capturado y el estado de la aplicación. El primer archivo limpio de f9c0d6a pasó 55 pruebas de Vitest y 7 de 8 E2E. El tutorial agotó el plazo esperando visibilidad del body, de altura cero con controles de posición absoluta. e3bdbed reutiliza la espera de captura, observa movimientos entre fotogramas y separa el tutorial del marcador. Los ensayos afirmativos y negativos del juego se conservaron.

### Reproducción y coste

Se generó un nuevo directorio temporal con git archive de f703a46 para la comprobación de cierre. Instalación mediante npm ci --engine-strict y npx playwright install chromium --only-shell. Laboratorio con node tools/lab.mjs fixtures/cut.json, 240 ticks a 480 Hz y un contacto, todavía en movimiento al corte de 0,5 s. node benchmarks/physics.mjs midió a 480 Hz un p95 de 96,50 µs y p99 de 297,23 µs, con máximo de 7,01 ms. Coincidió con carga gráfica concurrente. El máximo supera el intervalo entre ticks. node benchmarks/stress.mjs completó 1000 saques, 3 817 933 ticks, 114 355 contactos, 239 embocadas, máximo solape de 1,00 × 10⁻⁹ m redondeado y ganancia máxima de 4,44 × 10⁻¹⁶ J.

T-23 compara SHA-256 de comando de impacto, eventos ordenados, tick de reposo y estado de todas las bolas desde la frontera del worker real en Chromium. El benchmark mueve la vista con Alt y cruza Bajo, Medio, Alto y Ultra con OFF, BASIC y EXTENDED. La primera sonda a 0,10 m/s sin choque terminó las 12 variantes en tick 582, mismo hash, p95 de respuesta de 1169,4 ms en ocho consultas. Se añadió el requisito de observar una colisión en la sonda y se aumentó el gesto sintético a 0,40 m/s. La serie con f9c0d6a, concurrente en parte con otros procesos de prueba, acabó las 12 variantes en tick 1506, SHA-256 e61fa92781dc51cf9637f0ab283ad6b211dc16b3bebfb6acc1069285f949a6c7. La ida y vuelta p95 fue 1676,2 ms en ocho consultas. En Node, 100 predicciones EXTENDED por escenario dieron p95 de 7,36 ms con dos bolas y 12,78 ms con dieciséis. El tiempo de respuesta al hilo principal incluye esperas de planificación. Con ocho muestras el percentil informado es el máximo. No se alcanzó el objetivo de RNF-15 en esa sonda.

La serie de cierre pasó npm run check. La instalación añadió 111 paquetes, con 0 vulnerabilidades notificadas por npm. Lint sobre 86 archivos, formato sobre 85, TypeScript estricto y build correctos. Vitest 55/55 en 10 archivos. Playwright 8/8 en Chromium con dos workers en 56,6 s, incluido el tutorial desde colocación hasta efecto y golpe. node benchmarks/web.mjs en SwiftShader, Bajo, ventana 1280 × 720 y búfer 960 × 540, registró 301 envíos en 9566 ms, 31,47 envíos/s de media y p95 de 36,9 ms hasta el tick 4553. No acredita 30 FPS estables ni equipos físicos de referencia.

En el archivo limpio de f703a46 se volvió a ejecutar node benchmarks/guides.mjs después del resto de verificaciones, sin otros ensayos concurrentes. Las 12 combinaciones reprodujeron el mismo SHA-256 anterior y tick 1506 con choque. El p95 de ida y vuelta en el navegador fue 1180,9 ms para ocho respuestas. En Node las 100 muestras por carga dieron 6,99 ms con dos bolas y 9,79 ms con dieciséis. La invariancia local supera la prueba. Queda pendiente optimizar y perfilar la presentación en hardware de referencia sin alterar física, input ni adjudicación. No se ejecutó CI alojada, multijugador, bot ni T-24 de 30 minutos.

## Entrega 05 · T-13 y regresión

14 de diciembre de 2026. Código de 9020343 en un directorio vacío generado mediante git archive, Linux x64, i5-11400H, Node 22.22.2, npm 10.9.7. Instalación npm ci --engine-strict con 111 paquetes añadidos y cero vulnerabilidades notificadas. npx playwright install chromium --only-shell usó la compilación de compatibilidad Ubuntu 24.04. npm run check pasó lint en 94 archivos, formato en 93, comprobación estricta, Vitest 60/60 en 11 archivos, compilación y 9/9 Playwright en 53,7 s. Sin ejecución alojada de CI. La copia y el original del SRS conservan SHA-256 50fcdcedde705d3d8fc14df5d1f08514964455aa4f67a632027957f5770e5fa2.

### Comparación en condiciones comunes

npm run benchmark:bot ejecutó benchmarks/bot-cuts.mjs y benchmarks/bot.mjs por nivel. En los cortes la blanca parte de (−0,68, 0) m, la 1 alterna lados y distancia y la 8 queda en el lado opuesto. Los tres niveles reciben los mismos 24 estados y semillas. Se mide tiempo de selectShot en Node con presupuesto de intentos, separado de la ejecución oficial de la jugada. El éxito requiere conservar el turno mediante canto cumplido.

| Nivel | Aciertos | Faltas | Intentos simulados | p95 de búsqueda |
|---|---:|---:|---:|---:|
| Fácil | 1/24 | 1 | 72 | 48,78 ms |
| Medio | 8/24 | 0 | 168 | 86,85 ms |
| Difícil | 24/24 | 0 | 245 | 172,13 ms |

Se observó una mejora estricta en este conjunto limitado de cortes. Las cifras no estiman una probabilidad general de victoria. La diferencia entre niveles es pronunciada y sigue pendiente ajustar la dificultad con jugadores.

### Partidas completas

Los dos asientos usaron el mismo nivel en cada partida. Se comparó la serialización del mundo y del snapshot tras cada búsqueda, se validaron mano, postura y canto, se aplicó el comando en una sola instancia oficial y se exigió exactamente un evento strike y reposo. El adjudicador usó los eventos reales. Todos los racks predeterminados terminaron con 8 legal.

| Nivel | Semilla de rack | Tiros oficiales | Intentos de búsqueda | Ganador | p95 de búsqueda |
|---|---:|---:|---:|---|---:|
| Fácil | 42 | 44 | 106 | J2 | 192,15 ms |
| Medio | 30 | 36 | 181 | J1 | 365,28 ms |
| Difícil | 6 | 26 | 203 | J2 | 618,50 ms |

Se observaron faltas deportivas tras la dispersión, incluyendo un scratch de saque en Medio. En Difícil cayó la 8 en el saque y se repuso. Las tres semillas se eligieron entre ensayos que alcanzaron el final del rack y se usan como regresión de flujos. No representan la proporción de partidas que termina sin intervención. El p95 observado está por debajo de 2 s en estas ejecuciones en Node. Falta medir el p95 de cálculo del navegador con carga representativa, la memoria y el coste de arranque del worker.

### Pruebas dirigidas e incidencias

- bot.test.ts comprueba determinismo, ausencia de mutación, oportunidad posterior, efecto y validación de colocación. Una bola contraria obstruye la trayectoria recta en el caso defensivo. La blanca toca banda antes de la primera numerada y cede el turno sin falta. La prueba de presupuesto comprueba cero intentos, uno, interrupción durante una simulación y fase no habilitada.
- El worker simulado comprueba cancelación, descarte de respuesta antigua, contacto idéntico a cuePose y consumo único. En bot.spec.ts Chromium ejecutó el saque de J2 con nivel Difícil, EXTENDED bloqueado, guías ocultas y un solo envío de tiro al worker oficial. Las partidas de principio a fin se probaron en Node. La prueba del navegador cubrió el inicio, sin interacción humana real.
- En desarrollo hubo bloqueos en tiros sin línea directa. Se amplió el abanico de escapes y se penalizó dejar la blanca congestionada o en la boca. Al volver a probar tres disposiciones de desarrollo reconstruidas con los centros visibles en reposo, la de Medio 42 encontró un escape por banda. La de Fácil 38, con la blanca en la repisa, no produjo un candidato. La de Difícil 42 agotó 8 intentos y 11 en la segunda búsqueda sin confirmar salida. Se mantienen como limitación explícita. Ninguno de estos fallos autoriza desplazar bolas ni inventar una falta.

### Regresiones de física y render

node tools/lab.mjs fixtures/cut.json reprodujo 240 ticks a 480 Hz con un contacto. node benchmarks/physics.mjs midió a esa frecuencia p95 de 47,04 µs, p99 de 120,60 µs y pico de 2,12 ms. node benchmarks/stress.mjs procesó 1000 saques, 3 817 933 ticks, 114 355 contactos y 239 embocadas con solape máximo de 1,00 × 10⁻⁹ m redondeado y ganancia máxima de 4,44 × 10⁻¹⁶ J.

node benchmarks/web.mjs en Chromium 160.0.8195.19 y SwiftShader con ventana 1280 × 720, calidad Bajo y búfer 960 × 540 registró 291 envíos en 9552,7 ms, media de 30,46 envíos/s, p95 de 39,9 ms y tick final 4553. Es un saque de laboratorio, ajeno al tiempo de selección del bot. La media no acredita 30 FPS estables.

T-23 local reprodujo los 1506 ticks y la huella e61fa92781dc51cf9637f0ab283ad6b211dc16b3bebfb6acc1069285f949a6c7 en las 12 combinaciones de calidad y ayudas. El p95 de guías en Chromium con render por software fue de 1186,6 ms (8 muestras), superior al objetivo de 100 ms de RNF-15. Sigue pendiente esta limitación previa de las guías. En Node, con 100 muestras por caso, el p95 fue de 5,19 ms con dos bolas y 7,37 ms con dieciséis.

## Entrega 06 · 16 de diciembre de 2026

Fedora 43, Intel Core i5-11400H, Node 22.22.2, Playwright 1.66.0 y Chromium headless. Instalación desde git archive de 3008c8e con npm ci --engine-strict (cero vulnerabilidades notificadas), npx playwright install chromium --only-shell (binario de Ubuntu de respaldo) y npm run check. Pasaron lint, formato, TypeScript, 62 Vitest en 12 archivos, build y 10 Playwright en 2,1 min. Verificación adicional de estilo y tipos tras añadir herramientas. SRS original y copia con SHA-256 50fcdcedde705d3d8fc14df5d1f08514964455aa4f67a632027957f5770e5fa2.

| Prueba | Resultado observado |
|---|---|
| T-11 | Dos contextos Chromium, cookies y sockets separados. Creación por enlace, 24 tiros de fixtures/local-match.json con semilla 38 inyectada solo en tests/online.mjs. El primer golpe se envió dos veces. Hubo cierre y recuperación del socket durante el saque y tras el segundo tiro. Se compararon snapshots completos al reposo y un único avance de turno por comando. Hubo bola en mano y J1 ganó por 8 legal. En revancha se usó Pointer Lock y ratón de Playwright, luego rendición y cierre. Duración de la E2E en check de 1,3 min |
| T-12 | sh tools/netem.sh ejecutó el mismo recorrido con netem sobre TCP en el puerto del backend, 75 ms ±15 ms por sentido y 2% de pérdida configurada. Objetivo RTT 150 ms con variación de hasta 30 ms de la demora añadida. 4382 paquetes transmitidos y 95 descartes en la cola. Pasó en 1,5 min. BLOCK_TCP=1 añadió dos segundos al 100% de pérdida y pasó en 1,6 min con 104 descartes acumulados. Sin divergencia final. Son parámetros de emulación, sin garantía de RTT observado |
| T-15 | Origen incorrecto, acceso externo a sala, tercer asiento, código abusivo, sesión ajena, versión, turno, revisión, posición, efecto, inclinación, velocidad, NaN, Infinity, campos adicionales y abandono al vencer la gracia. JSON malformado y replay en el socket del navegador. Los no finitos se probaron en el esquema porque JSON no representa NaN ni Infinity |
| T-19 | Cambio de OFF a BASIC invalidó confirmación. EXTENDED, cenital y eje aceptados por ambos. Bloqueo durante rack y nuevo acuerdo OFF para revancha. Regresiones locales de práctica y bot incluidas en check |

La partida usa comandos reproducibles a través del WebSocket de la página. El golpe de revancha cubre el trayecto de entrada del navegador. Los dos usuarios no fueron personas. El primer ensayo simultáneo de Vite chocó con el bloqueo del directorio. Se repitió en directorios separados. En desarrollo se corrigieron errores de tipos del transporte y botones sin type explícito.

### Docker y TLS

docker compose --env-file .env.example config -q y build correctos. Caddy validó la configuración. tools/tls-smoke.sh conectó dos procesos Chromium en redes internas diferentes con proxy en 172.29.0.2 y 172.30.0.2, HTTPS en 443 y WSS en /ws/v1. En el primer ensayo el teclado llegó antes de verificar la postura y expiró la espera de puntería. Al esperar confirmación de posición y modo EXPLORING en calidad Bajo se observó el tiro remoto, con tick 300 en la repetición del script. Se usó certificado local sin validación de confianza pública. Contenedores y redes temporales retirados. Sin VPS, DNS público, CI alojada ni conexiones de operadores externos.

### Regresiones y capacidad

El laboratorio de corte dio 240 ticks y un evento. node benchmarks/stress.mjs completó 1000 saques, 3 817 933 ticks, 114 355 contactos, 239 embocadas, solape máximo 9,998 × 10⁻¹⁰ m y ganancia máxima 4,44 × 10⁻¹⁶ J.

npm run benchmark:bot terminó las tres partidas en 44, 36 y 26 golpes. node benchmarks/online.mjs ejecutó diez saques simultáneos con un hilo por sala y dos receptores simulados para medir el coste de JSON. Resultado de 3168 ticks por sala (6,6 s simulados), 6854,56 ms de pared, 1590 lotes, 14 482 980 bytes y pico RSS muestreado de 246 665 216 bytes. Las diez huellas SHA-256 coincidieron en 97ddc2281111341c1f2686d597d35a5e2e72429f7ef46d63ba5410ba39051429. El ensayo incluye arranque de hilos y excluye transporte, proxy y renderizado. RNF-10 sigue abierto en infraestructura de referencia.

## Entrega 07 · 16 de diciembre de 2026

Fedora 43 x64, i5-11400H, Node 22.22.2, npm 10.9.7, Playwright 1.66.0, Chromium Headless Shell 160 y SwiftShader. Las sondas de tiempo se ejecutaron con carga concurrente. No constituyen aceptación de hardware.

### T-16 y T-18 · alcance verificable

Se regeneró el oráculo con Python 3.12, NumPy 2.5.5 y Pooltool 0.4.4. Igualdad del JSON parseado. El benchmark compara valores absolutos. Con 7 o 12 muestras el percentil 95 por rango superior coincide con el máximo.

| Magnitud | n | Media estándar | Media experimental | Máximo experimental |
|---|---:|---:|---:|---:|
| Squirt (°) | 7 | 1,031701 | 2,56 × 10⁻¹⁶ | 5,97 × 10⁻¹⁶ |
| Throw (°) | 12 | 0,605475 | 0,030136 | 0,0602711 |
| Banda (°) | 12 | 0,016970 | 0,016970 | 0,033789 |
| Rapidez tras banda (%) | 12 | 0,080804 | 0,080804 | 0,145651 |
| Giro tras banda (rad/s) | 12 | 0,225177 | 0,225177 | 0,970798 |

Squirt comparte ecuación y masa efectiva. En throw se probaron 0,5, 1 y 2 m/s con giro de ±10 y ±40 rad/s. En deslizamiento se limita por μm(1+e)V/2 frente a μmeV en el oráculo. En banda se comparó contra Mathavan con 5.000 pasos y tolerancia 0,0001. Los límites T-05 de 3° y 10 % se cumplen frente al software en esta muestra.

Altura máxima muestreada del salto a 480 Hz de 0,104680002 m frente a 0,104680319 m balísticos. A 1 s, las posiciones a 240, 480 y 960 Hz discreparon menos de 3 × 10⁻¹⁴ m de 1920 Hz para los cuatro fixtures. En swerve el desplazamiento transversal a 1 s fue −30,011 mm y en massé −367,415 mm. Son predicciones, no errores contra una mesa. La coincidencia de muestras finales no demuestra convergencia para cualquier contacto múltiple.

Con una serie de ajuste y otra ortogonal reservada, el calibrador recuperó 0,011999512 para una resistencia ideal de 0,012. El RMS de posición reservado pasó de 63,221 mm a 0,014006 mm. Recorrido de referencia 0,550458716 m, calculado 0,550481115 m. Diferencia 0,022399 mm frente al umbral propuesto de 30 mm.

| Error de validación, 41 muestras | RMS | Mediana | p95 | Máximo |
|---|---:|---:|---:|---:|
| Posición (mm) | 0,014006 | 0,009580 | 0,022399 | 0,022399 |
| Velocidad (m/s) | 7,2741e-6 | 4,7900e-6 | 1,3413e-5 | 1,4370e-5 |
| Giro (rad/s) | 2,5456e-4 | 1,6763e-4 | 4,6937e-4 | 5,0289e-4 |

No se dispone de mediciones. Los pesos son sintéticos. T-16 y T-18 quedan abiertos en lo experimental. Procedimiento y límites en [calibración](CALIBRATION.md).

### Regresión física y de red

T-07 con 1.000 saques por perfil, semillas 0–999. Estándar con 3.817.933 ticks, 114.355 contactos bola-bola y 239 embocadas. Experimental con 3.884.820 ticks, 82.498 contactos y 246 embocadas. Solapamientos máximos inferiores a 10⁻⁹ m y aumentos máximos de energía por paso de 4,44 × 10⁻¹⁶ y 3,55 × 10⁻¹⁵ J respectivamente. El segundo lote varía la elevación, por lo que el recuento de contactos no aísla un coeficiente.

Durante el desarrollo la proyección del labio aumentaba el potencial sin descontar energía de traslación. La semilla 652 produjo un rebote a partir de un residuo vertical. Las semillas 201 y 45 mostraron que el verificador debía distinguir marco, vuelo y huecos. En la 415 la bola superaba la repisa entre ticks sin salir de FALLING. Se corrigieron estos casos y se repitió el lote. Se mantienen las cotas originales de energía y penetración.

T-11/12/15/19 en dos contextos, rack estándar y revancha con perfil experimental, gesto y snapshots iguales. Con netem, 75 ± 15 ms, pérdida configurada del 2 % y bloqueo TCP de 2 s, pasó en 1,9 min con 109 paquetes descartados en la cola. Docker Compose y prueba local HTTPS/WSS en redes aisladas con dos respuestas 200. En 10 salas concurrentes, 3.168 ticks, 1.590 mensajes y un único hash final en 6,965 s. Sin VPS ni conexiones públicas.

### Bot y presentación

Las primeras partidas experimentales agotaban candidatos cerca de las bandas. Añadir comprobaciones de postura elevada resolvió los dos primeros niveles. En difícil la búsqueda de escape seguía cantando seguridad cuando la ocho estaba en la boca. Se añadió la opción de cantarla y simular su resultado. Los mismos tres racks acabaron con ocho legal en ambos perfiles.

| T-13 | Semilla | Tiros estándar | Tiros 3D | Faltas 3D | Candidatos 3D | p95 3D concurrente (ms) |
|---|---:|---:|---:|---:|---:|---:|
| Fácil | 42 | 44 | 42 | 5 | 117 | 938 |
| Medio | 30 | 36 | 34 | 1 | 178 | 791 |
| Difícil | 6 | 26 | 23 | 0 | 237 | 2607 |

Son partidas bot contra bot sobre Node con presupuesto de candidatos, sin temporizador del worker de interfaz. En difícil se superaron dos segundos con carga concurrente. Las semillas difieren por nivel, por lo que la tabla no mide la superioridad de un nivel.

T-23 en el escenario recto estándar, 4 calidades × 3 ayudas con inspección, mismo tick 1506 y SHA-256 e61fa92781dc51cf9637f0ab283ad6b211dc16b3bebfb6acc1069285f949a6c7. En Chromium bajo carga, 8 solicitudes al worker dieron p95 de 4243,6 ms. En Node 100 predicciones por escenario dieron p95 de 22,91 ms y 20,76 ms con 2 y 16 bolas. Sonda breve de 299 cuadros en calidad baja, 1280 × 720 con búfer 960 × 540, 31,31 FPS enviados y p95 de 37,7 ms. No se acredita el objetivo de rendimiento. T-17 y T-24 requieren medición aislada en GPU objetivo y sesión de 30 minutos. Estas sondas de presentación y red se efectuaron antes del último ajuste de escape experimental y no ejercitan ese cambio.

El benchmark avanzado comprueba que OFF, BASIC y EXTENDED no mutan el snapshot inicial y compara la serialización restaurada en cada tick tras drenar los eventos. Pasaron 3.035 ticks de swerve, 1.945 de massé, 3.026 de salto y 298 de salida de mesa.

En repetición aislada de difícil 3D se obtuvieron los mismos 23 tiros y 237 candidatos con p95 de 1776,5 ms. Los p95 de la última serie estándar fueron 166,95, 341,15 y 564,89 ms.

Cierre local con npm ci --engine-strict, instalación de Chromium y npm run check. Instalación de 126 paquetes sin alertas de npm. Lint, formato, tipos y compilación correctos. Vitest 72/72 en 13 archivos y Playwright 10/10 en 1,8 min en la última pasada. Se repitieron lint, formato y benchmark avanzado al añadir la verificación de restauración completa. Pasaron también laboratorio cut y jump, calibración y benchmarks de física, saques, partidas, guías, web y salas en el alcance indicado. No se ejecutó CI remota.

# Corrección 08 · 22 de diciembre de 2026

Linux x64, i5-11400H, Node 22.22.2, Chromium con SwiftShader. Instalación existente, sin repetir npm ci.

| Verificación | Resultado |
|---|---|
| Vitest | 82/82 |
| Playwright | 10/10. T-11 falló dos veces por la partida de regresión (semilla del servidor y azimut fuera de ±π) y pasó al corregirla |
| Saque a 6,5 m/s de taco | De 3,2 a 10,3 bolas a banda y de 0,8 a 6,7 cruzan el medio (30 y 20 racks) |
| Oráculo elástico | Esquinas 4,79 m/s y 11 bolas sobre 1 m/s. El motor anterior movía 2 |
| Estrés | 1000 saques ordinarios y 1500 3D. Ganancia máxima de energía 3,6×10⁻¹⁵ J en 3D. La primera pasada 3D falló en la semilla 241 y se corrigió |
| Líneas directas tras el saque | Con inclinación válida, de 64 % a 100 % |
| Coste | Mediana del tick máximo por saque 9,0 ms antes y 9,1 ms después |
| Bot | Fácil 47, medio 30 y difícil 6 terminan con 8 legal. 24 de 24 cortes en difícil |

Sin hardware objetivo, otros navegadores, evaluación humana ni mesa real.

# Corrección 09 · 22 de diciembre de 2026

Linux x64, i5-11400H, Node 22.22.2. FPS con Intel UHD (TGL GT1) y Chromium. Playwright con SwiftShader. Instalación existente, sin repetir npm ci. packages/physics no cambia, por lo que no se repitió el estrés.

| Verificación | Resultado |
|---|---|
| Vitest y Playwright | 86/86 y 12/12 |
| FPS sin límite a 1080p, cámara en movimiento | Bajo de 81 a 110, Auto de 43 a 61, Cartoon 170 |
| Primera persona a 60 Hz, 1080p, Auto | 60 FPS en Realista y Cartoon. Ningún fotograma sobre 25 ms en 201 |
| Llamadas de dibujo | De 298 a 71 en Auto, 87 en Cartoon |
| Vista tras el golpe con el ratón en movimiento | Se desplaza a los 728 ms, antes a los 39 ms |
| Alcance | 230 líneas directas con postura. En una malla de 3744, la mano cubre el 77 % y el puente añade el 18 % |
| Bot | Fácil 40 a 57 terminan las 18, medio 30 y difícil 6 terminan. Cortes en difícil sin faltas |
| Física entre estilos | Mismos tick final y eventos recientes en Cartoon y Realista (menu.spec.ts) |

Las pruebas de gestos fijan 1 mm por unidad porque ese era su supuesto. Repetir con `node benchmarks/frames.mjs`.

## Integración de las correcciones 08 y 09

22 de diciembre de 2026. Copia limpia con git archive de 31ec9c7, npm ci --engine-strict (126 paquetes, cero vulnerabilidades notificadas) y Chromium de respaldo para Ubuntu 24.04. SHA-256 del SRS sin cambios.

| Verificación | Resultado |
|---|---|
| npm run check | Salida 0. Vitest 86/86 y Playwright 12/12 en 4,4 min |
| Estrés | 1000 saques ordinarios (ganancia máxima 4,44×10⁻¹⁶ J) y 1500 3D (3,55×10⁻¹⁵ J). Solape máximo 9,61×10⁻¹⁰ m |
| benchmarks/advanced.mjs y laboratorio cut | Salida 0 |
| Física a 480 Hz | p95 117 µs, p99 342 µs y pico de 10,6 ms, que supera el intervalo entre ticks |
| Guías (T-23) | 12 combinaciones con la misma huella, igual a la histórica, tick 1506. p95 de 1468,6 ms en 8 muestras con otra compilación simultánea. No cumple RNF-15 |
| Salas | 10 saques simultáneos con la misma huella |
| Bot | Fácil 47, medio 30 y difícil 6 terminan con 8 legal. 24 de 24 cortes en difícil |

En la primera pasada fallaron web.mjs, en Bajo y Auto, y guides.mjs. web.mjs esperaba el tick 4553 y el saque termina en 3484 desde la corrección 08. Ahora calcula el tick de reposo con el motor. guides.mjs suponía 1 mm por unidad y ahora fija esa ganancia, como las pruebas E2E. No cambió el código del juego y ambos pasaron al repetirlos.

Render con SwiftShader, 1280 × 720, dos pasadas alternadas por versión:

| Perfil | develop 20c2f52 | Correcciones 08 y 09 |
|---|---|---|
| Bajo | 24,7 envíos/s, p95 42,5 ms | 19,2 y 19,1 envíos/s, p95 42,5 y 41,7 ms |
| Auto | 6,3 y 6,0 envíos/s, p95 110,5 y 123 ms | 6,7 envíos/s, p95 100,1 y 101,4 ms |

La media de Bajo baja por software. Los saques duran 4553 y 3484 ticks, por lo que las medias no son directamente comparables y no se ha aislado la causa. Las medidas con GPU real están en la tabla de la corrección 09.

## Corrección 10 · interfaz de juego y tiro sin canto

23 de diciembre de 2026, rama feature/10-game-interface, sobre el árbol de trabajo. La verificación en copia limpia está al final del apartado.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Sin avisos |
| Vitest | 88/88, con dos pruebas de regresión nuevas |
| Playwright | 12/12 con tres workers en 2,6 min. Partida completa en sala con dos navegadores |
| Bot | 23 partidas completas. Fácil 40 a 55, medio 30 a 32, difícil 6 y 7, y 3D con difícil 6 y fácil 3 |
| Estrés | 1000 saques ordinarios (ganancia máxima 4,44×10⁻¹⁶ J) y 500 3D (3,55×10⁻¹⁵ J). Solape máximo 9,61×10⁻¹⁰ m |
| Guías (T-23) | 12 combinaciones con la huella histórica, tick 1506. p95 de 737 ms en 8 muestras por software |
| Salas | 10 saques simultáneos con la misma huella |
| FPS, Intel UHD, dos pasadas | Bajo 153 y 152, Medio 71 y 111, Alto 58 y 53, Auto 79 y 75 |

Fallos encontrados y corregidos durante la etapa:

- Las invitaciones fallaban al abrir el enlace por usar la mesa antes de crearla.
- El bot fácil 43 abortaba con Contact convergence en el tick 1642. La blanca empujaba la 13 contra una boca. El estado está en fixtures/wedged-pair.json.
- La prueba del saque flojo fallaba de forma intermitente. La pausa de cámara descartaba la tecla E con las bolas ya quietas. Tras corregirlo, 8 repeticiones seguidas correctas.

Alto queda algo por debajo de 60 FPS en esta gráfica integrada. No hubo pruebas con ratón físico ni con usuarios.

### Integración de la corrección 10

23 de diciembre de 2026. Copia limpia con git archive de f65d29c, npm ci --engine-strict sin vulnerabilidades notificadas. SHA-256 del SRS 1.2 verificado en ambas copias. Las partes de npm run check se ejecutaron por separado y en paralelo.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Salida 0 |
| Pruebas | Vitest 88/88 y Playwright 12/12 en 2,9 min |
| Estrés | 1000 saques ordinarios y 1500 3D. Ganancia máxima 3,55×10⁻¹⁵ J y solape 9,61×10⁻¹⁰ m |
| Bot | Fácil 43 y 47, medio 30 y difícil 6 terminan. 24 de 24 cortes en difícil sin faltas |
| advanced, physics, online y laboratorio cut | Salida 0. 10 salas con la misma huella |
| Guías (T-23) | Salida 0, p95 de 738,5 ms en 8 muestras |
| Render con SwiftShader, Bajo | 47,8 envíos/s, p95 19,9 ms, tick 3484 |

## Etapa 11 · despliegue continuo

23 de diciembre de 2026. GitHub Actions y servidor ARM de dos núcleos con Ubuntu 22.04.

| Verificación | Resultado |
|---|---|
| CI de 7d36551 | Todas las partes correctas, incluida la imagen ARM |
| Primer despliegue | Versión servida con certificado de Let's Encrypt y redirección desde HTTP |
| Puerta de calidad | Dos commits con CI en rojo (e6f5189 y 21440e6) no se desplegaron |
| Partida pública | Sala por enlace, saque y cambio de turno en dos navegadores del mismo equipo. Estados idénticos, 160 instantáneas y sin errores |
| Respuesta de /health/ready | 71 a 75 ms |

CI falló dos veces por las pruebas, no por el juego. start.spec.ts agotaba 30 s sin GPU y ahora usa el margen común. player.spec.ts empujaba el taco con un solo evento, que en una máquina lenta duraba casi 4 s y quedaba por debajo de la velocidad mínima. Ahora reparte 47 eventos en 0,4 s y pasó 8 de 8 con la CPU limitada a un tercio.

Sin probar: dos conexiones domésticas distintas, carga real y la restauración automática tras un despliegue fallido.

## Etapa 12 · personajes y agarre

23 de diciembre de 2026. Fedora 43, Node 22.22.2, Chromium de Playwright e Intel UHD. Copia limpia con npm ci.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Salida 0 |
| Pruebas | Vitest 96/96 y Playwright 12/12 en 3,2 min |
| Tras colocar a un lado a quien no saca contra el bot | bot.spec.ts y menu.spec.ts 3/3. El resto no se repitió |
| benchmarks/online.mjs | Salida 0, una sola huella |
| Sala con dos navegadores en la GPU | Rival visible de pie, apuntando, tras el golpe y desplazado. Sin errores de página |
| Coste del personaje a 1920×1080 | Mediana por cuadro con espera de GPU: Medio 22,4 a 25,1 ms y Alto 23,2 a 25,7 ms |

La misma medida en develop ea4371d, sin personaje, da 21,7 a 21,9 ms en Medio y 22,8 a 24,4 ms en Alto. Esperar a la GPU impide solapar cuadros, por lo que estas cifras no equivalen a los FPS de juego. Con sincronía vertical, la sala a 1280×720 mantuvo 60 FPS en las cuatro calidades, en un tramo donde no consta que el rival estuviera a la vista. El chaleco se afinó después de medir.

La primera versión de la postura remota fallaba con geometría imposible. Ahora se ignora y tiene prueba. packages/physics no cambia, por lo que no se repitieron el estrés ni las partidas de bot en local.

Sin probar: dos conexiones domésticas, usuarios, ratón físico y equipos sin gráfica integrada equivalente.

## Etapa 13 · gestos, parpadeo, brazos y fluidez

23 de diciembre de 2026. Fedora 43, Node 22.22.2, Chromium de Playwright e Intel UHD. Copia limpia con npm ci.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Salida 0 |
| Pruebas | Vitest 103/103 y Playwright 14/14 en 3,8 min |
| Parpadeo en Cartoon, cuadro directo frente a fondo guardado | Canales distintos del 9,84 % al 0,001 %. En Realista del 1,3 % a 0 |
| Largo del brazo trasero al agacharse | Antes hasta el 139 % del real. Ahora 100 % como máximo en todas las posturas recorridas |
| Partida con el bot a 1920×1080, Cartoon Auto | Desaparece una parada de 584 ms durante el tiro. Sin cuadros de más de 25 ms tras empezar |
| La misma en Realista Auto | Desaparecen paradas de unos 150 ms cada segundo y medio. Percentil 99 de 25,7 a 17,1 ms |
| Gestos con el bot | Sin cuadros de más de 25 ms |

El coste de un cuadro aislado apenas cambia: en Cartoon, 6,0 a 6,2 ms en movimiento. La mejora viene de no acumular cuadros en la gráfica. Las paradas se midieron en una pasada de 25 s por estilo.

La primera verificación falló en dos puntos. El gesto duraba de más con pocos cuadros por segundo, y ahora cuenta tiempo real desde su primer cuadro. La prueba de mallas superó 5 s con la máquina cargada y se dividió en tres sin quitar comprobaciones. Tras el último ajuste, solo de una prueba unitaria, se repitió Vitest y no Playwright.

packages/physics no cambia, por lo que no se repitieron el estrés ni las partidas de bot. Sin probar: usuarios, ratón físico, otras gráficas y dos conexiones domésticas.

La primera CI de c81c27a falló en dos pruebas de navegador y no se desplegó. T-09 pulsaba antes de que el juego recibiera la captura del ratón, una carrera que con dos núcleos también falla en feedbc0. RNF-07 leía el contador antes del último cuadro, que ahora puede aplazarse si la gráfica va retrasada. La física coincidía. Ambas esperan ya a la señal correcta y no comprueban menos. Con dos núcleos, T-09 pasó 3 de 3 y RNF-07 2 de 2.

## Etapa 14 · modos, espectadores, práctica, sonido y golpe en Zen

23 y 24 de diciembre de 2026. Fedora 43, Node 22.22.2, Chromium de Playwright. Copia limpia con npm ci, sin vulnerabilidades notificadas. SHA-256 del SRS 1.3 verificado en ambas copias.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Salida 0, con un aviso de orden de selectores en home.css |
| Pruebas | Vitest 117/117 y Playwright 18/18 en 5,0 min |
| Golpe en Firefox 161 sin interfaz visible, con el botón sin informar | La versión anterior no golpea. La nueva sí. También con el informe normal |
| Partidas entre bots, cinco modos y dos semillas | Todas con ganador, ninguna detenida, selección máxima de 904 ms en Node |
| benchmarks/online.mjs | 10 salas, una sola huella, 7,4 s, pico de 268 MB |
| benchmarks/bot.mjs en bola 8 | Los tres niveles terminan. p95 de selección de 220, 292 y 832 ms, con los tres a la vez |
| Sonido | Duración de contacto, espectro, caída e intensidad comprobados con números |

Tras esa pasada, el repaso del servidor encontró que quien abandonaba cutthroat y entraba en otra sala seguía recibiendo mensajes de la primera. Se añadió la comprobación a NET-11, que falló antes del arreglo. Después se repitieron Vitest entero y online, spectator y emotes en Playwright, 4/4. El resto de Playwright no se repitió.

Se adaptaron pruebas al comportamiento pedido: la sala ya no ofrece interruptores de ayudas y usa fixtures/online-match.json, generada con el perfil 3D. fixtures/local-match.json no cambia. packages/physics tampoco, por lo que no se repitió el estrés.

Sin probar: el navegador Zen, el sonido de oído, usuarios, ratón físico y varias conexiones domésticas.

La primera CI de 7e092ac falló en la prueba de espectadores y no se desplegó. Agotó su límite total de 100 s al dibujar cuatro escenas por software con dos núcleos. Con dos núcleos en local tarda 2,0 min. Ahora el límite es de 240 s y el segundo espectador sale antes, con las mismas comprobaciones y los mismos plazos por paso. La prueba de los modos, que tardaba 90 de 120 s, se divide en una por modo. El producto no cambia. Con dos núcleos pasaron el grupo 3/3 y, tras dividirla, practice.spec.ts.

## Etapa 15 · bandas, pillos, brazos y pelotazo

24 de diciembre de 2026. Fedora 43, Node 22.22.2, Chromium de Playwright. Copia limpia con npm ci, sin vulnerabilidades notificadas. SHA-256 del SRS 1.4 verificado en ambas copias. El equipo tenía otra compilación en marcha, con carga media de 12 a 30.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Salida 0, con el aviso ya conocido de home.css |
| Vitest | 123/123 |
| Playwright | 20/22 en la pasada completa. T-11/12/15/19 y NET-08 agotaron sus plazos. Repetidas en la misma copia pasaron 2 de 2 veces |
| Misma pareja en de60da2 y en esta versión | 2,3 min en ambas, por lo que el fallo se atribuye a la carga |
| Partidas entre bots en colores y números, tres semillas | Las seis con ganador, ninguna detenida, selección máxima de 2,1 s en Node |
| Posturas al azar, 4164 antes y después | Antes, hasta el 3,2 % atravesaba una bola con el brazo o el extensor. Ahora ninguna. En primera persona, del 3,6 % y 55 mm al 1,5 % y 15 mm |
| benchmarks/online.mjs | 10 salas, una sola huella, 7,7 s, pico de 267 MB |
| benchmarks/bot.mjs en bola 8, fácil y medio | Mismas partidas que de60da2 y mismo p95 a la vez, 354 y 437 ms frente a 351 y 426 |

La prueba de VIS-10 en una sala encontró un fallo antes de cerrar: con pocos cuadros por segundo no se veía ningún estado con la bola en movimiento y no había vuelo. La velocidad se toma ahora de cada estado recibido.

Se adaptaron pruebas al comportamiento pedido: la colocación de números en triángulo y su saque flojo ya no existen. packages/physics no cambia, por lo que no se repitió el estrés.

Sin probar: usuarios, el sonido de oído, ratón físico y varias conexiones domésticas.

La primera CI de 3d695e9 falló en tres pruebas de navegador, bot y gestos, y no se desplegó. Con dos núcleos se dibujaban a la vez varias escenas 3D por software, y la prueba de VIS-10 añade dos. Medida así, la versión anterior y esta dibujan al mismo ritmo, en torno a 1 cuadro por segundo a calidad plena. La CI ejecuta ahora una prueba cada vez, repartidas en seis máquinas, y las de gestos usan calidad baja. Las comprobaciones y los plazos por paso no cambian. El grupo afectado pasó 4/4 dos veces con dos núcleos en local.

## Etapa 16 · escenarios, tacos, música, chat y repetir el tiro

24 de diciembre de 2026. Fedora 43, Node 22.22.2, Chromium de Playwright. Copia limpia con npm ci, sin vulnerabilidades notificadas. SHA-256 del SRS 1.5 verificado en ambas copias.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Salida 0, con el aviso ya conocido de home.css |
| Vitest | 127/127 |
| Playwright | 23/23 en 6,0 min con 3 procesos |
| benchmarks/online.mjs | 10 salas, una sola huella, pico de 262 MB |
| benchmarks/advanced.mjs | Salida 0 |
| benchmarks/bot.mjs --3d | Termina en los tres niveles. p95 de 506, 733 y 1055 ms. El medio, repetido con otros bancos a la vez, 833 ms |
| Cuadros por segundo en práctica a 1920×1080, calidad Alto, gráfica local, unos 4,5 s por escenario | Club 107 y 108, gran final 95, sótano 117, azotea 116. p95 de 17,6 a 17,7 ms en todos |
| Cuatro vueltas por los cuatro escenarios | 34 texturas y 99 búferes al final de cada una, sin crecer |
| Música, 16 compases por tema a volumen 62 | Pico entre 0,58 y 1,02 antes de bajar el nivel de dos temas. El más alto queda en 0,87 por cálculo, sin volver a medir |

La prueba de repetir el tiro encontró un fallo antes de cerrar: con las bolas en movimiento, la persona no podía volver a apuntar. Corregido, con prueba unitaria.

Las cuatro salas se revisaron en capturas con estilo Realista. packages/physics no cambia, por lo que no se repitió el estrés en local.

Sin probar: la música de oído, usuarios, ratón físico y varias conexiones domésticas.

La primera CI de 21edef9 falló en VIS-10, el pelotazo, y no se desplegó: el golpe no llegó en 15 s. Repetido solo ese grupo, sin cambios, el servidor quedó en 21edef9. En local, con dos núcleos, la prueba pasó 2 de 2 en esta versión y 2 de 2 en 90845dd, con tiempos parecidos, y ambas dibujan por software a 1 cuadro por segundo. No se ha visto regresión. La causa probable es que el vuelo avanza como mucho 0,1 s por cuadro y a ese ritmo se acerca al plazo. La prueba sigue siendo inestable en equipos muy lentos.

En realpool.baalro.me, dos navegadores del mismo equipo entraron en una sala con el escenario de la gran final y un mensaje de chat llegó al otro, sin errores de consola.

### Escenario por partida · SRS 1.6

24 de diciembre de 2026, mismo equipo. Copia limpia de 293416e con npm ci. Lint con dos avisos de estilo de CSS, formato, tipos y compilación con salida 0. Vitest 128/128. Playwright 23/23 en 5,1 min con 3 procesos. benchmarks/online.mjs con salida 0. Sala, fichas de partida y selector de taco revisados en capturas a 1280×720. No se repitieron los bancos de bot ni de física, sin cambios en ellos. Sin probar entre conexiones domésticas.

### Efecto con panel táctil y dibujo del taco

24 de diciembre de 2026, mismo equipo. Copia limpia de 6b82e6e: lint, formato y tipos con salida 0, Vitest 129/129, Playwright 22/23 en 5,1 min. Falló la prueba del tutorial porque buscaba el texto antiguo de la lección del efecto, cambiado en esta corrección. Actualizada para pulsar Q en vez de mantenerla, pasó con el resto de game.spec.ts. El producto no cambió entre ambas pasadas. Los diez tacos se revisaron en capturas al apuntar. El equipo afectado usa Hyprland con disable_while_typing activo. No se probó con su panel táctil.

## Etapa 17 · snooker y carambolas

25 de diciembre de 2026, mismo equipo, Node 22.22.2. Copia limpia de 6bfcdda. Los cambios posteriores solo tocan benchmarks/stress.mjs, la CI y documentos.

| Verificación | Resultado |
|---|---|
| npm ci, lint, formato, tipos y compilación | Salida 0. Dos avisos de estilo de CSS, anteriores |
| Vitest | 146/146 en copia limpia de 3569912. La prueba añadida después en bot.test.ts, junto con srs y tables, 22/22 |
| Playwright, 3 procesos | 28/28 en 7,0 min |
| Mesa de pool | Mismo resultado bit a bit que en develop, 24 semillas por 2 perfiles. stress.mjs con 120 tiros, 428 525 pasos antes y después |
| Tiros con saltos al azar | Pool 1092, carambolas 5107 y snooker 590, sin errores de energía, límites ni restauración |
| stress.mjs con mesa elegida, 3d | Snooker 60 y carambolas 200. Ganancia de energía máxima 3,6e-15 J, solape máximo 9,6e-10 m |
| Snooker entre bots | Fácil, 182 tiros, 80 a 53. Difícil, 66 tiros, 40 a 32, serie de 15. Medio, 114 tiros sin acabar en el tiempo dado. Ningún atasco |
| Bot de snooker | Mediana de 1752 ms y p95 de 1765 ms en difícil |
| Carambolas entre bots | Difícil termina a 15. Fácil hace 16 de 125 |
| Salida del bot con 60 semillas por nivel | Siempre hay tiro en los niveles medidos. Snooker difícil no terminó la serie |
| 1920×1080, calidad Alto, gráfica local, caminando 6 s | 60 cuadros por segundo en las tres mesas, límite de la pantalla. p95 de 16,7 ms |
| advanced.mjs, bot.mjs en tres niveles y online.mjs | Salida 0 |

Fallos encontrados y corregidos durante las pruebas. Al cambiar de mesa en una sala, la simulación local arrancaba con las bolas de la anterior. En snooker se podía colocar la blanca antes de elegir quién juega, y si se devolvía el tiro al bot la bola quedaba en la mano de la persona. Con el equipo muy cargado el bot agotaba su tiempo sin tiro. La primera pasada de Playwright dio 26 de 28: ese caso del bot y un mensaje de prueba con el protocolo 8 escrito a mano.

Las dos mesas se revisaron en capturas en club, azotea, sótano y estilo Cartoon. Sin probar: gran final con las mesas nuevas, móvil, personas, ratón físico, conexiones domésticas y comparación con mesas reales.

## Etapa 18 · saque, tutorial, cuentas y búsqueda

25 de diciembre de 2026, mismo equipo, Node 22.22.2. Árbol de trabajo de la rama, no una copia limpia. La instalación limpia la hace la CI.

| Verificación | Resultado |
|---|---|
| Lint, formato, tipos y compilación | Salida 0. 13 avisos de orden en el CSS, 11 más que antes |
| Vitest | 162/162 |
| Playwright, 2 procesos | 33/33 en 8,6 min |
| advanced.mjs, online.mjs con 10 salas y bot.mjs en tres niveles | Salida 0. p95 del bot de 211, 321 y 400 ms |
| docker compose build y tls-smoke.sh | Correctos. Dos clientes, WSS y tiro remoto |
| Cuentas en contenedor de solo lectura | Siguen tras reiniciar. La copia documentada funciona |
| Construir la mesa de snooker al empezar, render por software | De 3401 a 120 ms dentro del clic |

Fallos encontrados y corregidos durante las pruebas:

- La nueva sombra de banda se calculaba en toda la imagen y tardaba 2,8 s. Con el equipo cargado, el navegador ya no entregaba el ratón.
- Rendirse durante el tiro a banda entre tres dejaba la partida parada.
- turnId avanzaba dos veces al pasar del tiro a banda al rack.
- El límite de altas contaba también los datos inválidos.
- VIS-10 fallaba a veces, también en c0cc7c2: 1 de 11. En línea, quien esperaba su turno no recibía pelotazos hasta que el turno cambiaba. Corregido en el juego, sin tocar la prueba: 9 de 9.

Pasadas anteriores de Playwright: 28, 32 y 32 de 33. Además de lo anterior hubo un selector ambiguo, el sacador de la revancha, que cambió por diseño, y un límite de 2 minutos con el equipo sobrecargado. Esa prueba tarda lo mismo a solas que en c0cc7c2, 28 y 27 s.

El bloqueo al cambiar de partida se reprodujo en c0cc7c2 quitando el foco a la página mientras se pide el ratón. Sin probar: el equipo donde se vio, personas, conexiones domésticas, varias búsquedas a la vez con carga real y móvil.

## Personajes y puente · 26 de diciembre de 2026

Fedora 43, Intel Core i5-11400H, Node 22.22.2 y Playwright 1.66.0. Instalación con npm ci y npx playwright install chromium --only-shell. Playwright usó la compilación de respaldo para Ubuntu. SRS raíz y copia con SHA-256 14af9382b52cf5e7d5a9f3e5b6298d29a057f602f736277906f17209a79e4c6f.

- tests/unit/figure.test.ts pasó 21 de 21. Incluye los dos lados, recorrido de 35 cm con obstáculo, mano sobre el mango, apoyo al andar y un tiro lateral junto a banda. La primera escultura alcanzó 65.056 triángulos. Redistribuir la densidad del chaleco y los puños permitió conservar el límite de 60.000. Se revisaron capturas de la figura aislada en Realista y Cartoon durante el ajuste.
- Barrido local adicional sobre una sola blanca en nueve posiciones, 16 direcciones, ambos lados, elevación de 0,08 rad y retirada de 10 cm. De 7.180 posturas caminables con puente, en 20 el límite del brazo desplazaba la cabeza más de 5 mm. Después de girar el mango hacia el hombro, ninguna de esas posturas separó la mano del eje del mango más de 5 mm. El caso junto a banda queda en la suite.
- La primera ejecución de npm run check superó el límite de 5 s de FIS-15 en snooker (6,62 s). Con VITEST_MAX_WORKERS=3 pasaron las 164 pruebas de entonces. Se interrumpió Playwright para incluir la corrección junto a banda y repetir el conjunto. No se modificaron los límites.

Medición corta con node benchmarks/figure.mjs 1280 720 Bajo,Medio,Alto,Ultra en Chromium con lectura síncrona de GPU y el rival de pie. La consulta opcional de cuenta devolvió ECONNREFUSED porque el banco local no inicia el servidor de cuentas. Las ocho escenas se ejecutaron. Una sola pasada con carga variable no permite estimar el coste aislado del personaje ni acreditar T-24.

| Calidad | Mediana local / bot (ms) | p95 local / bot (ms) |
|---|---|---|
| Bajo | 21,6 / 24,4 | 35,4 / 42,9 |
| Medio | 30,0 / 34,6 | 46,0 / 56,0 |
| Alto | 25,1 / 22,0 | 36,3 / 35,5 |
| Ultra | 17,2 / 47,2 | 37,7 / 67,6 |

Sin validación biomecánica, pruebas con personas, dos conexiones domésticas ni perfil de 30 minutos.

Verificación final sobre e21a1d8 con VITEST_MAX_WORKERS=3 npm run check, salida 0. Tipos, formato y compilación correctos. Lint con 13 avisos de CSS preexistentes. Vitest 165/165 en 23 archivos. Chromium 33/33 en 10 minutos, incluidos bot, gestos, golpe, estilos y salas. Vite registró ECONNRESET en el proxy WebSocket durante las pruebas de navegador sin fallos de aserción.

## Etapa 21 · cuentas y seguridad

26 de diciembre de 2026, mismo equipo, Node 22.22.2. Copia de trabajo aparte, puertos en una red aislada para no chocar con la etapa 20.

| Verificación | Resultado |
|---|---|
| Fallo de alta reproducido en dcbe94e | Con un nombre nuevo, Intro y el botón principal inician sesión, responden 401 y borran la contraseña. Pulsar después Crear cuenta avisa de contraseña corta |
| Vitest | 167/167 antes de unir la etapa 20. Después, 170/170 |
| Playwright, 2 procesos | 34/34 en 8,3 min antes de unir la etapa 20. Después, 34/34 en 8,4 min |
| Actualización con Compose desde la versión publicada, x64 | La cuenta y la sesión siguen. Capacidades 0 en el servidor y solo NET_BIND_SERVICE en Caddy. Sin escritura en /pool, sin salida a Internet, administración de Caddy cerrada |
| tls-smoke.sh con las imágenes reforzadas | Dos clientes, WSS y tiro remoto |
| Cuerpo de 9 KB | 413 en Caddy |
| --permission de Node | Bloquea consola y archivos en el hilo principal. Desde un Worker se evita |

Fallos propios encontrados: una conexión ya cortada no tiene IP y daba error 500. Sin probar: servidor ARM, auditoría externa y ataques reales de volumen.

## Etapa 22 · 26 de diciembre de 2026

Fedora 43, i5-11400H, Node 22.22.2 y Playwright 1.66.0 con Chromium headless de respaldo para Ubuntu. npm ci sin vulnerabilidades informadas y npx playwright install chromium --only-shell. SHA-256 del SRS raíz y su copia 14af9382b52cf5e7d5a9f3e5b6298d29a057f602f736277906f17209a79e4c6f.

### Modelos y tiempo de cuadro

Triángulos del cuerpo vestido obtenidos con assemble(bodyParts(i), bones), sin sumar las dos manos que se conservan. Un solo envío de dibujo para el cuerpo.

| Atuendo | deff5cb | Etapa 22 |
|---|---:|---:|
| Clásico | 47.152 | 45.852 |
| Burdeos | 47.816 | 46.652 |
| Azul | 50.820 | 49.660 |
| Verde | 55.992 | 48.436 |

Tres pasadas de node benchmarks/figure.mjs 1280 720 Medio,Medio,Medio con espera síncrona de GPU, antes y después de la malla nueva. Medianas por pasada en ms. El banco abrió el juego sin servidor de cuentas, con ECONNREFUSED en la consulta opcional. En la última parte de la serie inicial coincidió trabajo gráfico de generación de recursos, lo que limita la comparación.

| Escena | Antes | Después |
|---|---|---|
| Local | 11,5 / 21,3 / 21,9 | 14,2 / 13,5 / 13,4 |
| Con bot de pie | 17,0 / 20,4 / 69,5 | 16,4 / 16,3 / 15,5 |

Sin aumento observado en las medianas con bot. La carga varió también en la escena local. No permite atribuir una mejora de FPS al personaje ni garantizar ausencia de regresiones en otros equipos. Sin prueba prolongada T-24, captura real ni conexiones domésticas.

### Paneles y controles

- Revisión de paneles a 1280 × 720 y de creación a 1024 × 700. La primera distribución cortaba el botón de empezar a 720p. Tras agrupar el equipo y compactar los modos, el panel del bot ocupó 526 px de alto y cabía sin desplazarlo. En la ventana estrecha se desplaza en vertical.
- La prueba aislada de Chromium de vistas previas pasó en 7 s. Comprueba movimiento reducido, cambio de sala, reproducción y pausa, giro con teclado, zoom, retratos, categorías y persistencia. ffprobe confirmó una pista VP9 de 512 × 224 por sala sin audio.
- T-14 comprueba ambos Shift, velocidad diagonal y normal, soltar la tecla, colisiones y precisión al apuntar. Se conserva el límite de subpasos y el motor.
- Durante el desarrollo se corrigieron un error de lint por asignación en una expresión y el grupo de categorías, ahora un fieldset. La comprobación visual temporal que buscaba el retrato antes de abrir su nueva categoría se adaptó a la navegación por secciones.

Verificación completa en 327b1f7 sobre deff5cb, con los cambios de cuentas y seguridad. VITEST_MAX_WORKERS=3 npm run check terminó con código 0. Formato, tipos y compilación correctos. Lint con 13 advertencias de CSS previas. Vitest 171/171 en 24 archivos. Chromium 35/35 en 9,2 minutos con dos procesos. Vite registró ECONNRESET en el proxy WebSocket sin fallos de aserción.

## Etapa 23 · 26 de diciembre de 2026

Fedora 43, i5-11400H con Intel UHD, Node 22.22.2 y Playwright 1.66.0 con Chromium headless de respaldo para Ubuntu. npm ci sin vulnerabilidades informadas y npx playwright install chromium --only-shell. SHA-256 del SRS raíz y su copia 14af9382b52cf5e7d5a9f3e5b6298d29a057f602f736277906f17209a79e4c6f. packages y apps/server sin cambios respecto a develop.

### Coste de las figuras

Dos pasadas alternas de node benchmarks/figure.mjs 1920 1080 Auto,Alto con low y high, con espera síncrona de GPU. Medianas por pasada en ms. Sin servidor de cuentas, con ECONNREFUSED en la consulta opcional.

| Escena | Baja resolución | Alta resolución |
|---|---|---|
| Auto, local | 13,8 / 16,3 | 17,5 / 14,3 |
| Auto, con bot de pie | 16,5 / 16,5 | 17,0 / 16,9 |
| Alto, local | 18,0 / 16,8 | 17,9 / 17,6 |
| Alto, con bot de pie | 20,4 / 19,9 | 25,0 / 24,4 |

Una figura detallada a la vista en Alto cuesta entre 4 y 5 ms por cuadro en esta gráfica, de unos 50 a 41 FPS. En Auto la diferencia queda dentro de la variación entre pasadas. Las escenas locales no muestran a nadie más y sirven de control. Sin T-24 prolongado, tres figuras a la vez ni otros equipos.

### Fallos encontrados y corregidos

- La prueba nueva de los muelles daba 12 mm de diferencia entre 30 y 240 Hz. Era un fallo real: el cuerpo temblaba con pocos fotogramas por segundo. Ahora el muelle interpola su objetivo dentro del cuadro.
- El taco no aparecía al abrir un menú hasta señalar una opción. Ahora espera junto a la opción abierta.
- La luz suavizada de la piel entraba también en el brillo y dejaba destellos bajo la barbilla.
- Las pruebas de navegador anteriores buscaban los paneles antiguos. Se adaptaron sus selectores a la pantalla única y se conservan todas sus comprobaciones. En T-19/25 cambia además la forma de editar: pone, mueve y quita bolas desde Acomodar bolas, porque los botones Agregar bola y Quitar bola ya no existen.
- T-11/12/15/19 se quedaba esperando el golpe manual de la revancha. No era un fallo del juego: el gesto de la prueba empezaba donde quedaba el puntero tras pulsar Jugar, y ese botón está ahora 95 px más arriba. Retrocedía 407 unidades y avanzaba 500, así que al taco le faltaban 8 mm para llegar a la bola. develop falla igual si el gesto empieza en ese punto. La prueba parte ahora de un punto fijo y conserva el gesto anterior, 312 atrás y 500 adelante.

### Verificación

| Comprobación | Resultado |
|---|---|
| Formato, lint, tipos y compilación | Correctos, sin avisos de lint |
| Vitest | 184/184 en 26 archivos |
| Resistencia | 1000 saques, 1000 en 3D, 300 de snooker y 1000 de carambolas sin error. Ganancia máxima de energía 5,3e-15 J |
| Bot y física avanzada | benchmark:bot termina una partida por dificultad con 8 legal. p95 de selección 209, 262 y 379 ms en fácil, medio y difícil. benchmarks/advanced.mjs sin error |
| Playwright, npm run test:e2e con 2 procesos | 40/40 en 9,6 min sobre 7b0a2fe. Una pasada anterior con 3 procesos y otras tareas a la vez dio 39/40, con el fallo descrito arriba sin corregir |

Sin validar: jugadores reales, atajo físico Ctrl + W en navegadores de escritorio, T-24 de 30 minutos ni dos conexiones domésticas.

## Etapa 24 · 26 de diciembre de 2026

Mismo equipo y versiones que la etapa 23. npm ci sin vulnerabilidades informadas. SHA-256 del SRS raíz y su copia 94afc38cefab39be26282d366183ed15b973d7675a2c7abf5a372e305c7dbad7. packages y apps/server sin cambios respecto a develop, por lo que no se repiten resistencia, bot ni física avanzada.

El teléfono es simulado: Chromium con la pantalla, el agente y los toques de un Pixel 7 y un iPhone 13, varios dedos a la vez por el protocolo del navegador. No sustituye a un teléfono real.

### Fallos encontrados y corregidos

- Al ajustar el golpe desde los ajustes del menú principal, la pantalla quedaba sin opciones. Ya pasaba en escritorio desde la etapa 23. Ahora vuelve a Controles.
- En ese mismo sitio, una capa del menú tapaba el taco y el dedo no llegaba.
- El aviso «Acércate y mira hacia la blanca» se borraba si la palanca seguía en movimiento.
- Con el taco como regla, mantener la palanca quieta y ladeada no redibujaba.
- El marcador tapaba la pausa, y con tres jugadores se cortaba en vertical. La cabecera se salía en vertical.

### Verificación

| Comprobación | Resultado |
|---|---|
| Formato, lint, tipos y compilación | Correctos, sin avisos de lint |
| Vitest | 190/190 en 27 archivos |
| Playwright con 4 procesos | 49/49 en 8,9 min. Nueve son nuevas: ocho de teléfono y el ajuste del golpe con ratón |
| Acomodar bolas con el dedo | Comprobado aparte, fuera de la suite: al arrastrar 20 y 30 px, la blanca se mueve lo mismo con 2 px de margen, en horizontal y en vertical |

Sin validar: teléfonos reales, Safari, teclado del chat en iPhone, red móvil, batería y fotogramas por segundo en un teléfono.

## Etapa 25 · 26 de diciembre de 2026

Mismo equipo y versiones que la etapa 24. npm ci sin vulnerabilidades informadas. SHA-256 del SRS raíz y su copia e15cde4aba8f1b5a50831689eb4be47734bfba43421d8a04a39d6834a40e8fee. packages/physics, rules y bot sin cambios respecto a develop, por lo que no se repiten aquí resistencia, bot ni física avanzada. El CI sí los ejecuta.

### Fallos encontrados y corregidos

- La prueba de colores encontró dos bolas demasiado parecidas en Mármol, la azul y la morada. Se cambiaron los colores, no el límite.
- Pintar Mármol tardaba 1,1 s. Ahora tarda 0,12 s.
- En Galaxia no se distinguían lisas de rayadas y las escamas de Dragón parecían rayas. Se volvieron a dibujar.
- «Taco anterior» desde el primero lleva al último de la lista, que ahora es Damasco. La prueba esperaba Calavera.

### Verificación

| Comprobación | Resultado |
|---|---|
| Formato, lint, tipos y compilación | Correctos, sin avisos de lint |
| Vitest | 193/193 en 28 archivos. Tres pruebas nuevas en tests/unit/balls.test.ts |
| Playwright, 49 pruebas | Ninguna pasada completa salió limpia en este equipo. Con 4 procesos, 48/49: falló la del taco anterior, ya corregida. Con 5, 47/49. Con 3, 48/49. Ver la nota |
| Las tres que fallaron con 3 y 5 procesos, solas y dos veces cada una | 6/6 en 5,1 min |
| Arranque del menú frente a develop | Igual, 3,6 a 4,3 s en ambos con dibujo por software, siete medidas de cada uno |
| JavaScript inicial | Unos 293 kB comprimidos, 10 más que develop. Límite, 2 MB |
| Playwright con dos núcleos y un proceso, como el CI | 11/11 de menús, pantallas y espectadores en 5,2 min |
| Mismo tiro con Clásicas y Dragón | Mismo resultado en menu.spec.ts |
| Tiempo de pintar un taco tallado | 0,16 a 0,33 s la primera vez, en escritorio |
| Revisión visual | Los ocho juegos y los ocho tacos, menús en 1366 × 768 y en un Pixel 7 simulado, y partida en Realista y Cartoon |

Nota sobre Playwright. Con 5 procesos fallaron el ajuste del golpe con ratón y la pantalla única, y con 3, T-11/12/15/19. Son pruebas distintas en cada pasada, por esperas agotadas y golpes de ratón que no llegaron a contar. El dibujo por software ocupaba el equipo, con carga 35 en 12 núcleos, y el golpe se mide con reloj real. Las tres pasan solas y habían pasado en la primera pasada. El CI ejecuta las 49 de una en una y sin él no se despliega.

Sin validar: jugadores reales, daltonismo, teléfonos reales y tiempo de pintado en equipos lentos.

## Etapa 26 · modo Poderes · 28 de diciembre de 2026

Fedora 43, Node 22.22.2, 12 núcleos, NVIDIA RTX 3050 Ti Mobile.

| Comprobación | Resultado |
|---|---|
| Formato, lint, tipos y compilación | Correctos, sin avisos |
| Vitest | 206/206 en 29 archivos. Doce pruebas nuevas en tests/unit/powers.test.ts y una de sala en online.test.ts |
| Playwright completo, 52 pruebas, 4 procesos | 48/52 en 10,2 min, con carga 38 en 12 núcleos |
| Las cuatro que fallaron, con 2 procesos | Pasan. Dos necesitaron cambios, ver la nota |
| Mesa de pool sin poderes | Idéntica bit a bit en tables.test.ts |
| Tiros con poder al azar | 416 sin error del motor |
| Cuatro partidas entre bots medios hasta 100 | 100-86, 60-100, 100-96 y 100-84 en 47 a 75 tiros. Media por poder, 5,3 a 6,5 puntos la blanca gigante y 6,1 a 7,5 el tigre |
| Fluidez con poder, 1920 × 1080, Alto | Mediana 16,7 ms y p95 17,0 ms, igual que un tiro sin poder |
| Revisión visual | Fases de los dos poderes en Realista y del tigre en Cartoon, menú y aviso de poder ganado |

Nota. El tutorial contaba ocho temas y ahora hay nueve. La prueba de los poderes encontró sonidos repetidos por reiniciar el efecto dos veces, ya corregido. La de sala falló solo por la carga. Tras esas correcciones no se repitió la pasada completa, solo las pruebas afectadas: los cambios posteriores están en apps/web/src/powers, que solo carga este modo.

Un tirón de 215 a 285 ms, una vez por partida, sale también en Bola 8. Es anterior a esta etapa.

Sin validar: opinión de jugadores, sonido de oído, teléfonos y gráfica Intel.

### Los otros seis poderes · 29 de diciembre de 2026

Mismo equipo.

| Comprobación | Resultado |
|---|---|
| Formato, lint, tipos y compilación | Correctos, sin avisos |
| Vitest | 212/212 en 29 archivos, con seis pruebas nuevas en powers.test.ts |
| Playwright completo, 59 pruebas, un proceso | 59/59 en 23,3 min |
| Tiros con poder, al azar, apuntados y con la mesa apilada | Sin errores del motor, de 240 a 960 por poder en los que cambiaron |
| Puntos por poder entre bots difíciles | De 4,2 (ventisca) a 7,3 (tigre) |
| Peor cuarto de segundo del agujero negro en el motor | De 578 a 128 ms de cálculo |
| Fluidez con cada poder, 1920 × 1080, Alto | Mediana 16,7 ms, p95 de 18,8 a 20,3 ms y un fotograma suelto de 72 a 146 ms |
| Preparación al empezar | El mayor parón baja de 3,4 a 0,65 s. Sin GPU, lista en 5,4 s y no en 20 |
| Sala con dos navegadores | Los dos ganan y ven el mismo poder y acaban con las mismas bolas |
| Revisión visual | Fases de los seis en Realista y del agujero negro en Cartoon |

Nota. Una pasada anterior con dos procesos agotó el tiempo con dos fallos por carga: la revancha en línea y el agujero negro. Los dos pasaron a solas y en la pasada completa. Las pruebas nuevas encontraron que el fuego apartaba bolas de su propia línea y que el kraken se bloqueaba con la mesa apilada. Ambos están corregidos.

## Etapa 27 · 29 de diciembre de 2026

Mismo equipo, un portátil que baja de velocidad con carga sostenida. Chromium sin tarjeta gráfica salvo donde se indica.

| Comprobación | Resultado |
|---|---|
| Instalación limpia, lint, formato, tipos y compilación | Correctos. 15 avisos de orden en las hojas de estilo, ningún error |
| Vitest | 234/234 en 30 archivos |
| Playwright, 63 pruebas | Todas pasan, en varias tandas y no en una sola pasada. Ver nota |
| Física avanzada, cortes del bot y partida entre bots | Correctos. 24 de 24 cortes, sin faltas |
| Mil tiros seguidos | Solape máximo de 9,4 × 10⁻¹⁰ m y sin ganancia de energía |
| Bola lenta en el borde | Cae sin detenerse. Tronera lateral en los mismos 282 ticks que antes |
| Dibujo con gráfica Intel, 1920 × 1080 | Bajo, 453 FPS frente a 517. Auto, 513 frente a 558 |
| Dibujo sin tarjeta gráfica, Bajo, 720 × 480 | Club, 350 ms por cuadro frente a 265. Azotea, 376 frente a 253 |
| Preparación de Poderes con gráfica | 25 s en segundo plano frente a 17. Mayor parón, 1,6 s frente a 1,4 a 1,8 |
| Revisión visual | Menús en cinco tamaños, los cuatro locales, los dos poderes nuevos, rastros, regla, tiza y toque al bot |

Nota. La pasada por archivos dio cinco fallos entre 62 pruebas y se corrigió cada uno:

- Dos por un nombre del menú que se cortaba en teléfonos horizontales. Se acortó. La misma prueba comprueba ahora también la barra de tiza y encontró que tapaba el carril del taco en teléfonos bajos. Corregido.
- Una porque el laboratorio solo mostraba los cinco últimos sucesos y la bola rebota más veces en el forro redondo. Muestra doce.
- Una por el número de crujidos de la ventisca, que ahora incluye los del hielo que deja. El máximo sube de 8 a 16.
- Una porque la preparación de los poderes supera los 15 s sin tarjeta gráfica. La espera sube a 40 s.

Esos casos y los archivos afectados se repitieron después. En GitHub fallaron después los sonidos finales del agujero negro y de la mesa inclinada, que se perdían con muy pocos fotogramas. Corregido en el juego, también para el trueno. La prueba del toque al bot usa ahora data-reach, que dice si alguien está al alcance. Las pasadas anteriores, sin pausas, agotaron el tiempo por carga. De ahí salió una mejora: la luz nueva de los locales duplicaba el tiempo de dibujo en Bajo y ahora usa una media.

Sin validar: opinión de jugadores, teléfonos reales, tiza y troneras medidas en una mesa, sonido de oído y dos personas reales tocándose en una sala.

## Etapa 28 · 29 de diciembre de 2026

Mismo equipo que la etapa 27. Chromium sin tarjeta gráfica salvo donde se indica.

| Comprobación | Resultado |
|---|---|
| Instalación limpia, lint, formato, tipos y compilación | Correctos. Avisos de orden en las hojas de estilo, ningún error |
| Vitest, 238 pruebas | Todas pasan, pero no en una sola pasada. Ver nota |
| Playwright, 64 pruebas | 60 en una sola pasada con dos procesos. Las otras cuatro, a solas. Ver nota |
| Reparto de poderes | 11.000 tiros ganadores simulados, 1.000 de cada uno de los once |
| Equilibrio, 40 tiros por poder | Tanque 5,30 puntos, ninjas 6,27, trueno 6,08, turbinas 5,46, mesa inclinada 4,68 |
| Física, física avanzada, cortes del bot y partida entre bots | Correctos. 24 de 24 cortes en difícil |
| Mil tiros seguidos | Solape máximo de 9,4 × 10⁻¹⁰ m y sin ganancia de energía |
| Dibujo con tarjeta gráfica, Bajo, 720 × 480 | 60 FPS en los cuatro locales, el tope de la pantalla, igual que antes |
| Dibujo sin tarjeta gráfica, Bajo, 720 × 480, por cuadro | Club 364 ms frente a 349. Gran final 399 frente a 371. Sótano 336 frente a 288. Azotea 462 frente a 373 |
| Entrar en un local sin tarjeta gráfica | Gran final 5,5 s frente a 3,6. Azotea 5,9 frente a 4,7. Club y sótano, parecidos |
| Revisión visual | Los cuatro locales en Realista y Cartoon, menú en tres tamaños y avisos en teléfono |

Notas.

- Vitest. Con la suite entera, entre dos y cinco pruebas de tables.test.ts y figure.test.ts superan el límite de 5 s por carga. A solas pasan. develop falla igual en este equipo, con tres, y tarda lo mismo a solas. No se cambió el límite.
- Playwright. Fallaron por esperas agotadas el tiro a banda, la partida en línea, el espectador y la mesa de snooker. Las cuatro pasaron después con un solo proceso, como en GitHub.
- menu.spec.ts tenía un límite de 60 s, la mitad del general. En develop ya usaba 50 a 53 s y con los locales nuevos lo pasaba. Se quitó para usar el general de 120 s. Ninguna comprobación cambió. Antes se redujo el coste: el sótano tardaba 4,1 s en prepararse y ahora 0,8, y el público pasó de 268.000 triángulos a cerca de la mitad.

Sin validar: opinión de jugadores, teléfonos reales y sonido del tanque de oído.

## Etapa 29 · 29 y 30 de diciembre de 2026

Mismo equipo que la etapa 28. Chromium sin tarjeta gráfica salvo donde se indica.

| Comprobación | Resultado |
|---|---|
| Instalación limpia, lint, formato, tipos y compilación | Correctos |
| Vitest, 241 pruebas | Todas pasan en una sola pasada |
| Playwright, 65 pruebas | 63 en una pasada con dos procesos. Las otras dos, después. Ver nota |
| benchmarks/web.mjs, tres pasadas alternas con develop | 50,4, 53,0 y 53,0 FPS frente a 48,6, 53,5 y 52,4. El banco no enciende la línea |
| Mano de la regla lista al entrar, con gráfica | 1,4 s frente a 5 s en la primera versión |
| Revisión visual, con gráfica | Menú en ordenador y teléfono, marcador centrado en los dos sentidos, regla en primera persona y vista por el rival, línea en un corte |

Notas.

- screens.spec.ts encontró un fallo: la bola y el taco animados quedaban en una pestaña oculta en «Contra el bot» y «En este equipo». Corregido. Ahora acompañan a **Empezar**.
- La partida en línea completa agotó sus 300 s en la pasada conjunta. A solas pasa en 2,2 minutos, como en la etapa 28. No se cambió el límite.
- Tras los dos últimos arreglos se repitieron menús, pantallas, teléfono, espectador, bot, jugador, práctica y partida, no la batería entera.
- Los bancos de física, bot y mil tiros no se repitieron en local porque el motor no cambia. Los ejecuta GitHub.

Sin validar: opinión de jugadores, teléfonos reales y coste de la línea en equipos modestos.

## Etapa 30 · 2 de enero de 2027

Mismo equipo que la etapa 29. Chromium sin tarjeta gráfica salvo donde se indica.

| Comprobación | Resultado |
|---|---|
| Lint, tipos y compilación | Correctos, con avisos de orden de selectores en las hojas de estilo |
| Formato | Correcto en los archivos del proyecto |
| Vitest, 241 pruebas | 240 en la pasada conjunta. La otra, a solas. Ver nota |
| Playwright, 65 pruebas | 64 en una pasada con dos procesos, 20,6 minutos. La otra, cuatro de cuatro a solas. Ver nota |
| Golpe de la bola, con gráfica | 16,7 ms por cuadro de media y de p95 en 1600 × 900. Con el procesador a un cuarto, un cuadro de 33 ms en 1600 × 900 y ninguno en 390 × 844 |
| Partida y pausa en 1600 × 900, con y sin menu.css | Mismos tamaños, colores y letra en todos los elementos visibles |
| Revisión visual | 1600 × 900, 1366 × 720, 960 × 640, 390 × 844 y 844 × 390 |

Notas.

- tables.test.ts, el saque del bot en las mesas nuevas, tardó 5,5 s y su límite es 5. A solas pasa. Es el límite por carga ya anotado en la etapa 28.
- screens.spec.ts, el aviso de Ctrl + W, agotó los 15 s de espera a que se dibujara la mesa. A solas pasa. No se cambió ningún límite.
- menu.spec.ts y screens.spec.ts comprobaban la bola 8 junto a las opciones. Ahora comprueban la bola nueva y que no haya ninguna dentro.
- No se repitió la instalación limpia, porque las dependencias no cambian, ni los bancos de física, bot y web.

Sin validar: teléfonos reales y opinión de otros jugadores.

## Etapa 31 · 2 de enero de 2027

Mismo equipo que la etapa 30. Chromium sin tarjeta gráfica.

| Comprobación | Resultado |
|---|---|
| Lint, tipos y compilación | Correctos, con los avisos de estilo de la etapa 30 |
| Formato | Correcto en los archivos del proyecto |
| Vitest, 242 pruebas | 241 en la última pasada conjunta. La otra, a solas. Ver nota |
| Playwright, 66 pruebas | 63 en una pasada con cuatro procesos, 16,4 minutos. Las otras tres, al repetirlas con dos. Ver nota |
| music.spec.ts, menu.spec.ts y screens.spec.ts, versión final | 13 de 13 |
| Originales, 18 archivos | Entre −18,1 y −17,7 LUFS, sin picos por encima de −1,2 dBFS |
| Unión de los ocho bucles ya en MP3 | Alineada. En el sótano la cola casi muda difiere solo en ruido, a unos −48 dB |
| Ambiente bajo la música, gran final | 17 dB con los controles iguales |

Notas.

- tables.test.ts, el saque del bot en las mesas nuevas, supera su límite de 5 s con toda la suite a la vez. A solas tarda 2 s. Es el límite por carga ya anotado en las etapas 28 y 30.
- Con cuatro procesos la carga llegó a 25 en 12 núcleos y agotaron su espera online.spec.ts (dos invitados), powers.spec.ts (giant) y spectator.spec.ts. No se cambió ningún límite.
- Tras esa pasada completa cambiaron los niveles del ambiente y del público, y la respuesta a la falta en un saque flojo. Después se repitieron las pruebas indicadas, no las 66. La segunda prueba de music.spec.ts se añadió entonces.
- No se repitió la instalación limpia, porque las dependencias no cambian, ni los bancos de física, bot y web.

Sin validar: el sonido de oído, teléfonos reales y los derechos de redistribución.
