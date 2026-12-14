# Arquitectura modular

Actualmente Vite compila una página y Fastify expone salud. Los seis paquetes solo delimitan proyectos TS con entradas vacías y salidas ESM. Esta es la dirección de dependencias propuesta, aún sin enlaces internos instalados.

| Módulo | Consume | Responsabilidad |
|---|---|---|
| shared | Ninguno | Tipos mínimos, unidades y PRNG versionado |
| physics | shared | Estado, integración, contactos, snapshots y eventos |
| rules | shared | Adjudicación pura con eventos de dominio |
| protocol | shared | Esquemas de transporte, versión y validación |
| bot | physics, rules, shared | Evaluar copias con semilla y plazo inyectado |
| prediction | physics, shared | Previsión aislada por revisión y presupuesto |
| web | Los anteriores | Adaptadores de entrada, interfaz, workers, escena, audio y cliente WS |
| server | protocol, physics, rules, shared y bot si procede | Autorización por asiento, sala y simulación oficial |

Al enlazar módulos declarar dependencias de workspace y referencias TS explícitas. Las bibliotecas compilan con ES2023 sin tipos ambientales de navegador o Node. Mantener clocks y aleatoriedad externos al motor. Compartir eventos de dominio sin importar sockets, DOM ni Three.js desde física, reglas o IA.

## Flujo previsto

1. Entrada relativa con tiempo monotónico alimenta el gesto fuera del render. Solo el cruce válido genera un comando en SI.
2. En práctica, el worker local valida y simula. En red la sesión valida y deduplica antes del impacto. Cada tick conserva orden estable. Eventos alimentan reglas, sonido y registro. Al reposo se adjudica una vez.
3. Presentación interpola snapshots por tiempo simulado. Separar workers de guía y bot, cancelar por revisión y aislar salas con límites medidos. No escribir de vuelta desde el render.
4. Guardar versiones, semilla, perfil, ajustes, comandos y eventos. El mismo build debe reproducir el resultado independientemente de ayudas y calidad. Entre runtimes comparar con tolerancias documentadas y reconciliar con el servidor.

## Operación futura

Un proceso lógico de autoridad con salas aisladas en memoria. En etapa 5 evaluar contenedor y proxy TLS del mismo origen para estáticos, HTTP y WSS. Antes de escalar medir diez salas activas. Reiniciar el nodo puede perder partidas. Redis, persistencia y migración de sesiones requieren otra decisión.

Ver [ADR de stack](adr/0001-stack.md), [motor](adr/0002-motor.md), [red](NETWORK_PROTOCOL.md), [asistencia](AIM_ASSISTANCE.md) y [presupuestos](PERFORMANCE_BUDGET.md).
