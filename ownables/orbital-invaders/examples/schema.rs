use std::{env::current_dir, fs::create_dir_all};

use cosmwasm_schema::{export_schema, remove_schemas, schema_for};
use ownable_orbital_invaders::{ExecuteMsg, InstantiateMsg, QueryMsg};
use ownable_std::{InfoResponse, Metadata};

fn main() {
    let output = current_dir().unwrap().join("schema");
    create_dir_all(&output).unwrap();
    remove_schemas(&output).unwrap();
    export_schema(&schema_for!(InstantiateMsg), &output);
    export_schema(&schema_for!(ExecuteMsg), &output);
    export_schema(&schema_for!(QueryMsg), &output);
    export_schema(&schema_for!(InfoResponse), &output);
    export_schema(&schema_for!(Metadata), &output);
}
