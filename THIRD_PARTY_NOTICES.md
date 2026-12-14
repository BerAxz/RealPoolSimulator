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
