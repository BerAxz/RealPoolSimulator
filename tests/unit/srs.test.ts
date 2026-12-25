import { createHash } from "node:crypto";
import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("la copia conserva cada byte del SRS", () => {
  expect(
    readFileSync("docs/SRS.md").equals(
      readFileSync("SRS_Real_Pool_Simulator_v1.5.md"),
    ),
  ).toBe(true);
});

test("la versión 1.5 coincide con la revisión aprobada", () => {
  expect(
    createHash("sha256").update(readFileSync("docs/SRS.md")).digest("hex"),
  ).toBe("3ec173e7c8717b788f2d87ba28df0d4394b0f55bb39086c9adcdf0b693c30024");
});

test("la matriz enlaza cada requisito una sola vez a su línea de origen", () => {
  const lines = readFileSync("docs/SRS.md", "utf8").split("\n");
  const matrix = readFileSync("docs/REQUIREMENTS_TRACEABILITY.md", "utf8");
  const links = [...matrix.matchAll(/\[([A-Z]+-\d+)\]\(SRS\.md#L(\d+)\)/g)];
  const ids =
    lines
      .join("\n")
      .match(
        /\b(?:RF|GUI|ALI|CAM|FIS|REG|MOD|BOT|NET|VIS|AUD|UX|RNF)-\d{2}\b/g,
      ) ?? [];
  expect(links.map((m) => m[1]).sort()).toEqual([...new Set(ids)].sort());
  for (const [, id, line] of links)
    expect(lines[Number(line) - 1]).toContain(id);
});
