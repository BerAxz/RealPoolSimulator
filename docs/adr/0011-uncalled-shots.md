# ADR 0011 · Tiro sin canto e interfaz de juego

Aceptada el 23 de diciembre de 2026 a petición del propietario del producto. Origina la revisión 1.2 del SRS (SHA-256 d48aa59ea3e1f1a6ba06348bb1669f3a5cd3d4a6d8ffce1783c962ae50829af8). La 1.1 queda en el historial de Git.

**Sin canto (REG-01, REG-03, REG-04).** No se eligen bola, tronera ni seguridad. Tras un tiro legal conserva el turno quien emboca cualquier bola de su grupo. Con mesa abierta, la primera numerada que cae decide el grupo. La 8 gana en cualquier tronera con el grupo completo. Se aparta de WPA 4.4–10 en ese punto y mantiene el resto: contacto legal, banda, scratch, salida, 8 anticipada y opciones de saque. Un scratch de saque pasa directamente a bola en mano, porque era la única opción.

**Mesa abierta con un grupo agotado.** Sin canto, el primer contacto indica si se juega la 8.

**Protocolo 2.** Desaparece call de shot.commit y room.state. Un cliente con otra versión recibe el aviso de actualizar. La bola en mano se puede recolocar hasta el tiro.

**Bola en mano (RF-10).** La blanca sigue el centro de la vista, limitada a la zona permitida, y un clic la deja. El anillo rojo indica que no cabe. La validación es la misma place de siempre, también en el servidor. No hay coordenadas. En práctica se toman y dejan bolas con el cursor.

**Partida continua.** El ratón ya no se libera entre turnos. Las decisiones de saque se eligen con 1, 2 o 3. Esc abre la pausa.

**Interfaz (UX-01, RF-11).** Marcador con las siete bolas de cada jugador, avisos breves y teclas a la izquierda, ocultables con H. Salen de la vista el laboratorio, el diagnóstico y las magnitudes físicas. Las herramientas de desarrollo siguen en la dirección con ?lab.
