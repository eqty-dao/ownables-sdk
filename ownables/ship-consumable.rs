use cosmwasm_std::{Addr, MessageInfo, Response, to_json_binary};
use cw_storage_plus::Item;
use ownable_std::abi::{AbiResponse, AbiResultPayload, HostAbiError, cbor_from_slice, cbor_to_vec};
use ownable_std::{
    IdbStateDump, InfoResponse, Metadata, OwnableInfo, load_owned_deps, ownable_host_abi_v1,
    package_title_from_name,
};
use ownable_std_macros::{
    ownables_consume, ownables_instantiate_msg, ownables_query_consumed, ownables_query_info,
    ownables_query_metadata, ownables_query_widget_state, ownables_transfer,
};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

const CONSUMED: Item<bool> = Item::new("consumed");
const INFO: Item<OwnableInfo> = Item::new("ownable_info");

#[derive(Serialize)]
struct WidgetState {}

#[ownables_instantiate_msg]
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq, JsonSchema)]
pub struct InstantiateMsg {}

#[ownables_transfer]
#[ownables_consume]
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum ExecuteMsg {}

#[ownables_query_info]
#[ownables_query_metadata]
#[ownables_query_widget_state]
#[ownables_query_consumed]
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum QueryMsg {}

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
            ownable_type: Some("orbital_ship".into()),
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
    let mut info = INFO
        .load(&deps.storage)
        .map_err(HostAbiError::from_display)?;
    if info.owner != request.info.sender
        || CONSUMED
            .may_load(&deps.storage)
            .map_err(HostAbiError::from_display)?
            .unwrap_or(false)
    {
        return Err(HostAbiError::from_display(
            "Only the owner of an unused ship can use or transfer it",
        ));
    }
    let response = match request.msg {
        ExecuteMsg::Transfer { to } => {
            if info.owner == to {
                return Err(HostAbiError::from_display("Invalid transfer"));
            }
            info.owner = to.clone();
            INFO.save(&mut deps.storage, &info)
                .map_err(HostAbiError::from_display)?;
            Response::<cosmwasm_std::Empty>::new()
                .add_attribute("method", "try_transfer")
                .add_attribute("new_owner", to)
        }
        ExecuteMsg::Consume { consumer_id } => {
            let target =
                consumer_id.ok_or_else(|| HostAbiError::from_display("A consumer is required"))?;
            CONSUMED
                .save(&mut deps.storage, &true)
                .map_err(HostAbiError::from_display)?;
            Response::new().add_event(
                cosmwasm_std::Event::new("consume")
                    .add_attribute("consumer_id", target)
                    .add_attribute("consumable_type", "orbital_ship")
                    .add_attribute("ship_manifest", "ship.json")
                    .add_attribute(
                        "consume_files",
                        r#"{"assets":["ship.json","ship.svg"],"attachments":[]}"#,
                    ),
            )
        }
    };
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
            name: Some(package_title_from_name(env!("CARGO_PKG_NAME"))),
            description: Some(env!("CARGO_PKG_DESCRIPTION").into()),
            ..Metadata::default()
        }),
        QueryMsg::IsConsumed {} => to_json_binary(
            &CONSUMED
                .may_load(&deps.storage)
                .map_err(HostAbiError::from_display)?
                .unwrap_or(false),
        ),
        QueryMsg::GetWidgetState {} => to_json_binary(&WidgetState {}),
    }
    .map_err(HostAbiError::from_display)?;
    cbor_to_vec(&AbiResultPayload {
        result: response.to_vec(),
        mem: None,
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
    ingest = unsupported_event,
    encode_public_event = unsupported_event,
);
