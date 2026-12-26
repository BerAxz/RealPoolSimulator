import { createHash } from "node:crypto";
import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("la copia conserva cada byte del SRS", () => {
  expect(
    readFileSync("docs/SRS.md").equals(
      readFileSync("SRS_Real_Pool_Simulator_v1.7.md"),
    ),
  ).toBe(true);
});

test("la versión 1.7 coincide con la revisión aprobada", () => {
  expect(
    createHash("sha256").update(readFileSync("docs/SRS.md")).digest("hex"),
  ).toBe("e8b758b80e64be23e05a3f169ba4185c26099c11144eef7be06d19d856a5b2db");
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
