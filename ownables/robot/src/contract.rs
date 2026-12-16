use crate::error::ContractError;
use crate::msg::{ExecuteMsg, InstantiateMsg, QueryMsg};
use crate::state::NFT_ISSUER;
use crate::state::{CONFIG, Config, METADATA, NETWORK_ID, NFT_ITEM, OWNABLE_INFO, PACKAGE_CID};
#[cfg(not(feature = "library"))]
use cosmwasm_std::{Addr, Deps, DepsMut, Env, MessageInfo, Response, StdResult};
use cosmwasm_std::{Binary, to_json_binary};
use cw2::set_contract_version;
use ownable_std::NftInfoResponse;
use ownable_std::{
    EncodePublicEventRequest, InfoResponse, Metadata, OwnableEvent, OwnableInfo, PublicEvent,
    package_title_from_name, rgb_hex,
};

// version info for migration info
const CONTRACT_NAME: &str = concat!("crates.io:", env!("CARGO_PKG_NAME"));
const CONTRACT_VERSION: &str = env!("CARGO_PKG_VERSION");

pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    set_contract_version(deps.storage, CONTRACT_NAME, CONTRACT_VERSION)?;

    let ownable_info = OwnableInfo {
        owner: info.sender.clone(),
        issuer: info.sender.clone(),
        ownable_type: Some("robot".to_string()),
    };

    let config = Config {
        consumed_ownable_ids: vec![],
        color: rgb_hex(25, 82, 114),
        has_antenna: false,
        has_speaker: false,
        has_armor: false,
    };

    let package_title = package_title_from_name(env!("CARGO_PKG_NAME"));
    let meta = Metadata {
        image: None,
        image_data: None,
        external_url: None,
        description: Some(env!("CARGO_PKG_DESCRIPTION").to_string()),
        name: Some(package_title.clone()),
        background_color: None,
        animation_url: None,
        youtube_url: None,
    };

    NETWORK_ID.save(deps.storage, &msg.network_id)?;
    CONFIG.save(deps.storage, &config.clone())?;
    let mut response = Response::new().add_attribute("method", "instantiate");
    if let Some(nft) = msg.nft {
        NFT_ITEM.save(deps.storage, &nft.into_nft(&msg.ownable_id)?)?;
        NFT_ISSUER.save(deps.storage, &info.sender)?;
    } else {
        OWNABLE_INFO.save(deps.storage, &ownable_info)?;
        response = response.add_attribute("owner", ownable_info.owner.clone());
    }
    METADATA.save(deps.storage, &meta)?;
    PACKAGE_CID.save(deps.storage, &msg.package)?;

    Ok(response
        .add_attribute("issuer", ownable_info.issuer.clone())
        .add_attribute("color", config.color))
}

pub fn execute(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    if NFT_ITEM.may_load(deps.storage)?.is_some() {
        return Err(ContractError::NotImplemented {});
    }
    match msg {
        ExecuteMsg::Transfer { to } => try_transfer(info, deps, to),
    }
}

pub fn register(
    info: MessageInfo,
    deps: DepsMut,
    event: PublicEvent,
) -> Result<Response, ContractError> {
    let _ = (info, deps);
    Err(ContractError::MatchEventError {
        val: event.event_type,
    })
}

pub fn ingest(
    info: MessageInfo,
    deps: DepsMut,
    event: OwnableEvent,
) -> Result<Response, ContractError> {
    match event.event_type.as_str() {
        "consume" => try_ingest_consume(info, deps, event),
        _ => Err(ContractError::MatchEventError {
            val: event.event_type,
        }),
    }
}

pub fn encode_public_event(request: EncodePublicEventRequest) -> Result<Vec<u8>, ContractError> {
    Err(ContractError::MatchEventError {
        val: request.event_type,
    })
}

fn try_ingest_consume(
    _info: MessageInfo,
    deps: DepsMut,
    event: OwnableEvent,
) -> Result<Response, ContractError> {
    let owner = event.source.owner.clone();
    let issuer = event.source.issuer.clone();
    let ownable_id = event.source.id.clone();
    let missing_legacy_consumed_by = event.target.is_none()
        && event
            .attributes
            .get("consumed_by")
            .and_then(|value| value.as_str())
            .is_none_or(str::is_empty);
    let color = event
        .attributes
        .get("color")
        .and_then(|value| value.as_str())
        .unwrap_or_default()
        .to_string();
    let consumable_type = event
        .attributes
        .get("consumable_type")
        .and_then(|value| value.as_str())
        .unwrap_or_default()
        .to_string();

    if consumable_type == "paint" {
        if color.is_empty() {
            return Err(ContractError::InvalidExternalEventArgs {});
        }
    }
    if ownable_id.is_empty()
        || consumable_type.is_empty()
        || issuer.is_empty()
        || missing_legacy_consumed_by
        || owner.is_empty()
    {
        return Err(ContractError::InvalidExternalEventArgs {});
    }

    let ownership = OWNABLE_INFO.load(deps.storage)?;

    // validate issuer of collection matches
    if ownership.issuer.to_string() != issuer {
        return Err(ContractError::InvalidExternalEventArgs {});
    }

    let mut config = CONFIG.load(deps.storage)?;
    match consumable_type.as_str() {
        "antenna" => {
            config.has_antenna = true;
        }
        "armor" => {
            config.has_armor = true;
        }
        "paint" => {
            config.color = color;
        }
        "speakers" => {
            config.has_speaker = true;
        }
        _ => {}
    }
    config
        .consumed_ownable_ids
        .push(Addr::unchecked(ownable_id));
    CONFIG.save(deps.storage, &config)?;

    Ok(Response::new()
        .add_attribute("method", "try_ingest_consume")
        .add_attribute("status", "success"))
}

pub fn try_transfer(info: MessageInfo, deps: DepsMut, to: Addr) -> Result<Response, ContractError> {
    let ownership =
        OWNABLE_INFO.update(deps.storage, |mut config| -> Result<_, ContractError> {
            let address = info.sender.clone();
            if address != config.owner {
                return Err(ContractError::Unauthorized {
                    val: "Unauthorized transfer attempt".to_string(),
                });
            }
            if address == to {
                return Err(ContractError::CustomError {
                    val: "Unable to transfer: Recipient address is current owner".to_string(),
                });
            }
            config.owner = to.clone();
            Ok(config)
        })?;
    Ok(Response::new()
        .add_attribute("method", "try_transfer")
        .add_attribute("new_owner", ownership.owner.to_string()))
}

pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::GetInfo {} => query_ownable_info(deps),
        QueryMsg::GetMetadata {} => query_ownable_metadata(deps),
        QueryMsg::GetWidgetState {} => query_ownable_widget_state(deps),
        QueryMsg::IsConsumerOf {
            issuer,
            consumable_type,
        } => query_is_consumer_of(deps, issuer, consumable_type),
    }
}

fn query_is_consumer_of(deps: Deps, issuer: Addr, consumable_type: String) -> StdResult<Binary> {
    let ownable_info = OWNABLE_INFO.load(deps.storage)?;

    let can_consume = match consumable_type.as_str() {
        "antenna" => true,
        "armor" => true,
        "paint" => true,
        "speakers" => true,
        _ => false,
    };
    let same_issuer = ownable_info.issuer == issuer;
    to_json_binary(&(can_consume && same_issuer))
}

fn query_ownable_widget_state(deps: Deps) -> StdResult<Binary> {
    let widget_config = CONFIG.load(deps.storage)?;
    to_json_binary(&widget_config)
}

fn query_ownable_info(deps: Deps) -> StdResult<Binary> {
    if let Some(nft) = NFT_ITEM.may_load(deps.storage)? {
        return to_json_binary(&NftInfoResponse {
            issuer: NFT_ISSUER.load(deps.storage)?,
            nft,
            ownable_type: "robot".to_string(),
        });
    }
    let nft = NFT_ITEM.may_load(deps.storage)?;
    let ownable_info = OWNABLE_INFO.load(deps.storage)?;
    to_json_binary(&InfoResponse {
        owner: ownable_info.owner,
        issuer: ownable_info.issuer,
        nft,
        ownable_type: ownable_info.ownable_type,
    })
}

fn query_ownable_metadata(deps: Deps) -> StdResult<Binary> {
    let meta = METADATA.load(deps.storage)?;
    to_json_binary(&meta)
}

#[cfg(test)]
mod tests {
    use super::{ingest, instantiate, register};
    use crate::msg::InstantiateMsg;
    use crate::state::CONFIG;
    use cosmwasm_std::testing::{mock_dependencies, mock_env};
    use cosmwasm_std::{Addr, MessageInfo};
    use ownable_std::{OwnableEvent, PublicEvent};
    use serde_json::json;

    fn test_info(sender: &str) -> MessageInfo {
        MessageInfo {
            sender: Addr::unchecked(sender),
            funds: vec![],
        }
    }

    #[test]
    fn register_rejects_all_event_types() {
        let mut deps = mock_dependencies();
        let event = PublicEvent {
            source: "0xsource".to_string(),
            event_type: "unknown".to_string(),
            data: vec![0x01, 0x02].into(),
            block_number: 1,
            transaction_hash: vec![0xaa].into(),
            transaction_index: 0,
            log_index: 0,
        };

        let err = register(test_info("owner"), deps.as_mut(), event).unwrap_err();
        assert_eq!(err.to_string(), "Unknown event type: \"unknown\"");
    }

    #[test]
    fn ingest_consume_updates_robot_config_for_both_wire_formats() {
        let modern = json!({
            "type": "consume",
            "source": {
                "id": "paint-ownable",
                "owner": "issuer",
                "issuer": "issuer",
                "event": "consume-event-hash"
            },
            "target": { "id": "robot-id" },
            "attributes": {
                "consumable_type": "paint",
                "color": "#ff00ff"
            }
        });
        let legacy = json!({
            "eventType": "consume",
            "source": {
                "id": "paint-ownable",
                "owner": "issuer",
                "issuer": "issuer"
            },
            "attributes": {
                "consumed_by": "robot-owner",
                "consumable_type": "paint",
                "color": "#ff00ff"
            }
        });

        for message in [modern, legacy] {
            let mut deps = mock_dependencies();
            instantiate(
                deps.as_mut(),
                mock_env(),
                test_info("issuer"),
                InstantiateMsg {
                    ownable_id: "robot-id".to_string(),
                    package: "pkg".to_string(),
                    network_id: 1,
                    ownable_type: None,
                    nft: None,
                },
            )
            .unwrap();

            let event: OwnableEvent = serde_json::from_value(message).unwrap();
            ingest(test_info("wallet"), deps.as_mut(), event).unwrap();

            let config = CONFIG.load(&deps.storage).unwrap();
            assert_eq!(config.color, "#ff00ff");
            assert_eq!(
                config.consumed_ownable_ids,
                vec![Addr::unchecked("paint-ownable")]
            );
            assert!(!config.has_antenna);
            assert!(!config.has_armor);
            assert!(!config.has_speaker);
        }
    }

    #[test]
    fn ingest_consume_requires_source_id() {
        let mut deps = mock_dependencies();
        instantiate(
            deps.as_mut(),
            mock_env(),
            test_info("issuer"),
            InstantiateMsg {
                ownable_id: "robot-id".to_string(),
                package: "pkg".to_string(),
                network_id: 1,
                ownable_type: None,
                nft: None,
            },
        )
        .unwrap();

        let event: OwnableEvent = serde_json::from_value(json!({
            "eventType": "consume",
            "source": { "id": "", "owner": "issuer", "issuer": "issuer" },
            "attributes": {
                "consumed_by": "robot-owner",
                "consumable_type": "antenna"
            }
        }))
        .unwrap();

        let err = ingest(test_info("wallet"), deps.as_mut(), event).unwrap_err();
        assert_eq!(err.to_string(), "Invalid external event args");
    }
}
