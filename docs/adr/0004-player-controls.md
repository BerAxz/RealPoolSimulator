# ADR 0004 · Tiempo de entrada y contacto compartido

Aceptada para práctica local el 14 de diciembre de 2026.

La frecuencia de dibujo varía con la GPU. Estimar velocidad por fotograma o distancia retirada rompería RF-16/17. Stroke trabaja exclusivamente con muestras temporizadas. Player decide si puede armarse, conserva el azimut al inspeccionar y separa el taco de referencia del de tiro. El adaptador DOM gestiona captura, foco y preferencias. El cliente dibuja el cruce con el último snapshot en reposo y entrega un comando con secuencia al worker. El worker filtra secuencias repetidas por revisión. La autoridad remota y la validación de políticas en red quedan abiertas.

Compartimos cueContact entre el motor y la vista para no mantener dos soluciones de contacto. La inclinación requiere el perfil explícito supported y una reacción de apoyo sin rebote. Conservamos los comandos horizontales anteriores. El barrido conservador puede impedir golpes próximos a bandas. Este coste limita penetraciones hasta disponer de un modelo de puente, taco y obstáculos más detallado.
