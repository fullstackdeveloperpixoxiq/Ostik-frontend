import { useEffect, useState } from "react";

// True once the page has loaded and the browser is idle, or as soon as the
// visitor scrolls. Below-the-fold sections wait for it so their requests do
// not compete with the ones the first screen needs.
const MAX_WAIT_MS = 2500;

let idle = false;

const usePageIdle = () => {
  const [ready, setReady] = useState(idle);

  useEffect(() => {
    if (ready) return undefined;

    const done = () => {
      idle = true;
      setReady(true);
    };

    const onLoad = () => {
      if (window.requestIdleCallback) {
        window.requestIdleCallback(done, { timeout: 1000 });
      } else {
        setTimeout(done, 200);
      }
    };

    const timer = setTimeout(done, MAX_WAIT_MS);
    window.addEventListener("scroll", done, { once: true, passive: true });
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", done);
      window.removeEventListener("load", onLoad);
    };
  }, [ready]);

  return ready;
};

export default usePageIdle;
