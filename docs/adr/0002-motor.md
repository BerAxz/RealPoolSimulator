# ADR 0002 · Autoridad y motor compartido

Propuesta sujeta a T-01–07, T-08, T-17 y T-23.

El contacto múltiple del saque y el giro requieren controlar errores y orden de resolución. Probar primero esferas especializadas float64 con paso fijo y CCD. Un motor genérico con amortiguación necesitaría demostrar las mismas transiciones y conservación. Un solver por eventos sigue siendo alternativa si converge mejor. Comparar coste, energía, penetración máxima y estabilidad al subdividir.

Usar un motor para todas las modalidades. Solo la sesión oficial aplica comandos al mundo activo. Bot y guías pagan el coste de simular copias para evitar mutaciones y sesgos. Aislar carga y medir colas. Evaluar WASM únicamente con evidencia de cuello de botella y regresiones equivalentes. Ninguna optimización puede descartar pasos.

### Resolución de etapa 01

Adoptado para el laboratorio a 480 Hz. La aproximación de cuerda con tiempo de impacto, integración analítica por fases, ondas de impulso simultáneas y restitución de banda por trabajo superaron la puerta local T-01–07. La pasada de 960 Hz redujo el error del corte de 0.583 a 0.194 µm frente a 1920 Hz y elevó el coste medio de 9.87 a 17.79 ms por segundo simulado. Mantener 480 Hz y volver a medir casos rasantes y saques antes de cambiarlo. Validación experimental, T-08 de entrada real, T-17 y T-23 siguen abiertas.
