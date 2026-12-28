import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "@vercel/og";
import sharp from "sharp";

const file = (...p) => readFile(path.join(process.cwd(), ...p));
const uri = (buf, type) => `data:${type};base64,${buf.toString("base64")}`;
const el = (style, children) => ({ type: "div", key: null, props: { style: { display: "flex", ...style }, children } });
const img = (buf, type, width, height, style = {}) => ({ type: "img", key: null, props: { src: uri(buf, type), width, height, style } });
/** A PNG says its own size, 16 bytes in. */
const sizeOf = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];

const INK = "#1b1340";
/** Where their feet are, and how wide and tall each may be: alone on the right, or three in a row with the middle one nearest. */
const ALONE = [{ x: 880, foot: 590, wide: 540, tall: 500 }];
const ROW = [{ x: 235, foot: 578, wide: 340, tall: 330 }, { x: 600, foot: 604, wide: 390, tall: 372 }, { x: 965, foot: 578, wide: 340, tall: 330 }];

/** The first thirty have their own. Everyone else is on their card, in a kind of file the drawing can't read. */
const cutOut = (id) => file("public", "share", `${id}.png`).catch(async () => sharp(await file("public", "cards", `${id}.webp`)).png().toBuffer());

/** 1200×630 picture: one Finiboo or three, standing in the meadow, with the words in the sky. */
export async function drawCard({ ids, title, text }, headers) {
  const [font, logo, meadow, ...faces] = await Promise.all([
    file("api", "_lib", "FamiljenGrotesk-Bold.ttf"),
    file("public", "finiboo-logo.png"),
    file("public", "share", "meadow.jpg"),
    ...ids.map(cutOut),
  ]);
  const alone = ids.length === 1, places = alone ? ALONE : ROW;
  const stand = ({ x, foot, wide, tall }, i) => {
    const [w, h] = sizeOf(faces[i]), s = Math.min(wide / w, tall / h), width = Math.round(w * s), height = Math.round(h * s);
    return [
      el({ position: "absolute", left: x - width * 0.36, top: foot - 20, width: width * 0.72, height: 36, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(40,30,70,.5), rgba(40,30,70,0))" }),
      img(faces[i], "image/png", width, height, { position: "absolute", left: x - width / 2, top: foot - height }),
    ];
  };
  const order = alone ? [0] : [0, 2, 1];
  const drawn = new ImageResponse(
    el({ position: "relative", width: 1200, height: 630, fontFamily: "Familjen Grotesk", color: INK }, [
      img(meadow, "image/jpeg", 1200, 630, { position: "absolute", left: 0, top: 0 }),
      el({ position: "absolute", left: 0, top: 0, width: 1200, height: 630, background: alone ? "linear-gradient(90deg, rgba(255,246,226,.94) 30%, rgba(255,246,226,0) 68%)" : "linear-gradient(180deg, rgba(255,246,226,.96) 26%, rgba(255,246,226,0) 58%)" }),
      ...order.flatMap((i) => stand(places[i], i)),
      ...(alone
        ? [
            img(logo, "image/png", 242, 60, { position: "absolute", left: 64, top: 60 }),
            el({ position: "absolute", left: 64, top: 0, width: 520, height: 630, paddingTop: 90, flexDirection: "column", justifyContent: "center" }, [
              el({ fontSize: 76, lineHeight: 1.04, letterSpacing: -2 }, title),
              el({ fontSize: 34, lineHeight: 1.25, marginTop: 24, color: "#4b4070" }, text),
            ]),
          ]
        : [
            img(logo, "image/png", 242, 60, { position: "absolute", left: 894, top: 48 }),
            el({ position: "absolute", left: 64, top: 40, width: 822, flexDirection: "column" }, [
              el({ fontSize: title.length > 26 ? 44 : 62, lineHeight: 1.05, letterSpacing: -1.5 }, title),
              el({ fontSize: text.length > 50 ? 26 : 32, lineHeight: 1.25, marginTop: 12, color: "#4b4070" }, text),
            ]),
          ]),
    ]),
    { width: 1200, height: 630, fonts: [{ name: "Familjen Grotesk", data: font, weight: 700, style: "normal" }] },
  );
  // A tenth of the size: WhatsApp leaves out pictures of more than a few hundred kilobytes.
  const jpeg = await sharp(Buffer.from(await drawn.arrayBuffer())).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  return new Response(jpeg, { headers: { "content-type": "image/jpeg", ...headers } });
}
