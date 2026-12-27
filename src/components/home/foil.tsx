/** The pearl foil that packs and cards are made of, and the light it reflects. */
import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { BoxGeometry, CanvasTexture, Color, DoubleSide, FrontSide, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SRGBColorSpace, type Texture } from "three";

export function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const picture = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = src;
});

/** Softboxes for the foil to reflect. Only the foil sees them, so the Finiboos keep their own light. */
export function useStudio() {
  const { gl } = useThree();
  const target = useMemo(() => {
    const room = new Scene(), box = new BoxGeometry();
    room.background = new Color("#8d86b5");
    ([[0, 5, 4, 9, 1, 1, "#ffffff", 5], [-5, 0, 4, 1, 9, 1, "#ffd1ec", 3], [5, 0, 4, 1, 9, 1, "#c9f0ff", 3], [0, -5, 4, 9, 1, 1, "#fff0c4", 1.6]] as const).forEach(([x, y, z, w, h, d, c, k]) => {
      const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), toneMapped: false }));
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      room.add(m);
    });
    const maker = new PMREMGenerator(gl), made = maker.fromScene(room, 0.03);
    maker.dispose();
    return made;
  }, [gl]);
  useEffect(() => () => target.dispose(), [target]);
  return target.texture;
}

export const Foil = ({ map, env, cut = false }: { map?: Texture; env: Texture; /** The picture has rounded corners to cut out. */ cut?: boolean }) => (
  <meshPhysicalMaterial map={map} color={map ? "#ffffff" : "#dcd6f2"} envMap={env} metalness={0.08} roughness={0.26} iridescence={0.75} iridescenceIOR={1.5} iridescenceThicknessRange={[180, 520]} envMapIntensity={0.42} toneMapped={false} side={cut ? FrontSide : DoubleSide} alphaTest={cut ? 0.5 : 0} />
);
