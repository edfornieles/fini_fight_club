import { expect, test } from "vitest";
import { inCrisis } from "./crisis";

test("notices someone in danger, however they put it", () => {
  for (const s of ["i want to die", "I don’t want to be here", "thinking about suicide", "kms", "i keep hurting myself", "everyone's better off without me",
    "I want to disappear", "i just want to vanish", "i wish i could disappear", "I wish I wasn't here", "wish i was never born", "nobody would care if i died", "I can't go on", "i'm tired of living", "i hate myself", "i cant do this anymore", "no one would miss me"]) expect(inCrisis(s), s).toBe(true);
});
test("leaves ordinary talk alone", () => {
  for (const s of ["my phone died", "that boss killed us", "maths is killing it today", "i want to go home", "we got destroyed 4-0", "my homework disappeared", "how does a magician make a coin vanish", "i can't go on saturday", "nobody will notice if i eat this"]) expect(inCrisis(s), s).toBe(false);
});
