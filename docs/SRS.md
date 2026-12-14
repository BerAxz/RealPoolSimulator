# Real Pool Simulator

## Especificación de requisitos de software (SRS)

**Versión:** 1.1 — 14 de diciembre de 2026  
**Estado:** requisitos ampliados para implementación y validación

**Historial 1.1:** incorpora configuración de asistencia por partida, alineación manual con el taco, cámara de inspección realista, predicción física de guías y presupuestos de rendimiento web. Mantiene los requisitos anteriores salvo los cambios explícitos de política de ayudas y cámara.  
**Plataforma:** web de escritorio, teclado y mouse  
**Referencia de estructura:** ISO/IEC/IEEE 29148 (sin afirmar certificación ni conformidad auditada)  
**Destinatario:** agente de desarrollo Astra 6.3

## 1. Introducción

### 1.1 Propósito

Desarrollar un simulador tridimensional de pool cuyo objetivo principal sea reproducir la técnica, percepción espacial y comportamiento físico de una partida real. El usuario camina alrededor de la mesa, adopta una postura de tiro, alinea el taco, realiza movimientos de preparación y golpea la blanca desplazando físicamente el mouse hacia adelante. La potencia no se selecciona con una barra ni se genera al soltar un botón. El producto debe admitir práctica libre, partidas contra un bot y duelos privados a través de Internet.

### 1.2 Alcance y prioridades

- P0: obligatorio para la primera versión jugable; P1: obligatorio para completar la versión de simulación; P2: extensión futura.
- P0: bola 8, mesa de 9 pies, física de contacto y rodadura, efectos básicos, primera persona, práctica, bot, salas privadas, reglas y reconexión, guías configurables, alineación manual, cámara de inspección y perfiles de calidad gráfica.
- P1: calibración experimental, squirt, swerve, throw detallado, saltos y massé, respuesta avanzada de bandas y troneras, refinamiento de postura, audio y renderizado.
- P2: bola 9/10, más mesas, torneos, espectadores, cuentas persistentes y móvil. No se incluyen apuestas, monetización ni matchmaking público en v1.
- No se promete identidad perfecta con una mesa real: materiales, humedad, desgaste, taco, tiza y técnica varían. La fidelidad será cuantificada frente a un perfil de referencia y datos experimentales. El mouse mide desplazamiento/tiempo, no fuerza ni presión.

### 1.3 Actores

Jugador invitado, anfitrión, oponente remoto, bot local/servidor y administrador técnico (operación, no intervención en partidas).

### 1.4 Definiciones

Blanca: bola golpeada por el taco. Lisa/rayada: grupos 1–7 y 9–15. Draw: retroceso; follow: avance; stun: golpe sin rodadura longitudinal en el momento de la colisión; english: giro lateral. Throw: desviación de la bola objetivo por fricción; squirt: desviación inicial de la blanca al golpear descentrado; swerve: curvatura posterior. CCD: detección continua de colisiones. SI: Sistema Internacional. Tick: paso de simulación.

## 2. Experiencia de usuario y controles

| ID    | Prioridad | Requisito                                                                                                                                                                                                                                             | Criterio de aceptación                                                                                                                                |
| ----- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-01 | P0        | Menú con jugar con amigo, jugar contra bot, práctica y ajustes.                                                                                                                                                                                       | Cada opción inicia su flujo sin recargar innecesariamente.                                                                                            |
| RF-02 | P0        | Cámara en primera persona y locomoción WASD libre alrededor de los cuatro lados de la mesa.                                                                                                                                                           | Se puede recorrer toda la mesa sin atravesar mobiliario ni quedar atrapado.                                                                           |
| RF-03 | P0        | Mouse controla orientación horizontal y vertical en exploración; sensibilidad y eje Y configurables.                                                                                                                                                  | El giro continúa aunque el cursor virtual llegue al borde.                                                                                            |
| RF-04 | P0        | E alterna postura de tiro cuando existe posición alcanzable; la cámara desciende hacia la línea del taco.                                                                                                                                             | La postura refleja la ubicación del jugador; no teletransporta al lado opuesto ni selecciona automáticamente un tiro.                                 |
| RF-05 | P0        | En postura, mouse ajusta puntería mientras no se sujeta el botón de preparación. A/D o teclas configurables ajustan lateralmente la postura.                                                                                                          | Se puede alinear de forma fina sin mover bolas ni variar potencia.                                                                                    |
| RF-06 | P0        | Mantener botón izquierdo activa el control longitudinal del taco. Retroceder mouse aleja taco; avanzar lo acerca.                                                                                                                                     | El taco sigue desplazamientos en ambos sentidos y permite varios ensayos sin tocar la bola.                                                           |
| RF-07 | P0        | Golpe automático al cruzar el punto de contacto hacia adelante con velocidad positiva suficiente.                                                                                                                                                     | Un avance lento genera un tiro suave; uno rápido genera un tiro más potente; soltar botón sin impacto jamás dispara.                                  |
| RF-08 | P0        | Q activa ajuste de punto de impacto sobre la blanca; selección bidimensional mediante mouse; rueda ajusta elevación dentro del rango permitido.                                                                                                       | El punto de impacto afecta la rotación y trayectoria física, y no un multiplicador arcade.                                                            |
| RF-09 | P0        | Esc o pérdida de foco cancela preparación y libera puntero; recuperar foco exige acción explícita.                                                                                                                                                    | Nunca se produce un golpe por soltar mouse, cambiar pestaña o recuperar foco.                                                                         |
| RF-10 | P0        | Colocación de bola en mano con cursor/proyección sobre paño y confirmación explícita.                                                                                                                                                                 | No se coloca superpuesta, fuera de región autorizada ni dentro de tronera.                                                                            |
| RF-11 | P0        | HUD discreto: turno, grupo, bolas restantes, tronera cantada, faltas y estado de red.                                                                                                                                                                 | Información legible sin cubrir línea de tiro.                                                                                                         |
| RF-12 | P0        | Seleccionar asistencia automática (ninguna, básica o extendida) y permiso de prolongación manual del taco al configurar partida; en práctica cambiar durante reposo. Cámara cenital artificial opcional solo en práctica o cuando se acuerde en sala. | Sin asistencia no hay predicción automática, bola fantasma ni autoaim. Las cámaras naturales y el taco como referencia física permanecen disponibles. |
| RF-13 | P0/P1     | P0: postura zurda/diestra, altura ocular, FOV y reducción de movimiento; P1: puente mecánico.                                                                                                                                                         | Ajustes modifican percepción y alcance, no física de bolas.                                                                                           |
| RF-14 | P0        | Tutorial interactivo: caminar, apuntar, ensayar, golpear, aplicar efecto y colocar blanca.                                                                                                                                                            | Se puede terminar sin usar instrucciones externas.                                                                                                    |

### 2.1 Distribución de controles propuesta

| Control                   | Exploración                                        | Apuntado/preparación                                                        |
| ------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------- |
| W/A/S/D                   | Caminar                                            | A/D ajuste lateral; W/S ajuste de postura antes de preparar                 |
| Mouse                     | Mirar                                              | Apuntar; con botón izquierdo sujeto, movimiento longitudinal del taco       |
| E                         | Adoptar postura                                    | Volver a explorar (si no hay golpe en curso)                                |
| Botón izquierdo sostenido | —                                                  | Preparar; contacto físico virtual dispara, no la liberación                 |
| Q                         | —                                                  | Ajustar desplazamiento de punta horizontal/vertical                         |
| Rueda                     | —                                                  | Ajustar elevación del taco (si es geométricamente válida)                   |
| C                         | Cámara de inspección / volver                      | Inspeccionar sin modificar alineación; cenital artificial solo si permitida |
| V                         | Alineación manual con el taco                      | Entrar tras cancelar preparación; salir sin tiro                            |
| Alt sostenido             | Mirada libre                                       | Mirada libre desacoplada de puntería; prohibida durante gesto activo        |
| Ctrl / Espacio            | Bajar / elevar postura dentro de límites           | Ajuste de altura antes de preparar                                          |
| G                         | Cambiar guía automática solo en práctica en reposo | Cambiar guía solo en práctica y sin gesto activo                            |
| Esc                       | Menú / liberar puntero                             | Cancelar preparación / liberar puntero                                      |

La asignación es provisional y remapeable. Durante ALI, la rueda o teclas configuradas ajustan altura del taco de referencia; fuera de ALI conservan su función habitual. La tecla G no cambia la política de partida competitiva o contra bot. Durante el golpe se bloquean los cambios bruscos de orientación y punto de impacto; un movimiento lateral accidental no debe alterar significativamente la dirección ya alineada. El jugador que espera puede caminar y mirar sin tocar la mesa ni interrumpir al rival. El avatar remoto es visual, no transmite impulsos a bolas.

### 2.2 Estados de interacción

`EXPLORING → AIMING → STROKE_READY → STROKING → IMPACT → BALLS_MOVING → AIMING/EXPLORING`.
`BALL_IN_HAND`, `PAUSED`, `WAITING_TURN`, `MATCH_ENDED`, `INSPECTING` y `MANUAL_ALIGNMENT` son estados adicionales. Los dos últimos son estados de interacción, no de partida; nunca aceptan un impacto. El modo de inspección conserva la orientación de tiro previa y exige volver explícitamente a AIMING antes de armar el taco. Separar estados de interfaz de estados autoritativos de partida. No permitir cambio de turno hasta que el tiro termine; se permite observar durante el movimiento. Cancelación de preparación vuelve a AIMING sin impulso.

### 2.3 Especificación de la mecánica de golpe

**RF-15 (P0):** utilizar Pointer Lock API, eventos de desplazamiento relativo y timestamps monotónicos. Intentar `unadjustedMovement` cuando esté disponible, informar fallback a input ajustado. No asumir que `movementY` equivale a centímetros físicos; la calibración es por usuario/dispositivo. Acumular muestras de input independientemente del FPS.

**RF-16 (P0):** el desplazamiento virtual axial `s` se mide en metros; `s=0` es el contacto, valores negativos son retirada. Para cada muestra, `s_new = clamp(s_old + k * deltaY, -L, s_follow)`; signo configurable. `k` es ganancia en metros por unidad de input. Estimar velocidad axial en una ventana temporal corta (inicialmente 30–50 ms), con muestras temporales y filtro robusto. Usar reloj monotónico; no dividir por intervalos cero. El cruce del contacto se calcula por interpolación entre muestras. El estimador no depende del bucle de render.

**RF-17 (P0):** el tiro solo se produce cuando el taco armado cruza `s=0` desde atrás en dirección positiva y la punta intersecta la esfera según su geometría. El sistema toma velocidad previa al contacto y genera un único comando. Definir zona muerta antirruido configurable sin impedir tiros suaves; límites iniciales de retirada 0.35 m y velocidad de taco 0.05–8 m/s como parámetros de diseño a calibrar, no medidas reglamentarias. La liberación del botón cancela si no hay impacto. Tras el impacto puede verse el acompañamiento visual, sin generar segundo impulso. El servidor rechaza duplicados.

**RF-18 (P0):** integrar velocidad de la punta, masa efectiva del taco, restitución y punto de contacto en un modelo de impacto; no asignar directamente una velocidad arbitraria basada en distancia retirada. Como referencia de prueba central ideal simplificada, `v_ball = (1+e) * m_eff/(m_eff+m_ball) * v_cue`; el modelo completo debe incluir geometría, giro y pérdidas. No interpretar este modelo unidimensional como válido para impactos oblicuos. Un golpe lento desde lejos no debe ser más fuerte que uno rápido desde cerca.

**RF-19 (P0/P1):** calcular contacto real a partir del eje del taco, radio de la punta y superficie de la blanca, evitando que atraviese otras bolas, paño o bandas. Ajustar elevación o exigir reposicionamiento cuando haya obstáculos. En P0 se restringe contacto descentrado a un radio seguro documentado y se evita salto no modelado; en P1 se simula miscue, tiza, elevación, jump y massé con modelos validados. Ningún efecto se genera mediante teletransporte, trayectoria dibujada o animación prefijada.

**RF-20 (P0):** asistente de calibración con tiros suaves, medios y fuertes; ajustar ganancia y sensibilidad sin cambiar masa, fricción ni restitución del mundo. Mantener límites físicos iguales en multijugador. Registrar trazas de input sintéticas reproducibles para tests. Sin barras de potencia obligatorias; indicador de velocidad opcional en práctica.

### 2.4 Asistencia automática de puntería y configuración de partida

| ID     | Prioridad | Requisito                                                                                                                                                                                                                                                                                         | Criterio de aceptación                                                                                                                                     |
| ------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GUI-01 | P0        | Antes de iniciar partida privada o contra bot mostrar selector de guía: `OFF`, `BASIC`, `EXTENDED`; valor inicial propuesto `OFF`. Configuración separada `manualAxisExtensionEnabled` para prolongar el eje del taco durante alineación manual.                                                  | El jugador comprende ambas ayudas; se puede activar una sin la otra.                                                                                       |
| GUI-02 | P0        | En sala privada, configuración común visible y aceptada por ambos. Cambiarla antes de iniciar invalida confirmaciones previas; queda congelada al iniciar rack. En revancha puede renegociarse.                                                                                                   | No se inicia con ajustes discrepantes ni se cambia asistencia durante el rack por comandos de cliente.                                                     |
| GUI-03 | P0        | En entrenamiento el jugador puede alternar niveles y prolongación manual desde HUD/ajustes, sin reiniciar ni recolocar bolas; aplicar únicamente con bolas en reposo y sin gesto de golpe activo.                                                                                                 | Estado físico, historial y disposición permanecen iguales; al volver a OFF desaparecen todas las predicciones.                                             |
| GUI-04 | P0        | BASIC muestra trayectoria inicial estimada de la blanca hasta primer contacto con bola, banda o límite de captura, con marcador opcional de contacto. EXTENDED añade segmentos iniciales de blanca y primera bola objetivo después de colisión.                                                   | Las líneas terminan donde corresponde y no atraviesan obstáculos; no mostrar embocada garantizada ni cadenas ilimitadas.                                   |
| GUI-05 | P0        | Generar previsión a partir de una copia inmutable del estado y el mismo motor físico, con azimut, elevación y offset de punta actuales y velocidad de referencia configurable en práctica (predeterminada y explícita en partida).                                                                | Dado el mismo comando de referencia, las líneas coinciden con el resultado simulado dentro de tolerancia; no mutan mundo, turnos, audio ni RNG de partida. |
| GUI-06 | P0        | Dado que la velocidad real solo se conoce al impacto, etiquetar predicción como aproximada. Durante el gesto activo congelar última previsión válida u ocultarla (opción de diseño inicial: ocultar); no cambiar la orientación del taco ni la fuerza para ajustarse a ella.                      | Dos gestos distintos pueden producir resultados distintos; asistencia jamás cambia el comando físico ni ejecuta un tiro.                                   |
| GUI-07 | P0        | Calcular guías en worker con cancelación por revisión de estado; actualizar a 10–20 Hz como objetivo inicial, interpolar solo la presentación si procede, descartar respuestas obsoletas. Limitar tiempo/horizonte de simulación; degradar frecuencia o longitud antes que bloquear física/input. | Movimiento fluido del taco, sin guías rezagadas tras cambio de estado; si falta una predicción válida no inventar una línea.                               |
| GUI-08 | P0        | Dibujar líneas discretas sobre el paño, con oclusión y contraste, sin confundir con objetos físicos. Ocultar predicciones durante movimiento de bolas, turno rival y en OFF; permitir ajustes visuales de contraste sin extender información permitida.                                           | No se muestran predicciones del rival; las líneas no tienen colisiones ni afectan la partida.                                                              |
| GUI-09 | P1        | En práctica, permitir visualización adicional de bandas, recorridos curvos y efectos avanzados cuando el motor ya los modele y valide; distinguir visualmente previsión de referencia y trayectoria real registrada.                                                                              | La práctica avanzada usa el mismo perfil y ecuaciones; no se simulan artificialmente efectos aún no soportados.                                            |

En partida contra bot la ayuda visual es para el humano y queda fija hasta terminar el rack. La dificultad del bot sigue siendo independiente. En sala privada los permisos se aplican por igual en los clientes oficiales; el servidor no puede garantizar que un cliente modificado no calcule sus propias guías. Sin asistencia automática y sin prolongación virtual se obtiene el modo de simulación más estricto.

### 2.5 Alineación manual realista con el taco (técnica de referencia bola–tronera)

Interpretación de la técnica solicitada: usar el taco como regla visual orientada por el propio jugador para inspeccionar la recta desde una bola objetivo hacia la tronera y estimar la dirección del contacto de la blanca. No equivale a un cálculo automático de bola fantasma. El taco visible y la prolongación gráfica opcional son dos componentes distintos.

| ID     | Prioridad | Requisito                                                                                                                                                                                                                                                                       | Criterio de aceptación                                                                                                                         |
| ------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| ALI-01 | P0        | Desde exploración o apuntado sin gesto activo, permitir entrar con V en modo de alineación manual. El jugador camina hasta el lugar deseado y puede posicionar y orientar el taco visualmente sobre el paño sin tocar las bolas.                                                | Puede inspeccionar distintos objetivos y troneras desde los cuatro lados; no se ejecuta ni compromete ningún tiro.                             |
| ALI-02 | P0        | Control manual del azimut, posición lateral/longitudinal y altura del taco de referencia dentro de restricciones geométricas. Mouse orienta; WASD reposiciona; controles de altura y ajuste fino remapeables.                                                                   | La alineación responde solo a entradas del usuario; sin snap a centros, troneras o ángulos óptimos.                                            |
| ALI-03 | P0        | Renderizar el taco 3D y su eje real. Si se permite prolongación, mostrar una recta de referencia derivada exclusivamente de pose elegida por el jugador, proyectada sobre el paño y recortada por sus límites. No calcular trayectorias, rebotes ni puntos de contacto ideales. | Rotar o trasladar el taco desplaza la recta de forma coherente; desactivar permiso elimina recta pero conserva taco.                           |
| ALI-04 | P0        | No seleccionar automáticamente bola objetivo o tronera; no generar bola fantasma ni corregir orientación. Cualquier marcador automático de contacto pertenece exclusivamente a GUI-04 y no a este modo.                                                                         | El jugador puede elegir una línea incorrecta y el juego no la corrige.                                                                         |
| ALI-05 | P0        | El taco de inspección no es un collider activo sobre bolas; respetar límites de mesa y obstáculos, mostrar pose inválida o limitarla sin teletransportar bolas. Volver a exploración/tiro mediante V o Esc; regresar a blanca físicamente caminando.                            | Entrar, salir o alinear nunca altera posiciones, velocidad, turno, reglas ni comando de tiro. No quedan líneas persistentes en OFF tras salir. |
| ALI-06 | P0        | Permitir técnica manual sin guía automática. En salas estrictas se permite el taco visible, pero no su prolongación virtual si fue desactivada. Durante turno rival y movimiento de bolas, limitar a cámara de observación sin mostrar referencias que distraigan al rival.     | Ambos jugadores respetan la política de sala; nunca se crea un tiro desde MANUAL_ALIGNMENT.                                                    |

Flujo: caminar hacia bola objetivo → activar V → orientar el eje manualmente hacia tronera → inspeccionar desde diferentes alturas/ángulos → salir → caminar hasta blanca → adoptar postura → ajustar puntería y efecto → realizar movimiento de taco. El modo enseña a juzgar ángulos; no resuelve automáticamente el tiro. Se prohíbe autoaim también cuando las guías están activas.

### 2.6 Cámara, postura e inspección de mesa

| ID     | Prioridad | Requisito                                                                                                                                                                                                                                                                   | Criterio de aceptación                                                                                                               |
| ------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| CAM-01 | P0        | Cámara de primera persona con yaw libre, pitch limitado físicamente, FOV y sensibilidad regulables, desplazamiento por todo el perímetro. Mirar hacia abajo desde posición de pie y agacharse con transición continua.                                                      | Se puede observar cada bola, banda y tronera desde diferentes perspectivas sin clipping ni atravesar mesa.                           |
| CAM-02 | P0        | En postura de tiro, vista a altura baja cercana al eje del taco, con ajustes de altura ocular y posición lateral según alcance, postura diestra/zurda y geometría. No modificar dirección de disparo al cambiar únicamente punto de vista.                                  | El usuario puede mirar desde arriba o alinearse detrás del taco; la dirección y efecto permanecen si solo cambia cámara.             |
| CAM-03 | P0        | Modo de inspección desacoplado de puntería: Alt para mirar libremente, C para entrar/salir de vista de inspección natural. Puede caminar, observar ángulos, troneras, obstáculos y distancias; conserva último tiro como referencia de estado, no teletransporta al volver. | Rotar cámara 90° o cambiar altura no altera azimut, offset ni velocidad del comando; recuperar postura requiere posición alcanzable. |
| CAM-04 | P0        | Vista cenital artificial opcional en práctica y salas/bot que la permitan; separada de mirar hacia abajo naturalmente. En modo estricto no hay cámara flotante imposible ni zoom óptico artificial obligatorio.                                                             | La política de partida bloquea cenital cuando corresponde; caminar y mirar siguen permitidos.                                        |
| CAM-05 | P0        | Durante preparación longitudinal, bloquear cambios de orientación del taco y cámara que confundan el gesto. Solicitar cancelar antes de inspeccionar o cambiar modo; después de impacto se puede seguir visualmente el tiro y caminar sin intervenir.                       | No se dispara por cambiar de cámara ni por recuperar Pointer Lock; no hay pérdida de input por transición.                           |
| CAM-06 | P0        | Colisiones de personaje/cámara con mesa y mobiliario, altura y distancia mínima a superficies; ajustes de FOV, reducción de movimiento y transiciones sin mareo.                                                                                                            | Recorrido repetible sin penetraciones visibles, saltos de cámara ni ocultación artificial de bolas cercanas.                         |
| CAM-07 | P1        | Cámara de repetición libre, baja y cenital, controles de pausa/velocidad de reproducción sin modificar simulación registrada; disponible en práctica y después del rack según política.                                                                                     | Permite revisar tiro desde distintos ángulos conservando eventos originales.                                                         |

Separar `CameraPose`, `PlayerPose`, `AimPose`, `ManualReferencePose` y `CueStrokeState`. La cámara no es fuente de autoridad física ni permite golpear desde una postura inválida. El control de guía y la cámara nunca alteran coeficientes, masas, impulso, reglas o resultados.

## 3. Motor físico especializado

### 3.1 Perfil de equipo de referencia

Dimensiones nominales de una mesa de 9 pies y equipo de pool, con referencias [1] y [3]. Las dimensiones de juego se miden entre narices de bandas; no confundir con tamaño exterior de la mesa.

| Parámetro                           | Perfil inicial                                               |
| ----------------------------------- | ------------------------------------------------------------ |
| Superficie útil                     | 2.540 × 1.270 m                                              |
| Altura del paño                     | 0.762 m (valor elegido dentro de rango WPA 0.74295–0.7874 m) |
| Diámetro / radio de bola            | 0.05715 m / 0.028575 m                                       |
| Masa por bola                       | 0.1701 kg nominal; configurable                              |
| Momento de inercia esfera homogénea | I = 2/5 mR²                                                  |
| Número de bolas                     | 16 (blanca + 1–15)                                           |
| Altura de nariz de banda            | 0.635 D ≈ 0.03629 m sobre paño                               |
| Boca de tronera de esquina          | 0.1143–0.1175 m; perfil 0.115 m                              |
| Boca de tronera lateral             | 0.127–0.130175 m; perfil 0.128 m                             |
| Gravedad                            | 9.81 m/s²                                                    |
| Fricción bola-paño al deslizar      | 0.20 inicial; intervalo orientativo 0.15–0.40                |
| Resistencia efectiva de rodadura    | 0.010 inicial; intervalo 0.005–0.015                         |
| Restitución bola-bola               | 0.95 inicial; intervalo 0.92–0.98                            |
| Fricción bola-bola                  | 0.05 inicial; intervalo 0.03–0.08                            |
| Restitución banda                   | 0.75 inicial; intervalo 0.60–0.90                            |
| Restitución vertical bola-paño      | 0.60 inicial; intervalo 0.50–0.70                            |
| Desaceleración de giro axial        | 10 rad/s² inicial; intervalo 5–15                            |
| Fricción punta-bola                 | 0.60 inicial, dependiente de tiza y material                 |
| Restitución punta de cuero-bola     | 0.73 inicial; intervalo 0.71–0.75                            |

Los coeficientes son aproximaciones de referencia, no constantes universales ni coeficientes que deban aplicarse dos veces en modelos avanzados. Los parámetros deben estar versionados y respaldados por mediciones. Definir además profundidad de repisa, facings, ángulos de entrada, radios de mandíbula, caída y materiales de tronera a partir de un perfil geométrico explícito; no inferirlos de las bocas solamente.

### 3.2 Estado y ecuaciones

Sistema de coordenadas de física: X longitudinal, Y transversal, Z arriba, paño a Z=0; renderer aplica transformación explícita a su convención. Cada bola tiene ID, posición p, velocidad v, orientación quaternion q, velocidad angular ω, masa, radio y estado (`REST`, `SLIDING`, `ROLLING`, `SPINNING`, `AIRBORNE`, `POCKETED`, `OFF_TABLE`). Usar float64 internamente; SI y radianes en contratos. No derivar rotación visual a partir de distancia únicamente: integrar ω para orientar textura/número.

Para el contacto con el paño, `r_c = (0,0,-R)` y `u = v + ω × r_c`. Si la componente tangencial de u no es nula, aplicar fuerza de fricción de Coulomb opuesta a u: `F_t = -μ_s N * normalize(u_t)`, `a = F_t/m`, `τ = r_c × F_t`, `α = τ/I`. En transición a rodadura sin deslizamiento, resolver u_t=0 sin cambiar energía artificialmente. En rodadura, usar modelo de resistencia calibrado; no sumar desaceleración lineal y angular redundantes. Giro axial decae de forma independiente y acoplada donde corresponda. Para impulso J en contacto r: `Δv = J/m`, `Δω = (r × J)/I`.

### 3.3 Requisitos de física

| ID     | Prioridad | Requisito y aceptación                                                                                                                                                                                                           |
| ------ | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FIS-01 | P0        | Simulación independiente del render, con paso fijo inicial 1/480 s + CCD/tiempo de impacto o solver por eventos validado. A 30, 60 y 144 FPS el mismo comando produce el mismo resultado autoritativo.                           |
| FIS-02 | P0        | Colisión esfera-esfera con restitución normal, impulso tangencial limitado por fricción y rotación. Resolver cadenas/contactos múltiples de rack evitando ordenar por azar o crear energía.                                      |
| FIS-03 | P0        | Modelar fricción y transiciones deslizamiento–rodadura–reposo. Una bola sin impulso no se mueve; una bola lanzada se detiene de forma gradual.                                                                                   |
| FIS-04 | P0        | Draw, follow, stun y giro lateral surgen del impulso descentrado y contacto con paño/banda. No se codifican curvas de trayectoria como efecto visual.                                                                            |
| FIS-05 | P0/P1     | Bandas con geometría real, restitución, fricción y contacto fuera del centro. P0 reproduce rebote y spin; P1 valida modelo Mathavan/Stronge o equivalente para efectos a distintas velocidades y elevación.                      |
| FIS-06 | P0        | Troneras con hueco real, mandíbulas y repisa, no simple círculo de absorción. Bola puede tocar borde, rebotar, recorrer repisa o caer por gravedad. Registrar embocada solo tras cruzar región de captura irreversible definida. |
| FIS-07 | P0        | Rack triangular de 15 bolas sin superposición y con contactos casi exactos. El saque transmite impulso por el rack sin túneles ni dispersión aleatoria artificial.                                                               |
| FIS-08 | P1        | Impacto descentrado incorpora squirt y throw; swerve emerge de contacto/elevación; comparar resultados con datos de referencia.                                                                                                  |
| FIS-09 | P1        | Movimiento 3D, gravedad, rebote vertical, saltos, bolas fuera de mesa y massé. Aplicar reglas respectivas. La fase P0 debe documentar y bloquear golpes que requieran física no implementada, no aparentar soportarlos.          |
| FIS-10 | P0        | Detectar reposo con umbrales iniciales de 0.001 m/s, 0.05 rad/s y estabilidad durante 250 ms; no congelar movimiento perceptible. Tolerancias revisables con datos.                                                              |
| FIS-11 | P0        | Detectar y corregir error numérico sin teletransportes visibles, energía espuria ni valores NaN/Inf. Limitar iteraciones y subdividir intervalos ante contactos complejos.                                                       |
| FIS-12 | P0        | Exportar secuencia de eventos de contacto, embocada, fuera de mesa y reposo con tick, ID y magnitudes para reglas, audio y replays.                                                                                              |
| FIS-13 | P0        | Una única implementación física compartida entre práctica, bot, servidor y reproducción. Render no puede modificar estados físicos.                                                                                              |
| FIS-14 | P1        | Perfil calibrado, datasets versionados y reporte con errores de trayectoria, velocidad, giro, rebote y captura. No etiquetar 'realismo validado' si faltan datos.                                                                |

### 3.4 Estrategia numérica

Comenzar con motor de esferas especializado, no delegar todo a un rigid body genérico con damping. Usar CCD de bolas, segmentos, curvas y planos; predecir y resolver primer contacto dentro del intervalo; agrupar contactos simultáneos con tolerancias consistentes y resolver iterativamente. Modelar fricción con límites de impulso. Limitar penetración y verificar energía cinética lineal/rotacional. La simulación corre a tiempo real sin ralentizar visualmente el golpe; snapshots se interpolan solo en render. Documentar orden estable de eventos, tolerancias, presupuesto CPU y tradeoffs. El servidor es la verdad incluso si distintos runtimes no dan resultados bit a bit idénticos. Rapier u otro motor auxiliar puede usarse para colisiones de personaje, no como sustituto no validado del motor de billar.

### 3.5 Calibración

1. Seleccionar una mesa física de referencia, medir dimensiones, bola, temperatura/condiciones si disponibles y documentar el equipo.
2. Capturar video cenital calibrado, preferiblemente alta velocidad; medir posición, velocidad, rotación con marcas y tiempos.
3. Ajustar parámetros contra subset de entrenamiento (rodadura recta, deslizamiento, rebotes normales y oblicuos, choques centrales y excéntricos, troneras y saques).
4. Validar contra tiros separados no usados en el ajuste. Reportar error, incertidumbre de medición y condiciones.
5. Comparar también con modelos de Pooltool y bibliografía [3–5]. Las comparaciones con otro simulador no reemplazan evidencia real.

## 4. Reglas de juego y máquina de partida

**REG-01 (P0).** Implementar bola 8 conforme a edición WPA identificada y congelada en documentación [2]. El motor de reglas será puro y separado de física; recibe eventos de un tiro, estado inicial, grupo, tronera cantada y adjudica faltas/turno/resultado. No incorporar reglas de 8 Ball Pool por defecto.

**REG-02 (P0).** Preparar rack: 8 al centro, una lisa y una rayada en esquinas posteriores, resto aleatorio mediante semilla y disposición válida, blanca en región de saque reglamentaria. Implementar saque válido, opciones posteriores a saque ilegal, embocar 8 en saque y faltas de saque conforme al reglamento elegido; no tratar automáticamente la 8 en saque como victoria.

**REG-03 (P0).** Mantener mesa abierta y asignar grupos cuando corresponda mediante tiro legal cantado después del saque. Implementar contacto inicial con bola legal, requisitos de embocada o banda después de contacto, scratch, bolas fuera de mesa, ausencia de contacto y tiro incorrecto. Implementar canto de bola/tronera para tiros no obvios y opción de seguridad. Una falta prevalece sobre continuación del turno.

**REG-04 (P0).** Bola en mano para faltas según situación y región de colocación reglamentaria. Ganar únicamente al embocar legalmente la 8 en tronera designada tras completar grupo. Implementar condiciones de pérdida, empate/reinicio por estancamiento y casos especiales de saque. Las excepciones específicas se verifican con tabla de decisiones WPA antes de liberar v1. Las faltas físicas imposibles por restricciones de interfaz (p. ej., doble golpe si interfaz lo impide) se documentan explícitamente y no se anuncian como simuladas.

**REG-05 (P0).** Máquina autoritativa: `LOBBY → RACKING → BREAK/AIMING → SIMULATING → ADJUDICATING → AIMING/BALL_IN_HAND/ENDED`; `SUSPENDED` para reconexión entre tiros y `ABANDONED` según timeout. La pérdida de conexión durante un tiro no revierte ni pausa el resultado autoritativo de ese tiro. No iniciar el siguiente hasta adjudicar.

**REG-06 (P0).** Mostrar motivo exacto de falta y opciones disponibles. Regla de rematch requiere aceptación de ambos; un rack nuevo reinicia grupos y eventos. El anfitrión puede configurar los niveles de asistencia, prolongación manual y permiso cenital por consenso antes de iniciar, no durante el rack (GUI-01–03, CAM-04).

## 5. Modos de juego

| ID     | Prioridad | Requisito / aceptación                                                                                                                                                                                       |
| ------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MOD-01 | P0        | Práctica local sin necesidad de cuenta ni rival; permite colocar o quitar bolas, reiniciar rack, deshacer tiro y repetir escenario. Las posiciones se validan.                                               |
| MOD-02 | P0        | Práctica incluye ejercicios de tiro recto, cortes, retroceso, avance, bandas, control de posición y alineación manual; permite cambiar guía en reposo sin reiniciar ni modificar bolas; métricas de impacto. |
| MOD-03 | P0        | Partida contra bot con bola 8, misma geometría, reglas y física que jugador. Dificultad fácil/media/difícil.                                                                                                 |
| MOD-04 | P0        | Multijugador privado 1v1 por enlace y código, sin instalación y sin cuenta obligatoria. Invitado puede poner nombre y entrar a sala disponible.                                                              |
| MOD-05 | P0        | Sala: ver ocupantes, listo/no listo, configuración acordada, inicio, abandono y revancha. No permitir tercer jugador en asiento ocupado.                                                                     |
| MOD-06 | P1        | Repetición de tiros y partida, incluida cámara libre, usando comandos/eventos/snapshots y versión física original.                                                                                           |

### 5.1 Bot

BOT-01: generar tiros legales candidatos con geometría de bola fantasma, troneras, cortes y comprobación de obstáculos. BOT-02: explorar velocidades, ángulos, puntos de impacto y seguridad; simular candidatos con el mismo motor en worker o proceso aislado. BOT-03: puntuar probabilidad de embocar legalmente, riesgo de scratch/falta, posición de blanca para tiro posterior y oportunidades del rival. BOT-04: dificultad modifica número de candidatos, horizonte y dispersión reproducible de puntería/potencia, no parámetros del mundo ni resultados. BOT-05: pensar dentro de presupuesto propuesto de 2 s (p95 en hardware de referencia), cancelable; si no hay tiro claro, seleccionar tiro defensivo legal cuando exista. No teletransporta bolas ni ejecuta comandos no disponibles al humano. BOT-06: animar postura, preparación y golpe usando el comando elegido; simular una única vez para estado oficial y evitar que búsqueda modifique el mundo activo.

## 6. Multijugador, protocolos y autoridad

### 6.1 Arquitectura de red

Servidor autoritativo con WebSocket seguro. El cliente envía intención de tiro, nunca posiciones finales, bolas embocadas ni ganador. El servidor verifica sesión, turno, secuencia, versión, límites, geometría y estado de reposo, aplica el impacto y distribuye snapshots/eventos. Predicción local opcional P1 y reconciliación visual suave; no adjudicar victoria a partir de predicción. Actualizaciones de postura remota son no autoritativas respecto a bolas. Ordenar mensajes y limitar frecuencia, tamaño y memoria. Salas aisladas.

### 6.2 API propuesta (contrato a formalizar)

| Método / ruta                    | Propósito                                                         |
| -------------------------------- | ----------------------------------------------------------------- |
| POST /api/v1/sessions            | Crear identidad invitado y sesión segura                          |
| POST /api/v1/rooms               | Crear sala, asignar asiento y devolver enlace/token de invitación |
| POST /api/v1/rooms/join          | Consumir código/token y asignar asiento de forma atómica          |
| GET /api/v1/rooms/:id            | Estado de sala solo para miembros autorizados                     |
| GET /health/live y /health/ready | Salud del servicio                                                |
| WSS /ws/v1                       | Canal autenticado de sala/partida                                 |

Contrato de configuración de sala propuesto: `aimGuide: OFF | BASIC | EXTENDED`, `manualAxisExtensionEnabled: boolean`, `overheadCameraEnabled: boolean`, `settingsRevision: integer`. `room.ready` confirma revisión específica; servidor difunde configuración canónica, invalida confirmaciones al cambiarla y congela la revisión al iniciar. Las opciones de cámara personales (FOV, altura, sensibilidad) no necesitan consenso. Las preferencias de práctica se guardan localmente. La guía no se incluye en `shot.commit` ni interviene en adjudicación.

Mensajes cliente: `room.ready`, `room.settings`, `match.start`, `player.pose`, `shot.call`, `shot.commit`, `ball.place`, `match.resign`, `match.rematch`, `match.resume`, `ping`. Mensajes servidor: `room.state`, `match.state`, `shot.accepted`, `shot.rejected`, `physics.snapshot`, `physics.events`, `turn.result`, `match.ended`, `player.disconnected`, `error`, `pong`.

Ejemplo de `shot.commit` (valores ilustrativos):

```json
{
  "type": "shot.commit",
  "protocolVersion": 1,
  "matchId": "match-id",
  "turnId": 12,
  "shotId": "unique-id",
  "seq": 31,
  "payload": {
    "azimuthRad": 0.8,
    "elevationRad": 0.03,
    "tipOffsetXMeter": 0.003,
    "tipOffsetZMeter": -0.004,
    "cueSpeedMps": 1.2,
    "calledBallId": 3,
    "calledPocketId": "corner-ne",
    "safety": false
  }
}
```

Snapshots incluyen `matchId`, `turnId`, `shotId`, `serverTick`, `physicsVersion`, posiciones, orientaciones, velocidades lineales y angulares, estados de bolas y checksum de estado según formato canónico. Los mensajes de errores deben tener códigos estables. Definir schemas JSON/Zod, unidades, ejes, cardinalidad, autorización y límites en documento de protocolo.

| ID     | Prioridad | Requisito / aceptación                                                                                                                                                                                |
| ------ | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NET-01 | P0        | Crear invitación con token aleatorio criptográfico, vencimiento y capacidad máxima. Código corto con rate limit; no confundir código con identidad de jugador.                                        |
| NET-02 | P0        | Validar comandos, turno, posición legal del taco, rangos de input, número finito, versión, bola en mano y estado. No confiar en timestamp cliente para autoridad.                                     |
| NET-03 | P0        | `shotId` y `turnId` garantizan idempotencia: reintentar o duplicar no aplica segundo impacto. Comandos fuera de orden no mutan partida.                                                               |
| NET-04 | P0        | Snapshots objetivo 20–30 Hz, render interpola a frecuencia de pantalla. El paso físico no depende de red. Enviar estado completo al reposo/reconexión.                                                |
| NET-05 | P0        | Reconexión mediante sesión ligada a asiento, ventana inicial 90 s configurable; mantener tiro ya aceptado, recuperar estado y no repetir turno. Al expirar adjudicar abandono según política visible. |
| NET-06 | P0        | Ante latencia/pérdida el servidor conserva consistencia y resultado; informar conexión. La pérdida física de paquetes se prueba también con bloqueo TCP y reconexión, no asumir transporte UDP.       |
| NET-07 | P0        | No permitir cambiar perfil físico, reglas ni permisos de asistencia/cenital durante rack. Registrar versión, seed, comandos, configuración acordada y decisiones.                                     |
| NET-08 | P1        | Rate limits por sesión/IP, métricas, detección de anomalías; servidor limita velocidad pero no puede demostrar que un cliente modificado movió físicamente el mouse. No prometer anti-cheat absoluto. |

## 7. Renderizado, sonido e interfaz

| ID     | Prioridad | Requisito / aceptación                                                                                                                                                    |
| ------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-01 | P0        | Mesa 3D completa con paño, bandas, seis troneras, madera, diamantes, patas, bolas reglamentarias y taco. Mesh visible alineado con geometría física.                      |
| VIS-02 | P0        | Sala de billar con espacio caminable, luces sobre mesa, sombras y materiales PBR; números y franjas giran según q de cada bola.                                           |
| VIS-03 | P0        | Cámara cercana a altura ocular realista al caminar, descenso y orientación al apuntar; sin movimiento brusco ni atravesar mesa.                                           |
| VIS-04 | P1        | Modelos de manos/taco y avatar rival, IK opcional, reflejos, texturas de paño y desgaste visual sutil, LOD y escalado de calidad. No alterar fricción por textura visual. |
| AUD-01 | P0        | Audio distinto para golpe de taco, choque bola-bola, banda, rodadura y caída en tronera. Volumen/timbre responden a magnitud de eventos físicos.                          |
| AUD-02 | P1        | Audio espacial y sonidos ambiente discretos; controlar volumen maestro, efectos y ambiente.                                                                               |
| UX-01  | P0        | Estética sobria de simulación, HUD mínimo y sin efectos exagerados, monedas ni barras de potencia obligatorias.                                                           |
| UX-02  | P0        | Ajustes gráficos, sensibilidad, controles, idioma inicial español, volumen y modo de ayudas.                                                                              |

### 7.1 Calidad visual realista y escalable

| ID     | Prioridad | Requisito / aceptación                                                                                                                                                                                                                                           |
| ------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VIS-05 | P0        | Materiales PBR de paño, resina fenólica, madera, goma, metal y tiza; escala y rugosidad visual coherentes, colores de bolas reconocibles y reflejos moderados. Validar correspondencia entre mallas de bandas/troneras y geometría del motor.                    |
| VIS-06 | P0        | Iluminación de sala natural, lámparas sobre mesa, sombras de contacto y lectura clara de profundidad; evitar bloom excesivo, motion blur obligatorio, distorsión y efectos arcade. Textura y orientación de cada bola siguen estado angular real.                |
| VIS-07 | P0        | Perfiles Bajo/Medio/Alto/Ultra y Auto; diferencias en resolución, sombras, antialiasing, reflejos, postprocesado, densidad de mallas y texturas. Nunca cambiar geometría de colisión, frecuencia física, reglas, precisión de input o asistencia para subir FPS. |
| VIS-08 | P0        | Evitar latencia visual: mover taco/cámara con entrada local inmediata; interpolar snapshots de bolas por tiempo de simulación y conservar contacto/caída visual coherentes. No inventar trayectoria para disimular latencia.                                     |
| VIS-09 | P1        | Manos y postura de jugador naturales, animación del acompañamiento, tiza visual y microdetalle; no bloquear juego por carga de estos recursos ni sustituir colisiones por animaciones.                                                                           |

### 7.2 Estrategia de optimización del navegador

- WebGL2 como base, WebGPU opcional tras comprobar compatibilidad; no requerir GPU de alta gama. Escena acotada a sala de billar, assets glTF optimizados y texturas comprimidas (p. ej. KTX2 cuando se valide soporte), mipmaps, LOD en elementos decorativos, instancing/batching donde reduzca draw calls, iluminación ambiental horneada y sombras selectivas.
- Separar render, input, física, red y bot. Mantener física local y previsión de guías en workers; para evitar que el bot o la guía saturen el hilo físico, usar cola cancelable con presupuestos separados o workers dedicados según perfilado. El servidor aísla búsquedas del bot y simulaciones de salas con límites medidos.
- Evitar asignaciones por frame, reutilizar vectores/buffers, snapshots binarios o compactos si el perfilado lo justifica, transferir buffers cuando corresponda y no duplicar assets. Cargar de forma diferida elementos decorativos y modos no seleccionados. No exigir dependencias ni descarga pesada antes de mostrar menú.
- Ajustar resolución interna y sombras según tiempos CPU/GPU medidos, con histéresis y opción de fijar calidad. Reducir efectos visuales antes que frecuencia de guías y longitud de previsión; nunca reducir precisión del motor para recuperar rendimiento. Si el dispositivo no sostiene tiempo real, informar limitación y evitar saltar ticks o alterar resultados; en online conservar autoridad del servidor.
- No usar renderizado fotográfico costoso como requisito de ray tracing. Prioridad: geometría, dinámica, iluminación y lectura de posición creíbles; calidad visual alta sin obstaculizar la experiencia web.

## 8. Arquitectura y stack propuesto

Monorepo TypeScript modular; no empezar con microservicios. Priorizar motor puro, testable y portable. Propuesta (validar dependencias y licencias antes de fijar versiones): Vite + TypeScript + Three.js (WebGL2 base; WebGPU opcional), UI React o DOM ligero, Web Audio, Web Workers; Node.js LTS + Fastify + WebSocket; Vitest y Playwright. Float64 en TS; Rust/WASM solo si perfilado demuestra necesidad o falta de precisión/rendimiento. Pooltool es referencia científica/test oracle, no dependencia Python obligatoria del navegador. Reutilización de código externo solo con licencia compatible y atribución. Docker + reverse proxy TLS en un VPS; servir frontend estático y backend bajo mismo origen si posible. Redis para salas distribuidas solo cuando se escale; almacenamiento persistente opcional para resultados/replays. El MVP de un nodo no garantiza supervivencia de partidas a reinicio del proceso; documentar esa limitación.

```mermaid
flowchart LR
    UI[Web: UI y controles] --> R[Renderer 3D]
    UI --> W[Worker de física local / bot]
    UI --> N[Cliente WebSocket]
    N <--> S[Servidor de salas y partidas]
    S --> P[Motor físico compartido]
    S --> G[Motor de reglas]
    W --> P
    W --> G
    S --> T[Registro de tiros y eventos]
```

```text
apps/
  web/                    # escena, cámara, input, UI, audio, red
  server/                 # sesiones, salas, autoridad, WS/HTTP
packages/
  physics/                # matemática, equipo, contacto, solver, eventos
  rules/                  # reglas bola 8 y adjudicación pura
  protocol/               # schemas, mensajes, unidades, versiones
  bot/                    # búsqueda, evaluación, dificultad
  prediction/             # previsión aislada usando physics; sin mutación del mundo
  shared/                 # tipos mínimos, PRNG, utilidades
assets/                   # modelos, texturas y audio con licencias
fixtures/                 # tiros y datasets experimentales
benchmarks/               # rendimiento, convergencia y calibración
 tests/                   # integración y E2E
 docs/                    # SRS, ADR, protocolo, física, decisiones WPA
```

### 8.1 Interfaces internas

`PhysicsWorld.create(profile, rackSeed)`, `applyCueStrike(command)`, `step(dt)`, `snapshot()`, `restore(snapshot)`, `drainEvents()`, `isAtRest()`; `RulesEngine.adjudicate(before, events, after, calledShot)`; `Bot.selectShot(snapshot, legalContext, difficulty, seed, deadline)`; `RoomService.authorize(session, room)`; `MatchSession.commitShot(command, session)`. `AimPrediction.predict(snapshot, referenceStrike, policy, budget, revision)` produce segmentos visuales y versión; `ManualAlignment.projectAxis(referencePose, tableGeometry)` solo calcula una recta geométrica; `CameraController.inspect/restore` no modifica `AimPose`. Son propuestas de contrato, no implementación existente. Evitar dependencias de DOM, renderer o socket en physics/rules/bot. Proveer serialización versionada, clocks inyectables y fixtures reproducibles.

## 9. Requisitos no funcionales

| ID     | Requisito y objetivo verificable                                                                                                                                                                                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RNF-01 | Rendimiento: objetivo 60 FPS a 1080p en PC de referencia a definir (escenario 16 bolas, calidad media); medir p95 de frame ≤ 16.7 ms como meta, registrar caídas. Calidad adaptativa no cambia física.                                                                                                                                                                               |
| RNF-02 | Latencia local: objetivo p95 ≤ 50 ms entre entrada y movimiento visual del taco en entorno de referencia; medir por instrumentación. Confirmación oficial remota depende de RTT.                                                                                                                                                                                                     |
| RNF-03 | Física: paso independiente, sin tunneling a velocidades admitidas, repetibilidad del mismo build y configuración. Si no hay determinismo multiplataforma exacto, usar snapshots autoritativos y tolerancias.                                                                                                                                                                         |
| RNF-04 | Compatibilidad: Chrome/Edge/Firefox de escritorio con WebGL2; probar Safari macOS y documentar restricciones de Pointer Lock. Detectar falta de capacidades y mostrar mensaje claro. HTTPS en producción.                                                                                                                                                                            |
| RNF-05 | Seguridad: validar schemas, autenticación/sesión, origin allowlist, cookies seguras o tokens efímeros, WSS, rate limit, límites de tamaño y expiración. No exponer secretos en enlaces/logs; separar token de invitación de credencial de sesión.                                                                                                                                    |
| RNF-06 | Privacidad: nombre y sesión mínima; no registrar movimiento de mouse crudo salvo diagnóstico voluntario local; telemetría opcional y retención documentada.                                                                                                                                                                                                                          |
| RNF-07 | Accesibilidad: remapeo, sensibilidad, FOV, inversión de eje, reducción de movimiento, UI operable por teclado y contraste suficiente; no depender solo de color para grupos.                                                                                                                                                                                                         |
| RNF-08 | Observabilidad: métricas de tick, CPU, memoria, RTT, desconexiones, rechazos y errores físicos; logs estructurados sin secretos.                                                                                                                                                                                                                                                     |
| RNF-09 | Mantenibilidad: lint, typecheck, pruebas, documentación, lockfile, CI y decisiones arquitectónicas. El motor no depende del reloj de pared.                                                                                                                                                                                                                                          |
| RNF-10 | Capacidad inicial objetivo: 10 salas simultáneas en servidor de referencia por definir; benchmark con racks activos. No declarar capacidad sin medir.                                                                                                                                                                                                                                |
| RNF-11 | Robustez: impedir NaN, memoria sin límite, bloqueo de UI por bot, pérdida silenciosa de Pointer Lock y avance de estado con comandos inválidos.                                                                                                                                                                                                                                      |
| RNF-12 | Rendimiento gráfico propuesto: 60 FPS a 1080p calidad Media en PC de referencia intermedio, objetivo 30 FPS estables a 720p calidad Baja en equipo con gráfica integrada de referencia; perfil Alto/Ultra opcional. Medir p95 frame y 1% low durante saque, cámara y guía. Identificar equipos concretos antes de declarar cumplimiento.                                             |
| RNF-13 | Presupuesto inicial: assets esenciales de primera mesa ≤ 15 MB transferidos comprimidos, JS/WASM inicial ≤ 2 MB comprimidos, memoria de pestaña objetivo ≤ 500 MB tras 30 minutos en calidad Media (si navegador permite medir). Menú interactivo ≤ 3 s y práctica lista ≤ 10 s con conexión de prueba de 30 Mbps, caché fría; medir, justificar ajustes y distinguir tiempo de red. |
| RNF-14 | El motor debe ejecutar en tiempo real en hardware objetivo, medir p95/p99 de tick, retraso de cola y saques simultáneos. No descartar pasos físicos, simplificar contactos ni modificar coeficientes según calidad gráfica; comparar convergencia y resultados de regresión al optimizar.                                                                                            |
| RNF-15 | Predicción de puntería objetivo 10–20 Hz, resultado p95 ≤ 100 ms en equipo de referencia durante reposo; ante saturación cancelar solicitudes antiguas y ocultar previsiones obsoletas. Nunca bloquear input ni física por una guía o búsqueda del bot.                                                                                                                              |
| RNF-16 | Verificar que mismo estado inicial, perfil, semilla y comando producen igual resultado en perfiles gráficos y ayudas distintas, dentro del mismo build. Registrar CPU, GPU si disponible, memoria, FPS, bytes, input y tiempos de física por escenario.                                                                                                                              |

## 10. Casos de uso

**CU-01 Crear partida privada:** anfitrión elige jugar con amigo, crea sala, comparte enlace, invitado abre web, anfitrión selecciona guía y permisos de referencia/cenital, ambos aceptan revisión y se marcan listos, servidor inicia rack. Alternativas: invitación expirada, sala llena, versión incompatible, desconexión.

**CU-02 Ejecutar tiro:** jugador activo camina, inspecciona la mesa y opcionalmente alinea manualmente el taco, adopta postura, canta si corresponde, ajusta puntería/efecto/elevación, sostiene botón, retrocede y avanza mouse. Al contacto se crea comando. Servidor valida, simula, informa snapshots, adjudica y asigna turno. Si cancela antes de impacto no cambia partida; si comando inválido se vuelve a postura sin aplicar impulso.

**CU-03 Practicar:** jugador elige escenario o configura bolas, selecciona o cambia guías en reposo, inspecciona mesa, ejecuta tiro, observa eventos, repite desde snapshot o cambia disposición. Sin necesidad de servidor de partida si assets están cargados.

**CU-04 Jugar contra bot:** elegir dificultad y asistencia, iniciar rack, alternar turnos bajo reglas, bot evalúa y ejecuta tiro; usuario observa animación. No se utiliza un LLM para decidir trayectorias en tiempo real.

**CU-05 Reconectar:** cliente pierde red, servidor conserva estado y termina tiro actual si procede; cliente recupera asiento usando sesión válida, recibe snapshot y turno. Si ventana expira se aplica abandono.

**CU-06 Inspeccionar y alinear manualmente:** caminar hacia una bola objetivo, activar V, mover/orientar taco sin golpear, visualizar prolongación solo si se permite, mirar desde distintas alturas, salir, caminar a blanca y adoptar postura. El sistema no modifica dirección previa automáticamente ni posiciones de bolas.

**CU-07 Cambiar asistencia en práctica:** con bolas en reposo, abrir ajustes o usar G, seleccionar OFF/BASIC/EXTENDED y configurar prolongación; comprobar actualización inmediata de política visual conservando estado e historial. Si tiro en curso, bloquear cambio hasta reposo.

**CU-08 Ajustar cámara:** entrar en inspección, caminar alrededor de mesa, bajar/elevar mirada y cambiar FOV; recuperar postura válida sin teletransporte. Cambiar cámara nunca equivale a ejecutar tiro; vista cenital sujeta a permisos.

## 11. Validación y pruebas de aceptación

Los valores numéricos siguientes son metas de ingeniería propuestas, no resultados medidos. Ajustar con incertidumbre documentada; no relajar tests solo para ocultar defectos. Separar pruebas matemáticas, comparación con software de referencia y datos reales.

| Prueba                            | Requisitos       | Criterio inicial                                                                                                                                                         |
| --------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T-01 Golpe central                | RF-18/FIS-02     | Comparar solución analítica de dos masas en condiciones ideales; error velocidad ≤ 1% y conservación de momento en sistema aislado.                                      |
| T-02 Colisión elástica artificial | FIS-02/11        | Con e=1 y fricción cero, energía/momento relativos dentro de 0.1% en ensayo aislado.                                                                                     |
| T-03 Deslizamiento y rodadura     | FIS-03           | Comparar transición y distancia contra ecuaciones analíticas bajo mismo modelo; error ≤ 2% en escenario controlado.                                                      |
| T-04 Tiro con draw/follow/stun    | FIS-04           | Comparar signo, velocidad y giro post-contacto; stun ideal aproximadamente tangencial en corte, draw/follow según escenarios definidos.                                  |
| T-05 Bandas y spin                | FIS-05/08        | Comparar ángulos y velocidades con mediciones o referencia; objetivo ≤ 3° de ángulo y ≤ 10% velocidad en conjunto de validación real.                                    |
| T-06 Tronera                      | FIS-06           | Fixtures de embocada limpia, rechazo por mandíbula, entrada oblicua y rebote; no capturar por proximidad sin caída.                                                      |
| T-07 Rack/CCD                     | FIS-01/07/11     | 1000 saques y tiros de estrés dentro de límites admitidos sin atravesar objetos, NaN ni solapamiento persistente > 0.1 mm en contactos estabilizados.                    |
| T-08 FPS independiente            | RF-15/16/FIS-01  | Reproducir input temporizado a 30/60/144 FPS; mismo número de impactos, velocidad estimada dentro de 2%, resultado del comando idéntico en servidor.                     |
| T-09 Control gestual              | RF-06/07/09/17   | Comparar retroceso largo lento vs corto rápido; rápido produce mayor velocidad. Cero tiros al soltar botón, perder foco o repetir comando.                               |
| T-10 Reglas                       | REG-01–06        | Tabla de casos de WPA: saque, mesa abierta, canto, scratch, banda, 8 legal/ilegal, bola en mano, estancamiento. Cada regla soportada con test positivo y negativo.       |
| T-11 Multijugador                 | NET-01–07        | Dos contextos de navegador crean sala por enlace; partida completa, coincidencia del estado final, reintentos idempotentes y reconexión antes/después de tiro.           |
| T-12 Red adversa                  | NET-04/05/06     | Emular RTT 150 ms, jitter 30 ms y 2% pérdida a nivel de red; no tiros duplicados ni divergencia final tras reconexión.                                                   |
| T-13 Bot                          | BOT-01–06        | Partidas completas sin tiros ilegales por construcción ni cambios de física; errores de ejecución permitidos, dificultad superior mejora éxito en conjunto reproducible. |
| T-14 Navegación                   | RF-02–05         | Recorrer mesa, apuntar desde cuatro lados, respetar límites y evitar clipping/teletransporte.                                                                            |
| T-15 Seguridad                    | NET-02/03/RNF-05 | Rechazo de sesión ajena, turno incorrecto, mensaje malformado, velocidad fuera de rango, valores no finitos, replay y código abusivo.                                    |
| T-16 Calibración real             | FIS-14           | Objetivos propuestos: error de recorrido final ≤ 5% o 30 mm (lo mayor), rebote según T-05; reportar distribución y conjunto de validación, no solo promedio.             |
| T-17 Rendimiento                  | RNF-01/02/10     | Medir FPS, latencia de input y capacidad de 10 salas, incluyendo racks activos; documentar hardware y resultados.                                                        |
| T-18 Avanzada                     | FIS-08/09        | Fixtures medidos de squirt, swerve, throw, salto y massé; validar verticalidad y eventos reglamentarios.                                                                 |

| T-19 Configuración y consenso | GUI-01–03/NET-07 | Probar las tres ayudas en bot y sala; cambio invalida ready, revisión obsoleta rechazada, no cambio durante rack, nueva configuración posible en revancha. En práctica alternar sin modificar snapshot ni historial. |
| T-20 Precisión de guías | GUI-04–09 | Comparar segmentos de previsión con simulación de referencia (mismo comando), error inicial objetivo ≤ 5 mm en fixtures no ambiguos; probar obstáculos, primer contacto, cortes, spin, banda y estados inválidos. Sin datos de velocidad definitiva no exigir coincidencia con un gesto futuro distinto. |
| T-21 Alineación manual | ALI-01–06 | Orientar taco libremente en cuatro lados; recta coincide con proyección del eje, no se ajusta a bola/tronera; permiso OFF oculta recta, no hay autoaim ni impulso; estado físico idéntico antes/después. |
| T-22 Cámara y postura | CAM-01–07 | Inspeccionar desde pie/agachado, mirar a ambos lados, recorrer mesa, ajustar altura/FOV; comprobar comando idéntico al cambiar solo cámara; bloqueo de impacto en inspección, clipping y cenital no permitida. |
| T-23 Invariancia física | RNF-14/16, FIS-13 | Reproducir fixtures idénticos con calidad Baja/Media/Alta/Ultra, guías OFF/BASIC/EXTENDED y cámara libre; hashes de estado/eventos en mismo build iguales o tolerancia justificada para plataformas distintas. |
| T-24 Presupuesto web | RNF-12–15 | Perfil de 30 min con caché fría/caliente, 16 bolas, saque, bot, guías y cámara; medir FPS p95/1% low, memoria, carga, tick, input y latencia de predicción. Documentar hardware, navegador y calidad. |
| T-25 Estrés de guías | GUI-07/08 | Cambiar dirección rápidamente y entrar/salir de guía; cancelar resultados obsoletos, impedir mutación física, ausencia de bloqueo de input y no mostrar predicciones en turno rival o bolas en movimiento. |

### 11.1 Definition of Done

Requisito vinculado a test; implementación integrada sin placeholders en función declarada completa; pruebas ejecutadas con resultados reales; sin errores de tipo/lint; manual de juego; instrucciones de ejecución/despliegue; evidencia E2E (dos navegadores para online); licencias de assets; limitaciones físicas y de navegador documentadas. No afirmar que se cumple una meta no medida. Las metas P1 no aprobadas permanecen abiertas.

## 12. Plan de desarrollo por entregables

| Etapa | Entregable verificable                                                                                    | Puerta de salida                                                                                                      |
| ----- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 0     | ADR, stack fijado, repo, CI, esquema de unidades, fuentes y protocolo inicial.                            | Build y tests mínimos reproducibles.                                                                                  |
| 1     | Laboratorio físico sin interfaz compleja: una bola, paño, colisión, spin, bandas, troneras, rack.         | T-01–07 pasan según alcance inicial.                                                                                  |
| 2     | Escena 3D, cámara FPS/inspección, postura, alineación manual y gesto del taco, calibrador de mouse.       | T-08/09/14/21/22; tiro real mediante mouse.                                                                           |
| 3     | Práctica, guías configurables sobre motor compartido, reglas bola 8, HUD, bola en mano, audio y tutorial. | T-10/20/25, partida local y ejercicios funcionales.                                                                   |
| 4     | Bot con búsqueda sobre física, dificultad y animación.                                                    | T-13; partidas completas.                                                                                             |
| 5     | Servidor, salas, invitación, consenso de ayudas, autoridad, reconexión y despliegue.                      | T-11/12/15/19; prueba desde dos conexiones independientes.                                                            |
| 6     | Fidelidad avanzada, calibración experimental, optimización, arte y accesibilidad.                         | T-16/17/18/23/24 y revisión P1 documentada. El perfilado básico comienza en etapa 1, no se pospone todo a esta etapa. |

Dependencias: motor → controles y reglas → bot → autoridad online (puede diseñarse en paralelo) → calibración y refinamiento. No sacrificar realismo por añadir modos; una demo de física que no pasa tests no se considera simulador terminado.

## 13. Instrucciones de implementación para Astra 6.3

1. Leer este SRS completo y crear `docs/REQUIREMENTS_TRACEABILITY.md`, `docs/PHYSICS_MODEL.md`, `docs/NETWORK_PROTOCOL.md`, `docs/WPA_RULES_MATRIX.md` y ADR de stack. Identificar supuestos, dependencias y requisitos pendientes de datos externos.
2. Trabajar incrementalmente por entregables, manteniendo el juego ejecutable. No comenzar por un menú sofisticado; empezar con laboratorio físico y pruebas de regresión. No sustituir el gesto de tiro por un slider/click de potencia.
3. Implementar interfaces independientes del render y servidor autoritativo. Reusar exactamente el mismo motor para práctica, IA y online; no permitir que el cliente dicte el resultado del tiro.
4. Revisar fuentes científicas y licencias antes de portar fórmulas o código. Usar valores SI; explicar ecuaciones, límites, tolerancias y restricciones. Medir rendimiento antes de adoptar Rust/WASM u optimizaciones complejas.
5. Ejecutar pruebas unitarias, integración, E2E y benchmarks aplicables; registrar comandos, resultados reales y fallos. No afirmar haber probado hardware, multijugador real ni datos experimentales que no se hayan utilizado.
6. Entregar código fuente, README con instalación y comandos, `.env.example` sin secretos, Dockerfile/compose si procede, assets licenciados, configuración de despliegue, reporte de pruebas y requisitos pendientes. Versionar perfil físico y protocolo. No incluir APIs de pago ni necesidad de un LLM en tiempo de juego salvo aprobación explícita.

7. Implementar GUI, ALI y CAM como subsistemas separados: asistencia = predicción física sobre copia; referencia manual = eje del taco sin solución automática; cámara = percepción sin mutación de comando. No implementar el modo realista como una cámara cenital obligatoria ni autoaim disimulado.
8. Mantener las guías como políticas de partida y pruebas de no interferencia. Añadir `docs/AIM_ASSISTANCE.md`, `docs/CAMERA_CONTROLS.md` y `docs/PERFORMANCE_BUDGET.md`; documentar los presupuestos y ejecutar pruebas T-19–25. Hacer perfilado desde los primeros entregables. Priorizar fidelidad física, luego input fluido, luego gráficos. Ningún preset puede alterar la física.

## 14. Decisiones propuestas y cuestiones abiertas

- Mesa de 9 pies, bola 8 WPA, primera persona con WASD, click sostenido para separar puntería del movimiento longitudinal y salas sin cuenta son decisiones de diseño propuestas, no elecciones ya confirmadas por el solicitante.
- El gesto del mouse representa velocidad del taco, no fuerza real de la mano. Sensación y escala se deben calibrar y probar con distintos ratones.
- No se dispone de una mesa física medida, grabaciones de alta velocidad, hardware objetivo, hosting ni presupuesto. Por tanto, los parámetros y metas son una base para validar, no evidencia de equivalencia real ni rendimiento logrado.
- La técnica manual se interpreta como orientar el taco entre bola objetivo y tronera, con prolongación recta opcional y sin cálculo automático. Se propone OFF/BASIC/EXTENDED, guía OFF por defecto, configuración común por sala, teclas V/C/Alt/G y permisos separados para referencia y cenital. Estos detalles son decisiones de diseño ajustables, no confirmaciones del usuario.
- Los presupuestos de carga, memoria y FPS son metas iniciales no medidas; deben validarse en equipos de referencia concretos. La calidad gráfica no puede degradar la física.
- No se especifica móvil ni controles táctiles en v1; tampoco se incluye matchmaking, clasificación, voz ni apuestas.
- Estado del documento: requisitos propuestos; no se ha implementado ni probado el videojuego.

## 15. Referencias

1. World Pool Association, especificaciones de equipamiento: https://wpapool.com/wp-content/uploads/2024/01/RECOMMENDED-EQUIPMENT-SPECIFICATIONS.pdf
2. WPA, reglas oficiales y edición aplicable: https://wpapool.com/rules/ — congelar versión y verificar excepciones al implementar.
3. Dr. Dave Alciatore, propiedades físicas aproximadas: https://drdavepoolinfo.com/faq/physics/physical-properties/ y demostraciones técnicas https://drdavepoolinfo.com/technical-proof/
4. Pooltool, documentación y modelos físicos: https://pooltool.readthedocs.io/en/latest/autoapi/pooltool/physics/index.html y https://pooltool.readthedocs.io/en/latest/
5. Mathavan, Jackson y Parkin (2014), colisiones de esferas sobre superficie rugosa: https://doi.org/10.1007/s12283-014-0158-y ; (2010), dinámica bola-banda: https://doi.org/10.1243/09544062JMES1964
6. MDN, Pointer Lock API: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API

Referencias consultadas el 13 de diciembre de 2026. Los datos del perfil inicial se distinguen de las decisiones de diseño y valores de prueba propuestos.
