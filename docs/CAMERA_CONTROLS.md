# Cámara y gesto · propuesta pendiente

Separar CameraPose, PlayerPose, AimPose, ManualReferencePose y CueStrokeState de la máquina de partida REG-05. WASD recorre perímetro, mouse relativo orienta, E adopta postura alcanzable, Q ajusta contacto y rueda elevación. A/D ajustan postura. V entra en ALI con rueda para altura. C inspecciona y Alt desacopla mirada. Ctrl/Espacio regulan altura. Teclas remapeables según SRS §2.1.

En AIMING mantener botón izquierdo arma el gesto. Acumular muestras monotónicas con Pointer Lock y avisar si no hay movimiento sin ajustar. Ganancia por dispositivo, ventana inicial de 30–50 ms y retirada máxima propuesta de 0.35 m. Interpolar cruce hacia delante desde atrás, comprobar geometría y velocidad positiva y emitir una sola vez. Soltar antes, Esc, desenfoque o pérdida de puntero cancelan sin impulso. Exigir acción para reanudar. Bloquear orientación y cambios de modo durante gesto.

INSPECTING y MANUAL_ALIGNMENT impiden impactos. Volver explícitamente a postura válida caminando. La espera permite observar. FOV, altura, lateralidad y reducción de movimiento solo cambian percepción y alcance. T-08/09/14/21/22 deben comprobar cancelación, navegación, colisiones y comando invariable al cambiar cámara.
