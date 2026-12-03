// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The look core gave the Heal panel with Tailwind utilities, as plain CSS (the
// app's Tailwind build never scans an extension). `:where()` drops every rule
// to zero specificity, so a stylesheet that restyles the panel or its buttons
// wins over them. The `html.sl-larger-text` rule repeats core's Accessibility
// rule for small text.

import type { UITokens } from "./safelight";

const P = "safelight-heal";

export const cls = {
  panel: `${P}-panel`,
  head: `${P}-head`,
  count: `${P}-count`,
  defaults: `${P}-defaults`,
} as const;

const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

export function healCss(t: UITokens): string {
  return `
:where(.${cls.panel} > :not(:last-child)) { margin-block: 0 0.5rem; }
:where(.${cls.head}) { display: flex; align-items: center; justify-content: space-between; }
:where(.${cls.count}) { font-size: 10px; color: ${t.textMuted}; }
:where(.${cls.defaults}) { border-radius: 0.25rem; background-color: ${tint(t.surface2, 50)}; padding: 0.375rem; }
html.sl-larger-text .${cls.count} { font-size: 12px !important; }
`;
}
