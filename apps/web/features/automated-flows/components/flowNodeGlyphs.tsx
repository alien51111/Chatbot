"use client";

import React from "react";
import type { FlowNodeKind } from "../types/flowTypes";

const sz = 16;

/** White glyphs on colored rounded icon tiles (flow builder). */
export function FlowNodeGlyph({ kind }: { kind: FlowNodeKind }) {
  const common = { width: sz, height: sz, viewBox: "0 0 24 24", fill: "none" as const };
  const stroke = "currentColor";

  switch (kind) {
    case "trigger":
      return (
        <svg {...common} aria-hidden>
          <path
            fill={stroke}
            d="M13 2L4 14h7l-1.5 8L20 9h-6.5L13 2z"
          />
        </svg>
      );
    case "questionYesNo":
      return (
        <svg {...common} aria-hidden>
          <circle cx="12" cy="12" r="9" stroke={stroke} strokeWidth="1.75" />
          <path
            d="M9.75 9.25a2.4 2.4 0 0 1 4.18-1.1c.65.79.72 1.85.1 2.7-.45.62-1.27 1-1.78 1.45-.28.24-.5.55-.5 1.1V14"
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="12" cy="17.25" r="0.9" fill={stroke} />
        </svg>
      );
    case "questionMultipleChoice":
      return (
        <svg {...common} aria-hidden>
          <line x1="7" y1="7" x2="19" y2="7" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          <line x1="7" y1="12" x2="19" y2="12" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          <line x1="7" y1="17" x2="19" y2="17" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="4.5" cy="7" r="1.25" fill={stroke} />
          <circle cx="4.5" cy="12" r="1.25" fill={stroke} />
          <circle cx="4.5" cy="17" r="1.25" fill={stroke} />
        </svg>
      );
    case "questionFreeText":
      return (
        <svg {...common} aria-hidden>
          <line x1="4" y1="8" x2="20" y2="8" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          <line x1="4" y1="12" x2="20" y2="12" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          <line x1="4" y1="16" x2="14" y2="16" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "condition":
      return (
        <svg {...common} aria-hidden>
          <circle cx="6" cy="6" r="2" stroke={stroke} strokeWidth="1.75" />
          <circle cx="18" cy="6" r="2" stroke={stroke} strokeWidth="1.75" />
          <circle cx="12" cy="18" r="2" stroke={stroke} strokeWidth="1.75" />
          <path
            d="M6 8v2a4 4 0 0 0 4 4h6M18 12v6M12 14v6"
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "sendMessage":
      return (
        <svg {...common} aria-hidden>
          <path
            d="M5 4.5h12a2.5 2.5 0 0 1 2.5 2.5v5.5A2.5 2.5 0 0 1 17 15h-3.2L9 18v-3H5A2.5 2.5 0 0 1 2.5 12.5V7A2.5 2.5 0 0 1 5 4.5z"
            stroke={stroke}
            strokeWidth="1.65"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M7.5 9h7M7.5 12h4" stroke={stroke} strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case "endQualified":
      return (
        <svg {...common} aria-hidden>
          <circle cx="12" cy="12" r="9" stroke={stroke} strokeWidth="1.75" />
          <path d="M8.5 12l2.5 2.5L16 9" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "endNotQualified":
      return (
        <svg {...common} aria-hidden>
          <circle cx="12" cy="12" r="9" stroke={stroke} strokeWidth="1.75" />
          <path d="M9 9l6 6M15 9l-6 6" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "end":
      return (
        <svg {...common} aria-hidden>
          <rect x="5" y="5" width="14" height="14" rx="3" stroke={stroke} strokeWidth="1.75" />
          <path d="M9 12h6" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
  }
}
