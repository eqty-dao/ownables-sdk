import type { NftForgeOptions } from "@/hooks/useOwnables";
import { useEffect } from "react";
import { TypedPackage, TypedPackageStub } from "@/interfaces/TypedPackage";
import { Box, Button, IconButton, Skeleton } from "@/components/ui";
import { ArrowLeft, ChevronRight, createLucideIcon, FileArchive, FolderUp, Package } from "lucide-react";
import { useService } from "@/hooks/useService";
import { usePackageManager } from "@/hooks/usePackageManager";
import { PACKAGE_EXAMPLE_CATALOG, PACKAGE_EXAMPLES } from "@/config/examples";
import { enqueueSnackbar } from "notistack";
import selectFile from "@/utils/selectFile";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";
import Loading from "./Loading";

// Lucide briefcase-plus (ISC), introduced in 1.48.0.
const BriefcasePlus = createLucideIcon("briefcase-plus", [
  ["path", { d: "M13.354 20H4a2 2 0 01-2-2V8a2 2 0 012-2h16a2 2 0 012 2v3.354", key: "case" }],
  ["path", { d: "M16 11.354V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v16", key: "handle" }],
  ["path", { d: "M16 17h6", key: "horizontal" }],
  ["path", { d: "M19 14v6", key: "vertical" }],
]);

const actionButton = cva(
  "inline-flex w-full flex-1 items-center justify-center gap-2 rounded-[14px] border border-gray-200 bg-surface px-4 py-4 text-sm font-medium text-foreground transition-colors hover:border-accent hover:shadow-md dark:border-separator dark:bg-surface dark:text-foreground dark:hover:border-accent",
  {
    variants: {
      disabled: {
        true: "cursor-not-allowed opacity-50",
        false: "",
      },
    },
    defaultVariants: {
      disabled: false,
    },
  }
);

const packageCard = cva(
  "flex w-full items-center justify-between p-4 rounded-xl border border-gray-200 dark:border-separator bg-surface dark:bg-surface hover:border-accent dark:hover:border-accent hover:shadow-md transition-all text-left group lg:flex-col lg:items-start lg:justify-start"
);

interface IssueOwnablePanelProps {
  onBack: () => void;
  onSelect: (pkg: TypedPackage, binding?: NftForgeOptions) => void;
  onError: (title: string, message: string) => void;
  onCreate: () => void;
  onImportOwnable?: (pkg: TypedPackage) => Promise<void>;
  packageRefreshToken?: number;
}

export const isInternalPackage = (pkg: TypedPackage | TypedPackageStub): boolean =>
  !("stub" in pkg) &&
  (pkg.keywords ?? []).some((keyword) => keyword.toLowerCase() === "internal");

export default function IssueOwnablePanel(props: IssueOwnablePanelProps) {
  const { onBack, onSelect, onError, onCreate, onImportOwnable, packageRefreshToken = 0 } = props;
  const {
    packages,
    isLoading,
    importPackages,
    downloadExample,
    updatePackages,
  } = usePackageManager();
  const packageService = useService("packages");
  const builderService = useService("builder");
  const eqty = useService("eqty");
  const select = async (pkg: TypedPackage) => {
    if (!pkg.contractActions) {
      onSelect(pkg);
      return;
    }
    try {
      if (!packageService || !eqty) throw new Error("Connect your wallet to issue this NFT Ownable");
      const manifest = JSON.parse(await packageService.getAsset(
        pkg.cid,
        "package.json",
        (reader, file) => reader.readAsText(file as Blob)
      ) as string);
      const binding = manifest.nft;
      if (!binding || typeof binding.network !== "string" ||
          !/^eip155:[1-9][0-9]*$/.test(binding.network) ||
          typeof binding.address !== "string" || !/^0x[0-9a-f]{40}$/i.test(binding.address) ||
          /^0x0{40}$/i.test(binding.address)) {
        throw new Error("The package must contain a valid NFT collection and network");
      }
      if (binding.network !== `eip155:${eqty.chainId}`) throw new Error("Connect your wallet to the package's NFT network");
      onSelect(pkg, { network: binding.network, address: binding.address, recipient: eqty.address });
    } catch (error) {
      onError("Failed to issue Ownable", error instanceof Error ? error.message : String(error));
    }
  };
  const hasPackageService = !!packageService;
  const hasBuilder = !!builderService;
  const examplePackageNames = new Set(PACKAGE_EXAMPLES.map((pkg) => pkg.name));

  useEffect(() => {
    void updatePackages();
  }, [packageRefreshToken, updatePackages]);

  const filteredPackages = (() => {
    const issuablePackages = packages.filter(
      (pkg) => !pkg.isNotLocal && !isInternalPackage(pkg)
    );
    const byName = new Map(issuablePackages.map((pkg) => [pkg.name, pkg]));

    for (const example of PACKAGE_EXAMPLES) {
      if (!byName.has(example.name)) {
        byName.set(example.name, example);
      }
    }

    return Array.from(byName.values()).sort((a, b) =>
      a.title.localeCompare(b.title)
    );
  })();

  const importAll = async () => {
    if (!hasPackageService) return;
    const files = await selectFile({ accept: ".zip", multiple: true });
    try {
      await importPackages(files);
      enqueueSnackbar("Packages imported successfully", { variant: "success" });
    } catch (error) {
      onError("Failed to import package", (error as Error).message || String(error));
    }
  };

  const importOwnable = async () => {
    if (!packageService || !onImportOwnable) return;
    try {
      const [file] = await selectFile({ accept: ".zip" });
      if (!file) return;
      const pkg = await packageService.importOwnable(file);
      await onImportOwnable(pkg);
      enqueueSnackbar(`${pkg.title} imported`, { variant: "success" });
    } catch (error) {
      onError("Failed to import Ownable", error instanceof Error ? error.message : String(error));
    }
  };

  const hasValidWasmHeader = async (pkg: TypedPackage): Promise<boolean> => {
    if (!packageService || !pkg.isDynamic) return true;

    try {
      const asset = await packageService.getAsset(
        pkg.cid,
        "ownable_bg.wasm",
        (fr, contents) => fr.readAsArrayBuffer(contents)
      );

      if (!(asset instanceof ArrayBuffer) || asset.byteLength < 4) return false;

      const header = new Uint8Array(asset.slice(0, 4));
      return (
        header[0] === 0x00 &&
        header[1] === 0x61 &&
        header[2] === 0x73 &&
        header[3] === 0x6d
      );
    } catch {
      return false;
    }
  };

  const selectPackage = async (pkg: TypedPackage | TypedPackageStub) => {
    if (!hasPackageService) return;
    if (PACKAGE_EXAMPLE_CATALOG && examplePackageNames.has(pkg.name)) {
      try {
        await select(await downloadExample(pkg.name, hasValidWasmHeader));
      } catch (error) {
        onError("Failed to load the current example", error instanceof Error ? error.message : String(error));
      }
      return;
    }
    if ("stub" in pkg) {
      try {
        const downloadedPkg = await downloadExample(pkg.name);
        await select(downloadedPkg);
        enqueueSnackbar("Example package downloaded", { variant: "success" });
      } catch (error) {
        onError("Failed to import package", (error as Error).message || String(error));
        return;
      }
    } else {
      const isValid = await hasValidWasmHeader(pkg);

      if (!isValid) {
        if (examplePackageNames.has(pkg.name)) {
          try {
            const refreshedPkg = await downloadExample(pkg.name);
            await select(refreshedPkg);
            enqueueSnackbar("Example package refreshed", { variant: "success" });
          } catch (error) {
            onError("Failed to refresh package", (error as Error).message || String(error));
          }
          return;
        }

        onError(
          "Invalid package assets",
          `Package "${pkg.title}" has corrupted or missing WebAssembly assets. Re-import the package and try again.`
        );
        return;
      }

      await select(pkg);
    }
  };

  return (
    <>
      {/* Mobile header */}
      <div className="flex items-center gap-2 border-b border-separator p-4 dark:border-separator lg:hidden">
        <IconButton aria-label="Back" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </IconButton>
        <h2 className="text-xl font-bold text-foreground dark:text-white">Issue an Ownable</h2>
      </div>

      <Box className="lg:mx-auto lg:max-w-2xl lg:px-8 py-5">
        <Box className={cn("p-4 lg:rounded-2xl lg:border lg:border-separator lg:bg-surface lg:p-8 lg:shadow-sm dark:lg:border-separator dark:lg:bg-surface")}>
          {/* Heading — desktop only */}
          <h2 className="mb-6 hidden text-2xl font-bold text-foreground dark:text-white lg:block">
            Issue an Ownable
          </h2>

          {/* Action buttons — 2-column grid */}
          <div className="mb-8 grid grid-cols-2 gap-3">
            <Button
              type="button"
              className={cn(actionButton({ disabled: !hasPackageService }))}
              onClick={importAll}
              disabled={!hasPackageService}
            >
              <FolderUp size={20} className="text-muted dark:text-muted" />
              <span>Upload<span className="hidden md:inline"> Package</span></span>
            </Button>
            <Button
              type="button"
              className={cn(actionButton({ disabled: !hasBuilder }))}
              onClick={onCreate}
              disabled={!hasBuilder}
            >
              <BriefcasePlus aria-hidden="true" size={20} className="text-muted dark:text-muted" />
              <span>Create Dossier</span>
            </Button>
            {onImportOwnable && (
              <Button
                type="button"
                className={cn(actionButton({ disabled: !hasPackageService }), "col-span-2")}
                onClick={importOwnable}
                disabled={!hasPackageService}
              >
                <FileArchive aria-hidden="true" size={20} className="text-muted dark:text-muted" />
                <span>Import Ownable</span>
              </Button>
            )}
          </div>

          {/* Section label */}
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.05em] text-muted dark:text-muted">
            Available Packages
          </h3>

          {/* Package grid — 1 column on mobile, 2 on desktop */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {isLoading ? (
              <>
                <Skeleton className="h-15 rounded-xl lg:h-30" />
                <Skeleton className="h-15 rounded-xl lg:h-30" />
                <Skeleton className="h-15 rounded-xl lg:h-30" />
                <Skeleton className="h-15 rounded-xl lg:h-30" />
              </>
            ) : filteredPackages.length === 0 ? (
              <div className="surface-muted px-3 py-4 text-sm lg:col-span-2">
                No packages available yet.
              </div>
            ) : (
              filteredPackages.map((pkg) => {
                const version = "stub" in pkg ? undefined : pkg.version;

                return (
                <Button
                  key={pkg.title}
                  type="button"
                  onClick={() => selectPackage(pkg)}
                  className={cn(packageCard())}
                >
                  {/* Icon + chevron row — desktop only */}
                  <div className="hidden w-full items-center justify-between lg:flex">
                    <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft")}>
                      <Package size={20} className="text-accent dark:text-accent" />
                    </div>
                    <ChevronRight size={20} className="text-slate-300 dark:text-muted" />
                  </div>
                  {/* Text block */}
                  <div className="min-w-0 w-full flex-1 lg:mt-2 lg:flex-none">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold leading-5 text-foreground dark:text-foreground">
                        {pkg.title}
                      </p>
                      {version && (
                        <span className={cn("shrink-0 rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted dark:bg-slate-700/40 dark:text-foreground")}>
                          v{version}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs font-medium leading-4 text-muted dark:text-muted">
                      {pkg.description}
                    </p>
                  </div>
                  {/* Chevron — mobile only */}
                  <ChevronRight size={20} className="shrink-0 text-slate-300 dark:text-muted lg:hidden" />
                </Button>
                );
              })
            )}
          </div>
        </Box>
      </Box>
      <Loading show={isLoading} />
    </>
  );
}
