// Every key at a glance, for the settings, the pause and the tutorial.
const groups: Record<string, readonly (readonly [string, string])[]> = {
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
    ["Intro", "Escribir en el chat de la sala"],
    ["H", "Mostrar u ocultar la ayuda"],
    ["Esc", "Pausa, con todas las opciones"],
  ],
};
export function keyboard(page: HTMLElement) {
  page.replaceChildren(
    ...Object.entries(groups).map(([name, rows]) => {
      const group = document.createElement("div"),
        title = document.createElement("h3"),
        list = document.createElement("dl");
      group.className = "group";
      title.textContent = name;
      list.className = "keys";
      for (const [keys, label] of rows) {
        const row = document.createElement("div"),
          key = document.createElement("dt"),
          text = document.createElement("dd");
        for (const k of keys.split(" ")) {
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
