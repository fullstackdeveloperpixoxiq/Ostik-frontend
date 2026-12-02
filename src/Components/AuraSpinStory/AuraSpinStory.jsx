import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Truck,
  X,
} from "lucide-react";
import { cachedGet } from "../../utils/apiCache";
import usePageIdle from "../../utils/usePageIdle";

// =========================================================
// OSTIK AURA WIRELESS: PINNED SCROLL STORY
// ---------------------------------------------------------
// A tall wrapper with a sticky stage. Scroll progress through the wrapper
// scrubs /videos/aura/aura-spin.mp4 (every frame a keyframe) and drives
// four text layers. All per-frame updates write straight to DOM styles
// from one rAF loop, so scrolling never re-renders React.
//
// Only facts from the product page are used. No rating is shown until
// reviews exist.
// =========================================================

const SKU = "OST404";
const FONT = "font-['Helvetica',_Arial,_sans-serif]";

const SPIN_SRC = "/videos/aura/aura-spin.mp4";
const SPIN_POSTER = "/videos/aura/aura-spin-poster.jpg";
const OPEN_SRC = "/videos/aura/aura-open.mp4";
const OPEN_POSTER = "/videos/aura/aura-open-poster.jpg";

// Studio colours sampled from the edges of each video, used behind the
// frame so the stage never shows black around it.
const STAGE_BG = "#329132"; // aura-spin.mp4 edge green

// Spin stage on the white page. The video's green studio backdrop is keyed
// out with an SVG colour matrix (see SpinKeyFilter): alpha drops where green
// beats red and blue, and green spill on the case is pulled back to neutral.
// What shows through is the white stage and a soft studio light behind
// the case (StudioAura); the dark table in the video stays.
const SPIN_STAGE = "#ffffff";
// Phones: frame fraction where the table's front edge ends; copy starts here.
const MOBILE_STACK_END = 0.97;
const SPIN_DIM = "#ffffff"; // softens the burst behind copy
// clip-path trims the frame edges, where the studio backdrop is not green.
// The mask melts the table front edge into the white page.
const VIDEO_KEY = { filter: "url(#aura-key)", clipPath: "inset(1% 10% 1% 13%)", maskImage: "linear-gradient(to bottom, #000 90%, transparent 99%)", WebkitMaskImage: "linear-gradient(to bottom, #000 90%, transparent 99%)" };
// Same key for the "Open the case" video, on a white dialog.
const OPEN_KEY = { filter: "url(#aura-key-open)", clipPath: "inset(1% 4% 1% 1%)", maskImage: "linear-gradient(to bottom, #000 90%, transparent 99%)", WebkitMaskImage: "linear-gradient(to bottom, #000 90%, transparent 99%)" };

const SpinKeyFilter = ({ id = "aura-key" }) => (
  <svg width="0" height="0" className="absolute" aria-hidden="true">
    <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feColorMatrix
        type="matrix"
        values="1 0 0 0 0  0.5 0 0.5 0 0  0 0 1 0 0  4.15 -8.3 4.15 0 2.5"
        result="keyed"
      />
      {/* Smooth the matte: blurred alpha, multiplied back in, so compression
          noise on the table edge does not show as jagged pixels. */}
      <feGaussianBlur in="keyed" stdDeviation="1.2" result="soft" />
      <feComposite in="keyed" in2="soft" operator="in" />
    </filter>
  </svg>
);

// Premium studio light behind the case: a soft brand-green halo, a slow
// turning sheen, a light rim and a floor glow. Blurred layers only, so it
// reads as light, not graphics. Positions are % of the video frame.
const StudioAura = () => (
  <div className="absolute inset-0" aria-hidden="true">
    {/* Wide neutral studio wash */}
    <div
      className="absolute left-1/2 top-[52%] aspect-square w-[120%] -translate-x-1/2 -translate-y-1/2 rounded-full"
      style={{ background: "radial-gradient(circle, rgba(17,24,39,0.07) 0%, rgba(17,24,39,0.03) 40%, transparent 70%)" }}
    />
    {/* Brand halo */}
    <div
      className="absolute left-1/2 top-[50%] aspect-square w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
      style={{ background: "radial-gradient(circle, rgba(0,255,3,0.55) 0%, rgba(0,200,40,0.28) 38%, rgba(0,120,30,0.08) 62%, transparent 72%)" }}
    />
    {/* Turning sheen */}
    <div className="aura-sheen absolute left-1/2 top-[50%] aspect-square w-[64%] rounded-full opacity-70 blur-2xl" style={{ background: "conic-gradient(from 0deg, rgba(0,255,3,0) 0deg, rgba(0,255,3,0.55) 70deg, rgba(255,255,255,0) 140deg, rgba(16,185,129,0.45) 220deg, rgba(0,255,3,0) 300deg)" }} />
    {/* Dark core, so the white case edges read */}
    <div
      className="absolute left-1/2 top-[52%] h-[58%] w-[40%] -translate-x-1/2 -translate-y-1/2 rounded-[45%] blur-2xl"
      style={{ background: "radial-gradient(ellipse, rgba(6,40,12,0.55) 0%, rgba(6,40,12,0.25) 50%, transparent 75%)" }}
    />
    {/* Floor glow under the table */}
    <div
      className="absolute left-1/2 top-[90%] h-[14%] w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] blur-2xl"
      style={{ background: "radial-gradient(ellipse, rgba(0,255,3,0.35) 0%, rgba(0,255,3,0.1) 50%, transparent 75%)" }}
    />
  </div>
);

// Soft edges: gradient strips in the background green laid over the frame's
// four edges, so it melts into the stage. (CSS masks on <video> are ignored
// by some browsers, so overlays are used instead.) The case stays clear: it
// sits inside ~28-72% across and ~21-88% down the frame.
const EdgeFade = ({ color }) => {
  const strip = (dir, size, place) => (
    <span
      className="pointer-events-none absolute"
      style={{ ...place, [dir === "top" || dir === "bottom" ? "height" : "width"]: size, background: `linear-gradient(to ${dir}, transparent 0%, ${color}40 40%, ${color}b3 70%, ${color} 92%)` }}
    />
  );
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden="true">
      {strip("top", "12%", { left: 0, right: 0, top: "-1px" })}
      {strip("bottom", "20%", { left: 0, right: 0, bottom: "-1px" })}
      {strip("left", "16%", { top: 0, bottom: 0, left: "-1px" })}
      {strip("right", "16%", { top: 0, bottom: 0, right: "-1px" })}
    </span>
  );
};

const FALLBACK = {
  price: 1900,
  inStock: true,
};

// Hotspots, positioned in % of the video frame (tuned to the last frame of
// aura-spin.mp4: case faces front, ~29%-72% across, ~22%-86% down; LED at
// ~50% / 54%, lid seam at ~43%).
// `side` is where the label opens, away from the case. Array order is the
// order the closing beat explains them in (top to bottom).
const HOTSPOTS = [
  { name: "Extra Bass", value: "Deep, punchy low end that keeps music and workouts lively.", x: 31, y: 32, side: "left", m: "start" },
  { name: "Pick-Up Auto Connect", value: "Open the case and they pair with your device, ready to go.", x: 59, y: 43, side: "right", m: "end" },
  { name: "Fast Charging", value: "Quick top-ups through the 5V/1A input.", x: 50, y: 54, side: "right", m: "center" },
  { name: "High Quality Sound", value: "Clear highs and balanced mids for everyday listening.", x: 30, y: 62, side: "left", m: "start" },
  { name: "HD Voice Calls", value: "Clear voice on every call.", x: 70, y: 71, side: "right", m: "end" },
  { name: "Type-C", value: "Charges over USB Type-C. The cable comes in the box.", x: 35, y: 81, side: "left", m: "start" },
];

const SPECS = [
  { label: "Material", value: "ABS + Polycarbonate" },
  { label: "Earphone Input", value: "5V/1A" },
  { label: "Compatibility", value: "All Bluetooth Enabled Devices" },
  { label: "Box Contains", value: "1 Pair Of Earbuds, 1 USB To Type-C Cable" },
  { label: "Certifications", value: "CE, BIS, RoHS" },
];

const BADGES = [
  { Icon: Truck, title: "Fast Delivery", text: "Delivered safely" },
  { Icon: ShieldCheck, title: "Secure Payment", text: "Safe checkout" },
  { Icon: RotateCcw, title: "Easy Returns", text: "Simple return process" },
];

// ---------- math ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const formatPrice = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

// Fade / lift / blur a layer; hidden layers leave the tab order.
const setLayer = (el, o, y = 0, blur = 0, extra = "") => {
  if (!el) return;
  el.style.opacity = o.toFixed(3);
  el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) ${extra}`;
  el.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
  el.style.visibility = o < 0.01 ? "hidden" : "visible";
};

// ---------- media queries ----------
const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);

  return matches;
};

// Height of the site header while it is pinned to the top of the viewport.
const measureHeaderBottom = () => {
  const header = document.querySelector("header");
  if (!header) return 0;
  const cs = getComputedStyle(header);
  if (cs.position !== "fixed" && cs.position !== "sticky") return 0;
  if (parseFloat(cs.opacity) < 0.5) return 0;
  return Math.max(0, Math.round(header.getBoundingClientRect().bottom));
};

// =========================================================
// PRODUCT + CART
// =========================================================

const findAura = (products = []) => {
  for (const product of products) {
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    const variant = variants.find(
      (v) => String(v?.sku || "").toUpperCase() === SKU
    );
    if (variant) return { product, variant };
  }
  const byName = products.find((p) => /aura wireless/i.test(p?.name || ""));
  if (byName) {
    const variants = Array.isArray(byName.variants) ? byName.variants : [];
    return { product: byName, variant: variants[0] || null };
  }
  return null;
};

// Reads OST404 from the product API (when not passed in from the product
// page). Falls back to the hard-coded facts if it cannot be found.
const useAuraProduct = (productProp, variantProp) => {
  const [found, setFound] = useState(null);
  const pageIdle = usePageIdle();

  useEffect(() => {
    if (productProp || !pageIdle) return undefined;
    let active = true;

    cachedGet("/api/product", { params: { search: "Aura" } })
      .then((res) => {
        if (active) setFound(findAura(res.data?.products));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [productProp, pageIdle]);

  const product = productProp || found?.product || null;
  const variant = productProp ? variantProp : found?.variant || null;

  let price = FALLBACK.price;
  let inStock = FALLBACK.inStock;
  let stock = null;

  if (variant) {
    const base = Number(variant.price);
    const discount = Number(variant.discountPercent || 0);
    if (Number.isFinite(base) && base > 0) {
      price = Math.round(base - (base * discount) / 100);
    }
    stock = Number(variant.stock || 0);
    inStock = stock > 0;
  }

  return { product, variant, price, inStock, stock };
};

const useAuraCart = ({ product, variant, inStock }) => {
  const navigate = useNavigate();
  const [inCart, setInCart] = useState(false);
  const [busy, setBusy] = useState(false);
  const variantId = variant?._id ? String(variant._id) : null;

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || !variantId) return undefined;
    let active = true;

    axios
      .get(`${import.meta.env.VITE_API_URL}/api/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        const ids = (res.data?.cart?.items || [])
          .map((item) => String(item.variant?._id || item.variant))
          .filter(Boolean);
        if (active) setInCart(ids.includes(variantId));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [variantId]);

  const add = useCallback(
    async (thenGoToCart) => {
      // Product could not be loaded: send the shopper to the listing.
      if (!product?._id || !variantId) {
        navigate("/products?search=Aura");
        return;
      }

      if (inCart) {
        navigate("/cart");
        return;
      }

      if (busy) return;

      const token = localStorage.getItem("token");
      if (!token) {
        toast.error(
          thenGoToCart
            ? "Please login to continue"
            : "Please login to add products to cart"
        );
        navigate("/login");
        return;
      }

      if (!inStock) {
        toast.error("This product is out of stock");
        return;
      }

      try {
        setBusy(true);
        const res = await axios.post(
          `${import.meta.env.VITE_API_URL}/api/cart`,
          { productId: product._id, variantId, quantity: 1 },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setInCart(true);
        window.dispatchEvent(new Event("cartUpdated"));

        if (thenGoToCart) {
          navigate("/cart");
        } else {
          toast.success(res.data?.message || "Product added to cart");
        }
      } catch (error) {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          toast.error(error.response?.data?.message || "Please login again");
          navigate("/login");
          return;
        }
        toast.error(
          error.response?.data?.message || "Failed to add product to cart"
        );
      } finally {
        setBusy(false);
      }
    },
    [product, variantId, inCart, busy, inStock, navigate]
  );

  return {
    inCart,
    busy,
    addToCart: () => add(false),
    buyNow: () => add(true),
  };
};

// =========================================================
// SHARED PIECES
// =========================================================

const btnBase =
  "inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 sm:h-12 sm:px-5 max-md:[@media(max-height:640px)]:h-10";
const btnPrimary = `${btnBase} bg-black text-white ring-1 ring-white/25 hover:bg-[#00ff03] hover:text-black hover:ring-[#00ff03]`;
const btnOutline = `${btnBase} border-2 border-white bg-transparent text-white hover:border-[#00ff03] hover:bg-[#00ff03] hover:text-black`;
const btnOutlineLight = `${btnBase} border-2 border-gray-900 bg-white text-gray-900 hover:border-[#00ff03] hover:bg-[#00ff03] hover:text-black`;

const Chip = ({ children }) => (
  <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-black shadow-sm ring-1 ring-black/10">
    <span className="h-1.5 w-1.5 rounded-full bg-[#00ff03]" aria-hidden="true" />
    {children}
  </span>
);

const CartButtons = ({ cart, compact = false, order = "buy-first", light = false }) => {
  const buy = (
    <button
      key="buy"
      type="button"
      onClick={cart.buyNow}
      disabled={cart.busy}
      className={`${btnPrimary} ${compact ? "flex-1" : ""}`}
    >
      Buy Now
    </button>
  );
  const add = (
    <button
      key="add"
      type="button"
      onClick={cart.addToCart}
      disabled={cart.busy}
      className={`${light ? btnOutlineLight : btnOutline} ${compact ? "flex-1" : ""}`}
    >
      {cart.inCart ? (
        <>
          <Check className="h-4 w-4" aria-hidden="true" /> Go to Cart
        </>
      ) : (
        <>
          <ShoppingCart className="h-4 w-4" aria-hidden="true" /> Add to Cart
        </>
      )}
    </button>
  );
  return (
    <div className={`flex gap-3 ${compact ? "w-full" : "flex-wrap justify-center"}`}>
      {order === "buy-first" ? [buy, add] : [add, buy]}
    </div>
  );
};

const StockLine = ({ inStock, stock, light = false }) =>
  inStock ? (
    <p className={`flex items-center gap-1.5 text-xs font-semibold sm:text-sm ${light ? "text-[#00a800]" : "text-[#00ff03]"}`}>
      <Check className="h-4 w-4" aria-hidden="true" />
      {stock !== null && stock > 0 && stock <= 5 ? `Only ${stock} left` : "In Stock"}
    </p>
  ) : (
    <p className="text-xs font-semibold text-red-400 sm:text-sm">Out of Stock</p>
  );

const Badges = ({ className = "", light = false }) => (
  <ul className={`grid grid-cols-3 gap-2 sm:gap-4 ${className}`}>
    {BADGES.map(({ Icon, title, text }) => (
      <li key={title} className="flex items-start gap-2">
        <Icon className={`mt-0.5 h-4 w-4 flex-shrink-0 sm:h-5 sm:w-5 ${light ? "text-[#00a800]" : "text-[#00ff03]"}`} aria-hidden="true" />
        <div className="min-w-0">
          <p className={`text-[11px] font-bold sm:text-xs ${light ? "text-gray-900" : "text-white"}`}>{title}</p>
          <p className={`mt-0.5 hidden text-[11px] sm:block ${light ? "text-gray-500" : "text-white/60"}`}>{text}</p>
        </div>
      </li>
    ))}
  </ul>
);

const SpecList = ({ rowRefs, activeRow, setActiveRow, compact = false }) => (
  <ol className="overflow-hidden rounded-2xl bg-white text-black shadow-2xl">
    {SPECS.map((spec, i) => {
      const active = activeRow === i;
      return (
        <li
          key={spec.label}
          ref={rowRefs ? (el) => (rowRefs.current[i] = el) : undefined}
          className={i ? "border-t border-gray-200" : ""}
        >
          <button
            type="button"
            onClick={() => setActiveRow(active ? -1 : i)}
            aria-pressed={active}
            className={`group grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 border-l-4 text-left transition ${
              compact ? "px-3 py-2" : "px-4 py-3 sm:px-5 sm:py-3.5"
            } ${
              active
                ? "border-[#00ff03] bg-[#f0fff0]"
                : "border-transparent hover:border-[#00ff03] hover:bg-[#f0fff0]"
            }`}
          >
            <span className="text-[11px] font-bold tabular-nums text-gray-400">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                {spec.label}
              </span>
              <span className={`block font-semibold text-gray-900 ${compact ? "text-xs" : "text-sm"}`}>
                {spec.value}
              </span>
            </span>
            <ArrowRight
              className={`h-4 w-4 transition ${
                active ? "translate-x-0.5 text-[#00a800]" : "text-gray-400 group-hover:translate-x-0.5 group-hover:text-[#00a800]"
              }`}
              aria-hidden="true"
            />
          </button>
        </li>
      );
    })}
  </ol>
);

const BuyCard = ({ data, cart, priceRef, initialPrice, compact = false, light = false }) => (
  <div className={`rounded-2xl border shadow-2xl backdrop-blur-xl ${light ? "border-gray-200 bg-white/90 text-gray-900" : "border-white/15 bg-white/10 text-white"} ${compact ? "p-4" : "p-5 sm:p-6"}`}>
    <h3 className="text-xl font-bold tracking-tight sm:text-2xl">Aura Wireless</h3>
    <p className={`mt-1 text-xs font-medium sm:text-sm ${light ? "text-gray-500" : "text-white/60"}`}>{SKU} · White</p>
    <p className={`font-bold tabular-nums ${compact ? "mt-2 text-2xl" : "mt-4 text-3xl sm:text-4xl"}`}>
      <span ref={priceRef}>{formatPrice(initialPrice ?? data.price)}</span>
    </p>
    <p className={`mt-1 text-[11px] sm:text-xs ${light ? "text-gray-500" : "text-white/60"}`}>Inclusive of all taxes</p>
    <div className={compact ? "mt-1.5" : "mt-3"}>
      <StockLine inStock={data.inStock} stock={data.stock} light={light} />
    </div>
    <div className={compact ? "mt-3" : "mt-5"}>
      <CartButtons cart={cart} compact order="add-first" light={light} />
    </div>
  </div>
);

// =========================================================
// "OPEN THE CASE" DIALOG
// =========================================================

const OpenCaseDialog = ({ open, origin, reduced, onClose, data, cart, returnFocusRef }) => {
  const dialogRef = useRef(null);
  const videoRef = useRef(null);
  const closeRef = useRef(null);
  const [revealed, setRevealed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Reveal / hide with a circular clip-path from the button.
  useEffect(() => {
    if (!open) return undefined;
    const id = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  // Start playback once opened (reduced motion waits for Play).
  useEffect(() => {
    const v = videoRef.current;
    if (!open || !v) return;
    v.currentTime = 0;
    if (!reduced) {
      v.play().catch(() => {});
    }
  }, [open, reduced]);

  // Lock page scroll; Esc closes; focus moves in and back out.
  useEffect(() => {
    if (!open) return undefined;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    const prevPad = html.style.paddingRight;
    const gap = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    if (gap > 0) html.style.paddingRight = `${gap}px`;

    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const focusId = setTimeout(() => closeRef.current?.focus(), 60);
    const returnTarget = returnFocusRef.current;

    return () => {
      clearTimeout(focusId);
      html.style.overflow = prevOverflow;
      html.style.paddingRight = prevPad;
      document.removeEventListener("keydown", onKey);
      returnTarget?.focus({ preventScroll: true });
    };
  }, [open, onClose, returnFocusRef]);

  const trapFocus = (e) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const items = [
      ...dialogRef.current.querySelectorAll("button:not([disabled]), a[href]"),
    ];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const replay = () => {
    const v = videoRef.current;
    if (!v) return;
    setEnded(false);
    v.currentTime = 0;
    v.play().catch(() => {});
  };

  if (!open) return null;

  const showCaption = ended || (reduced && !playing);
  const at = `${origin.x}px ${origin.y}px`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="aura-open-title"
      onKeyDown={trapFocus}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-[200] flex flex-col justify-center overflow-y-auto overflow-x-hidden text-gray-900 md:justify-start ${FONT}`}
      style={{
        backgroundColor: SPIN_STAGE,
        clipPath: revealed ? `circle(150vmax at ${at})` : `circle(0px at ${at})`,
        transition: reduced ? "none" : "clip-path 550ms cubic-bezier(0.65, 0, 0.35, 1)",
      }}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-gray-900 text-white ring-1 ring-black/10 backdrop-blur transition hover:bg-[#00ff03] hover:text-black sm:right-6 sm:top-6"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        className="relative flex min-h-0 items-center justify-center pt-14 md:flex-1 md:px-4 md:pt-0"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {/* Smaller, centred frame with faded edges (no full-bleed). */}
        <span
          className="pointer-events-none relative block aspect-video w-[150%] max-w-none shrink-0 md:w-[min(70vw,calc(66vh*16/9))]"
        >
        <SpinKeyFilter id="aura-key-open" />
        <StudioAura />
        <video
          ref={videoRef}
          src={OPEN_SRC}
          poster={OPEN_POSTER}
          muted
          playsInline
          autoPlay={!reduced}
          preload="auto"
          aria-hidden="true"
          onPlay={() => setPlaying(true)}
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
          }}
          className="relative block h-full w-full"
          style={OPEN_KEY}
        />
        </span>
        {reduced && !playing && !ended && (
          <button
            type="button"
            onClick={() => videoRef.current?.play().catch(() => {})}
            className={`${btnPrimary} absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2`}
          >
            <Play className="h-4 w-4" aria-hidden="true" /> Play
          </button>
        )}
      </div>

      <div
        className="relative z-10 px-4 pb-6 pt-4 sm:px-8 md:absolute md:bottom-0 md:left-0 md:max-w-md md:px-12 md:pb-12"
        style={{
          opacity: showCaption ? 1 : 0,
          transform: showCaption ? "none" : "translateY(16px)",
          transition: "opacity 500ms, transform 500ms",
          visibility: showCaption ? "visible" : "hidden",
        }}
      >
        <Chip>Aura Wireless</Chip>
        <h2 id="aura-open-title" className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
          Open. Pair. Play.
        </h2>
        <p className="mt-2 text-sm text-gray-600 sm:text-base">
          Pick-Up Auto Connect: open the case and they&apos;re ready.
        </p>
        <p className="mt-3 text-2xl font-bold tabular-nums">{formatPrice(data.price)}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={cart.buyNow} disabled={cart.busy} className={btnPrimary}>
            Buy Now
          </button>
          <button type="button" onClick={replay} className={btnOutlineLight}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Replay
          </button>
          <button type="button" onClick={onClose} className={btnOutlineLight}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// Hook shared by both layouts: dialog state + lazy video prefetch.
const useOpenCase = () => {
  const buttonRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [prefetch, setPrefetch] = useState(false);

  const warm = () => setPrefetch(true);

  const openCase = () => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (r) setOrigin({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
    setPrefetch(true);
    setOpen(true);
  };

  const close = useCallback(() => setOpen(false), []);

  return { buttonRef, open, origin, prefetch, warm, openCase, close };
};

const OpenCaseButton = ({ buttonRef, prefetch, onWarm, onOpen, className = "", style, innerRef }) => (
  <div ref={innerRef} className={className} style={style}>
    <button
      ref={buttonRef}
      type="button"
      onPointerEnter={onWarm}
      onFocus={onWarm}
      onClick={onOpen}
      aria-haspopup="dialog"
      className={`${btnPrimary} shadow-[0_0_0_6px_rgba(0,255,3,0.12)]`}
    >
      <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Open the case
    </button>
    {/* Warm the HTTP cache on first intent, without decoding. */}
    {prefetch && (
      <link rel="prefetch" href={OPEN_SRC} as="video" />
    )}
  </div>
);

// =========================================================
// STATIC LAYOUT (reduced motion / video not ready on mobile)
// =========================================================

const StaticStory = ({ data, cart, reduced }) => {
  const oc = useOpenCase();
  const [activeRow, setActiveRow] = useState(-1);

  return (
    <section
      id="aura-spin"
      aria-label="Ostik Aura Wireless 360 degree view"
      className={`w-full overflow-hidden text-white ${FONT}`}
      style={{ backgroundColor: STAGE_BG }}
    >
      <div className="mx-auto max-w-[1500px] px-4 py-14 sm:px-8 sm:py-20 lg:px-12">
        <div className="text-center">
          <Chip>New · Aura Wireless</Chip>
          <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
            Truly wireless. Truly yours.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/75 sm:text-lg">
            Compact TWS earbuds with clear sound and a comfortable fit.
          </p>
          <div className="mt-6">
            <CartButtons cart={cart} />
          </div>
        </div>

        <div className="relative mx-auto mt-10 w-full max-w-3xl">
        <img
          src={SPIN_POSTER}
          alt="Ostik Aura Wireless charging case in white"
          width="1280"
          height="720"
          loading="lazy"
          className="block w-full"
        />
        <EdgeFade color={STAGE_BG} />
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <div>
            <Chip>Designed for every day</Chip>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">Small case. Big sound.</h2>
            <p className="mt-2 text-white/75">ABS + polycarbonate shell, white finish, pocket-sized.</p>
          </div>
          <div>
            <Chip>Extra Bass</Chip>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">Feel every beat.</h2>
            <p className="mt-2 text-white/75">
              High quality sound with deep, punchy bass for music and workouts.
            </p>
          </div>
        </div>

        <h2 className="mt-14 text-3xl font-bold tracking-tight">Everything you need.</h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {HOTSPOTS.map((h) => (
            <li key={h.name} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#00ff03] text-black">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold">{h.name}</span>
                <span className="block text-sm text-white/65">{h.value}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-14 grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <BuyCard data={data} cart={cart} />
          <div>
            <SpecList activeRow={activeRow} setActiveRow={setActiveRow} />
            <Badges className="mt-5" />
          </div>
        </div>

        <OpenCaseButton
          buttonRef={oc.buttonRef}
          prefetch={oc.prefetch}
          onWarm={oc.warm}
          onOpen={oc.openCase}
          className="mt-10 flex justify-center"
        />
      </div>

      <OpenCaseDialog
        open={oc.open}
        origin={oc.origin}
        reduced={reduced}
        onClose={oc.close}
        data={data}
        cart={cart}
        returnFocusRef={oc.buttonRef}
      />
    </section>
  );
};

// =========================================================
// PINNED LAYOUT
// =========================================================

const PinnedStory = ({ data, cart, isMobile, onVideoTimeout }) => {
  const oc = useOpenCase();

  const wrapperRef = useRef(null);
  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const dimRef = useRef(null);
  const l1Ref = useRef(null);
  const l2aRef = useRef(null);
  const l2bRef = useRef(null);
  const l3Ref = useRef(null);
  const l4CardRef = useRef(null);
  const l4SpecsRef = useRef(null);
  const openBtnRef = useRef(null);
  const progressRef = useRef(null);
  const priceRef = useRef(null);
  const hsRefs = useRef([]);
  const rowRefs = useRef([]);
  const pxIntroRef = useRef(null);
  const introContentRef = useRef(null);
  const pxBeatsRef = useRef(null);

  const [box, setBox] = useState(null);
  const [shortStage, setShortStage] = useState(false);
  const [loadVideo, setLoadVideo] = useState(false);
  const [activeHs, setActiveHs] = useState(-1);
  // Closing beat: features explained one by one as you scroll (-1 = none).
  const [spot, setSpot] = useState(-1);
  const [activeRow, setActiveRow] = useState(-1);

  // Latest values the rAF loop reads without restarting.
  const live = useRef({ price: data.price, frozen: false, mobile: isMobile });
  useEffect(() => {
    live.current.price = data.price;
    live.current.frozen = oc.open;
    live.current.mobile = isMobile;
  }, [data.price, oc.open, isMobile]);

  // Video box: "cover" on desktop. On phones the frame is enlarged so the
  // case fills ~70% of the width, kept horizontally centred on the case.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;

    const layout = () => {
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      if (!W || !H) return;
      // Card + spec list need ~600px on phones (~700px under 360px wide).
      setShortStage(W < 768 && H < (W < 360 ? 700 : 600));
      let w;
      let h;
      let left;
      let top;
      if (W >= 768) {
        // Frame at ~80% of the stage height (never wider than 92% of it),
        // centred, its edges fading into the matching green stage. The case
        // (54% down the frame) sits a little below centre, leaving room for
        // the closing heading above it.
        h = Math.min(H * 0.8, (W * 0.92 * 9) / 16);
        w = (h * 16) / 9;
        left = (W - w) / 2;
        top = H * 0.56 - 0.54 * h;
      } else {
        // Phones: case and its table on top, copy directly below (see
        // `belowCase`). In frame units the case starts 21.5% down and the
        // table ends at MOBILE_STACK_END, so case + table is 0.755h tall.
        // The case is ~60% of the screen wide at most, and the whole stack
        // (case + table + tallest copy) is centred in the free height.
        const copyH = introContentRef.current?.offsetHeight || 230;
        const pad = H < 700 ? 20 : 64; // room for "Scroll to explore"
        const gap = 16;
        const span = MOBILE_STACK_END - 0.215;
        const hFit = (H - copyH - pad - gap * 2) / span;
        h = Math.max(110, Math.min((W * 1.4 * 9) / 16, hFit));
        w = (h * 16) / 9;
        const slack = Math.max(0, H - copyH - pad - gap * 2 - span * h);
        left = W / 2 - 0.503 * w;
        top = gap + slack * 0.5 - 0.215 * h;
      }
      setBox((prev) =>
        prev && Math.abs(prev.w - w) < 1 && Math.abs(prev.h - h) < 1 && Math.abs(prev.top - top) < 1
          ? prev
          : { w, h, left, top }
      );
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(stage);
    // Re-fit when the intro copy reflows (fonts, width, height queries).
    if (introContentRef.current) ro.observe(introContentRef.current);
    return () => ro.disconnect();
  }, []);

  // Fetch the spin video only when the section gets close.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLoadVideo(true);
          io.disconnect();
        }
      },
      { rootMargin: "150% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Mobile: if the video is not ready 4 s after loading starts, fall back.
  useEffect(() => {
    if (!loadVideo || !isMobile) return undefined;
    const id = setTimeout(() => {
      const v = videoRef.current;
      if (!v || v.readyState < 2) onVideoTimeout();
    }, 4000);
    return () => clearTimeout(id);
  }, [loadVideo, isMobile, onVideoTimeout]);

  // Pointer parallax (fine pointers only).
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return undefined;
    const onMove = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Main loop, running only while the section is near the viewport.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    const stage = stageRef.current;
    if (!wrapper || !stage) return undefined;

    const st = { sp: 0, last: 0, raf: 0, top: -1, counted: false, countStart: 0, lastSp: -1, spot: -1 };

    const apply = (sp, now) => {
      // L1 intro
      const h = seg(sp, 0.02, 0.12);
      setLayer(l1Ref.current, 1 - h, -h * 40, h * 10);

      // Dim behind copy: intro and the price card
      const cardIn = ease(seg(sp, 0.7, 0.75));
      const cardOut = seg(sp, 0.8, 0.84);
      const introDim = live.current.mobile ? 0 : 0.5;
      const dim = Math.max(introDim * (1 - h), 0.55 * cardIn * (1 - cardOut));
      if (dimRef.current) dimRef.current.style.opacity = dim.toFixed(3);

      // L2 beats
      const beat = (el, a, b, c, d) => {
        const k = seg(sp, a, b);
        const out = seg(sp, c, d);
        setLayer(el, k * (1 - out), (1 - k) * 30 - out * 40, (1 - k) * 10 + out * 10);
      };
      beat(l2aRef.current, 0.16, 0.22, 0.3, 0.36);
      beat(l2bRef.current, 0.46, 0.52, 0.6, 0.66);

      // Closing: heading + hotspots, held to the end
      const k3 = seg(sp, 0.84, 0.88);
      setLayer(l3Ref.current, k3, (1 - k3) * 20);
      hsRefs.current.forEach((el, i) => {
        if (!el) return;
        const k = ease(seg(sp, 0.85 + i * 0.01, 0.88 + i * 0.01));
        const o = k;
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translate(-50%, -50%) scale(${(0.6 + 0.4 * k).toFixed(3)})`;
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
      });

      // Each feature's explanation opens in turn; all open by the end.
      const nextSpot =
        sp < 0.88
          ? -1
          : Math.min(HOTSPOTS.length - 1, Math.floor(seg(sp, 0.88, 0.97) * HOTSPOTS.length));
      if (nextSpot !== st.spot) {
        st.spot = nextSpot;
        setSpot(nextSpot);
      }

      // Price card + specs (before the closing beat)
      setLayer(l4CardRef.current, cardIn * (1 - cardOut), (1 - cardIn) * 30 - cardOut * 40, (1 - cardIn) * 8 + cardOut * 8);
      setLayer(l4SpecsRef.current, cardIn * (1 - cardOut), -cardOut * 40, cardOut * 8);
      rowRefs.current.forEach((el, i) => {
        if (!el) return;
        const k = ease(seg(sp, 0.71 + i * 0.01, 0.75 + i * 0.01));
        el.style.opacity = k.toFixed(3);
        el.style.transform = `translate3d(${((1 - k) * 40).toFixed(1)}px, 0, 0)`;
      });

      // Price count-up when the card arrives.
      if (sp >= 0.7 && !st.counted) {
        st.counted = true;
        st.countStart = now;
      } else if (sp < 0.66 && st.counted) {
        st.counted = false;
      }
      if (priceRef.current) {
        const t = st.counted ? easeOut(clamp((now - st.countStart) / 900)) : 0;
        priceRef.current.textContent = formatPrice(live.current.price * t);
      }

      // Open button + progress
      const kb = seg(sp, 0.88, 0.93);
      if (openBtnRef.current) {
        const el = openBtnRef.current;
        el.style.opacity = kb.toFixed(3);
        el.style.transform = `translate3d(-50%, ${((1 - kb) * 20).toFixed(1)}px, 0)`;
        el.style.visibility = kb < 0.01 ? "hidden" : "visible";
      }
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${sp.toFixed(4)})`;
    };

    const tick = (now) => {
      st.raf = requestAnimationFrame(tick);
      const dt = Math.min(100, st.last ? now - st.last : 16.7);
      st.last = now;

      if (live.current.frozen) return;

      // --- reads ---
      const top = measureHeaderBottom();
      const rect = wrapper.getBoundingClientRect();
      const stageH = stage.offsetHeight;
      const span = Math.max(1, wrapper.offsetHeight - stageH);

      // --- writes ---
      if (top !== st.top) {
        st.top = top;
        wrapper.style.setProperty("--aura-top", `${top}px`);
      }

      const p = clamp(-rect.top / span);
      st.sp += (p - st.sp) * (1 - Math.pow(0.86, dt / 16.7));
      if (Math.abs(p - st.sp) < 1e-4) st.sp = p;
      const sp = st.sp;

      // Video scrub (never play()).
      const v = videoRef.current;
      if (v && v.readyState >= 1 && v.duration) {
        const target = ease(seg(sp, 0.06, 0.74)) * (v.duration - 0.04);
        if (!v.seeking && Math.abs(v.currentTime - target) > 1 / 48) {
          v.currentTime = target;
        }
      }

      // Parallax
      const ptr = pointer.current;
      const pdx = ptr.x - ptr.sx;
      const pdy = ptr.y - ptr.sy;
      const moving = Math.abs(pdx) > 0.001 || Math.abs(pdy) > 0.001;
      if (moving) {
        ptr.sx += pdx * 0.06;
        ptr.sy += pdy * 0.06;
        [pxIntroRef.current, pxBeatsRef.current].forEach((el) => {
          if (!el) return;
          const depth = Number(el.dataset.depth || 10);
          el.style.transform = `translate3d(${(-ptr.sx * depth).toFixed(2)}px, ${(-ptr.sy * depth).toFixed(2)}px, 0)`;
        });
      }

      const counting = st.counted && now - st.countStart < 950;
      if (Math.abs(sp - st.lastSp) > 1e-5 || counting) {
        st.lastSp = sp;
        apply(sp, now);
      }
    };

    const start = () => {
      if (st.raf) return;
      st.last = 0;
      st.raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(st.raf);
      st.raf = 0;
    };

    // First paint in the right state, even before the loop runs.
    apply(0, performance.now());

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) start();
        else stop();
      },
      { rootMargin: "200px 0px" }
    );
    io.observe(wrapper);

    return () => {
      io.disconnect();
      stop();
    };
  }, []);

  const boxStyle = box
    ? { width: box.w, height: box.h, left: box.left, top: box.top }
    : { inset: 0 };

  const pxClass = "pointer-events-none absolute inset-0 will-change-transform";
  // Phones: copy starts just under the case's pedestal.
  const belowCase =
    isMobile && box ? { top: Math.round(box.top + box.h * MOBILE_STACK_END + 8) } : undefined;

  return (
    <section
      id="aura-spin"
      aria-label="Ostik Aura Wireless 360 degree view"
      className={`relative w-full ${FONT}`}
      style={{ backgroundColor: SPIN_STAGE }}
    >
      <div ref={wrapperRef} className="relative h-[480vh] md:h-[560vh]" style={{ "--aura-top": "0px" }}>
        <div
          ref={stageRef}
          className="aura-stage sticky w-full overflow-hidden text-gray-900"
          style={{ backgroundColor: SPIN_STAGE }}
        >
          <SpinKeyFilter />
          {/* Studio light behind the case */}
          <div className="pointer-events-none absolute" style={boxStyle} aria-hidden="true">
            <StudioAura />
          </div>

          {/* Fade the glow out at the top edge, so the stage melts into the
              section above instead of starting on a hard line. */}
          <div className="pointer-events-none absolute inset-x-0 -top-[2px] h-[22%] md:h-[18%]" style={{ background: "linear-gradient(to bottom, #ffffff 0%, rgba(255,255,255,0.85) 30%, rgba(255,255,255,0) 100%)" }} aria-hidden="true" />

          {/* Video */}
          <div className="pointer-events-none absolute" style={boxStyle} aria-hidden="true">
            <video
              ref={videoRef}
              src={loadVideo ? SPIN_SRC : undefined}
              poster={SPIN_POSTER}
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              tabIndex={-1}
              className="h-full w-full object-cover"
              style={VIDEO_KEY}
            />
          </div>

          {/* Dim behind intro copy and the price card */}
          <div ref={dimRef} className="pointer-events-none absolute inset-0" style={{ backgroundColor: SPIN_DIM, opacity: 0.5 }} aria-hidden="true" />

          {/* L1 intro */}
          <div ref={pxIntroRef} data-depth="14" className={pxClass}>
            <div
              ref={l1Ref}
              className="absolute inset-x-0 bottom-0 flex flex-col items-center px-4 text-center will-change-transform md:top-0 md:justify-center"
              style={belowCase}
            >
              <div ref={introContentRef} className="pointer-events-auto flex flex-col items-center">
                <Chip>New · Aura Wireless</Chip>
                <h1 className="mt-3 max-w-4xl text-[2rem] font-bold leading-[1.05] tracking-tight min-[400px]:text-[2.25rem] max-md:[@media(max-height:640px)]:mt-2 max-md:[@media(max-height:640px)]:text-[1.6rem] md:mt-4 md:text-6xl lg:text-7xl">
                  Truly wireless. Truly yours.
                </h1>
                <p className="mt-2 max-w-xl text-sm text-gray-600 max-md:[@media(max-height:640px)]:mt-1 max-md:[@media(max-height:640px)]:text-xs md:mt-4 md:text-lg">
                  Compact TWS earbuds with clear sound and a comfortable fit.
                </p>
                <div className="mt-5 md:mt-7 max-md:[@media(max-height:640px)]:mt-3">
                  <CartButtons cart={cart} light />
                </div>
              </div>
              <div className="absolute bottom-5 flex flex-col items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-gray-500 md:bottom-8 max-md:[@media(max-height:700px)]:hidden">
                Scroll to explore
                <ChevronDown className="aura-nudge h-5 w-5 text-[#00a800]" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* L2 beats */}
          <div ref={pxBeatsRef} data-depth="10" className={pxClass}>
            <div
              ref={l2aRef}
              style={belowCase}
              className="absolute inset-x-0 bottom-0 px-4 text-center will-change-transform md:inset-y-0 md:left-[5%] md:right-auto md:flex md:max-w-[22rem] md:flex-col md:justify-center md:px-0 md:pb-0 md:text-left xl:max-w-[26rem]"
            >
              <div>
                <Chip>Designed for every day</Chip>
                <h2 className="mt-3 text-[1.75rem] font-bold leading-tight tracking-tight md:text-5xl">Small case. Big sound.</h2>
                <p className="mt-2 text-sm text-gray-600 md:mt-3 md:text-lg">
                  ABS + polycarbonate shell, white finish, pocket-sized.
                </p>
              </div>
            </div>
            <div
              ref={l2bRef}
              style={belowCase}
              className="absolute inset-x-0 bottom-0 px-4 text-center will-change-transform md:inset-y-0 md:left-auto md:right-[5%] md:flex md:max-w-[22rem] md:flex-col md:justify-center md:px-0 md:pb-0 md:text-left xl:max-w-[26rem]"
            >
              <div>
                <Chip>Extra Bass</Chip>
                <h2 className="mt-3 text-[1.75rem] font-bold leading-tight tracking-tight md:text-5xl">Feel every beat.</h2>
                <p className="mt-2 text-sm text-gray-600 md:mt-3 md:text-lg">
                  High quality sound with deep, punchy bass for music and workouts.
                </p>
              </div>
            </div>
          </div>

          {/* Closing: features explained */}
          <div
            ref={l3Ref}
            className="pointer-events-none absolute inset-x-0 top-[4%] px-4 text-center will-change-transform"
            style={belowCase}
          >
            <h2 className="text-[1.75rem] font-bold leading-tight tracking-tight md:text-5xl">Everything you need.</h2>
            <p className="mt-1 text-sm text-gray-600 md:mt-2 md:text-base max-md:[@media(max-height:640px)]:hidden">Six features, built into one pocket-sized case.</p>
          </div>
          <div className="pointer-events-none absolute" style={boxStyle}>
            {HOTSPOTS.map((hs, i) => {
              const open = isMobile
                ? (activeHs >= 0 ? activeHs : spot) === i
                : activeHs === i || i <= spot;
              const left = hs.side === "left";
              const below = hs.y < 55; // phone callout under upper dots
              const anchor =
                hs.m === "center"
                  ? "left-1/2 -translate-x-1/2"
                  : hs.m === "end"
                    ? "-right-2"
                    : "-left-2";
              return (
                <button
                  key={hs.name}
                  ref={(el) => (hsRefs.current[i] = el)}
                  type="button"
                  aria-expanded={open}
                  onClick={() => setActiveHs(i)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setActiveHs(i)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && setActiveHs((c) => (c === i ? -1 : c))}
                  onFocus={() => setActiveHs(i)}
                  onBlur={() => setActiveHs((c) => (c === i ? -1 : c))}
                  className={`pointer-events-auto absolute flex items-center ${open ? "z-20" : "z-0"}`}
                  style={{ left: `${hs.x}%`, top: `${hs.y}%`, visibility: "hidden" }}
                >
                  <span className="relative flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#00ff03] text-black shadow-[0_0_20px_rgba(0,255,3,0.55)] md:h-7 md:w-7">
                    <span className="aura-ping absolute inset-0 rounded-full border-2 border-[#00ff03]" aria-hidden="true" />
                    <Plus className={`h-3.5 w-3.5 md:h-4 md:w-4 transition-transform duration-300 ${open ? "rotate-45" : ""}`} aria-hidden="true" />
                  </span>
                  {/* Label. Desktop: beside the dot, away from the case.
                      Phones: a callout attached to the dot (below upper dots,
                      above lower ones), shown for the current feature only. */}
                  <span
                    className={`absolute w-max max-w-[12rem] rounded-2xl bg-white px-3 py-2 text-left text-black shadow-xl ring-1 ring-black/10 ${
                      below ? "top-full mt-2.5" : "bottom-full mb-2.5"
                    } ${anchor} md:top-1/2 md:bottom-auto md:mt-0 md:mb-0 md:max-w-[15rem] md:translate-x-0 md:-translate-y-1/2 md:px-3.5 ${
                      left
                        ? "md:left-auto md:right-full md:mr-3"
                        : "md:right-auto md:left-full md:ml-3"
                    } ${open ? "" : "max-md:sr-only"}`}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-bold">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#00ff03]" aria-hidden="true" />
                      {hs.name}
                      <span className="ml-auto pl-2 text-[10px] font-semibold tabular-nums text-gray-400 md:hidden">
                        {i + 1}/{HOTSPOTS.length}
                      </span>
                    </span>
                    <span
                      className="grid text-[11px] leading-snug text-gray-600 transition-[grid-template-rows,opacity] duration-500"
                      style={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 }}
                    >
                      <span className="overflow-hidden pt-0.5">{hs.value}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* L4 card + specs */}
          <div
            className="pointer-events-none absolute inset-0 flex flex-col justify-end gap-3 px-4 pb-24 pt-6 md:flex-row md:items-center md:justify-between md:gap-8 md:px-[5%] md:pb-20"
          >
            <div ref={l4CardRef} className="pointer-events-auto w-full will-change-transform md:max-w-[380px]">
              <BuyCard data={data} cart={cart} priceRef={priceRef} initialPrice={0} compact={isMobile} light />
            </div>
            <div ref={l4SpecsRef} className={`pointer-events-auto w-full md:max-w-[440px] ${shortStage ? "hidden" : ""}`}>
              <SpecList rowRefs={rowRefs} activeRow={activeRow} setActiveRow={setActiveRow} compact={isMobile} />
              <Badges light className="mt-4 [@media(max-height:700px)]:hidden" />
            </div>
          </div>

          {/* Open the case */}
          <OpenCaseButton
            buttonRef={oc.buttonRef}
            prefetch={oc.prefetch}
            onWarm={oc.warm}
            onOpen={oc.openCase}
            innerRef={openBtnRef}
            className="absolute bottom-6 left-1/2 z-10 md:bottom-8"
            style={{ visibility: "hidden" }}
          />

          {/* Progress */}
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gray-200" aria-hidden="true">
            <div
              ref={progressRef}
              className="h-full origin-left bg-[#00ff03]"
              style={{ transform: "scaleX(0)" }}
            />
          </div>
        </div>
      </div>

      <OpenCaseDialog
        open={oc.open}
        origin={oc.origin}
        reduced={false}
        onClose={oc.close}
        data={data}
        cart={cart}
        returnFocusRef={oc.buttonRef}
      />
    </section>
  );
};

// =========================================================
// ENTRY
// =========================================================

const AuraSpinStory = ({ product: productProp = null, variant: variantProp = null }) => {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const isMobile = !useMediaQuery("(min-width: 768px)");
  const [videoFailed, setVideoFailed] = useState(false);
  const onVideoTimeout = useCallback(() => setVideoFailed(true), []);

  const data = useAuraProduct(productProp, variantProp);
  const cart = useAuraCart(data);

  if (reduced || videoFailed) {
    return <StaticStory data={data} cart={cart} reduced={reduced} />;
  }

  return (
    <PinnedStory
      data={data}
      cart={cart}
      isMobile={isMobile}
      onVideoTimeout={onVideoTimeout}
    />
  );
};

export default AuraSpinStory;
