import type { PackageService } from "@ownables/platform-browser";
import type { TypedPackage } from "@/interfaces/TypedPackage";

export async function resolveCurrentExample(
  packages: Pick<PackageService, "maybeInfo" | "import">,
  exampleUrl: string,
  name: string,
  isUsable: (pkg: TypedPackage) => Promise<boolean>
): Promise<TypedPackage> {
  const base = exampleUrl.replace(/\/$/, "");
  const catalogResponse = await fetch(`${base}/catalog.json`, { cache: "no-store" });
  if (!catalogResponse.ok) throw new Error("Unable to load the example package catalog");

  const catalog: unknown = await catalogResponse.json();
  const cid = catalog && typeof catalog === "object" && Object.hasOwn(catalog, name)
    ? (catalog as Record<string, unknown>)[name]
    : undefined;
  if (typeof cid !== "string" || !/^[a-zA-Z0-9]+$/.test(cid)) {
    throw new Error(`The example package catalog has no valid CID for ${name}`);
  }

  const local = packages.maybeInfo(cid);
  if (local?.cid === cid && local.name === name && !local.isNotLocal && await isUsable(local)) {
    return local;
  }

  const response = await fetch(`${base}/${cid}.zip`);
  if (!response.ok) throw new Error("Unable to download the current example package");
  const imported = await packages.import(new File([await response.blob()], `${name}.zip`, {
    type: "application/zip",
  }));
  if (imported.cid !== cid || imported.name !== name) {
    throw new Error("The downloaded example package does not match the catalog");
  }
  return imported;
}
