import type { NftContractActions } from "@ownables/core";

export interface TypedPackageCapabilities {
  isDynamic: boolean;
  hasMetadata: boolean;
  hasWidgetState: boolean;
  hasAttachments: boolean;
  isClosable: boolean;
  isConsumable: boolean;
  isConsumer: boolean;
  isTransferable: boolean;
}

export interface TypedPackage extends TypedPackageCapabilities {
  title: string;
  detail?;
  contractActions?: NftContractActions;
  name: string;
  version?: string;
  ownablesAbi?: string;
  wireFormat?: string;
  description?: string;
  cid: string;
  chain?;
  isNotLocal?: boolean;
  uniqueMessageHash?: string;
  versions: Array<{ date: Date; cid: string; uniqueMessageHash?: string }>;
  keywords?: string[];
}

export interface TypedPackageStub {
  title: string;
  name: string;
  description?: string;
  stub: true;
  isNotLocal?: boolean;
}
