/**
 * Dev-only "floating head" camera for exploring a course: add &fly to the race URL.
 * W/S forward/back, A/D sideways, R/F up/down, arrow keys or mouse drag to look, Shift to go fast.
 * While it is on, these keys are kept away from the race controls.
 */
import * as T from "three";

export const flyOn = import.meta.env.DEV && typeof location !== "undefined" && new URLSearchParams(location.search).has("fly");

const held = new Set<string>();
let yaw = 0,
  pitch = -0.2,
  placed = false;
if (flyOn) {
  const keys = ["w", "a", "s", "d", "r", "f", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift", " "];
  const grab = (e: KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase();
    if (!keys.includes(k)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (down) held.add(k);
    else held.delete(k);
  };
  window.addEventListener("keydown", (e) => grab(e, true), true);
  window.addEventListener("keyup", (e) => grab(e, false), true);
  let drag: { x: number; y: number } | null = null;
  window.addEventListener("pointerdown", (e) => (drag = { x: e.clientX, y: e.clientY }));
  window.addEventListener("pointerup", () => (drag = null));
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw -= (e.clientX - drag.x) * 0.005;
    pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.clientY - drag.y) * 0.005));
    drag = { x: e.clientX, y: e.clientY };
  });
}

const fwd = new T.Vector3(),
  side = new T.Vector3();
/** Moves the camera freely; starts just behind and above the given point. */
export function flyStep(cam: T.PerspectiveCamera, dt: number, start: { x: number; y: number; z: number; yaw: number }) {
  if (!placed) {
    placed = true;
    yaw = start.yaw + Math.PI;
    cam.position.set(start.x - Math.sin(start.yaw) * 10, start.y + 6, start.z - Math.cos(start.yaw) * 10);
  }
  const turn = 1.6 * dt;
  if (held.has("arrowleft")) yaw += turn;
  if (held.has("arrowright")) yaw -= turn;
  if (held.has("arrowup")) pitch = Math.min(1.5, pitch + turn);
  if (held.has("arrowdown")) pitch = Math.max(-1.5, pitch - turn);
  fwd.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  side.set(Math.cos(yaw), 0, -Math.sin(yaw));
  const speed = (held.has("shift") ? 60 : 18) * dt;
  if (held.has("w")) cam.position.addScaledVector(fwd, speed);
  if (held.has("s")) cam.position.addScaledVector(fwd, -speed);
  if (held.has("d")) cam.position.addScaledVector(side, speed);
  if (held.has("a")) cam.position.addScaledVector(side, -speed);
  if (held.has("r") || held.has(" ")) cam.position.y += speed;
  if (held.has("f")) cam.position.y -= speed;
  cam.up.set(0, 1, 0);
  cam.lookAt(cam.position.x + fwd.x, cam.position.y + fwd.y, cam.position.z + fwd.z);
}
