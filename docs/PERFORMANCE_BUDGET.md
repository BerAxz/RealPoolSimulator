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
