export interface ThemeTokens {
  id: string
  name: string
  background: string
  panel: string
  header: string
  primary: string
  highlight: string
  border: string
  selected: string
  text: string
  secondary: string
  success: string
  warning: string
  error: string
}

export const themes: ThemeTokens[] = [
  {
    id: "indigo-control",
    name: "Indigo Control",
    background: "#111318",
    panel: "#181b23",
    header: "#222735",
    primary: "#818cf8",
    highlight: "#a5b4fc",
    border: "#424653",
    selected: "#303450",
    text: "#d1d5db",
    secondary: "#9ca3af",
    success: "#4ade80",
    warning: "#fbbf24",
    error: "#f87171",
  },
  {
    id: "slate-control",
    name: "Slate Control",
    background: "#101419",
    panel: "#192027",
    header: "#27313c",
    primary: "#67c7bd",
    highlight: "#98e3d9",
    border: "#46535e",
    selected: "#263e45",
    text: "#d3dde2",
    secondary: "#9caeb7",
    success: "#73d7a3",
    warning: "#f2bd67",
    error: "#f18484",
  },
]
