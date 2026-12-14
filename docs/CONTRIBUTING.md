# Desarrollo y Git

Seguir AGENTS.md. main conserva la línea estable. develop integra etapas verificadas. Crear una sola rama independiente por etapa con `git switch -c feature/01-laboratorio develop` adaptando número y nombre. Revisar el árbol antes de cambiar de rama. Preservar el trabajo ajeno.

Usar Conventional Commits, por ejemplo `test(physics): cubrir transición a rodadura`. Separar cambios de infraestructura, comportamiento y documentación cuando sean independientes. Usar TypeScript estricto, nombres con unidades y pruebas deterministas. Fijar dependencias con npm install --save-exact en su workspace y revisar licencias, engines, alertas y lockfile.

Revisar git diff, git diff --cached, git diff --check y git status. Comparar el resultado completo contra develop. Verificar desde instalación limpia según README y registrar las puertas del roadmap. Ante cambios en develop volver a verificar la integración. Solo en verde, cambiar a develop, integrar con git merge --ff-only si la historia lo permite y eliminar la rama integrada mediante git branch -d. Evitar borrado forzado, reset destructivo y reescritura de historia. Reservar la promoción a main para entregas estables verificadas. Sin pushes o remotos sin autorización.

Para liberar el juego exigir también manual, despliegue, evidencia de dos navegadores y conexiones en línea, inventario de derechos y límites físicos y de plataforma según SRS §11.1.
