use cosmwasm_std::testing::{mock_dependencies, mock_env};
use cosmwasm_std::{Addr, DepsMut, MessageInfo};
use ownable_std::{NftInfoResponse, NftInput};

use crate::contract::{instantiate, query};
use crate::msg::{InstantiateMsg, QueryMsg};

const COLLECTION: &str = "0x1111111111111111111111111111111111111111";

fn info() -> MessageInfo {
    MessageInfo {
        sender: Addr::unchecked("issuer"),
        funds: vec![],
    }
}

fn init(deps: DepsMut) {
    instantiate(
        deps,
        mock_env(),
        info(),
        InstantiateMsg {
            ownable_id: "00".into(),
            ownable_type: Some("nft".into()),
            network_id: 84532,
            package: "test-package".into(),
            nft: Some(NftInput {
                network: "eip155:84532".into(),
                address: COLLECTION.into(),
            }),
        },
    )
    .unwrap();
}

#[test]
fn derives_token_id_and_returns_ownerless_binding() {
    let mut deps = mock_dependencies();
    init(deps.as_mut());
    let response = query(deps.as_ref(), mock_env(), QueryMsg::GetInfo {}).unwrap();
    let result: NftInfoResponse = cosmwasm_std::from_json(response).unwrap();
    let expected = NftInput {
        network: "eip155:84532".into(),
        address: COLLECTION.into(),
    }
    .into_nft("00")
    .unwrap();
    assert_eq!(result.nft, expected);
    assert_eq!(result.issuer, Addr::unchecked("issuer"));
}
