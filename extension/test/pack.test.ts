import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

// @ts-expect-error - plain JS build scripts
import { build } from "../build.mjs";
// @ts-expect-error - plain JS build scripts
import { ZIP_PATH, readZip, zipDirectory } from "../pack.mjs";

describe("the download", () => {
  it("is a zip of one folder that unpacks to the same files", async () => {
    const out = await build({ outdir: path.join(os.tmpdir(), `topple-pack-test-${process.pid}`), minify: true });
    const files = readZip(await zipDirectory(out)) as Map<string, Buffer>;
    expect([...files.keys()]).toContain("manifest.json");
    expect(files.get("manifest.json")!.toString()).toBe(await readFile(path.join(out, "manifest.json"), "utf8"));
  }, 30_000);

  it("is the committed zip, and it is current: every file matches a fresh build", async () => {
    const out = await build({ outdir: path.join(os.tmpdir(), `topple-pack-fresh-${process.pid}`), minify: true });
    const fresh = readZip(await zipDirectory(out)) as Map<string, Buffer>;
    const committed = readZip(await readFile(ZIP_PATH)) as Map<string, Buffer>;
    expect([...committed.keys()].sort()).toEqual([...fresh.keys()].sort());
    for (const [name, data] of fresh) expect(committed.get(name)!.equals(data), `${name} is stale: run npm run pack -w extension`).toBe(true);
  }, 30_000);

  it("points at the public server and is allowed to call it", async () => {
    const committed = readZip(await readFile(ZIP_PATH)) as Map<string, Buffer>;
    const manifest = JSON.parse(committed.get("manifest.json")!.toString());
    expect(manifest.host_permissions).toContain("https://topple-pipeline.onrender.com/*");
    expect(committed.get("background.js")!.toString()).toContain("https://topple-pipeline.onrender.com");
  });
});
