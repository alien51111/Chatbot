"use client";

import { useEffect, useState } from "react";

export const BP_MOBILE = 768;
export const BP_TABLET = 1024;

export const MOBILE_MEDIA_QUERY = `(max-width: ${BP_MOBILE}px)`;
export const TABLET_MEDIA_QUERY = `(max-width: ${BP_TABLET}px)`;

export type Breakpoint = "mobile" | "tablet" | "desktop";

function resolveBreakpoint(width: number): Breakpoint {
  if (width <= BP_MOBILE) return "mobile";
  if (width <= BP_TABLET) return "tablet";
  return "desktop";
}

/** Shared viewport breakpoints: mobile ≤768px, tablet ≤1024px, desktop >1024px. */
export function useBreakpoint() {
  const [breakpoint, setBreakpoint] = useState<Breakpoint>("desktop");

  useEffect(() => {
    const update = () => setBreakpoint(resolveBreakpoint(window.innerWidth));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return {
    breakpoint,
    isMobile: breakpoint === "mobile",
    isTablet: breakpoint === "tablet",
    isDesktop: breakpoint === "desktop",
  };
}
