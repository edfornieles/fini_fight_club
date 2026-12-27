import { Canvas } from "@react-three/fiber";
import { Camera } from "./camera";
import { Place, type PlaceName } from "./Place";

export function PlaceShot() {
  const p = new URLSearchParams(location.search);
  return (
    <Canvas flat shadows="soft" gl={{ preserveDrawingBuffer: true, antialias: true }} style={{ position: "fixed", inset: 0 }}>
      <Camera at={[0, 1.7, 7.4]} look={[0, 1.55, 0]} across={5.2} sway={0} snap />
      <Place name={p.get("place") as PlaceName} phase={p.get("phase") as "day"} sky="clear" series={[]} bare />
    </Canvas>
  );
}
