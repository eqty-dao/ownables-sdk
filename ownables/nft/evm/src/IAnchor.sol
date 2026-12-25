// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IAnchor {
    function quoteEthCost(uint256 count) external view returns (uint256);
    function emitPublicEvent(bytes32 subjectId, string calldata eventType, bytes calldata data) external payable;
}
