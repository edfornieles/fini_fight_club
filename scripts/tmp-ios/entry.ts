import { babble } from "@/finiBabble";
import { burstSound } from "@/packSound";
const w = window as any, R = window.AudioContext, made: AudioContext[] = [];
w.AudioContext = class extends R { constructor() { super(); made.push(this); } };
w.babble = babble; w.burst = burstSound;
w.state = () => made.map((c) => [c.state, +c.currentTime.toFixed(2)]);
document.getElementById("late")!.onclick = () => { setTimeout(() => babble("hello there you", 7), 8000); };
document.getElementById("now")!.onclick = () => { babble("hello there you", 7); };
