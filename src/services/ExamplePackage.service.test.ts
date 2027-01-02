import { afterEach, describe, expect, it, vi } from "vitest";
import type { TypedPackage } from "@/interfaces/TypedPackage";
import { resolveCurrentExample } from "./ExamplePackage.service";

const name = "ownable-solar-lance";
const previous = { name, cid: "bafyold" } as TypedPackage;
const current = { name, cid: "bafynew" } as TypedPackage;
const catalog = (cid: string) => Response.json({ [name]: cid });
const archive = () => new Response("package bytes");

afterEach(() => vi.unstubAllGlobals());

describe("resolveCurrentExample", () => {
  it("rechecks the catalog and downloads each current CID only once", async () => {
    const fetchArchive = vi.fn()
      .mockResolvedValueOnce(catalog(previous.cid))
      .mockResolvedValueOnce(catalog(current.cid))
      .mockResolvedValueOnce(archive())
      .mockResolvedValueOnce(catalog(current.cid));
    vi.stubGlobal("fetch", fetchArchive);
    const cached = new Map([[previous.cid, previous]]);
    const packages = {
      maybeInfo: (cid: string) => cached.get(cid),
      import: vi.fn(async () => {
        cached.set(current.cid, current);
        return current;
      }),
    };
    const isUsable = async () => true;
    const resolve = () => resolveCurrentExample(packages, "/ownables", name, isUsable);

    await expect(resolve()).resolves.toBe(previous);
    await expect(resolve()).resolves.toBe(current);
    await expect(resolve()).resolves.toBe(current);
    expect(fetchArchive.mock.calls).toEqual([
      ["/ownables/catalog.json", { cache: "no-store" }],
      ["/ownables/catalog.json", { cache: "no-store" }],
      ["/ownables/bafynew.zip"],
      ["/ownables/catalog.json", { cache: "no-store" }],
    ]);
    expect(packages.import).toHaveBeenCalledTimes(1);
  });

  it("rejects a downloaded package with a different CID", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(catalog(current.cid)).mockResolvedValueOnce(archive()));
    const packages = { maybeInfo: vi.fn(), import: vi.fn().mockResolvedValue(previous) };

    await expect(resolveCurrentExample(packages, "/ownables", name, async () => true))
      .rejects.toThrow("does not match the catalog");
  });

  it("does not use a cached package if the current CID cannot be checked", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    const packages = { maybeInfo: vi.fn().mockReturnValue(previous), import: vi.fn() };

    await expect(resolveCurrentExample(packages, "/ownables", name, async () => true))
      .rejects.toThrow("Unable to load the example package catalog");
    expect(packages.import).not.toHaveBeenCalled();
  });
});
