import { useState } from "react";
import { FALLBACK_IMAGE, responsiveImage } from "../../utils/image";

// Drop-in replacement for <img> for remote (ImageKit) images.
//
// - Requests a correctly sized, modern-format (AVIF/WebP) variant instead of
//   the multi-megabyte original.
// - Lazy-loads by default; pass `priority` for above-the-fold images (LCP).
// - If the optimised variant fails, it falls back to the original stored URL;
//   if that fails too, a neutral placeholder is shown instead of a broken
//   image icon.
// - Legacy (pre-ImageKit) URLs are rendered as-is.
//
// `maxWidth`: largest CSS width the image renders at.
// `sizes`:    standard <img sizes> hint so the browser picks the right file.
const SmartImage = ({
  src,
  maxWidth = 640,
  sizes,
  priority = false,
  onError,
  ...rest
}) => {
  // 0 = optimised, 1 = original, 2 = placeholder (tracked per src)
  const [failure, setFailure] = useState({ src: null, level: 0 });

  if (!src) return null;

  const level = failure.src === src ? failure.level : 0;
  const optimised = responsiveImage(src, maxWidth);

  let current;
  if (level >= 2) current = { src: FALLBACK_IMAGE, srcSet: undefined };
  else if (level === 1) current = { src, srcSet: undefined };
  else current = optimised;

  return (
    <img
      {...rest}
      src={current.src}
      srcSet={current.srcSet}
      sizes={current.srcSet ? sizes || `${maxWidth}px` : undefined}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={(event) => {
        if (level === 0 && optimised.src !== src) {
          setFailure({ src, level: 1 });
          return;
        }
        if (level < 2) {
          setFailure({ src, level: 2 });
        }
        onError?.(event);
      }}
    />
  );
};

export default SmartImage;
