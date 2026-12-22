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
    package_title_from_name,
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
        ownable_type: Some("basic".to_string()),
    };

    let package_title = package_title_from_name(env!("CARGO_PKG_NAME"));
    let metadata = Metadata {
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
    CONFIG.save(deps.storage, &Config {})?;
    let mut response = Response::new().add_attribute("method", "instantiate");
    if let Some(nft) = msg.nft {
        NFT_ITEM.save(deps.storage, &nft.into_nft(&msg.ownable_id)?)?;
        NFT_ISSUER.save(deps.storage, &info.sender)?;
    } else {
        OWNABLE_INFO.save(deps.storage, &ownable_info)?;
        response = response.add_attribute("owner", ownable_info.owner.clone());
    }
    METADATA.save(deps.storage, &metadata)?;
    PACKAGE_CID.save(deps.storage, &msg.package)?;

    Ok(response.add_attribute("issuer", ownable_info.issuer.clone()))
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

pub fn try_transfer(info: MessageInfo, deps: DepsMut, to: Addr) -> Result<Response, ContractError> {
    let address = info.sender.clone();

    OWNABLE_INFO.update(deps.storage, |mut config| -> Result<_, ContractError> {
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
        .add_attribute("new_owner", to.to_string()))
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

pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::GetInfo {} => query_ownable_info(deps),
        QueryMsg::GetMetadata {} => query_ownable_metadata(deps),
        QueryMsg::GetWidgetState {} => query_ownable_widget_state(deps),
    }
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
            ownable_type: "basic".to_string(),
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
    let cw721 = METADATA.load(deps.storage)?;
    to_json_binary(&Metadata {
        image: cw721.image,
        image_data: cw721.image_data,
        external_url: cw721.external_url,
        description: cw721.description,
        name: cw721.name,
        background_color: cw721.background_color,
        animation_url: cw721.animation_url,
        youtube_url: cw721.youtube_url,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use cosmwasm_std::testing::{mock_dependencies, mock_env};
    use cosmwasm_std::{Uint256, from_json};
    use ownable_std::NftInput;

    #[test]
    fn forging_derives_nft_id_before_minting() {
        let mut deps = mock_dependencies();
        instantiate(
            deps.as_mut(),
            mock_env(),
            MessageInfo {
                sender: Addr::unchecked("issuer"),
                funds: vec![],
            },
            InstantiateMsg {
                ownable_id: "00".into(),
                package: "test-package".into(),
                ownable_type: Some("basic".into()),
                network_id: 1,
                nft: Some(NftInput {
                    network: "eip155:84532".into(),
                    address: "nft-contract".into(),
                }),
            },
        )
        .unwrap();
        let info: NftInfoResponse =
            from_json(query(deps.as_ref(), mock_env(), QueryMsg::GetInfo {}).unwrap()).unwrap();
        let nft = info.nft;
        let expected = Uint256::from_be_bytes([
            0xbc, 0x36, 0x78, 0x9e, 0x7a, 0x1e, 0x28, 0x14, 0x36, 0x46, 0x42, 0x29, 0x82, 0x8f,
            0x81, 0x7d, 0x66, 0x12, 0xf7, 0xb4, 0x77, 0xd6, 0x65, 0x91, 0xff, 0x96, 0xa9, 0xe0,
            0x64, 0xbc, 0xc9, 0x8a,
        ]);
        assert_eq!(nft.id, expected);
        assert_eq!(nft.address, "nft-contract");
    }
}
