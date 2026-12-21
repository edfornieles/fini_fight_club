// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/CuteToken.sol";

/**
 * Deploy CUTE$ to Base Sepolia (testnet) or Base mainnet.
 *
 * The full fixed supply mints to TREASURY_ADDRESS at deploy. Set:
 *   TREASURY_ADDRESS = the wallet that will hold + distribute CUTE (your treasury)
 *   DEPLOYER_KEY     = the private key that pays gas (can equal treasury)
 *
 * Testnet:
 *   forge script script/Deploy.s.sol:Deploy \
 *     --rpc-url base_sepolia --broadcast --verify
 *
 * Mainnet (only after audit + legal sign-off):
 *   forge script script/Deploy.s.sol:Deploy --rpc-url base --broadcast --verify
 */
contract Deploy is Script {
    function run() external returns (CuteToken token) {
        address treasury = vm.envAddress("TREASURY_ADDRESS");
        uint256 deployerKey = vm.envUint("DEPLOYER_KEY");

        vm.startBroadcast(deployerKey);
        token = new CuteToken(treasury);
        vm.stopBroadcast();

        console2.log("CuteToken deployed at:", address(token));
        console2.log("Treasury (holds 1B CUTE):", treasury);
        console2.log("Total supply:", token.totalSupply());
    }
}
