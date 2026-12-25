use cosmwasm_std::Addr;
use cw_storage_plus::Item;
use ownable_std::{Metadata, NFT};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, JsonSchema)]
pub struct Config {}

pub const CONFIG: Item<Config> = Item::new("config");
pub const ISSUER: Item<Addr> = Item::new("issuer");
pub const NFT_ITEM: Item<NFT> = Item::new("nft");
pub const METADATA: Item<Metadata> = Item::new("metadata");
pub const PACKAGE_CID: Item<String> = Item::new("package_cid");
pub const NETWORK_ID: Item<u32> = Item::new("network_id");
