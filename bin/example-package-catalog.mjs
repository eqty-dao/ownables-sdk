import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { calculateOwnablePackageCid, readOwnableBundleArchive } from "@ownables/core/utils";
import examples from "../src/config/example-packages.json" with { type: "json" };

const directory = process.argv[2] ?? "public/ownables";
const entries = await Promise.all(examples.map(async ({ name }) => {
  const zipPath = join(directory, `${name.replace(/^ownable-/, "")}.zip`);
  const { assets } = await readOwnableBundleArchive(await readFile(zipPath));
  const cid = await calculateOwnablePackageCid(
    Array.from(assets, ([path, content]) => ({ path, content }))
  );
  await copyFile(zipPath, join(directory, `${cid}.zip`));
  return [name, cid];
}));
await writeFile(join(directory, "catalog.json"), `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`);
