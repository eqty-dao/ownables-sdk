use crate::contract::{execute, query};
use crate::error::ContractError;
use crate::msg::QueryMsg;
use crate::utils::{EmptyApi, EmptyQuerier};
use crate::{ExecuteMsg, InstantiateMsg, create_env, instantiate};
use cosmwasm_std::Uint128;
use cosmwasm_std::testing::{mock_env, mock_info};
use cosmwasm_std::{Addr, Binary, MemoryStorage, MessageInfo, OwnedDeps, Response};
use ownable_std::NFT;
use std::collections::HashMap;
use std::marker::PhantomData;

const PUBLIC_KEY: &str = "v3KjemAaDRYztCiwdT9X72waHdpTq6tHBxyqqCBfFCf7";

struct CommonTest {
    deps: OwnedDeps<MemoryStorage, EmptyApi, EmptyQuerier>,
    info: MessageInfo,
    res: Response,
}
fn setup_test(network: String) -> CommonTest {
    let mut deps = OwnedDeps {
        storage: MemoryStorage::default(),
        api: EmptyApi::default(),
        querier: EmptyQuerier::default(),
        custom_query_type: PhantomData,
    };
    let info = mock_info(PUBLIC_KEY, &[]);
    let nft = NFT {
        id: Uint128::one(),
        network: network.to_string(),
        address: "nft-contract-address".to_string(),
        lock_service: None,
    };
    let msg = InstantiateMsg {
        ownable_id: "2bJ69cFXzS8AJTcCmzjc9oeHZmBrmMVUr8svJ1mTGpho9izYrbZjrMr9q1YwvY".to_string(),
        nft: Some(nft),
        network_id: 84,
        image: None,
        image_data: None,
        external_url: None,
        description: Some("Drink a colorful potion".to_string()),
        name: Some("Potion".to_string()),
        background_color: None,
        animation_url: None,
        youtube_url: None,
    };

    let res: Response = instantiate(deps.as_mut(), mock_env(), info.clone(), msg).unwrap();

    CommonTest { deps, info, res }
}

#[test]
fn test_initialize() {
    let CommonTest {
        deps: _,
        info: _,
        res,
    } = setup_test("eip155:1".to_string());

    assert_eq!(0, res.messages.len());
    assert_eq!(
        res.attributes.get(0).unwrap().value,
        "instantiate".to_string()
    );
    assert_eq!(res.attributes.get(1).unwrap().value, PUBLIC_KEY.to_string());
    assert_eq!(res.attributes.get(2).unwrap().value, PUBLIC_KEY.to_string());
    assert!(res.attributes.get(3).unwrap().value.starts_with("#"));
    assert_eq!(res.attributes.get(3).unwrap().value.len(), 7);
    assert_eq!(res.attributes.get(4).unwrap().value, "100".to_string());
}

#[test]
fn test_drink() {
    let CommonTest {
        mut deps,
        info,
        res: _,
    } = setup_test("eip155:1".to_string());
    let deps = deps.as_mut();

    let msg = ExecuteMsg::Consume { amount: 50 };
    let res: Response = execute(deps, mock_env(), info, msg).unwrap();

    assert_eq!(0, res.messages.len());
    assert_eq!(
        res.attributes.get(0).unwrap().value,
        "try_drink".to_string()
    );
    assert_eq!(res.attributes.get(1).unwrap().value, "50".to_string());
}

#[test]
fn test_drink_unauthorized() {
    let CommonTest {
        mut deps,
        mut info,
        res: _,
    } = setup_test("eip155:1".to_string());
    let deps = deps.as_mut();
    info.sender = Addr::unchecked("not-the-owner".to_string());
    let msg = ExecuteMsg::Consume { amount: 50 };

    let err: ContractError = execute(deps, mock_env(), info, msg).unwrap_err();

    let _expected_err = ContractError::Unauthorized {
        val: "Unable to drink potion".to_string(),
    };
    assert!(matches!(err, _expected_err));
}

#[test]
fn test_drink_too_much() {
    let CommonTest {
        mut deps,
        info,
        res: _,
    } = setup_test("eip155:1".to_string());
    let deps = deps.as_mut();
    let msg = ExecuteMsg::Consume { amount: 150 };

    let err: ContractError = execute(deps, mock_env(), info, msg).unwrap_err();

    let _expected_err_val = "attempt to drink more than possible".to_string();
    assert!(matches!(
        err,
        ContractError::CustomError {
            val: _expected_err_val
        }
    ));
}

#[test]
fn test_transfer() {
    let CommonTest {
        mut deps,
        info,
        res: _,
    } = setup_test("eip155:1".to_string());
    let deps = deps.as_mut();

    let msg = ExecuteMsg::Transfer {
        to: Addr::unchecked("other-owner-1"),
    };

    let res: Response = execute(deps, mock_env(), info, msg).unwrap();

    assert_eq!(
        res.attributes.get(0).unwrap().value,
        "try_transfer".to_string()
    );
    assert_eq!(
        res.attributes.get(1).unwrap().value,
        "other-owner-1".to_string()
    );
}

#[test]
fn test_transfer_unauthorized() {
    let CommonTest {
        mut deps,
        mut info,
        res: _,
    } = setup_test("eip155:1".to_string());
    let deps = deps.as_mut();
    info.sender = Addr::unchecked("not-the-owner".to_string());
    let msg = ExecuteMsg::Transfer {
        to: Addr::unchecked("not-the-owner"),
    };

    let err: ContractError = execute(deps, mock_env(), info, msg).unwrap_err();

    let _expected_err = ContractError::Unauthorized {
        val: "Unauthorized transfer attempt".to_string(),
    };
    assert!(matches!(err, _expected_err));
}

#[test]
fn test_query_config() {
    let CommonTest {
        deps,
        info: _,
        res: _,
    } = setup_test("eip155:1".to_string());

    let msg = QueryMsg::GetOwnableConfig {};
    let resp: Binary = query(deps.as_ref(), create_env(), msg).unwrap();
    let json: String =
        "{\"current_amount\":100,\"max_capacity\":100,\"color\":\"#11D539\"}".to_string();
    let expected_binary = Binary::from(json.as_bytes());

    assert_eq!(resp, expected_binary);
}

#[test]
fn test_query_ownership() {
    let CommonTest {
        deps,
        info: _,
        res: _,
    } = setup_test("eip155:1".to_string());

    let msg = QueryMsg::GetOwnership {};
    let resp: Binary = query(deps.as_ref(), create_env(), msg).unwrap();
    let json: String = "{\"owner\":\"3NBd71MErsjwmStnj8PQECHP1JL2jvuY2HW\",\"issuer\":\"3NBd71MErsjwmStnj8PQECHP1JL2jvuY2HW\"}".to_string();
    let expected_binary = Binary::from(json.as_bytes());

    assert_eq!(resp, expected_binary);
}

#[test]
fn test_query_metadata() {
    let CommonTest {
        deps,
        info: _,
        res: _,
    } = setup_test("eip155:1".to_string());

    let msg = QueryMsg::GetOwnableMetadata {};
    let resp: Binary = query(deps.as_ref(), create_env(), msg).unwrap();
    let json: String = "{\"image\":null,\"image_data\":null,\"external_url\":null,\"description\":\"Ownable potion that can be drinkd\",\"name\":\"Potion\",\"background_color\":null,\"animation_url\":null,\"youtube_url\":null}".to_string();
    let expected_binary = Binary::from(json.as_bytes());

    assert_eq!(resp, expected_binary);
}
