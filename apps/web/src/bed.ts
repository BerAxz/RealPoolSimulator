import { pool, profile, type Table, tables } from "@rps/physics";
import { called } from "@rps/rules";
import { border } from "@rps/shared";

// The table that stands in the room. There is one at a time on a screen, and
// everything that is drawn or walks around it takes its measures from here.
const measures = (table: Table) => ({
  table,
  ...border(table),
  // The cloth is always at zero, so a higher table lowers the floor.
  floor: -table.height,
  mass: profile({ table: table.id }).mass,
  // How much larger than the pool table it is, to frame it alike.
  scale: table.halfLength / pool.halfLength,
});
export const bed = measures(pool);
export function lay(id: number) {
  Object.assign(bed, measures(tables[id] ?? pool));
}
// Where people stand: whoever breaks, whoever waits by the long side or across
// the table, and those who look on by its foot.
export const places = () => {
  const x = bed.borderX + 0.29,
    y = bed.borderY + 0.685;
  return {
    breaker: { x: -x, y: 0.8, yaw: -0.5 },
    aside: { x: 0.85, y: -y, yaw: 2.35 },
    across: { x: 0.85, y, yaw: -2.35 },
    foot: { x: x + 0.56, y: 0, yaw: Math.PI },
  };
};
// Balls that belong to each table.
// The mode with powers plays with twenty-eight on the pool table.
export const count = () => [29, 22, 3][bed.table.id] ?? 29;
// Those above fifteen repeat the look of the first ones.
export const twin = (id: number) => (id > 15 ? ((id - 1) % 15) + 1 : id);
export function ballName(id: number) {
  if (!id) return "la blanca";
  if (bed.table.id === 1) return `la ${called(id)}`;
  if (bed.table.id === 2) return id === 2 ? "la roja" : "la bola del rival";
  return `la bola ${twin(id)}`;
}
