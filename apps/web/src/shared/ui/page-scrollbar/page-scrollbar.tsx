"use client";

import { useEffect } from "react";

// Keep the native scrollbar track clear of the visible site header and footer.
export function PageScrollbar() {
  useEffect(() => {
    if (!CSS.supports("selector(::-webkit-scrollbar-track)")) return;
    const root = document.documentElement;
    const header = document.querySelector("body > header");
    const footer = document.querySelector("body > footer");
    if (!header || !footer) return;
    let frame = 0;
    let previousTop = -1;
    let previousBottom = -1;
    function measure() {
      frame = 0;
      if (!header || !footer) return;
      const height = root.clientHeight;
      const top = Math.min(
        height,
        Math.max(0, Math.ceil(header.getBoundingClientRect().bottom)),
      );
      const bottom = Math.min(
        height - top,
        Math.max(0, Math.ceil(height - footer.getBoundingClientRect().top)),
      );
      if (top !== previousTop)
        root.style.setProperty("--page-scrollbar-top", top + "px");
      if (bottom !== previousBottom)
        root.style.setProperty("--page-scrollbar-bottom", bottom + "px");
      previousTop = top;
      previousBottom = bottom;
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(header);
    observer.observe(footer);
    observer.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
      root.style.removeProperty("--page-scrollbar-top");
      root.style.removeProperty("--page-scrollbar-bottom");
    };
  }, []);
  return null;
}
