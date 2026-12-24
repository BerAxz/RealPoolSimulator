# ADR 0012 · Despliegue continuo de develop

Aceptada el 23 de diciembre de 2026. El propietario pide jugar por Internet y que cada actualización de develop llegue sola al servidor.

**El servidor pregunta, GitHub no entra.** Un temporizador de systemd consulta develop cada dos minutos. Solo despliega si el trabajo verificado de GitHub Actions terminó bien para ese commit exacto. GitHub no guarda claves del servidor y no hay puertos de administración nuevos. Quien pueda escribir en develop decide qué código corre en el servidor.

**Construcción en el servidor.** Es ARM y construye sus propias imágenes, etiquetadas con el commit. Evita un registro con credenciales. CI construye la misma imagen en ARM antes.

**Cambio de versión.** Las salas viven en memoria y se pierden al reiniciar. El despliegue espera hasta 30 minutos a que no haya salas abiertas. Se da por bueno cuando la dirección pública responde con TLS válido y el commit nuevo. Si falla, se restaura la versión anterior y ese commit no se reintenta.

**Dirección.** Desde el 24 de diciembre de 2026 es realpool.baalro.me, dominio propio del propietario con un registro A hacia el servidor. Antes era 148-116-105-83.sslip.io, que ya no se sirve. Otro cambio requiere DOMAIN en /opt/realpool/deploy.conf y SITE en ci.yml.
