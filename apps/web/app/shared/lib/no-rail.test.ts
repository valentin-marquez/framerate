import { expect, test } from "bun:test";
import { Glob } from "bun";

// La navegación va en la barra superior (apps/web/CLAUDE.md): el riel izquierdo no vuelve.
test("no vuelve el riel lateral", async () => {
  const hits: string[] = [];
  for await (const file of new Glob("app/**/*.{ts,tsx,css}").scan(".")) {
    if (file.endsWith("no-rail.test.ts")) continue;
    if (/data-rail|rail-label|initialCollapsed/.test(await Bun.file(file).text())) hits.push(file);
  }
  expect(hits).toEqual([]);
});
