---
name: Responsive breakpoints vs Replit preview/screenshot widths
description: Why header action-bar collapse thresholds must account for the preview pane and screenshot tool widths
---

When making a header/toolbar collapse responsively, the breakpoint must clear the widths you actually test at:
- The Replit **preview pane** is ~1056px wide (just above Tailwind `lg`=1024).
- The **app_preview screenshot tool** renders at ~1280px (exactly Tailwind `xl`).

**Rule:** a crowded primary toolbar with ~6 inline secondary buttons + view toggle + primary CTA does NOT fit at 1280; the rightmost CTA clips. Collapse secondary actions into a "More" dropdown below `2xl` (1536) so laptops (1280–1440), the preview pane, and the screenshot tool all show the compact layout and the primary CTA stays visible.

**Why:** picking `lg`/`xl` looked fine in code but the CTA was clipped in the actual preview/screenshot. Verify at the real render widths, not assumed ones.

**How to apply:** for always-visible primary CTAs in a flex toolbar, prefer collapsing siblings to a dropdown at `2xl`, keep CTA + view toggle + compact (icon-only) controls always shown, and verify with the screenshot tool.
