import { expect, it } from "vitest";
import { onlyHello } from "./onlyHello";

it("is a hello and nothing more", () => {
  for (const t of ["hey", "Hiii!", "hello there", "good morning", "hey Servo", "hi Servo"]) expect(onlyHello(t, "Servo")).toBe(true);
  for (const t of ["hey whats your name", "hi my dog died", "hey help", "history", "no", "hey its songs by bowie"]) expect(onlyHello(t, "Servo")).toBe(false);
});
