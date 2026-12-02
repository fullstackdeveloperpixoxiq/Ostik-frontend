import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// BrowserRouter keeps the window's scroll position across route changes, so
// a product clicked near the bottom of a page opened its detail page at the
// bottom too. Jump to the top on every new page (PUSH / REPLACE), but leave
// back/forward (POP) alone so the browser can restore where the user was.
// Links that target an in-page #anchor are left to the browser as well.
export default function ScrollToTop() {
  const { pathname, search, hash } = useLocation();
  const navType = useNavigationType();

  useLayoutEffect(() => {
    if (navType === "POP" || hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search, hash, navType]);

  return null;
}
