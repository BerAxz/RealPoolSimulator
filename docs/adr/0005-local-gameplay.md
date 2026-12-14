# ADR 0005 · Turno local y predicción aislada

Aceptada para la entrega 04. La numeración del encargo corresponde a la fila 3 de §12.

El rack empieza con la elección local del sacador. En cada contacto aceptado, game.ts retiene la copia previa, el canto y el comando. Bloquea cambios de mesa y de ayudas mientras acumula todos los eventos del worker. El primer reposo cierra el tiro y pasa la secuencia completa a adjudicate una sola vez. Las cinco entradas del panel de diagnóstico son solo una vista. Las decisiones de saque y la confirmación de la mano bloquean el siguiente tiro. La sesión web gobierna los dos asientos en el mismo dispositivo. Para red habrá que trasladar el control al servidor.

Las reglas se expresan como funciones puras sobre Match y hechos ordenados. La geometría de colocación se valida construyendo un mundo en reposo que comprueba identidades, contactos y límites. La aplicación reinicia la revisión al editar, repetir o rearmar. Deshacer guarda hasta 32 estados previos con sus comandos. Repetir restaura cuerpos y orientaciones en un reloj local nuevo. El almacenamiento solo admite disposiciones en reposo de hasta 16 bolas. El perfil es el estándar local. Una repetición completa con el reloj histórico queda para CAM-07.

La asistencia recibe una copia por mensaje en un segundo worker. Se mantiene una consulta activa como máximo. Un cambio de entrada invalida el resultado inmediatamente, permite terminar el cálculo acotado y despacha solo la intención más reciente. Evitamos crear workers por movimiento de ratón. El render utiliza tres polilíneas reutilizables con prueba de profundidad. El eje manual se gestiona aparte.

El coste incluye copias del estado y latencia de mensajes. Las decisiones de precisión, rendimiento y alcance se revisan con T-10, T-19 local, T-20, T-23 y T-25. Ver [reglas](../WPA_RULES_MATRIX.md), [guías](../AIM_ASSISTANCE.md) e [informe](../TEST_REPORT.md).
