# Matriz preliminar de bola 8

Fuente pendiente de congelar en etapa 3 según [SRS §15, referencia 2](SRS.md). Registrar edición, fecha, secciones y excepciones antes de programar adjudicación. Esta tabla prepara T-10 y no acredita conformidad WPA. Cada fila necesita un caso válido y uno inválido.

| ID | Hechos que se deben conservar | Decisión por verificar |
|---|---|---|
| REG-01 | Estado previo, canto, eventos ordenados y estado final | Misma decisión para misma entrada, sin mutación |
| REG-02 | Semilla, 8 central, esquinas de grupos opuestos, blanca en región de saque | Rack válido, saque legal o ilegal, scratch y opciones al caer la 8 sin victoria automática |
| REG-03 | Mesa abierta, primer contacto, banda posterior, embocada, canto y seguridad | Asignación de grupo, tiro obvio, continuación o falta prevalente |
| REG-04 | Región de mano, fuera de mesa, grupo completo, 8 y tronera, secuencia sin progreso | Colocación válida, victoria, derrota, excepciones de saque o reinicio |
| REG-05 | Turno, reposo, pérdida de conexión y plazo | Terminar tiro aceptado, adjudicar una vez, suspender o abandonar |
| REG-06 | Motivo, opciones, votos, configuración y rack anterior | Mostrar motivo exacto y reiniciar solo tras doble aceptación |

Distinguir reglas deportivas de políticas del producto para suspensión y revancha. Inventariar faltas impedidas por interfaz, como doble impacto si queda bloqueado, y no presentarlas como simuladas.
