import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { mainnet } from "wagmi/chains";
import { http } from "wagmi";

/**
 * Wagmi + RainbowKit config.
 *
 * The Finiliar NFT contract lives on Ethereum mainnet:
 *   0x5a0121a0a21232ec0d024dab9017314509026480
 * (see src/game/wallet/rpc.ts)
 *
 * For closed beta we keep things simple — mainnet only, public RPCs.
 * WalletConnect requires a projectId; get one free at https://cloud.walletconnect.com
 * For local dev, you can use "demo" but it will rate-limit.
 */

const WALLETCONNECT_PROJECT_ID =
  import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "demo";

// "demo" is heavily rate-limited by WalletConnect and will make the wallet modal
// flaky for real users — every production build must set a real projectId
// (free at https://cloud.walletconnect.com). Surface it loudly rather than
// shipping a silently-degraded connect experience.
if (WALLETCONNECT_PROJECT_ID === "demo" && import.meta.env.PROD) {
  console.error(
    "[wagmi] VITE_WALLETCONNECT_PROJECT_ID is not set — using the rate-limited 'demo' id. " +
    "WalletConnect / mobile wallets will be unreliable. Set it in .env.production before launch.",
  );
}

export const wagmiConfig = getDefaultConfig({
  appName: "Fini Crypto Arena",
  projectId: WALLETCONNECT_PROJECT_ID,
  chains: [mainnet],
  transports: {
    [mainnet.id]: http("https://ethereum-rpc.publicnode.com"),
  },
  ssr: false,
});
