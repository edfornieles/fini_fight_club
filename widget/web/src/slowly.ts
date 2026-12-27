import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/** Holds on to how things looked, and melts from that into how they look now: a picture of the old scene fades out over the new one,
 *  so the evening comes on slowly instead of all at once. Costs nothing except while it is happening. */
export function useSlowly<T>(now: T, same: string, wait: (from: T, to: T) => number = () => 5): T {
  const [shown, show] = useState({ now, same }), { gl, scene, camera } = useThree(), old = useRef<HTMLImageElement | null>(null), seen = useRef(now);
  useEffect(() => () => old.current?.remove(), []);
  useFrame(() => {
    if (shown.now === now) return;
    // Anything that arrived with the change isn't in its place until it has had a frame: raindrops start out as big as a Fini.
    if (seen.current !== now) { seen.current = now; return; }
    const seconds = wait(shown.now, now);
    if (shown.same === same && !document.hidden) { // a different Fini, or somewhere else: no melting
      const c = gl.domElement, img = new Image();
      gl.render(scene, camera);
      img.src = c.toDataURL("image/jpeg", 0.92);
      Object.assign(img.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", transition: `opacity ${seconds}s ease-in-out` });
      old.current?.remove();
      old.current = img;
      c.parentElement?.append(img);
      void img.decode().catch(() => {}).then(() => setTimeout(() => { img.style.opacity = "0"; setTimeout(() => img.remove(), seconds * 1000 + 200); }, 400));
    }
    show({ now, same });
  });
  return shown.same === same ? shown.now : now;
}
