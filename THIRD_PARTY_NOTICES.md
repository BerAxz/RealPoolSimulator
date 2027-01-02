# Componentes de terceros

Inventario inicial según metadatos npm y package-lock.json. Versiones directas exactas.

| Componente | Versión | Licencia declarada | Uso |
|---|---|---|---|
| fastify | 5.12.9 | MIT | Servicio HTTP |
| typescript | 7.0.2 | Apache-2.0 | Compilador |
| @types/node | 22.20.8 | MIT | Tipos |
| vite | 8.4.2 | MIT | Web |
| vitest | 5.1.2 | MIT | Pruebas |
| @playwright/test | 1.66.0 | Apache-2.0 | Navegador de prueba |
| @biomejs/biome | 2.6.11 | MIT OR Apache-2.0 | Estilo y lint |

El lockfile incluye también ISC, BSD-3-Clause y MPL-2.0 (lightningcss y sus binarios de herramienta). Las licencias y avisos originales se consultan en los paquetes instalados. Antes de distribuir binarios o bundles, inventariar los componentes efectivamente incluidos y acompañar sus textos y avisos correspondientes. El navegador de pruebas se descarga aparte. No se incluyen assets de terceros ni código de Pooltool. Las referencias del SRS §15 son fuentes de estudio. No se ha elegido licencia de publicación del proyecto.

## Referencia física independiente

Pooltool Billiards 0.4.4 (Apache-2.0 según PyPI) y NumPy se ejecutaron en un entorno Python externo para generar fixtures/pooltool.json. El repositorio contiene entradas y resultados numéricos propios, junto con el programa de comparación. No se distribuyen el simulador, sus assets ni sus dependencias. Las fuentes de estudio y sus límites figuran en docs/PHYSICS_MODEL.md.

## Entorno 3D

Three.js 0.187.0 y su addon RoundedBoxGeometry usan MIT. El aviso completo se conserva en [apps/web/public/three-LICENSE.txt](apps/web/public/three-LICENSE.txt) y se copia a dist. @types/three 0.187.0 usa MIT y solo se utiliza en desarrollo. Sus dependencias de tipos incluyen @dimforge/rapier3d-compat y @tweenjs/tween.js. El motor y el renderer no importan esos paquetes. No hay motor genérico ni librería de animación en la simulación. El [inventario visual](docs/RENDERING.md) detalla los recursos generados.

## Entrega 04

Sin paquetes externos nuevos. Las señales son generadas por el programa mediante Web Audio. El fixture de partida es propio. La [matriz deportiva](docs/WPA_RULES_MATRIX.md) identifica el documento de la World Pool-Billiard Association consultado. El PDF, su texto íntegro y sus ilustraciones quedan fuera del repositorio.

## Entrega 05

La IA, las configuraciones de prueba, el maniquí y su articulación son propios. La escena reutiliza Three.js. Sin modelos de IA, servicios, bibliotecas ni recursos externos adicionales.

## Entrega 06

- @fastify/websocket 11.3.8 y ws 8.23.3 transitivo, MIT. Integración comprobada con Fastify 5 y Node 22. @types/ws 8.18.2, MIT, solo desarrollo.
- Zod 4.6.7, MIT. Esquemas estrictos de entrada en protocol.
- Imágenes oficiales Node 22.22.2 bookworm-slim y Caddy 2 Alpine fijadas por digest en Dockerfile. Conservar los avisos de las imágenes y sus componentes si se redistribuyen. No se incorporan nuevos assets.

El mismo oráculo Pooltool Billiards 0.4.4 generó fixtures/reference-advanced.json con benchmarks/reference-advanced.py. Los CSV de fixtures/calibration son cálculos analíticos propios. Ver docs/CALIBRATION.md para dependencias externas de reproducción.

## Etapa 26

"Tiger" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Archivo apps/web/public/models/tiger.glb, sin modificar. El juego le añade luz y fuego al dibujarlo. El aviso se publica junto al modelo.

## Etapa 31

Los audios de apps/web/public/sounds los generó el propietario con ChatGPT. Sus condiciones de redistribución están por confirmar antes de publicar.
