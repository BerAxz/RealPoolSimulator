# Despliegue de un nodo

## Desarrollo local

Usar Node 22.22.2. Ejecutar npm ci --engine-strict y después npm run dev:server y npm run dev en dos terminales. Abrir http://127.0.0.1:5173 en dos perfiles distintos. El proxy de Vite reenvía /api y /ws/v1 al puerto 3000. Mantener ambos puertos libres y respetar el origen exacto, incluida la IP. Para pruebas automatizadas liberar 3000 y 4173.

## VPS con dominio propio

1. Preparar Linux con Docker Engine y Compose v2 reciente, reloj sincronizado, registros DNS A y, solo si funciona IPv6, AAAA hacia el VPS. Permitir entrada TCP 80 y 443. Restringir la administración por separado. El servicio Node queda en la red de Compose sin puertos publicados.
2. Copiar el proyecto y crear .env desde .env.example. Definir DOMAIN con el nombre DNS sin esquema, puerto ni barra final. El compose deriva ORIGIN=https://DOMINIO y fuerza PROXY=1 para un solo salto de confianza detrás de Caddy. Mantener PROXY=0 al ejecutar Fastify directamente. Ajustar GRACE_SECONDS de 1 a 600, predeterminado 90.
3. Ejecutar en el VPS autorizado los comandos siguientes.

```sh
docker compose config -q
docker compose build
docker compose up -d --wait
docker compose ps
curl -fsS "https://$DOMAIN/health/ready"
```

Exportar DOMAIN en la terminal para curl o sustituirlo por el dominio. Caddy sirve los estáticos, termina TLS y reenvía la API y el upgrade de WebSocket. Conservar los volúmenes de certificados y configuración. Evitar registrar cabeceras, cookies o cuerpos en el proxy. Al usar otro balanceador revisar la confianza en IP y la política de origen.

4. Desde dos conexiones externas abrir el dominio con certificado válido. Crear sala, abrir la invitación en otro navegador, confirmar permisos y verificar WSS en /ws/v1. Probar saque, desconexión, reanudación, resultado y revancha. Revisar redirección HTTP, renovación, CPU, memoria y límites con carga real.
5. Anunciar mantenimiento entre partidas. Conservar imágenes anteriores por digest y el fichero Compose correspondiente. Para volver atrás relanzar ambos servicios con las versiones anteriores y comprobar salud. No hay persistencia de partidas. Reiniciar Node invalida las salas y las sesiones de juego. Las cuentas se conservan.

## Comprobaciones sin publicar

```sh
npm run build
npm run test:e2e
node benchmarks/online.mjs
sh tools/netem.sh
BLOCK_TCP=1 sh tools/netem.sh
docker compose -p realpoolsimulator --env-file .env.example config -q
docker compose -p realpoolsimulator --env-file .env.example build
sh tools/tls-smoke.sh
```

Las pruebas de red requieren Linux, iproute2, netem, namespaces de usuario sin privilegios y Chromium instalado como en README. La segunda añade pérdida total durante dos segundos en la red aislada. Ejecutar secuencialmente para evitar el bloqueo de Vite. El ensayo TLS usa un Docker local con acceso a las IP de puentes desde el host. Crea tres redes internas temporales y dos contenedores sin publicar puertos. Dos procesos de Chromium resuelven localhost a IP distintas del proxy. Se omite la validación de confianza exclusivamente en el ensayo con la CA local. Quedan por verificar DNS, certificados públicos y dos proveedores de acceso reales.

## Despliegue automático de develop

Decisión en [ADR 0012](adr/0012-continuous-deployment.md). Dirección pública <https://realpool.baalro.me>. El Caddyfile redirige allí baalro.me y www.baalro.me. En otra instalación, cambiar o quitar ese bloque.

1. Cada push a develop ejecuta [CI](../.github/workflows/ci.yml): código, navegador, resistencia e imagen ARM.
2. Si todo pasa, realpool-deploy.timer lo detecta en el servidor en dos minutos y ejecuta [deploy.sh](../deploy/deploy.sh).
3. El trabajo Publicado en el servidor queda en verde cuando la dirección pública sirve ese commit.

Preparar otro servidor con Docker y Compose, con TCP 443 abierto (80 solo redirige):

```sh
curl -fsSLO https://raw.githubusercontent.com/BerAxz/RealPoolSimulator/develop/deploy/install.sh
sudo bash install.sh BerAxz/RealPoolSimulator tu.dominio
```

Consultas en el servidor:

```sh
systemctl list-timers realpool-deploy.timer
journalctl -u realpool-deploy -n 50
cat /opt/realpool/current
```

Para reintentar un commit fallido, borrar /opt/realpool/failed. Para volver atrás, revertir en develop. Para pausar, sudo systemctl disable --now realpool-deploy.timer.

## Cuentas

El servidor guarda cuentas y amigos en un archivo SQLite, en la ruta DATABASE. Compose usa /data/realpool.db dentro del volumen `accounts`, que se crea solo en el primer despliegue. Sin DATABASE, las cuentas viven en memoria y se pierden al reiniciar. No borrar ese volumen: `docker compose down -v` elimina las cuentas.

No hay copia de seguridad automática. Para hacer una, en el servidor:

```sh
docker compose -p realpool exec server node -e "new (require('node:sqlite').DatabaseSync)('/data/realpool.db').exec(\"VACUUM INTO '/data/copia.db'\")"
docker compose -p realpool cp server:/data/copia.db ./realpool-copia.db
docker compose -p realpool exec server rm /data/copia.db
```

La copia contiene nombres y contraseñas derivadas. Guardarla en privado. Requiere Node 22.13 o posterior fuera de Docker.

## Aislamiento

Los contenedores corren sin privilegios, con archivos de solo lectura salvo sus volúmenes. El servidor de juego no tiene salida a Internet. Si una función futura la necesita, hay que añadirle la red outside en compose.yaml. HSTS obliga al navegador a usar HTTPS durante un año en este dominio.

Fuera de lo que protege el juego, en el servidor conviene: acceso SSH solo con clave, cortafuegos con 80 y 443, actualizaciones automáticas y verificación en dos pasos en GitHub. Quien pueda escribir en develop puede publicar código, porque el despliegue corre como root.
