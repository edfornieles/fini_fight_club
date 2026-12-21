// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * CUTE$ — the Finiliar Fight Club game token.
 *
 * FIXED CAP: the entire 1,000,000,000 CUTE supply is minted ONCE to the treasury
 * at deploy. There is no mint function — supply can never increase. All
 * distribution (claims, rewards, airdrops) happens by TRANSFERRING existing
 * tokens out of the treasury, so the cap is a hard guarantee.
 *
 * UTILITY-ONLY: this token is spendable/transferable on-chain but the game does
 * NOT redeem it for money. There is deliberately no cash on-ramp, buy/sell, or
 * withdraw-to-fiat path in this contract — adding one changes the legal posture
 * (see /terms). Keep it play-only until legal + audit sign-off says otherwise.
 *
 * 18 decimals so wallets and explorers display it normally.
 * Deploy to a TESTNET (Base Sepolia) for the beta; mainnet only after audit.
 */
contract CuteToken is ERC20, Ownable {
    /// The one and only supply — 1 billion CUTE, minted at deploy. Immutable cap.
    uint256 public constant MAX_SUPPLY = 1_000_000_000 ether; // 1e9 * 1e18

    /// @param treasury receives the full fixed supply and owns the airdrop helper.
    constructor(address treasury)
        ERC20("Finiliar CUTE", "CUTE")
        Ownable(treasury) // OZ Ownable reverts (OwnableInvalidOwner) if treasury == address(0)
    {
        _mint(treasury, MAX_SUPPLY);
    }

    /**
     * Batch-distribute CUTE from the caller's balance (the treasury) in one tx —
     * handy for claim campaigns. This is a plain multi-transfer: it moves EXISTING
     * tokens, never mints, so the fixed cap always holds. Owner-only so a stray
     * caller can't drain approvals.
     */
    function airdrop(address[] calldata recipients, uint256[] calldata amounts) external onlyOwner {
        require(recipients.length == amounts.length, "length mismatch");
        for (uint256 i = 0; i < recipients.length; i++) {
            _transfer(_msgSender(), recipients[i], amounts[i]);
        }
    }

    /// Same amount to every recipient — convenience for equal-value drops.
    function airdropEqual(address[] calldata recipients, uint256 amountEach) external onlyOwner {
        for (uint256 i = 0; i < recipients.length; i++) {
            _transfer(_msgSender(), recipients[i], amountEach);
        }
    }
}
