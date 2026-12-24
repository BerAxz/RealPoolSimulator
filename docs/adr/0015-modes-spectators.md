# ADR 0015 · Modos, espectadores, ayudas de sala y sonido de contacto

Aceptada el 23 de diciembre de 2026. El propietario pide más modos, espectadores que puedan rayar la mesa, ayudas siempre activas en salas, colocar bolas en práctica, sonido parecido al real y arreglar el golpe en el navegador Zen.

**Golpe sin informe de botones.** El gesto se cancelaba si un movimiento llegaba sin el botón izquierdo en `buttons`. Algunos navegadores no lo informan con el ratón capturado, y entonces cada pulsación se cancelaba en el primer movimiento y el taco solo giraba. Ahora esa señal solo cancela si en la misma pulsación el navegador ya había informado del botón. Soltar, perder el foco o Esc cancelan como antes. No cambia cómo se mide la velocidad.

**Un adjudicador para todos los modos.** packages/rules/src/modes.ts define asientos, meta y triángulo. El motor físico no distingue modos. Bola 8 conserva sus reglas y sus fixtures.

- Bola 9 toma como base la sección de bola 9 de WPA, sin push-out. Las tres faltas seguidas se cuentan solas.
- Colores, números y cutthroat son reglas de la casa. Las variantes se fijaron para que toda partida pueda terminar: 61 de 120 puntos, cuatro de siete parejas y desempate en la última bola.
- Un tercer jugador obliga a que Seat admita 1, 2 y 3. Quien abandona en cutthroat queda fuera y los demás siguen.

**Espectadores aparte de los asientos.** Entran con otro código, que no caduca mientras la sala exista, hasta 12. No aumentan la revisión, por lo que no pueden invalidar el tiro de un jugador. Los rayados se filtran en el servidor, no en el cliente: a un jugador nunca le llegan. Se limitan a 600 trozos y se borran en cada rack.

**Ayudas fijas en salas.** Se retiran del acuerdo la prolongación del taco, la cenital y el perfil con saltos, siempre activos. Quedan por acordar modo, sacador y línea de puntería. El perfil con saltos conserva en red todas sus limitaciones de validación del [ADR 0008](0008-advanced.md). La práctica y el bot no cambian.

**Sonido calculado.** acoustics.ts obtiene la duración del choque con la teoría de contacto de Hertz para dos esferas de resina, y de ella el chasquido que radian al acelerarse. Más fuerza da un contacto más corto y un sonido más agudo. Taco, banda y tronera usan modos de madera y goma, y la sala añade reflexiones breves. La intensidad sale del impulso del motor. Se descartan grabaciones porque no hay ninguna con derechos en el proyecto y no se descargó material ajeno.

**Protocolo 5.** Cliente y servidor deben desplegarse juntos.
