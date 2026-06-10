"use client";

import { useBreakpoint } from "./useBreakpoint";

/** Matches inbox chat layout breakpoint used on customer-support and ai-responses. */
export function useIsNarrowMobile() {
  const { isMobile } = useBreakpoint();
  return isMobile;
}
