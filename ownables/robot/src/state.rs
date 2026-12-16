use cosmwasm_std::Addr;
use cw_storage_plus::Item;
use ownable_std::{Metadata, NFT, OwnableInfo};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, JsonSchema)]
pub struct Config {
    // None if still available to consumption
    pub consumed_ownable_ids: Vec<Addr>,
    pub color: String,
    pub has_antenna: bool,
    pub has_speaker: bool,
    pub has_armor: bool,
}

pub const CONFIG: Item<Config> = Item::new("config");
pub const OWNABLE_INFO: Item<OwnableInfo> = Item::new("ownable_info");
pub const METADATA: Item<Metadata> = Item::new("metadata");
pub const NFT_ITEM: Item<NFT> = Item::new("nft");
pub const PACKAGE_CID: Item<String> = Item::new("package_cid");
pub const NETWORK_ID: Item<u32> = Item::new("network_id");

// NFT-mode issuer is independent of ERC-721 ownership.
pub const NFT_ISSUER: Item<cosmwasm_std::Addr> = Item::new("nft_issuer");
