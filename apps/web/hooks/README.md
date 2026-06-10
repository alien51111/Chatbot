# Hooks

Cross-feature React hooks (e.g. `useSocket`, `useIsNarrowMobile`).

## Available

- `useBreakpoint` — shared viewport breakpoints (mobile ≤768px, tablet ≤1024px)
- `useIsNarrowMobile` — alias for `useBreakpoint().isMobile`

Feature-specific hooks stay under `features/<name>/hooks/`.
