import * as T from "three";

// Eight vinyl gores with recessed seams and welded circular end caps.
function volleyball() {
  const sphere = new T.SphereGeometry(1, 64, 32).toNonIndexed();
  const { position, uv } = sphere.attributes;
  const colors: number[] = [];
  const panels = ["#ff3857", "#fffdef", "#10cee6", "#fffdef", "#ffbb18", "#fffdef", "#fc6398", "#fffdef"];
  const tint = new T.Color();
  for (let i = 0; i < position.count; i += 3) {
    const panel = Math.floor(((uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) * 8) / 3);
    for (let j = i; j < i + 3; j++) {
      const cap = Math.abs(position.getY(j)) > 0.97;
      const seam = !cap && Math.abs(Math.sin(uv.getX(j) * Math.PI * 8)) < 0.001;
      const r = seam ? 0.985 : 1;
      position.setXYZ(j, position.getX(j) * r, position.getY(j) * r, position.getZ(j) * r);
      tint.set(cap ? "#fff6db" : panels[panel]).multiplyScalar(seam ? 0.74 : 1);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  sphere.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return sphere;
}
export const beachBall = volleyball();
export const vinyl = new T.MeshPhongMaterial({
  vertexColors: true,
  shininess: 27,
  specular: "#fff7ef",
  emissive: "#311433",
});
