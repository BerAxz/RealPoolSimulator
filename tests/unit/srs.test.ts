import { createHash } from "node:crypto";
import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("la copia conserva cada byte del SRS", () => {
  expect(
    readFileSync("docs/SRS.md").equals(
      readFileSync("SRS_Real_Pool_Simulator_v1.15.md"),
    ),
  ).toBe(true);
});

test("la versión 1.15 coincide con la revisión aprobada", () => {
  expect(
    createHash("sha256").update(readFileSync("docs/SRS.md")).digest("hex"),
  ).toBe("f3c7a0c9363ed86d7107082e8ed64238c795fcd8fa5bb7343d54c06e837edbce");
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
