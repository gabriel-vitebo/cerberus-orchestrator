export type LayoutMode = "minimum" | "compact" | "two-row" | "wide"

export const MIN_WIDTH = 54
export const MIN_HEIGHT = 20
export const COMPACT_BREAKPOINT = 90

export function layoutModeFor(width: number, height: number): LayoutMode {
  if (width < MIN_WIDTH || height < MIN_HEIGHT) return "minimum"
  if (width < COMPACT_BREAKPOINT || height < 26) return "compact"
  return width >= 120 ? "wide" : "two-row"
}
