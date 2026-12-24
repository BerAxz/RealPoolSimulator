# Presupuestos sin medir

Registrar build, semilla, fixture, perfil, CPU, GPU, SO, navegador, resolución, calidad, caché, muestras y percentiles. Equipos de referencia pendientes.

| Escenario | Objetivo SRS §9 |
|---|---|
| Media 1080p, 16 bolas | 60 FPS, p95 de frame ≤16.7 ms |
| Baja 720p integrada | 30 FPS estables, registrar 1% low en ambos perfiles |
| Gesto local | p95 entrada a taco visible ≤50 ms |
| Guía en reposo | 10–20 Hz, p95 ≤100 ms |
| Bot | p95 ≤2 s, cancelable |
| Red y física | 10 salas activas, medir p95/p99 de tick, cola, RTT y saques simultáneos |
| Inicio frío a 30 Mbps | Menú ≤3 s, práctica ≤10 s, esenciales ≤15 MB y JS/WASM ≤2 MB comprimidos |
| Media tras 30 minutos | Pestaña ≤500 MB cuando se pueda medir |

Desde etapa 1 medir tiempo de tick y convergencia. En T-17/23/24 comparar hashes en calidades y ayudas distintas, repetir con caché fría y caliente, saque, cámara, guía y bot. Separar red, decodificación y render. A 30 Mbps, 17 MB decimales tardan al menos 4.53 s de transferencia ideal. Diferir la mesa para que el menú pueda cumplir su meta. Reducir efectos, después frecuencia y horizonte de guías, ocultar datos obsoletos. Si persiste retraso informar al jugador y conservar cada paso físico.

## Evidencia parcial de etapa 02

[Medición corta en Chromium](TEST_REPORT.md) con viewport de 1280 × 720 y render por software. La caché de color y profundidad elevó los envíos medios en Bajo de 2.81 a 37.70 por segundo en las pasadas observadas. P95 de 54.7 ms. El objetivo de estabilidad sigue abierto. JS comprimido localmente 162 275 bytes. Faltan 1080p, equipos de referencia, 1% low, perfil de 30 minutos y mediciones de carga y memoria. Al comparar perfiles anotar tanto la ventana como la resolución interna.

## Entrega 04

Tras npm run build, ejecutar `node benchmarks/guides.mjs` sin otros navegadores de prueba en el puerto 4187. El script prueba cuatro calidades con las tres políticas, mueve la vista, toma el comando de la frontera del worker y compara SHA-256 de comando, tick de reposo, cuerpos y eventos. El temporizador de ida y vuelta incluye espera del hilo web al recibir mensajes. La segunda serie mide predict de forma aislada en Node. Ni la duración de Node ni el límite de 60 ms entre envíos acreditan latencia visual en el equipo del jugador. Ver [informe](TEST_REPORT.md).

## Corrección 09

`npm run build && node benchmarks/frames.mjs` mide en la GPU del equipo con la cámara en movimiento. Acepta compilación, ancho, alto y calidades, por ejemplo `dist 1920 1080 Auto,Auto+Cartoon`. Resultados en el [informe](TEST_REPORT.md).

Personaje: `node benchmarks/figure.mjs` compara la misma vista con y sin rival y espera a la GPU en cada cuadro. Límite de prueba de 60.000 triángulos por malla.

`node benchmarks/flicker.mjs` compara el cuadro directo con el que reutiliza el fondo y falla si difiere más del 0,02 %. queue.ts limita a dos los cuadros pendientes en la gráfica. Auto baja hasta el 60 % de resolución.
