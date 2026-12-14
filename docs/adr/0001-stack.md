# ADR 0001 · Herramientas del monorepositorio

Aceptada para etapa 0. Los adaptadores 3D y WebSocket quedan propuestos.

El navegador y Node deben ejecutar las mismas matemáticas. Elegimos TypeScript estricto y ESM para compartir código. npm workspaces y referencias TS dan orden de compilación sin un orquestador adicional. Se fija el entorno local Node 22.22.2 y npm 10.9.7. El mínimo común seleccionado es Node 22.12 dentro de 22.x por Vite y Vitest. TypeScript comprueba fuentes propias y omite la revisión interna de declaraciones externas. La compilación por proyecto comprueba límites ambientales que el chequeo global de tests no distingue.

Vite permite servir DOM ligero y generar estáticos. Fastify facilita inyección HTTP sin abrir puertos en pruebas. Vitest reutiliza la transformación de módulos y Playwright prueba la salida construida. Biome concentra formato y lint. Markdown queda fuera para preservar la fuente. El coste incluye binarios por plataforma y una descarga de navegador.

Se revisaron versiones, licencias declaradas, engines disponibles y marcas de obsolescencia en npm. Sin deprecación indicada para las versiones directas elegidas. La compatibilidad comprobada se limita al entorno del informe. Revisar mantenimiento por versión, soporte Node, avisos y dependencias transitivas en cada actualización. Repetir instalación limpia y regresiones antes de actualizar el lockfile. Las acciones de CI usan etiquetas mayores, externas al lockfile.

Three.js 0.187.0 para WebGL2 y @fastify/websocket 11.3.8 para Fastify 5 son candidatos MIT. Aplazar su instalación hasta disponer de escena y transporte permite comprobar respectivamente tipos, coste comprimido, navegadores y compatibilidad del plugin con autenticación y límites. El cliente usará WebSocket nativo. Sin React, Redis o motor gráfico adicional mientras no exista una necesidad medida.
