// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IAnchor} from "../src/IAnchor.sol";

contract MockAnchor is IAnchor {
    event PublicEvent(bytes32 indexed subjectId, address indexed source, string eventType, bytes data, uint64 timestamp);

    function quoteEthCost(uint256 count) public pure returns (uint256) {
        return count * 0.000001 ether;
    }

    function emitPublicEvent(bytes32 subjectId, string calldata eventType, bytes calldata data) external payable {
        require(msg.value == quoteEthCost(1), "Incorrect fee");
        emit PublicEvent(subjectId, msg.sender, eventType, data, uint64(block.timestamp));
    }
}
