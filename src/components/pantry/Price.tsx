/** What a thing costs. Pressing it buys one. */
import type { ReactNode } from "react";
import { useAccount } from "../../state/accountStore";

export function Price({ name, price, onGet, children }: { name: string; price: number; onGet: () => void; children?: ReactNode }) {
  const short = useAccount((s) => s.stars) < price;
  return (
    <button type="button" className={`price${short ? " is-short" : ""}`} aria-label={`Get ${name} for ${price} Stars`} onClick={onGet}>
      {children}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600l2.800 5.900 6.500.9-4.700 4.500 1.100 6.400L12 17.200l-5.700 3.100 1.100-6.400L2.700 9.400l6.500-.9Z" /></svg>{price}
    </button>
  );
}
