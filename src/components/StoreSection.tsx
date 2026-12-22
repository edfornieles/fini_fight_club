/**
 * Home-page shop — "Shop 💫" from the Finiliar Website Figma (node 4683:216).
 * Products come from Shopify (src/lib/shopify.ts); hovering a card swaps the
 * plain photo for its star-decorated version, as designed.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { asset } from "../lib/assetUrl";
import { fetchShopProducts, SAMPLE_PRODUCTS, type ShopProduct } from "../lib/shopify";
import { CUTE_MODE } from "../config/cuteMode";

const PHOTO_BGS = ["#d1d7d5", "#dcdbd7", "#dcdbd7"];
const src = (u: string | null) => (u && u.startsWith("/") ? asset(u) : u ?? undefined);

export function StoreSection() {
  const [products, setProducts] = useState<ShopProduct[]>(SAMPLE_PRODUCTS);
  useEffect(() => {
    let on = true;
    fetchShopProducts(3).then((p) => { if (on && p.length) setProducts(p); }).catch((e) => console.warn("[shop]", e));
    return () => { on = false; };
  }, []);

  return (
    <section id="shop" className="fini-shop">
      <style>{CSS}</style>
      <div className="fini-shop__head">
        <h2 className="fini-shop__title">Shop 💫</h2>
        <p className="fini-shop__sub">
          {CUTE_MODE
            ? "Cosy things for Fini friends — wear your favourite creature."
            : "Finis are emotionally connected to the performance of financial assets."}
        </p>
      </div>
      <div className="fini-shop__grid">
        {products.map((p, i) => {
          const internal = !!p.url?.startsWith("/");
          const Card = (internal ? Link : p.url ? "a" : "div") as any;
          return (
            <Card
              key={p.id}
              className="fini-shop__card"
              {...(internal ? { to: p.url } : p.url ? { href: p.url, target: "_blank", rel: "noopener noreferrer" } : {})}
              aria-label={`${p.title}, ${p.price}${p.available ? "" : ", sold out"}`}
            >
              <div className="fini-shop__media" style={{ ["--bg" as string]: p.bg ?? PHOTO_BGS[i % PHOTO_BGS.length], ["--bg2" as string]: p.accent ?? "#cfe3f5" }}>
                {p.image && <img className="fini-shop__photo" src={src(p.image)} alt={p.title} loading="lazy" />}
                {p.hoverImage && <img className="fini-shop__hover" src={src(p.hoverImage)} alt="" aria-hidden loading="lazy" />}
                {!p.available && <span className="fini-shop__sold">SOLD OUT</span>}
              </div>
              <div className="fini-shop__meta">
                <p className="fini-shop__name">{p.title}</p>
                <p className="fini-shop__price">{p.price}</p>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

const CSS = `
.fini-shop { position: relative; z-index: 1; background: #f5f5f5; padding: 72px 70px 96px; display: flex; flex-direction: column; align-items: center; }
.fini-shop__head { width: 100%; max-width: 1040px; display: flex; flex-direction: column; gap: 16px; margin-bottom: 40px; }
.fini-shop__title { margin: 0; font-family: "Fredoka", sans-serif; font-weight: 600; font-size: 48px; line-height: 1.25; color: #000; }
.fini-shop__sub { margin: 0; max-width: 592px; font-family: "Inter", system-ui, sans-serif; font-size: 16px; line-height: 20px; color: #6f7174; }
.fini-shop__grid { width: 100%; max-width: 1040px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.fini-shop__card { display: flex; flex-direction: column; text-decoration: none; color: inherit; cursor: pointer; }
.fini-shop__media { background: var(--bg); transition: background .35s ease; position: relative; aspect-ratio: 421 / 503; border-radius: 24px; overflow: hidden; }
.fini-shop__photo, .fini-shop__hover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: 24px; transition: opacity .3s ease, transform .4s cubic-bezier(.2,1.3,.4,1); }
.fini-shop__hover { opacity: 0; transform: scale(1.03); }
.fini-shop__card:hover .fini-shop__media, .fini-shop__card:focus-visible .fini-shop__media { background: var(--bg2); }
.fini-shop__card:hover .fini-shop__hover, .fini-shop__card:focus-visible .fini-shop__hover { opacity: 1; transform: scale(1); }
.fini-shop__card:focus-visible { outline: 3px solid #3d99db; outline-offset: 4px; border-radius: 24px; }
.fini-shop__sold { position: absolute; top: 12px; right: 16px; height: 26px; padding: 0 12px; display: flex; align-items: center; border-radius: 24px; background: #3d99db; color: #f6fff8; font-family: "Fredoka", sans-serif; font-weight: 600; font-size: 12px; letter-spacing: .02em; z-index: 2; }
.fini-shop__meta { display: flex; align-items: flex-start; gap: 12px; padding: 13.6px 6.8px 17px; }
.fini-shop__name { flex: 1; margin: 0; font-family: "Fredoka", sans-serif; font-weight: 600; font-size: 20px; line-height: 26px; color: #0a1b26; }
.fini-shop__price { margin: 0; font-family: "Fredoka", sans-serif; font-weight: 400; font-size: 17px; line-height: 24px; color: #6f7174; white-space: nowrap; }
@media (max-width: 900px) { .fini-shop { padding: 56px 24px 72px; } .fini-shop__title { font-size: 40px; } }
@media (max-width: 760px) { .fini-shop__grid { grid-template-columns: 1fr; max-width: 340px; } }
`;
