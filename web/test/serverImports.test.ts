import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "vitest";

/** Every local file the entry pulls in at run time (type-only imports are erased). */
function reachable(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const source = readFileSync(entry, "utf8");
  for (const [, clause, spec] of source.matchAll(/^(?:import|export)\s+([^;]*?)from\s+"(\.[^"]+)"/gm)) {
    if (clause.startsWith("type ")) continue;
    const base = resolve(dirname(entry), spec);
    const file = [base, `${base}.ts`, `${base}.tsx`].find((f) => /\.tsx?$/.test(f) && existsSync(f));
    if (file) reachable(file, seen);
  }
  return seen;
}

// The production build rejects a server route that pulls in React hooks; unit tests and tsc do not.
test("the adjust API route pulls in no React hooks", () => {
  const files = [...reachable(join(__dirname, "../app/api/adjust/route.ts"))];
  expect(files.length).toBeGreaterThan(2);
  expect(files.filter((f) => /from "react"/.test(readFileSync(f, "utf8")))).toEqual([]);
});
