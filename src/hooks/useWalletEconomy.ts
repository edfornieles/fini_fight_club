/**
 * useWalletEconomy — a wallet's lifetime CUTE$ economy from the public
 * `fini_balances` row: how much it has ever been credited (grants + claims +
 * winnings + funding), how much it has ever spent (stakes + purchases), and the
 * current balance. Read-only and public (RLS: balances_public_read), so it works
 * both for a player viewing their own profile AND for an operator viewing any
 * wallet or house bot from the master account.
 *
 * `received − spent === balance` always holds; the interesting figure is `net`
 * (balance − received = winnings − stakes), the wallet's gain/loss from playing.
 */
import { useEffect, useState } from "react";
import { supabase, isOnline } from "../lib/supabase";

export interface WalletEconomy {
  balance: number;
  received: number; // lifetime_earned — total CUTE$ ever credited
  spent: number;    // lifetime_spent — total CUTE$ ever debited
  net: number;      // balance − received = lifetime winnings − stakes
  loading: boolean;
  found: boolean;
}

const EMPTY: WalletEconomy = { balance: 0, received: 0, spent: 0, net: 0, loading: false, found: false };

export function useWalletEconomy(wallet: string | null | undefined): WalletEconomy {
  const [data, setData] = useState<WalletEconomy>(EMPTY);

  useEffect(() => {
    if (!wallet || !isOnline) { setData(EMPTY); return; }
    let alive = true;
    setData(d => ({ ...d, loading: true }));
    (async () => {
      const { data: row } = await supabase
        .from("fini_balances")
        .select("balance,lifetime_earned,lifetime_spent")
        .eq("wallet_address", wallet.toLowerCase())
        .maybeSingle();
      if (!alive) return;
      if (!row) { setData({ ...EMPTY, loading: false }); return; }
      const balance = Number(row.balance) || 0;
      const received = Number(row.lifetime_earned) || 0;
      const spent = Number(row.lifetime_spent) || 0;
      setData({ balance, received, spent, net: balance - received, loading: false, found: true });
    })().catch(() => { if (alive) setData(d => ({ ...d, loading: false })); });
    return () => { alive = false; };
  }, [wallet]);

  return data;
}
