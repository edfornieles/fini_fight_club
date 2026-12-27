/**
 * Minimal Shopify Storefront API client for the home-page shop.
 *
 * Configure with (public, safe to ship to the browser — Storefront tokens are
 * read-only by design):
 *   VITE_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
 *   VITE_SHOPIFY_STOREFRONT_TOKEN=<Storefront API public access token>
 *   VITE_SHOPIFY_COLLECTION=<optional collection handle, e.g. "fini-merch">
 *
 * Without config the shop renders the design's sample products so the page
 * never looks broken in dev.
 */

const DOMAIN = import.meta.env.VITE_SHOPIFY_STORE_DOMAIN as string | undefined;
const TOKEN = import.meta.env.VITE_SHOPIFY_STOREFRONT_TOKEN as string | undefined;
const COLLECTION = import.meta.env.VITE_SHOPIFY_COLLECTION as string | undefined;
const API_VERSION = "2025-01";

export const SHOPIFY_CONFIGURED = !!(DOMAIN && TOKEN);

/** The Fini Shopify store. Used for product links even without a Storefront token. */
const SHOP_HOST = DOMAIN ?? "gezk-g4dwui-ij.myshopify.com";
/** Stripe Payment Links (no monthly fee). When set, a tile opens its Stripe
 *  checkout; otherwise it falls back to the Shopify product page. */
const STRIPE: Record<string, string | undefined> = {
  "fini-plushie": import.meta.env.VITE_STRIPE_LINK_PLUSHIE,
  "what-is-better-tee": import.meta.env.VITE_STRIPE_LINK_TEE_BLACK,
  "strawberry-fini-tee": import.meta.env.VITE_STRIPE_LINK_TEE_WHITE,
};
const productUrl = (handle: string) => STRIPE[handle] || `https://${SHOP_HOST}/products/${handle}`;
export const checkoutFor = (handle: string) => productUrl(handle);

export interface ShopProduct {
  id: string;
  title: string;
  price: string;          // formatted, e.g. "$45.00"
  available: boolean;
  image: string | null;   // main photo
  hoverImage: string | null; // optional cut-out shown on the star hover
  url: string | null;     // product page / checkout entry
  bg?: string;            // tile colour behind a cut-out photo
  handle?: string;        // our own product page: /shop/<handle>
  checkout?: string | null; // Stripe checkout (when set)
  blurb?: string;
  details?: string[];
  sizes?: string[];
  accent?: string;        // pastel used on the product page
  extraImages?: string[]; // more views on the product page (e.g. the back)
}

const fmt = (amount: string, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(amount));

const PRODUCT_FIELDS = `
  id title handle availableForSale onlineStoreUrl
  priceRange { minVariantPrice { amount currencyCode } }
  images(first: 2) { nodes { url altText } }
`;

async function storefront<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(`https://${DOMAIN}/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": TOKEN!,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!r.ok) throw new Error(`Shopify ${r.status}`);
  const j = await r.json();
  if (j.errors?.length) throw new Error(j.errors[0].message);
  return j.data as T;
}

function toProduct(p: any): ShopProduct {
  const imgs: { url: string }[] = p.images?.nodes ?? [];
  const m = p.priceRange?.minVariantPrice;
  return {
    id: p.id,
    title: p.title,
    price: m ? fmt(m.amount, m.currencyCode) : "",
    available: !!p.availableForSale,
    image: imgs[0]?.url ?? null,
    hoverImage: imgs[1]?.url ?? null,
    url: p.onlineStoreUrl ?? (DOMAIN ? `https://${DOMAIN}/products/${p.handle}` : null),
  };
}

export async function fetchShopProducts(limit = 3): Promise<ShopProduct[]> {
  if (!SHOPIFY_CONFIGURED) return SAMPLE_PRODUCTS;
  if (COLLECTION) {
    const d = await storefront<any>(
      `query($h: String!, $n: Int!) { collection(handle: $h) { products(first: $n) { nodes { ${PRODUCT_FIELDS} } } } }`,
      { h: COLLECTION, n: limit },
    );
    return (d.collection?.products?.nodes ?? []).map(toProduct);
  }
  const d = await storefront<any>(
    `query($n: Int!) { products(first: $n, sortKey: BEST_SELLING) { nodes { ${PRODUCT_FIELDS} } } }`,
    { n: limit },
  );
  return (d.products?.nodes ?? []).map(toProduct);
}

/** The products from the Figma design — shown until Shopify is configured. */
export const SAMPLE_PRODUCTS: ShopProduct[] = [
  {
    id: "sample-plush", handle: "fini-plushie", title: "Finiboo Plushie", price: "£20.00", available: true,
    image: "/shop/plush.jpg", hoverImage: "/shop/plush-stars.webp", url: "/shop/fini-plushie", checkout: productUrl("fini-plushie"),
    bg: "#ffdfea", accent: "#ffb8d2", extraImages: ["/shop/plush-back.png"],
    blurb: "A soft, squishy Finiboo to hug, nap with and take on adventures. Same happy face as your Finiboos in the game.",
    details: ["Super-soft plush", "Just the right size for a cuddle", "UK postage included"],
  },
  {
    id: "sample-tee-black", handle: "what-is-better-tee", title: "What Is Better? Tee", price: "£20.00", available: true,
    image: "/shop/tee-black.webp", hoverImage: "/shop/tee-black-stars.webp", url: "/shop/what-is-better-tee", checkout: productUrl("what-is-better-tee"),
    bg: "#d2c3f2", accent: "#b8a4f0", sizes: ["S", "M", "L"],
    blurb: "A black tee with a big Finiboo question on the front. Comfy enough for every day.",
    details: ["Soft cotton tee", "Sizes S, M and L", "UK postage included"],
  },
  {
    id: "sample-tee-white", handle: "strawberry-fini-tee", title: "Strawberry Finiboo Tee", price: "£20.00", available: true,
    image: "/shop/tee-white.webp", hoverImage: "/shop/tee-white-stars.webp", url: "/shop/strawberry-fini-tee", checkout: productUrl("strawberry-fini-tee"),
    bg: "#fbe29b", accent: "#f7cf62", sizes: ["S", "M", "L"],
    blurb: "A white tee with a sweet strawberry Finiboo. Bright, cheerful and very wearable.",
    details: ["Soft cotton tee", "Sizes S, M and L", "UK postage included"],
  },
];
