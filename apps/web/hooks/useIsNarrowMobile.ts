"use client";

import { useEffect, useState } from "react";

const NARROW_MOBILE_QUERY = "(max-width: 768px)";

/** Matches inbox chat layout breakpoint used on customer-support and ai-responses. */
export function useIsNarrowMobile() {
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(NARROW_MOBILE_QUERY);
    const apply = () => setNarrow(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return narrow;
}
