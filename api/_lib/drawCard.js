import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "@vercel/og";
import { FINIS } from "./share.js";

const file = (...p) => readFile(path.join(process.cwd(), ...p));
const uri = (buf, type) => `data:${type};base64,${buf.toString("base64")}`;
const el = (type, style, children, props = {}) => ({ type, key: null, props: { style, children, ...props } });

/** 1200×630 picture: three Finis side by side, with a title underneath. */
export async function drawCard({ ids, title, text }, headers) {
  const [font, logo, ...faces] = await Promise.all([
    file("api", "_lib", "Fredoka-SemiBold.ttf"),
    file("public", "finiboo-logo.png"),
    ...ids.map((id) => file("public", "og", `${id}.jpg`)),
  ]);
  const panel = (id, i) =>
    el("div", { display: "flex", position: "relative", width: 400, height: 440 }, [
      el("img", { width: 400, height: 440, objectFit: "cover" }, undefined, { src: uri(faces[i], "image/jpeg"), width: 400, height: 440 }),
      el(
        "div",
        { position: "absolute", left: 20, top: 20, display: "flex", padding: "6px 22px", borderRadius: 99, background: "#fff", color: "#111", fontSize: 32 },
        FINIS[id][0],
      ),
    ]);
  return new ImageResponse(
    el("div", { display: "flex", flexDirection: "column", width: 1200, height: 630, background: "#fde7f1", fontFamily: "Fredoka" }, [
      el("div", { display: "flex" }, ids.map(panel)),
      el("div", { display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between", padding: "0 44px" }, [
        el("div", { display: "flex", flexDirection: "column" }, [
          el("div", { display: "flex", fontSize: 52, color: "#111" }, title),
          el("div", { display: "flex", fontSize: 28, color: "#5b4a53", marginTop: 4 }, text),
        ]),
        el("img", {}, undefined, { src: uri(logo, "image/png"), width: 274, height: 68 }),
      ]),
    ]),
    { width: 1200, height: 630, fonts: [{ name: "Fredoka", data: font, weight: 600, style: "normal" }], headers },
  );
}
