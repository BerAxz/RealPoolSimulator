# Protocolo v1 · borrador de etapa 0

Solo GET /health/live está operativo. SRS §6.2 contiene el catálogo de mensajes y el ejemplo de shot.commit. Propuesta de mismo origen HTTPS y WSS /ws/v1. POST /api/v1/sessions crea sesión efímera. POST /api/v1/rooms crea asiento e invitación. POST /api/v1/rooms/join consume invitación atómicamente hasta dos asientos. GET /api/v1/rooms/:id exige membresía. Separar disponibilidad en /health/ready.

## Esquema propuesto de shot.commit

JSON Schema 2020-12 documental. Validación de estructura previa a las comprobaciones de dominio. Límites provisionales sujetos a calibración.

```json
{
  "type": "object", "additionalProperties": false,
  "required": ["type","protocolVersion","matchId","turnId","shotId","seq","payload"],
  "properties": {
    "type":{"const":"shot.commit"}, "protocolVersion":{"const":1},
    "matchId":{"$ref":"#/$defs/id"}, "shotId":{"$ref":"#/$defs/id"},
    "turnId":{"$ref":"#/$defs/counter"}, "seq":{"$ref":"#/$defs/counter"},
    "payload":{
      "type":"object", "additionalProperties":false,
      "required":["azimuthRad","elevationRad","tipOffsetXMeter","tipOffsetZMeter","cueSpeedMps","safety"],
      "properties":{
        "azimuthRad":{"type":"number"}, "elevationRad":{"type":"number"},
        "tipOffsetXMeter":{"type":"number"}, "tipOffsetZMeter":{"type":"number"},
        "cueSpeedMps":{"type":"number","minimum":0.05,"maximum":8},
        "calledBallId":{"type":"integer","minimum":1,"maximum":15},
        "calledPocketId":{"$ref":"#/$defs/id"}, "safety":{"type":"boolean"}
      }
    }
  },
  "$defs":{
    "id":{"type":"string","minLength":1,"maxLength":64},
    "counter":{"type":"integer","minimum":0,"maximum":9007199254740991}
  }
}
```

- Propuesta de azimut desde +X hacia +Y en [0,2π), elevación positiva al levantar culata. Offset local de punta horizontal hacia derecha del tirador y vertical hacia arriba en metros. Resolver base del taco elevado antes de congelar versión. Verificar finitud, límites geométricos, radio seguro, obstáculos, región legal, canto y una de seis troneras. No aceptar estado final o ayudas en el comando.
- Validar origen, sesión segura ligada al asiento, versión, turno y reposo. Serializar aceptación por partida. Tras autenticar, devolver resultado guardado para reintento idéntico por partida, turno y shotId aunque haya avanzado el turno. Rechazar conflicto de contenido, secuencia antigua o salto inválido sin mutar. Códigos propuestos VERSION, UNAUTHORIZED, STALE, CONFLICT, INVALID y BUSY.
- Solo anfitrión edita room.settings en lobby. Dos room.ready de la misma settingsRevision habilitan inicio. Congelar guía, permisos, seed, perfil y reglas. Nuevo acuerdo en revancha.
- Snapshots a 20–30 Hz con campos de §6.2 y hasta 16 IDs únicos (blanca 0), vectores XYZ en SI y quaternion xyzw. Enviar estado completo al reposo y al recuperar sesión. Definir serialización canónica y checksum antes de T-11. Mantener tiro aceptado, suspender entre tiros y aplicar abandono tras ventana inicial de 90 s. Probar pérdida, bloqueo TCP y reanudación en T-12.
- Propuesta inicial de 8 KiB por comando, colas acotadas y cuotas por sesión e IP a medir. Expirar invitación criptográfica y limitar intentos del código. Nunca usar invitación como credencial de sesión. Sin secretos en logs o enlaces de sesión. Documentar retención antes de telemetría. Un cliente alterado puede fabricar gestos o ayudas.
