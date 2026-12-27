/** /shop/:handle — a product page in the site's cute style. "Buy" opens the
 *  Stripe checkout (size and delivery address are chosen there). */
import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { asset } from "../lib/assetUrl";
import { SAMPLE_PRODUCTS } from "../lib/shopify";
import "./productPage.css";

const src = (u: string | null) => (u && u.startsWith("/") ? asset(u) : u ?? undefined);

export function ProductPage() {
  const { handle } = useParams();
  const p = SAMPLE_PRODUCTS.find((x) => x.handle === handle);
  const [view, setView] = useState(0);
  const [hover, setHover] = useState(false);
  useEffect(() => { setView(0); window.scrollTo(0, 0); }, [handle]);
  if (!p) return <Navigate to="/#shop" replace />;
  const photos = [p.image, p.hoverImage, ...(p.extraImages ?? [])].filter(Boolean) as string[];
  const others = SAMPLE_PRODUCTS.filter((x) => x.handle !== handle);

  return (
    <main className="pdp" style={{ ["--accent" as string]: p.accent ?? "#ffb8d2", ["--tint" as string]: p.bg ?? "#ffdfea" }}>
      <div className="pdp__sparkles" aria-hidden>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}</div>
      <div className="pdp__inner">
        <Link to="/#shop" className="pdp__back">← Back to the shop</Link>
        <div className="pdp__grid">
          <section className="pdp__gallery">
            <div className="pdp__stage" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
              {photos.map((ph, i) => (
                <img key={ph} src={src(ph)} alt={i === 0 ? p.title : ""} className={i === (hover && view === 0 && p.hoverImage ? 1 : view) ? "is-on" : ""} />
              ))}
            </div>
            {photos.length > 1 && (
              <div className="pdp__thumbs">
                {photos.map((ph, i) => (
                  <button key={ph} className={i === view ? "is-on" : ""} onClick={() => setView(i)} aria-label={["Plain photo", "Starry photo"][i] ?? "Back view"}>
                    <img src={src(ph)} alt="" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="pdp__info">
            <span className="pdp__eyebrow">Finiboo shop</span>
            <h1>{p.title}</h1>
            <p className="pdp__price">{p.price}</p>
            <p className="pdp__blurb">{p.blurb}</p>

            {p.sizes && (
              <div className="pdp__sizes">
                <span>Sizes</span>
                <div>{p.sizes.map((s) => <b key={s}>{s}</b>)}</div>
                <small>You'll pick your size at checkout.</small>
              </div>
            )}

            <ul className="pdp__details">
              {p.details?.map((d) => <li key={d}>{d}</li>)}
            </ul>

            {p.checkout ? (
              <a className="pdp__buy" href={p.checkout} target="_blank" rel="noopener noreferrer">Buy now · {p.price}</a>
            ) : (
              <span className="pdp__buy is-off">Coming soon</span>
            )}
            <p className="pdp__fine">Secure checkout by Stripe. UK delivery only for now. Questions? <a href="mailto:help@fini.boo">help@fini.boo</a></p>
          </section>
        </div>

        <section className="pdp__more">
          <h2>More cosy things</h2>
          <div>
            {others.map((o) => (
              <Link key={o.id} to={`/shop/${o.handle}`} className="pdp__card">
                <div style={{ background: o.bg }}>
                  <img src={src(o.image)} alt={o.title} loading="lazy" />
                  {o.hoverImage && <img src={src(o.hoverImage)} alt="" aria-hidden className="is-hover" loading="lazy" />}
                </div>
                <p><span>{o.title}</span><em>{o.price}</em></p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
