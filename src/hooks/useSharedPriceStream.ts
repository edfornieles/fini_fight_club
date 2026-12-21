/**
 * useSharedPriceStream — mount once (App level) to keep ONE Binance socket open
 * for all supported assets, feeding the shared velocity buffer that graphs +
 * odds read via latestPrice()/priceSeries().
 *
 * Replaces the per-battle useLiveSpot sockets: instead of each BattlePage opening
 * (and on navigation, tearing down + reconnecting) its own socket, the whole app
 * shares a single ref-counted connection that stays warm across navigation and
 * pauses while the tab is hidden. See src/lib/priceStream.ts.
 */
import { useEffect } from "react";
import { acquirePriceStream } from "../lib/priceStream";

export function useSharedPriceStream(): void {
  useEffect(() => acquirePriceStream(), []);
}
