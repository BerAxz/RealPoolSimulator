# Ayudas y alineación · alineación local y diseño de ayudas

| Política | Representación autorizada |
|---|---|
| OFF | Sin predicción automática |
| BASIC | Blanca hasta primer contacto o captura |
| EXTENDED | Añade salida inicial de blanca y primera objetivo |
| manualAxisExtensionEnabled | Solo en ALI, recta recortada derivada del eje elegido |
| overheadCameraEnabled | Permiso de vista artificial independiente |

En la entrega 03 la cenital y la prolongación empiezan desactivadas. V crea una referencia horizontal de 1,47 m con altura de 94 a 340 mm, por encima de bolas y bandas. El centro se limita al paño con margen de 1 cm. L proyecta la recta del eje sobre el paño cuando el permiso está activo. projectAxis intersecta los intervalos en ambos ejes, sin consultar bolas ni troneras. Salir del modo borra la recta.

Para futuras ayudas automáticas se propone OFF de inicio. En práctica aplicar G o ajustes solo en reposo sin gesto, preservando historial. Contra bot congelar al inicio sin variar dificultad. En sala invalidar confirmaciones al cambiar revisión y renegociar únicamente antes de otro rack.

GUI usa worker, copia inmutable, mismo motor y velocidad de referencia explícita. Etiquetar aproximación, ocultarla durante gesto, turno rival y movimiento. Descartar revisiones obsoletas y no modificar RNG, audio, reglas ni impulso. ALI permite orientar el taco incluso con GUI apagada. Sin collider activo sobre bolas, snap, bola fantasma o rebotes calculados. Respetar obstáculos y retirar la línea al salir. T-19–21 y T-25 verifican consenso, precisión inicial de 5 mm en casos no ambiguos, proyección y cancelación. Efectos avanzados solo tras validación P1.

## Entrega 04 · comportamiento local

G recorre OFF, BASIC y EXTENDED en práctica al estar en reposo sin preparación. En partida local se fija la política al iniciar el rack. El eje activable con L y el permiso de cenital siguen separados. Sin captura, fuera de puntería, al mirar libremente, en cenital, con la blanca en mano, durante el gesto, en movimiento y en las decisiones de turno se ocultan las guías.

La referencia es 2 m/s en partida. En práctica se admite de 0,1 a 8 m/s. La velocidad real se conoce al cruzar la superficie. La fricción, el giro y la transición a rodadura pueden cambiar antes de un choque si cambia esa velocidad. Las líneas aproximadas no prometen una embocada. Ninguna modifica el comando.

predict restaura un snapshot de reposo e integra a la frecuencia completa. Muestrea cada seis ticks y añade las coordenadas de contacto CCD, incluso si caen entre muestras. Horizonte inicial de dos segundos o hasta la primera interacción, captura o reposo. EXTENDED prolonga únicamente tras contacto bola-bola, hasta 420 ms redondeados al tick superior para cada participante o hasta su interacción siguiente. El blanco representa la blanca y el ámbar la primera objetivo. La escena local usa 480 Hz.

El límite de despacho es una consulta cada 60 ms si hay cambios y el worker está libre. No se recalcula una pose fija. Una respuesta obsoleta termina sin dibujarse. Ver tests/unit/guides.test.ts, tests/e2e/game.spec.ts y benchmarks/guides.mjs. Permanecen pendientes contraste configurable y GUI-09.

## Entrega 05 · rival

En un rack contra el bot se conserva el mismo nivel de ayuda humano hasta terminar la partida. Las guías y el eje de referencia no están disponibles durante la observación del rival. La búsqueda de J2 no recibe el nivel de asistencia del jugador. El bot usa un worker separado de las guías y del mundo activo.

En sala, J1 edita la configuración y cada modificación invalida la aceptación anterior. Al iniciar se aplica la revisión compartida también a la política de cámara del jugador. El espectador carece de guía de tiro y de alineación manual. El cliente oficial calcula la guía del jugador activo en una copia local. El servidor solo recibe el comando final. Ver [protocolo](NETWORK_PROTOCOL.md).

Con física experimental la copia simula el mismo perfil y añade altura a los puntos de guía. Un contacto con el paño al despegar no consume el primer contacto objetivo. El error por velocidad desconocida afecta también dónde aterriza la blanca.

Desde la etapa 14, en salas solo se acuerda la línea de puntería. La prolongación del taco y la cenital están siempre autorizadas. Ver [ADR 0015](adr/0015-modes-spectators.md).

Desde la etapa 27 la regla (V) se limita al alcance del brazo en lugar de a todo el paño. Sigue sin consultar bolas ni troneras. Ver CAM-08 y [ADR 0028](adr/0028-chalk-traces-city.md).

Desde la etapa 29 las líneas de ayuda y la prolongación de la regla se dibujan a la altura del centro de las bolas, grises y translúcidas, en lugar de sobre el paño. BASIC y EXTENDED muestran además la blanca en el punto de contacto. La regla no lo hace: sigue sin consultar troneras ni sugerir contactos, y solo mira las bolas para no atravesarlas. Ver [ADR 0030](adr/0030-one-hand-ruler-ghost-lines.md).
