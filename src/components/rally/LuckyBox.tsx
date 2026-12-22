import { useEffect, useMemo } from "react";
import { RoundedBoxGeometry } from "three-stdlib";
const cube = new RoundedBoxGeometry(1.48, 1.48, 1.48, 3, 0.14);
import * as T from "three";

// One painted face for all six sides. A white rim keeps it readable against water and sand.
export function useLuckyFace() {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!,
      rainbow = g.createLinearGradient(20, 0, 236, 256);
    ["#79fff5", "#29c8fa", "#8657ff", "#ff62bb", "#ffc151"].forEach((color, i) =>
      rainbow.addColorStop(i / 4, color),
    );
    g.fillStyle = rainbow;
    g.fillRect(0, 0, 256, 256);
    g.lineWidth = 9;
    g.strokeStyle = "#fffbdc";
    g.beginPath();
    g.roundRect(9, 9, 238, 238, 34);
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = "#ffffff80";
    g.stroke();
    g.fillStyle = "#ffffff40";
    g.beginPath();
    g.moveTo(0, 158);
    g.lineTo(170, 0);
    g.lineTo(244, 0);
    g.lineTo(0, 222);
    g.fill();
    g.font = "1000 216px sans-serif";
    g.textAlign = "center";
    g.lineJoin = "round";
    g.strokeStyle = "#382069";
    g.lineWidth = 18;
    g.strokeText("?", 128, 209);
    g.fillStyle = "#fffdee";
    g.fillText("?", 128, 205);
    for (const [x, y] of [
      [44, 62],
      [207, 171],
      [62, 193],
    ]) {
      g.beginPath();
      g.moveTo(x - 13, y);
      g.lineTo(x, y - 19);
      g.lineTo(x + 13, y);
      g.lineTo(x, y + 19);
      g.fill();
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
export function LuckyBox({ face }: { face: T.CanvasTexture }) {
  return (
    <group rotation={[0.15, 0, 0.12]}>
      <mesh geometry={cube}>
        <meshStandardMaterial
          map={face}
          emissiveMap={face}
          emissive="white"
          emissiveIntensity={0.43}
          roughness={0.23}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={cube} scale={1.07}>
        <meshBasicMaterial color="#aeffff" transparent opacity={0.65} side={T.BackSide} depthWrite={false} />
      </mesh>
    </group>
  );
}
