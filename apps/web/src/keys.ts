import { touch } from "./touch.js";

type Groups = Record<string, readonly (readonly [string, string])[]>;
// Every key at a glance, for the settings, the pause and the tutorial.
const keys: Groups = {
  Moverse: [
    ["W A S D", "Caminar"],
    ["Shift", "Correr. Al apuntar, ajustar con precisión"],
    ["Z", "Agacharse. También Ctrl"],
    ["Espacio", "Ponerse de puntillas"],
    ["C", "Mirar de cerca"],
    ["O", "Vista desde arriba"],
  ],
  Tirar: [
    ["E", "Apuntar o levantarse"],
    ["Clic", "Mantener, retirar el taco y golpear"],
    ["Q", "Elegir dónde golpear la bola"],
    ["← → ↑ ↓", "Efecto, poco a poco"],
    ["Rueda", "Inclinar el taco"],
    ["Alt", "Mirar alrededor sin soltar el tiro"],
    ["F", "Poner tiza. Sin ella el taco resbala lejos del centro"],
    ["T", "Cambiar el agarre"],
  ],
  "La mesa": [
    ["V", "Usar el taco como regla"],
    ["L", "Prolongar la línea de la regla"],
    ["G", "Línea de puntería"],
    ["B", "Tomar la blanca"],
    ["R", "Repetir el tiro en la práctica"],
    ["M", "Acomodar las bolas en la práctica"],
  ],
  "Y además": [
    ["X", "Gestos para tu rival"],
    ["Clic", "De pie, pegar con el taco si la partida lo permite"],
    ["Intro", "Escribir en el chat de la sala"],
    ["H", "Mostrar u ocultar la ayuda"],
    ["Esc", "Pausa, con todas las opciones"],
  ],
};
// The same for whoever plays on a phone.
const fingers: Groups = {
  Moverse: [
    ["Palanca", "Caminar. A fondo, correr"],
    ["Deslizar", "Mirar alrededor, en cualquier parte de la pantalla"],
    ["Arriba", "Ver la mesa desde arriba"],
  ],
  Tirar: [
    ["Apuntar", "Ponerse detrás de la blanca"],
    ["Deslizar", "Girar el taco. Despacio, con más precisión"],
    ["Taco", "Bajar el dedo para retirarlo y subirlo para golpear"],
    ["Blanca", "Tocar o arrastrar el punto donde se golpea"],
    ["+ −", "Inclinar el taco"],
    ["Tiza", "Ponerla. Sin ella el taco resbala lejos del centro"],
    ["Levantarse", "Volver a caminar"],
  ],
  "La mesa": [
    ["Blanca", "Tomar la blanca cuando está en mano"],
    ["Dejar\u00a0aquí", "Soltarla donde miras"],
    ["Regla", "Usar el taco como regla"],
    ["Línea", "Línea de puntería"],
    ["Repetir", "Volver a antes del tiro en la práctica"],
    ["Bolas", "Acomodar las bolas en la práctica"],
  ],
  "Y además": [
    ["Gestos", "Gestos para tu rival"],
    ["Pegar", "Un toque con el taco, si la partida lo permite"],
    ["Chat", "Escribir en el chat de la sala"],
    ["Pausa", "Todas las opciones de la partida"],
  ],
};
export function keyboard(page: HTMLElement) {
  page.replaceChildren(
    ...Object.entries(touch ? fingers : keys).map(([name, rows]) => {
      const group = document.createElement("div"),
        title = document.createElement("h3"),
        list = document.createElement("dl");
      group.className = "group";
      title.textContent = name;
      list.className = "keys";
      for (const [names, label] of rows) {
        const row = document.createElement("div"),
          key = document.createElement("dt"),
          text = document.createElement("dd");
        for (const k of names.split(" ")) {
          const cap = document.createElement("kbd");
          cap.textContent = k;
          key.append(cap);
        }
        text.textContent = label;
        row.append(key, text);
        list.append(row);
      }
      group.append(title, list);
      return group;
    }),
  );
}
