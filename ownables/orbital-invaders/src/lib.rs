use cosmwasm_std::{Addr, MessageInfo, Response, to_json_binary};
use cw_storage_plus::Item;
use ownable_std::abi::{AbiResponse, AbiResultPayload, HostAbiError, cbor_from_slice, cbor_to_vec};
use ownable_std::{
    IdbStateDump, InfoResponse, Metadata, OwnableInfo, load_owned_deps, ownable_host_abi_v1,
};
use ownable_std_macros::{
    ownables_instantiate_msg, ownables_query_info, ownables_query_metadata,
    ownables_query_widget_state, ownables_transfer,
};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

const SHIPS: Item<Vec<Ship>> = Item::new("ships");
const INFO: Item<OwnableInfo> = Item::new("ownable_info");

#[derive(Deserialize, Serialize)]
struct Ship {
    source: String,
    manifest: String,
}

#[derive(Serialize)]
struct WidgetState {
    ships: Vec<Ship>,
}

#[derive(Deserialize)]
struct IngestRequest {
    msg: ShipEvent,
    mem: IdbStateDump,
}

#[derive(Deserialize)]
struct ShipEvent {
    #[serde(rename = "type")]
    kind: String,
    source: ShipSource,
    attributes: ShipAttributes,
    files: ShipFiles,
}

#[derive(Deserialize)]
struct ShipSource {
    id: String,
}

#[derive(Deserialize)]
struct ShipAttributes {
    consumable_type: String,
    ship_manifest: String,
}

#[derive(Deserialize)]
struct ShipFiles {
    assets: Vec<String>,
}

#[ownables_instantiate_msg]
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq, JsonSchema)]
pub struct InstantiateMsg {}

#[ownables_transfer]
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum ExecuteMsg {}

#[ownables_query_info]
#[ownables_query_metadata]
#[ownables_query_widget_state]
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum QueryMsg {
    IsConsumerOf {
        issuer: Addr,
        consumable_type: String,
    },
}

#[derive(Deserialize)]
struct InstantiateRequest {
    msg: InstantiateMsg,
    info: MessageInfo,
}

#[derive(Deserialize)]
struct ExecuteRequest {
    msg: ExecuteMsg,
    info: MessageInfo,
    mem: IdbStateDump,
}

#[derive(Deserialize)]
struct QueryRequest {
    msg: QueryMsg,
    mem: IdbStateDump,
}

fn instantiate(input: &[u8]) -> Result<Vec<u8>, HostAbiError> {
    let request: InstantiateRequest = cbor_from_slice(input)?;
    if request.msg.nft.is_some() {
        return Err(HostAbiError::from_display("NFT issuance is unavailable"));
    }
    let mut deps = load_owned_deps(None);
    let owner = request.info.sender;
    INFO.save(
        &mut deps.storage,
        &OwnableInfo {
            issuer: owner.clone(),
            owner: owner.clone(),
            ownable_type: Some("game".into()),
        },
    )
    .map_err(HostAbiError::from_display)?;
    let response = Response::<cosmwasm_std::Empty>::new()
        .add_attribute("method", "instantiate")
        .add_attribute("owner", owner.clone())
        .add_attribute("issuer", owner);
    cbor_to_vec(&AbiResultPayload {
        result: cbor_to_vec(&AbiResponse::from(response))?,
        mem: Some(IdbStateDump::from(deps.storage)),
    })
}

fn execute(input: &[u8]) -> Result<Vec<u8>, HostAbiError> {
    let request: ExecuteRequest = cbor_from_slice(input)?;
    let mut deps = load_owned_deps(Some(request.mem));
    let ExecuteMsg::Transfer { to } = request.msg;
    let mut info = INFO
        .load(&deps.storage)
        .map_err(HostAbiError::from_display)?;
    if info.owner != request.info.sender || info.owner == to {
        return Err(HostAbiError::from_display("Invalid transfer"));
    }
    info.owner = to.clone();
    INFO.save(&mut deps.storage, &info)
        .map_err(HostAbiError::from_display)?;
    let response = Response::<cosmwasm_std::Empty>::new()
        .add_attribute("method", "try_transfer")
        .add_attribute("new_owner", to);
    cbor_to_vec(&AbiResultPayload {
        result: cbor_to_vec(&AbiResponse::from(response))?,
        mem: Some(IdbStateDump::from(deps.storage)),
    })
}

fn query(input: &[u8]) -> Result<Vec<u8>, HostAbiError> {
    let request: QueryRequest = cbor_from_slice(input)?;
    let deps = load_owned_deps(Some(request.mem));
    let response = match request.msg {
        QueryMsg::GetInfo {} => {
            let info = INFO
                .load(&deps.storage)
                .map_err(HostAbiError::from_display)?;
            to_json_binary(&InfoResponse {
                owner: info.owner,
                issuer: info.issuer,
                nft: None,
                ownable_type: info.ownable_type,
            })
        }
        QueryMsg::GetMetadata {} => to_json_binary(&Metadata {
            name: Some("Orbital Invaders".into()),
            description: Some(env!("CARGO_PKG_DESCRIPTION").into()),
            ..Metadata::default()
        }),
        QueryMsg::GetWidgetState {} => to_json_binary(&WidgetState {
            ships: SHIPS
                .may_load(&deps.storage)
                .map_err(HostAbiError::from_display)?
                .unwrap_or_default(),
        }),
        QueryMsg::IsConsumerOf {
            consumable_type, ..
        } => to_json_binary(&(consumable_type == "orbital_ship")),
    }
    .map_err(HostAbiError::from_display)?;
    cbor_to_vec(&AbiResultPayload {
        result: response.to_vec(),
        mem: None,
    })
}

fn ingest(input: &[u8]) -> Result<Vec<u8>, HostAbiError> {
    let IngestRequest { msg: event, mem } = cbor_from_slice(input)?;
    if event.kind != "consume"
        || event.attributes.consumable_type != "orbital_ship"
        || !event.files.assets.contains(&event.attributes.ship_manifest)
    {
        return Err(HostAbiError::from_display("Invalid ship plugin"));
    }
    let mut deps = load_owned_deps(Some(mem));
    let mut ships = SHIPS
        .may_load(&deps.storage)
        .map_err(HostAbiError::from_display)?
        .unwrap_or_default();
    if ships.iter().any(|ship| ship.source == event.source.id) {
        return Err(HostAbiError::from_display("Ship plugin already installed"));
    }
    ships.push(Ship {
        source: event.source.id,
        manifest: event.attributes.ship_manifest,
    });
    SHIPS
        .save(&mut deps.storage, &ships)
        .map_err(HostAbiError::from_display)?;
    cbor_to_vec(&AbiResultPayload {
        result: cbor_to_vec(&AbiResponse::from(Response::<cosmwasm_std::Empty>::new()))?,
        mem: Some(IdbStateDump::from(deps.storage)),
    })
}

fn unsupported_event(_: &[u8]) -> Result<Vec<u8>, HostAbiError> {
    Err(HostAbiError::from_display(
        "This Ownable does not accept events",
    ))
}

ownable_host_abi_v1!(
    instantiate = instantiate,
    execute = execute,
    query = query,
    register = unsupported_event,
    ingest = ingest,
    encode_public_event = unsupported_event,
);
