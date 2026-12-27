import { expect, test } from "vitest";
import { inCrisis } from "./crisis";

test("notices someone in danger, however they put it", () => {
  for (const s of ["i want to die", "I don’t want to be here", "thinking about suicide", "kms", "i keep hurting myself", "everyone's better off without me"]) expect(inCrisis(s), s).toBe(true);
});
test("leaves ordinary talk alone", () => {
  for (const s of ["my phone died", "that boss killed us", "maths is killing it today", "i want to go home", "we got destroyed 4-0"]) expect(inCrisis(s), s).toBe(false);
});
