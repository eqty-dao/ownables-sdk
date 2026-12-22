export type { TypedOwnableInfo, NftObject } from "@ownables/core";

export interface TypedMetadata {
  name: string;
  image?: string;
  image_data?: string;
  external_url?: string;
  description?: string;
  background_color?: string;
  animation_url?: string;
  youtube_url?: string;
}

export interface TypedOwnable {
  owner: string;
  email?: string;
  name: string;
  description?: string;
  keywords?: string[];
  evmAddress: string;
  network: string;
  image: File | null;
  templateId?: string;
}
