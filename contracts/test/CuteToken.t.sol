// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/CuteToken.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract CuteTokenTest is Test {
    CuteToken token;
    address treasury = makeAddr("treasury");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    function setUp() public {
        token = new CuteToken(treasury);
    }

    function test_FixedSupplyMintedToTreasury() public view {
        assertEq(token.totalSupply(), 1_000_000_000 ether);
        assertEq(token.balanceOf(treasury), 1_000_000_000 ether);
        assertEq(token.MAX_SUPPLY(), 1_000_000_000 ether);
    }

    function test_Metadata() public view {
        assertEq(token.name(), "Finiliar CUTE");
        assertEq(token.symbol(), "CUTE");
        assertEq(token.decimals(), 18);
    }

    function test_NoMintFunction() public view {
        // There is deliberately no mint() — supply is fixed. This test documents
        // that intent; totalSupply must always equal MAX_SUPPLY.
        assertEq(token.totalSupply(), token.MAX_SUPPLY());
    }

    function test_TreasuryCanAirdropEqual() public {
        address[] memory rcpts = new address[](2);
        rcpts[0] = alice;
        rcpts[1] = bob;
        vm.prank(treasury);
        token.airdropEqual(rcpts, 100 ether);
        assertEq(token.balanceOf(alice), 100 ether);
        assertEq(token.balanceOf(bob), 100 ether);
        assertEq(token.balanceOf(treasury), 1_000_000_000 ether - 200 ether);
        // Supply unchanged — airdrop transfers, never mints.
        assertEq(token.totalSupply(), 1_000_000_000 ether);
    }

    function test_AirdropVaryingAmounts() public {
        address[] memory rcpts = new address[](2);
        rcpts[0] = alice;
        rcpts[1] = bob;
        uint256[] memory amts = new uint256[](2);
        amts[0] = 10 ether;
        amts[1] = 25 ether;
        vm.prank(treasury);
        token.airdrop(rcpts, amts);
        assertEq(token.balanceOf(alice), 10 ether);
        assertEq(token.balanceOf(bob), 25 ether);
    }

    function test_AirdropLengthMismatchReverts() public {
        address[] memory rcpts = new address[](2);
        uint256[] memory amts = new uint256[](1);
        vm.prank(treasury);
        vm.expectRevert("length mismatch");
        token.airdrop(rcpts, amts);
    }

    function test_NonOwnerCannotAirdrop() public {
        address[] memory rcpts = new address[](1);
        rcpts[0] = bob;
        vm.prank(alice);
        vm.expectRevert(); // Ownable: caller is not the owner
        token.airdropEqual(rcpts, 1 ether);
    }

    function test_StandardTransferWorks() public {
        vm.prank(treasury);
        token.transfer(alice, 50 ether);
        assertEq(token.balanceOf(alice), 50 ether);
        vm.prank(alice);
        token.transfer(bob, 20 ether);
        assertEq(token.balanceOf(alice), 30 ether);
        assertEq(token.balanceOf(bob), 20 ether);
    }

    function test_ConstructorRejectsZeroTreasury() public {
        // OZ Ownable rejects the zero owner before the body runs.
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableInvalidOwner.selector, address(0)));
        new CuteToken(address(0));
    }
}
