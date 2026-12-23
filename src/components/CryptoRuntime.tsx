import { useEffect } from "react";
import { useBattleResolver } from "../hooks/useBattleResolver";
import { useStrategyExecutor } from "../hooks/useStrategyExecutor";
import { useSharedPriceStream } from "../hooks/useSharedPriceStream";
import { useCoinStore } from "../state/coinStore";

/** Price feeds and battle timers for the original crypto build. Cute mode never downloads this. */
export function CryptoRuntime() {
  useBattleResolver();
  useStrategyExecutor();
  useSharedPriceStream();
  useEffect(() => {
    useCoinStore.getState().loadEconomy();
  }, []);
  return null;
}
