/** The Finiboo on a card, moving. Stands in for the website's CardAlive (see vite.config.ts), which opens a second renderer:
 *  here the game's own one draws it, for the reason in studio.ts. */
import { useEffect, useRef } from "react";
import { addEffect } from "@react-three/fiber";
import { AnimationMixer, DirectionalLight, HemisphereLight, LoopOnce, OrthographicCamera, Scene, Vector3 } from "three";
import { LOOP, WAVE } from "./clips";
import { finiBody, measure, move, wear } from "./models";
import { room, snap, studio } from "./studio";

const SIDE = 640, EVERY = 1000 / 30;

export default function CardAlive({ tokenId, onReady }: { tokenId: number; onReady: () => void }) {
  const at = useRef<HTMLCanvasElement>(null), ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => {
    let live = true, stop = () => {};
    void (async () => {
      await studio();
      const scene = new Scene(), body = await finiBody(tokenId), stands = await move(LOOP.happy.clip), wave = await move(WAVE);
      if (!live) return;
      const mixer = new AnimationMixer(body), idle = mixer.clipAction(stands), hello = mixer.clipAction(wave).setLoop(LoopOnce, 1);
      const front = new DirectionalLight("#ffffff", 2), rim = new DirectionalLight("#d8ccff", 2.6);
      front.position.set(-3, 6, 6);
      rim.position.set(5, 3, -4);
      scene.add(body, front, rim, new HemisphereLight("#ffffff", "#efd9f2", 1.5));
      idle.play();
      mixer.setTime(LOOP.happy.from);
      wear(body, "happy");
      // Feet at the bottom, with room to raise an arm.
      const box = measure(body), s = box.getSize(new Vector3()), side = Math.max(s.y, s.x) * 1.22, x = (box.min.x + box.max.x) / 2;
      const cam = new OrthographicCamera(-side / 2, side / 2, side / 2, -side / 2, 0.1, 20), middle = box.min.y + side * 0.47;
      cam.position.set(x, middle + 0.2, 6);
      cam.lookAt(x, middle, 0);
      hello.reset().fadeIn(0.2).play();
      idle.fadeOut(0.2);
      mixer.addEventListener("finished", () => { idle.reset().fadeIn(0.3).play(); hello.fadeOut(0.3); });
      hello.clampWhenFinished = true;
      let last = 0, told = false;
      // Before the game draws its own frame, so its picture is never the one that is seen.
      stop = addEffect((now) => {
        const g = at.current?.getContext("2d");
        if (!g || now - last < EVERY) return;
        mixer.update(Math.min(0.1, last ? (now - last) / 1000 : 0));
        last = now;
        g.clearRect(0, 0, SIDE, SIDE);
        g.drawImage(snap(scene, cam, Math.min(SIDE, room())), 0, 0, SIDE, SIDE);
        if (!told) { told = true; ready.current(); }
      });
    })().catch(() => { /* its picture stays */ });
    return () => { live = false; stop(); };
  }, [tokenId]);
  return <canvas ref={at} width={SIDE} height={SIDE} className="fc__alive" aria-hidden="true" />;
}
