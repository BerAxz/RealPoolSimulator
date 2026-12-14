# ADR 0003 · WebGL 2 y simulación aislada

Aceptado para el laboratorio de entorno. Three.js y sus tipos 0.187.0 se instalaron con versiones exactas. El renderer WebGL ofrece materiales estándar y físicos, sombras y recursos procedurales en la plataforma del SRS. Se mantiene DOM para el instrumental. No se requieren modelos ni texturas descargables.

El worker local conserva el reloj discreto y el render recibe copias por revisión. Frente a hacer avanzar la física en cada dibujo, esta separación permite cambiar el encuadre, pausar, inspeccionar y reducir resolución manteniendo la simulación reproducible. El coste es copiar dos arrays de hasta 16 cuerpos y esperar la respuesta. Medir antes de introducir buffers compartidos.

El muestreo sobre SwiftShader mostró un coste alto al reconstruir la sala durante cada frame. En Bajo y durante el tiro en Auto se reutiliza el fondo estático con profundidad. Reproyectar solo color ocultaría mal las bolas al caer. El destino fuera de pantalla requiere memoria adicional. Se invalida al cambiar tamaño, encuadre, calidad o taco. Los perfiles explícitos superiores conservan sombras dinámicas completas. No se cambia el solver.
