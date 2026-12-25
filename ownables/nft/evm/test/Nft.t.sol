// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Nft} from "../src/Nft.sol";

import {MockAnchor} from "./MockAnchor.sol";

contract NftTest is Test {
    Nft internal nft;
    MockAnchor internal anchor;
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    uint256 internal constant TOKEN_ID = uint256(keccak256("Ownable test"));

    function setUp() public {
        anchor = new MockAnchor();
        nft = new Nft(address(anchor));
    }

    function testIssuerCanMint() public {
        nft.mint(alice, TOKEN_ID);
        assertEq(nft.issuer(), address(this));
        assertEq(nft.ownerOf(TOKEN_ID), alice);
    }

    function testOtherAccountCannotMint() public {
        vm.prank(alice);
        vm.expectRevert("Only issuer");
        nft.mint(alice, TOKEN_ID);
    }

    function testTransferChangesHolder() public {
        nft.mint(alice, TOKEN_ID);
        vm.prank(alice);
        nft.safeTransferFrom(alice, bob, TOKEN_ID);
        assertEq(nft.ownerOf(TOKEN_ID), bob);
    }
}
