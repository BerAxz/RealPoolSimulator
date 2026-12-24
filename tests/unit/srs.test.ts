import { createHash } from "node:crypto";
import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("la copia conserva cada byte del SRS", () => {
  expect(
    readFileSync("docs/SRS.md").equals(
      readFileSync("SRS_Real_Pool_Simulator_v1.4.md"),
    ),
  ).toBe(true);
});

test("la versión 1.4 coincide con la revisión aprobada", () => {
  expect(
    createHash("sha256").update(readFileSync("docs/SRS.md")).digest("hex"),
  ).toBe("d275ba32e2fc90e36b09b3f2084678606bf30a59927670c0f206f6b1f931c3ad");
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
