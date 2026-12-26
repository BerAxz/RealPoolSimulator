# ADR 0022 · Registro claro y servidor reforzado

Aceptada el 26 de diciembre de 2026. La pide el propietario. Concreta NET-13, RNF-05 y RNF-06 sin cambiar el SRS ni el protocolo de partida.

**Crear cuenta y entrar son dos modos del mismo formulario.** Antes, Intro y el botón principal siempre iniciaban sesión, y tras un fallo se borraba la contraseña. El alta pide la contraseña dos veces porque no se puede recuperar. Quien ya entró en ese navegador empieza en **Ya tengo cuenta**.

**Inyección.** Todas las consultas usan parámetros y los mensajes tienen esquema cerrado, como antes. Se añaden pruebas con ataques conocidos, SQLite sin extensiones ni esquema de confianza y política de contenido con form-action y object-src. La página no inserta HTML recibido.

**Suplantación.** Un nombre nuevo usa un solo alfabeto y se guarda normalizado. Las cuentas anteriores siguen entrando. No existen roles ni cuentas de administración, así que no hay permisos que elevar dentro del juego: cada acción usa la identidad de la sesión y nunca una recibida.

**Sesiones.** Entrar retira la sesión anterior de ese navegador. Salir o eliminar la cuenta cierra también la identidad de juego, salvo en una partida en curso. Máximo de diez sesiones por cuenta.

**Avalanchas.** Dos contraseñas a la vez, veinte en espera y el resto recibe 503. Por hora y red, 20 altas y 60 entradas. Una red IPv6 /64 cuenta como una persona.

**Contenedores.** Sin capacidades de root, sin privilegios nuevos, sistema de archivos de solo lectura y límites de procesos. El servidor queda en una red interna sin salida a Internet. Caddy conserva solo la capacidad de abrir los puertos 80 y 443, y su administración queda cerrada.

**Permisos de Node.** Se activa --permission como primer obstáculo. No es una barrera firme: el juego necesita Workers y desde uno se puede evitar, comprobado en Node 22.22.2.
