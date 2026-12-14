# ADR 0002 · Autoridad y motor compartido

Propuesta sujeta a T-01–07, T-08, T-17 y T-23.

El contacto múltiple del saque y el giro requieren controlar errores y orden de resolución. Probar primero esferas especializadas float64 con paso fijo y CCD. Un motor genérico con amortiguación necesitaría demostrar las mismas transiciones y conservación. Un solver por eventos sigue siendo alternativa si converge mejor. Comparar coste, energía, penetración máxima y estabilidad al subdividir.

Usar un motor para todas las modalidades. Solo la sesión oficial aplica comandos al mundo activo. Bot y guías pagan el coste de simular copias para evitar mutaciones y sesgos. Aislar carga y medir colas. Evaluar WASM únicamente con evidencia de cuello de botella y regresiones equivalentes. Ninguna optimización puede descartar pasos.
