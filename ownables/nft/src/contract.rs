use cosmwasm_std::{Binary, Deps, DepsMut, Env, MessageInfo, Response, StdResult, to_json_binary};
use cw2::set_contract_version;
use ownable_std::{
    EncodePublicEventRequest, Metadata, NftInfoResponse, OwnableEvent, PublicEvent,
    package_title_from_name,
};

use crate::error::ContractError;
use crate::msg::{ExecuteMsg, InstantiateMsg, QueryMsg};
use crate::state::{CONFIG, Config, ISSUER, METADATA, NETWORK_ID, NFT_ITEM, PACKAGE_CID};

pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    let nft = msg
        .nft
        .ok_or_else(|| ContractError::CustomError {
            val: "An NFT binding is required".to_string(),
        })?
        .into_nft(&msg.ownable_id)?;
    set_contract_version(
        deps.storage,
        env!("CARGO_PKG_NAME"),
        env!("CARGO_PKG_VERSION"),
    )?;
    ISSUER.save(deps.storage, &info.sender)?;
    NFT_ITEM.save(deps.storage, &nft)?;
    NETWORK_ID.save(deps.storage, &msg.network_id)?;
    PACKAGE_CID.save(deps.storage, &msg.package)?;
    CONFIG.save(deps.storage, &Config {})?;
    METADATA.save(
        deps.storage,
        &Metadata {
            name: Some(package_title_from_name(env!("CARGO_PKG_NAME"))),
            description: Some(env!("CARGO_PKG_DESCRIPTION").to_string()),
            image: None,
            image_data: None,
            external_url: None,
            background_color: None,
            animation_url: None,
            youtube_url: None,
        },
    )?;
    Ok(Response::new().add_attribute("method", "instantiate"))
}

pub fn execute(
    _deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {}
}

pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::GetInfo {} => to_json_binary(&NftInfoResponse {
            issuer: ISSUER.load(deps.storage)?,
            nft: NFT_ITEM.load(deps.storage)?,
            ownable_type: "nft".to_string(),
        }),
        QueryMsg::GetMetadata {} => to_json_binary(&METADATA.load(deps.storage)?),
        QueryMsg::GetWidgetState {} => to_json_binary(&CONFIG.load(deps.storage)?),
    }
}

pub fn register(
    _info: MessageInfo,
    _deps: DepsMut,
    event: PublicEvent,
) -> Result<Response, ContractError> {
    Err(ContractError::MatchEventError {
        val: event.event_type,
    })
}

pub fn ingest(
    info: MessageInfo,
    deps: DepsMut,
    event: OwnableEvent,
) -> Result<Response, ContractError> {
    let _ = (info, deps);
    Err(ContractError::MatchEventError {
        val: event.event_type,
    })
}

pub fn encode_public_event(request: EncodePublicEventRequest) -> Result<Vec<u8>, ContractError> {
    Err(ContractError::MatchEventError {
        val: request.event_type,
    })
}
