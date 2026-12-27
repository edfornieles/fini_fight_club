/** The same treats as on fini.boo, a size to hand over. */
import { useMemo } from "react";
import { itemModel } from "../../../src/components/three/itemModels";
import type { Treat } from "./care";

export function SnackModel({ kind }: { kind: Treat }) {
  const model = useMemo(() => itemModel(kind), [kind]);
  return <primitive object={model} scale={kind === "picnic" ? 0.5 : 0.42} />;
}
