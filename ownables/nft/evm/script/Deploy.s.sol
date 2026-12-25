// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script} from "forge-std/Script.sol";
import {Nft} from "../src/Nft.sol";

contract Deploy is Script {
    function run() external returns (Nft nft) {
        address anchor = block.chainid == 84532
            ? address(0xe518BB784B8cB17e6F16e445A9275A16d61700b5)
            : vm.envAddress("ANCHOR_ADDRESS");
        vm.startBroadcast();
        nft = new Nft(anchor);
        vm.stopBroadcast();
    }
}
