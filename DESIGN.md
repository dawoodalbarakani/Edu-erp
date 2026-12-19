# DESIGN.md — Momken Enterprise ERP Design System & UI Architecture

## Design Constitution & Enterprise UX Guidelines

**Momken ERP** adheres to an uncompromising, production-grade enterprise design system tailored for high-density administrative workflows, multi-branch educational and institutional operations, and bilingual Arabic/English (RTL/LTR) usage.

---

### 1. Typography & Hierarchy
- **Primary Typefaces**: Plus Jakarta Sans for Latin text and IBM Plex Sans Arabic for Arabic text.
- **Monospace**: IBM Plex Mono for SKU codes, academic IDs, document references, and tabular numeric values (`tabular-nums`).
- **Font Scale**: Strict typographic scale maintaining clear visual contrast between section headers (`text-xl font-bold`), card titles (`text-sm font-semibold`), and metadata descriptions (`text-xs text-muted-foreground`).

---

### 2. Color Palette & Theming
- **60-30-10 Rule**: 
  - **60% Neutral Canvas**: Clean off-white background (`#f6f7f9`) in light mode and deep slate (`#0b1120`) in dark mode.
  - **30% Structure & Cards**: Crisp white/charcoal card surfaces with subtle borders (`border-border`).
  - **10% Intentional Accent**: Deep Sapphire (`#1d4ed8`), Corporate Slate, Royal Emerald, or Warm Amber primary actions.
- **Semantic Tones**: Dedicated tone classes (`success`, `warning`, `danger`, `neutral`) for badges, inventory health pills, and approval workflow states.

---

### 3. Layout Architecture & Component Discipline
- **Zero-Pill Discipline**: High-contrast tabular badges and structured containers over decorative floating pills.
- **Responsive Viewports**: Optimized for desktop (1440px baseline with collapsed/expandable sidebar rails) and fully responsive mobile layouts (390px breakpoint).
- **Interactive Feedback**: All mutating actions (module toggles, workflow decisions, record deletions) are guarded by standardized confirmation dialogs (`ConfirmDialog` / `useOperationConfirm`).
- **Bilingual Bidirectionality**: Dynamic document direction (`dir="rtl"` / `dir="ltr"`) with localized dictionary lookups and aligned iconography.
