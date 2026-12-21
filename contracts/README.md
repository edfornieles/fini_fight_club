# CUTE$ token — `CuteToken.sol`

The Finiliar Fight Club game token: a **fixed-cap ERC20** on **Base**.

- **Fixed cap.** The entire **1,000,000,000 CUTE** supply is minted once to the
  treasury at deploy. There is no `mint()` — supply can never increase.
- **Utility-only.** Spendable/transferable on-chain, but the game does **not**
  redeem it for money. No cash on-ramp, DEX pair, or withdraw-to-fiat path lives
  in this contract — adding one changes the legal posture (see `/terms`).
- **18 decimals** so wallets/explorers display it normally.

> ⚠️ **Deploy to a TESTNET (Base Sepolia) for the beta.** Mainnet only after a
> security audit and legal sign-off. Minting is permanent and irreversible.

## Toolchain (Foundry)

OpenZeppelin comes from the repo's `node_modules` (`npm i @openzeppelin/contracts`);
`forge-std` is installed into `contracts/lib` (gitignored). Config is
`contracts/foundry.toml`.

```bash
cd contracts
forge install foundry-rs/forge-std --no-git   # first time only (lib/ is gitignored)
forge build                                    # compile
forge test                                     # 9 tests, all green
```

## Deploy to Base Sepolia (testnet)

1. Get a deployer wallet + Base Sepolia test ETH from a faucet.
2. Set env vars (never commit these):
   ```bash
   export TREASURY_ADDRESS=0x...   # holds the 1B supply + owns airdrop()
   export DEPLOYER_KEY=0x...       # pays gas (may equal treasury)
   export BASESCAN_API_KEY=...     # optional, for --verify
   ```
3. Deploy:
   ```bash
   cd contracts
   forge script script/Deploy.s.sol:Deploy --rpc-url base_sepolia --broadcast --verify
   ```
4. Copy the printed contract address.

**Mainnet** is the same with `--rpc-url base` — but do NOT run it until audit +
legal are cleared. That step is irreversible.

## Wire it into the app

Add the deployed address to `.env.production` (and `.env.local` for dev):

```
VITE_CUTE_TOKEN_ADDRESS=0x...                    # the deployed CUTE address
VITE_CUTE_RPC_URL=https://sepolia.base.org       # optional; defaults to public Base-Sepolia RPC
```

`src/lib/cuteToken.ts` reads on-chain balances (read-only). Until the address is
set, the app runs entirely on the off-chain Supabase ledger — the token is
optional for the beta.

## Distribution

All distribution moves EXISTING tokens out of the treasury (never mints):

- `airdrop(address[] recipients, uint256[] amounts)` — batch, per-recipient amount.
- `airdropEqual(address[] recipients, uint256 amountEach)` — same amount to all.
- Plain `transfer` from the treasury for one-offs.

The **cashier bridge** (off-chain *withdrawable* CUTE$ → on-chain token) is a
separate service that will call `transfer`/`airdrop` from the treasury when a
player claims their earned balance on-chain. Build that only when moving past the
off-chain beta.
