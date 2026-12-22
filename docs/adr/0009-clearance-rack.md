# ADR 0009 · Inclinación según obstáculo y grupos de bolas elásticos

Aceptada para práctica, bot y salas el 22 de diciembre de 2026. Sustituye el barrido conservador del ADR 0004 y la división colectiva de impulsos del rack.

**Taco.** El barrido usaba un cilindro de 16 mm y una banda de 55 mm desde la nariz, con un máximo de 12°. En posiciones tras el saque impedía el 54 % de las líneas directas a 5° y el 36 % a 12°. Se comprueba ahora la flecha cónica visible contra el perfil visible, goma de 38,6 mm y madera de 55 mm a 48 mm de la nariz. clearElevation busca la menor inclinación, nunca inferior a la elegida, que libra todos los obstáculos. Es RF-19, no autoaim. No cambia azimut, contacto ni velocidad. El máximo ordinario pasa a 45°. El servidor valida con la misma función.

**Rack.** Los impulsos instantáneos entregaban casi toda la energía a dos bolas de esquina. El contacto dura unos 0,3 ms y las bolas del rack interactúan a la vez. Los grupos en contacto se integran con resortes de Hertz y amortiguamiento de restitución constante. El par aislado conserva la fórmula exacta. Una simulación independiente con contactos móviles, pasos de 0,25 a 4 µs y rigidez de 3 a 9 GPa da el mismo reparto.

Coste aceptado: resultados distintos de la versión anterior, rps-physics-3, partida de regresión nueva y despliegue conjunto de cliente y servidor. Sigue sin haber mediciones de mesa real.
