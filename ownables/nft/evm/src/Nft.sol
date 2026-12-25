// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

import {IAnchor} from "./IAnchor.sol";

contract Nft is ERC721 {
    IAnchor public immutable anchor;
    address public immutable issuer;

    constructor(address anchorAddress) ERC721("My Ownable NFT", "OWN") {
        issuer = msg.sender;
        anchor = IAnchor(anchorAddress);
    }

    function mint(address recipient, uint256 tokenId) external {
        require(msg.sender == issuer, "Only issuer");
        _safeMint(recipient, tokenId);
    }
}
