# ADR 0007 · Autoridad central y salas efímeras

Aceptada para la entrega 06. NET-01–07, REG-05, GUI-02, FIS-13.

Una instancia Fastify serializa las decisiones de cada sala en el hilo principal. Un worker_threads temporal por golpe aceptado avanza PhysicsWorld sin depender del socket ni de los FPS. La sala recoge todos los eventos antes de adjudicar. Así se acota el número de simulaciones simultáneas a diez y se asume el coste de arranque de cada hilo.

El protocolo usa el número de revisión de la sala como secuencia y combina postura, canto y golpe en un solo comando. El segundo listo dispara el inicio. Las notificaciones de turno, aceptación y presencia viajan en estados completos. Se evita reconstruir una partida desde mensajes parciales al recuperar una conexión. Los snapshots completos a 24 Hz consumen ancho de banda adicional y simplifican la recuperación. La cámara y las guías son locales. La red no reestima la velocidad del taco.

Se adopta un único origen con sesión HttpOnly, invitación independiente y límites por IP y sesión. Sin afinidad distribuida ni persistencia, una caída del proceso pierde partidas. Para escalar habrá que asignar un único escritor por sala y resolver transferencia del diario y de sesiones. Ver [contrato](../NETWORK_PROTOCOL.md) y [despliegue](../DEPLOYMENT.md).
