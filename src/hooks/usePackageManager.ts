import { useState, useEffect, useCallback } from "react";
import { TypedPackage, TypedPackageStub } from "@/interfaces/TypedPackage";
import { PACKAGE_EXAMPLE_CATALOG } from "@/config/examples";
import { resolveCurrentExample } from "@/services/ExamplePackage.service";
import { useService } from "./useService"

export const usePackageManager = () => {
  const [packages, setPackages] = useState<
    Array<TypedPackage | TypedPackageStub>
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const packageService = useService('packages');

  const updatePackages = useCallback(() => {
    if (!packageService) return;
    try {
      setPackages(packageService.list());
    } catch (err) {
      setError(
        err instanceof Error ? err : new Error("Failed to update packages")
      );
    }
  }, [packageService]);

  useEffect(() => {
    updatePackages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageService]);

  const importPackages = async (files: FileList) => {
    if (!packageService) throw new Error("Package service not ready");

    setIsLoading(true);
    setError(null);
    try {
      return await Promise.all(Array.from(files).map(async (file) => {
        return await packageService.import(file);
      }));
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Failed to import package");
      setError(error);
      throw error;
    } finally {
      updatePackages();
      setIsLoading(false);
    }
  }

  const importPackage = async (file: File) => {
    if (!packageService) throw new Error("Package service not ready");

    setIsLoading(true);
    setError(null);
    try {
      const result = await packageService.import(file);
      updatePackages();
      return result;
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Failed to import package");
      setError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const importInbox = async () => {
    if (!packageService) throw new Error("Package service not ready");

    setIsLoading(true);
    setError(null);
    try {
      const result = await packageService.importFromRelay();
      updatePackages();
      return result;
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Failed to import from inbox");
      setError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const downloadExample = async (name: string, isUsable?: (pkg: TypedPackage) => Promise<boolean>) => {
    if (!packageService) throw new Error("Package service not ready");

    setIsLoading(true);
    setError(null);
    try {
      const result = PACKAGE_EXAMPLE_CATALOG && isUsable
        ? await resolveCurrentExample(packageService, PACKAGE_EXAMPLE_CATALOG, name, isUsable)
        : await packageService.downloadExample(name);
      updatePackages();
      return result;
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Failed to download example");
      setError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    packages,
    isLoading,
    error,
    updatePackages,
    importPackage,
    importPackages,
    importInbox,
    downloadExample,
  };
};
