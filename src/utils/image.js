// =========================================================
// ImageKit delivery optimisation
// ---------------------------------------------------------
// Product / category / banner images are stored in ImageKit at their original
// size. ImageKit resizes and re-encodes on the fly from URL transformation
// parameters, so we add them at render time only. Stored URLs in the database
// are never modified, and the original file stays available.
//
//   w-N      -> target width in pixels
//   c-at_max -> shrink to fit, never upscale, keep aspect ratio
//   q-80     -> quality
//   f-auto   -> AVIF / WebP when the browser supports it
//
// Any other URL (legacy Cloudinary links still stored in MongoDB, local
// assets, data URIs) is returned untouched and rendered as the original.
// =========================================================

// A fixed ladder keeps the number of derived assets small and maximises CDN
// cache hits.
const WIDTH_LADDER = [160, 320, 480, 640, 960, 1280, 1600, 1920];

// Optional custom ImageKit domain (public value, not a secret), e.g.
// https://images.ostik.in. ik.imagekit.io URLs are always recognised.
const CUSTOM_ENDPOINT = (import.meta.env.VITE_IMAGEKIT_URL_ENDPOINT || "")
  .trim()
  .replace(/\/+$/, "");

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv)$/i;

const parseUrl = (url) => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};

export const isImageKitUrl = (url) => {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return false;
  const parsed = parseUrl(url);
  if (!parsed) return false;
  if (parsed.hostname === "ik.imagekit.io") return true;
  return Boolean(CUSTOM_ENDPOINT) && url.startsWith(`${CUSTOM_ENDPOINT}/`);
};

// True when the URL already carries an ImageKit transformation, either as a
// `tr` query parameter or a `/tr:...` path segment. Those are left alone so we
// never stack transformations.
const hasTransformation = (parsed) =>
  parsed.searchParams.has("tr") ||
  parsed.pathname.split("/").some((segment) => segment.startsWith("tr:"));

export const imagekitUrl = (url, width) => {
  if (!isImageKitUrl(url)) return url;

  const parsed = parseUrl(url);
  if (hasTransformation(parsed) || VIDEO_EXT_RE.test(parsed.pathname)) return url;

  const parts = [];
  if (width) parts.push(`w-${Math.round(width)}`);
  parts.push("c-at_max", "q-80", "f-auto");

  parsed.searchParams.set("tr", parts.join(","));
  // URLSearchParams encodes "," as "%2C"; ImageKit accepts both, the literal
  // form keeps URLs readable and cache keys stable.
  return parsed.toString().replace(/([?&]tr=)([^&]*)/, (_, key, value) =>
    key + decodeURIComponent(value)
  );
};

// Returns { src, srcSet } for an <img>. `maxWidth` is the largest rendered
// width (in CSS px) the image will ever need at 1x; 2x density is covered
// automatically by including the next ladder steps.
export const responsiveImage = (url, maxWidth = 640) => {
  if (!isImageKitUrl(url) || imagekitUrl(url, maxWidth) === url) {
    return { src: url, srcSet: undefined };
  }

  const limit = maxWidth * 2;
  const widths = WIDTH_LADDER.filter((w) => w <= limit);
  const larger = WIDTH_LADDER.find((w) => w > limit);
  if (larger) widths.push(larger);

  const fallbackWidth =
    WIDTH_LADDER.find((w) => w >= maxWidth) ||
    WIDTH_LADDER[WIDTH_LADDER.length - 1];

  return {
    src: imagekitUrl(url, fallbackWidth),
    srcSet: widths.map((w) => `${imagekitUrl(url, w)} ${w}w`).join(", "),
  };
};

// Neutral placeholder shown when an image cannot be loaded at all, so users
// never see a broken-image icon. Inline SVG: no extra request.
export const FALLBACK_IMAGE =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' +
      '<rect width="400" height="400" fill="#f3f4f6"/>' +
      '<path d="M140 250l50-60 40 45 30-35 50 50H140z" fill="#d1d5db"/>' +
      '<circle cx="250" cy="160" r="20" fill="#d1d5db"/>' +
      "</svg>"
  );

// Warm the browser cache for an image that is about to be shown
// (e.g. the next banner slide).
export const preloadImage = (url, maxWidth, sizes) => {
  if (!url || typeof window === "undefined") return;
  const { src, srcSet } = responsiveImage(url, maxWidth);
  const img = new Image();
  if (sizes) img.sizes = sizes;
  if (srcSet) img.srcset = srcSet;
  img.src = src;
};
