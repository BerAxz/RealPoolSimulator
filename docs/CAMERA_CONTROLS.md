# Primera persona · etapa 03

En escritorio abre **Jugar en primera persona**. Empiezas detrás de la blanca, mirando hacia el rack. Para el primer tiro pulsa **E**, mantén el botón izquierdo, mueve el ratón un poco hacia ti y después hacia delante hasta el contacto. Suelta antes de tocar la bola para cancelar. Al terminar el movimiento puedes volver a caminar y apuntar. Tras embocar la blanca, libera el ratón y reinicia la mesa. El cambio al laboratorio también reinicia el rack.

| Estado | Controles |
|---|---|
| Exploración | WASD camina en el plano, ratón gira, Ctrl izquierdo o Z bajan y Espacio sube la vista. Mantén Mayús para correr. En postura de tiro y alineación manual conserva el ajuste fino. |
| Puntería | E adopta la postura si miras hacia una blanca alcanzable. E vuelve a poner al jugador de pie. Ratón horizontal orienta, vertical y W/S cambian altura, A/D desplazan la cabeza. T alterna agarre normal y cerrado, solo visual. |
| Gestos | De pie, X abre la lista y 1 a 5 eligen. La cámara sale al pasillo mientras dura. Caminar o E lo cortan. |
| Contacto | Pulsa Q y mueve el ratón para elegir efecto en el disco. Q otra vez o un clic lo fijan. También vale mantener Q, o usar las flechas. La rueda inclina el taco en pasos de 0,5°. Si hay una banda o una bola detrás, el taco se eleva solo lo necesario y el indicador muestra el motivo. Recupera tu inclinación cuando el obstáculo deja de estorbar. |
| Preparación y golpe | Mantén el botón izquierdo. Ensaya atrás y adelante sin llegar a la esfera. El cruce hacia delante decide el tiro una vez. La duración del clic y la distancia retirada no fijan la potencia. |
| Inspección | Mantén Alt para girar la mirada y suelta para volver. C permite levantarse, observar y caminar sin disparar. C recupera la postura solo si hay alcance. O alterna la cenital si está habilitada. |
| Referencia | Desde exploración o puntería, V muestra el taco sobre la mesa. WASD traslada el centro, ratón orienta, rueda regula altura y L alterna la prolongación autorizada. Alt permite caminar y observar. V sale. Camina hasta la blanca y pulsa E. |
| Recuperación | Esc libera el ratón. Tras pérdida de foco, bloqueo o pestaña, pulsa Continuar y vuelve a armar. Un tiro que ya impactó sigue su curso. |

## Ajustes y calibración

Abre ajustes con el ratón libre. FOV vertical de 42 a 85°, altura ocular de 1,40 a 1,95 m, lateralidad, giro de 0,2 a 3×, inversión de ejes, transición corta y zona muerta de 0,2 a 1,8 mm. Cenital y prolongación son permisos locales independientes, inicialmente apagados. Las preferencias se guardan en el navegador cuando hay almacenamiento disponible. Recalibra al cambiar de ratón o de aceleración del sistema.

En el asistente haz un gesto suave, uno medio y uno fuerte, soltando entre ellos. Ninguno llega al worker. Para velocidades estimadas vᵢ, la ganancia se multiplica por la mediana de 0,5/v₁, 1,5/v₂ y 4/v₃, limitada finalmente a 0,1–4 mm virtuales por unidad. Son referencias de diseño. No se infieren centímetros físicos del ratón.

## Modelo de entrada

El adaptador solicita [Pointer Lock con movimiento sin ajustar](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestPointerLock). Ante NotSupportedError solicita captura convencional y lo indica en pantalla. Usa [eventos de captura](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API), botones y marcas temporales de mousemove en ms. La simulación mantiene 480 Hz. El dibujo muestrea la pose de presentación.

Desde s = −0,045 m integrar s' = clamp(s − k Δy, −0,35, 0) con signo invertible. Agrupar deltas con igual tiempo, ignorar tiempos anteriores y reiniciar la ventana al retroceder o tras una pausa superior a 60 ms. Para avance Δs que alcanza la esfera, interpolar t* = t₀ + Δt (−s₀/Δs). En los últimos 40 ms del avance calcular la mediana de las pendientes hasta t*, interpolando el extremo inicial. Exigir recorrido superior o igual a la zona muerta y velocidad mínima de 0,05 m/s. Saturar a 8 m/s. El impacto requiere blanca en reposo, alcance y barrido libre. Tras un contacto demasiado lento hay que volver atrás.

El cuerpo de radio 0,19 m se desplaza a 1,55 m/s al caminar o 2,85 m/s al correr, con subpasos de hasta 2 cm y deslizamiento por ejes. La mesa usa un contorno rectangular conservador. La postura admite distancia longitudinal de 0,32 a 1,46 m y lateral de hasta 0,37 m. Fuera de ese margen el puente mecánico llega a 1,85 m y 1,02 m. Inclinar la cabeza desplaza la vista hasta 0,49 m sin trasladar los pies. La interpolación exponencial usa el tiempo del fotograma con límite de 100 ms para evitar saltos tras pausas. Los ensayos y limitaciones están en [el informe](TEST_REPORT.md) y [las incidencias](KNOWN_ISSUES.md).

## Entrega 04 · controles de mesa

- Menú abre la selección entre práctica, tutorial y bola 8 local. Ajustes contiene preferencias del jugador, permisos de prolongación y cenital, gráficos y volumen.
- G cambia la guía en práctica en reposo. Q y la rueda cambian el contacto previsto y el real. El ratón mantiene el control del tiro. Durante la preparación se oculta la previsión.
- Esc cancela la preparación y abre la pausa al liberar la captura. Continuar recupera el control. En juego local los ticks pendientes se reanudan sin saltos. El ratón sigue capturado entre turnos. La blanca en mano sigue la mirada y un clic la deja. B vuelve a tomarla antes del tiro. Las decisiones se eligen con 1, 2 y 3. H oculta la ayuda.
- Para colocar, marca con un clic en el paño o escribe X e Y y confirma. En la vista general, cabecera corresponde a X negativo, pie a X positivo, norte a Y positivo y sur a Y negativo. El mapa de troneras usa esas referencias incluso si caminas al otro lado.

En línea, la prolongación y la cámara cenital quedan sujetas al acuerdo de sala. La exploración es local durante el turno rival. Esc libera el ratón sin detener la física. Ante pérdida de conexión se libera el gesto y al volver se usa el último estado del servidor.

En modalidad experimental la rueda regula elevación en pasos de 0,5° hasta 80°. Se mantienen las restricciones de contacto y espacio del taco. El límite ordinario es de 45°.

## Corrección 09

Tras golpear, la vista queda inmóvil 0,7 s aunque sigas empujando el ratón. La ganancia inicial es de 0,4 mm por unidad y se ajusta en Ajustes o con el calibrador. El indicador muestra «puente» cuando se usa el puente mecánico.

## Etapa 14

- En salas, V con L y la vista cenital con O están siempre disponibles, y la rueda inclina el taco hasta 80°.
- En práctica, M abre la mesa desde arriba. Arrastra una bola para moverla y toca su número en la bandeja para ponerla o quitarla. M o Esc vuelven al juego.
- El espectador empieza con la mesa desde arriba y raya arrastrando con el ratón. Caminar por la sala le da la vista en primera persona.
- La preparación del golpe continúa aunque el navegador no informe del botón en los movimientos. Soltar, Esc o perder el foco la cancelan.

## Etapa 16

- R en práctica repite el tiro y devuelve la vista a donde estaba al apuntar.
- Intro abre el chat en una sala sin soltar el ratón. Mientras se escribe, las teclas no mueven a la persona. Intro envía y Esc lo cierra.
- La vista desde arriba (O) y el taco como regla (V) están activos desde el principio en todos los modos. Fuera de las salas se pueden apagar en Ajustes.

En tiros largos, cuando aparezca «puente», la mano delantera sujeta el mango del extensor. Ensaya con el mismo movimiento de ratón que en un tiro corto. El taco se desliza sobre la horquilla. Al cambiar la dirección el apoyo puede girar o cambiar de sitio para esquivar una bola.

## Etapa 23

- Z baja la vista igual que Ctrl. En una pestaña normal Ctrl + W es del navegador y la cierra. La ayuda en pantalla muestra la tecla segura en cada caso.
- Al empezar a jugar se pide la pantalla completa y, si el navegador lo permite, el teclado. Entonces Ctrl + W se queda en el juego y Esc abre la pausa. Para salir de la pantalla completa se mantiene pulsado Esc. Se apaga en Ajustes, Controles.
- Esc abre la pausa con todas las opciones y los ajustes a la vista.

## Etapa 24 · teléfono

| Dedo | De pie | Al apuntar |
|---|---|---|
| Palanca | Caminar. A fondo, correr | No se muestra |
| Deslizar sobre la mesa | Mirar | Girar el taco. Despacio, más fino |
| Taco | No se muestra | Bajar para retirarlo, subir para golpear |
| Bola blanca | No se muestra | Tocar o arrastrar el punto de golpe |
| + y − | Altura del taco en modo regla | Inclinar el taco |
| Botones | Apuntar, Blanca, Repetir, Arriba, Chat, Gestos, Regla, Bolas y Línea, según el momento | Levantarse, Arriba, Línea y Chat |

- El golpe usa el mismo medidor que el ratón. Cuenta la velocidad del dedo al llegar a la bola. Levantar el dedo antes cancela.
- La pausa se abre con su botón o con el gesto de volver.
- En vertical el campo de visión se ensancha para que quepa la mesa.
- Ver [ADR 0025](adr/0025-phone.md).

## Etapa 27

| Acción | Teclado y ratón | Teléfono |
|---|---|---|
| Tiza | F. La barra Tiza muestra cuánta queda | Tocar la barra Tiza |
| Regla | V. El taco va en una mano, por la culata. El ratón lo gira y lo adelanta hasta donde llega el brazo. Con el clic mantenido, o con ← y →, gira sobre la punta. La rueda cambia la altura de la punta. Para medir más lejos, camina | Regla y deslizar |
| Pegar con el taco, si la partida lo permite | Clic de pie, frente a la otra persona | Pegar |

En salas la otra persona ve la regla donde la pones.
