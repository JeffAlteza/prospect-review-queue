# Design template: Deacon James

Taken from the live site's theme stylesheet (`deacon-james-2026/assets/style.css`, theme v1.0.8, read 2026-11-27) and applied to this app. Tokens live in `app/globals.css`.

## Palette

| Token | Hex | Role on deaconjames.com | Role in this app |
|---|---|---|---|
| `navy` | `#050c21` | Page background, ink color | Header band, simulator and timeline panels, text |
| `cream` | `#f5f3ee` | Light content sections | App background |
| `white` | `#ffffff` | Cards | Cards, queue items |
| `moss` | `#71743f` | Eyebrows, italic emphasis in headings | Eyebrows, "verified", "sent", italic accents |
| `moss-light` | `#a59e44` | Focus outline | Focus rings, "assumed" facts, scheduled items |
| `cognac` | `#c1440e` | Primary buttons | Primary action (Approve, Run), "needs review", blocked alerts |
| `copy` | `#53555a` | Body copy | Secondary text |
| `line` | `#050c2129` | Hairlines | Borders and dividers |
| `fog` | `#c9c6bc` | Eyebrows on navy | Muted text on navy |

## Type

| Role | Site font | Substitute used here | Notes |
|---|---|---|---|
| Display / headings | Larken (Adobe Fonts) | **Newsreader** (Google), weight 400 | Line-height 1.08, letter-spacing -0.035em. Emphasis is *italic in moss*. |
| Body / UI | Roc Grotesk (Adobe Fonts) | **Archivo** (Google), slightly expanded | 15-18px, line-height 1.55 |
| Eyebrow | Roc Grotesk 500 | Archivo 500 | 10-11px, uppercase, letter-spacing 2px, moss (fog on navy) |
| Logs / data | n/a | Geist Mono | Run log only |

Larken and Roc Grotesk are licensed through Adobe Fonts. To match the site exactly, swap the two `next/font` imports in `app/layout.tsx` for the Deacon James Adobe Fonts kit.

## Components

- **Primary button:** cognac, white text, 4px radius, hover turns moss and lifts 2px. Used once per area for the main action.
- **Secondary button:** transparent with a navy hairline border, 4px radius.
- **Cards:** white on cream, 1px `line` border, 4px radius, no shadow.
- **Lists:** rows separated by hairlines (like the site's event options), not boxed.
- **Navy panels:** cream text, fog eyebrows, used for the "control" side (simulator, timeline, run log).
- **Motion:** one staggered fade-up on page load, button lift on hover. Turned off for `prefers-reduced-motion`.

## Voice on screen

Short, plain labels. Section titles in the serif, with an italic moss phrase where it adds meaning (for example *"Review queue. Nothing leaves without you."*).
