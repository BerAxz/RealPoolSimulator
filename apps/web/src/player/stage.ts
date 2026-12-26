import type { Planar } from "@rps/shared";
import { bed } from "../bed.js";

// Whether the table hides the legs from there.
function hidden(x: number, y: number, body: Planar) {
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    if (
      Math.abs(x + (body.x - x) * t) < bed.borderX + 0.02 &&
      Math.abs(y + (body.y - y) * t) < bed.borderY + 0.02
    )
      return true;
  }
  return false;
}
// Camera that shows the player their own joke, from the aisle and as much from
// the front as the table allows. It looks at the waist.
export function stage(body: Planar) {
  const distance = 2.15;
  const at = (angle: number) => ({
    x: body.x + distance * Math.cos(angle),
    y: body.y + distance * Math.sin(angle),
  });
  let spot: { x: number; y: number } | undefined;
  for (let d = 0.25; d < 1.75 && !spot; d += 0.12)
    for (const side of [1, -1]) {
      const p = at(body.yaw + d * side);
      if (Math.abs(p.x) > 4 || Math.abs(p.y) > 3 || hidden(p.x, p.y, body))
        continue;
      spot = p;
      break;
    }
  // Otherwise over the table, where nothing stands in the way either.
  const over = !spot,
    { x, y } = spot ?? at(Math.atan2(-body.y, -body.x)),
    z = over ? 0.55 : 0.3;
  return {
    eye: [x, y, z] as const,
    yaw: Math.atan2(body.y - y, body.x - x),
    pitch: Math.atan2((over ? 0.25 : 0.1) - z, distance),
  };
}
