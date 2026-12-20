# PaperFold Studio

An interactive React + Three.js papercraft workbench that decomposes photos or text instructions via Gemini into constrained geometric primitives (`box`, `cone`, `wedge`), animates every hinged flat face folding from `0%` to `100%`, and exports true **1:1 millimeter A4 vector sheets** ready for scissors and glue.

> **Repository scope:** This repository is a **self-contained rebuild & local-run kit** (not a hosted live deployment). It provides the Vite/React/Tailwind wrapper, full architecture docs, exact 3-stage rebuild prompts, a reference 10-part Pembroke Corgi schema, and the full engineering build log.

---

## Key Capabilities

- **Hinged flat-face 3D engine (zero closed `BoxGeometry`):** Every primitive is assembled from individual planar faces hinged along shared crease edges with `EdgesGeometry` fold lines, matte cardstock shading, soft lighting, and a virtual cutting mat at `y = 0`.
- **Deterministic grounding & contact sanitizer (`sanitizeModel`):** Topologically sorts `parentId` dependencies, snaps each child flush against its parent's `attachFace`, and clamps the lowest point of the assembled model to `y = 0`.
- **True 1:1 mm 2D A4 print sheets:** Generates exact SVG nets for `box` (6-face cross net with automatic `E1` Top-lid detachment when oversized), `cone` (circular sector + hexagonal base), and `wedge` (5-face triangular prism net). Includes `7 mm` chamfered glue tabs, mating pair codes (`A1`, `A2`, `B1`, `B2`, ...), faint inside labels, parent `"GLUE: ..."` outlines, shelf packing, and a `50 mm` scale calibration bar.
- **Immediate offline preset:** Loads a 10-part Pembroke Corgi (`body`, `chest`, `head`, `snout`, 2 `cone` ears, 4 `box` legs) so the 3D fold animation and print export work with **zero API key**.
- **Optional Gemini controls:**
  - **Upload Photo:** Client-side resize on an offscreen `<canvas>` to max `1024 px` JPEG (quality `0.85`), decomposing the main subject into `6–14` primitives targeting `~140 mm` max dimension.
  - **"Change something" prompt:** Sends the current parts JSON + natural-language edit instruction and validates/sanitizes the updated model.

---

## Quick Start (Two Ways)

### Option 1 — Run or Rebuild in Canvas (No Local Setup)

1. Open a React Canvas environment supporting `three` and `lucide-react`.
2. Either paste your `src/PaperFoldStudio.jsx` directly, **or** follow the 3 sequential prompts in [`docs/BUILD_PROMPTS.md`](docs/BUILD_PROMPTS.md) to rebuild the app from scratch step by step.

### Option 2 — Run Locally With Vite

1. **Install dependencies** (Node.js 18+ recommended):
   ```bash
   npm install
   ```
2. **Add the app component:** Ensure `src/PaperFoldStudio.jsx` contains the exported Canvas source file (the shipped file is a clean drop-in slot so you never hit missing-import errors).
3. *(Optional)* **Enable Gemini AI features locally:**
   ```bash
   cp .env.example .env.local
   ```
   Set `VITE_GEMINI_API_KEY=<your-key>` inside `.env.local` (already ignored by `.gitignore`), and configure `src/PaperFoldStudio.jsx` to read `import.meta.env.VITE_GEMINI_API_KEY` (see [`docs/GEMINI_INTEGRATION.md`](docs/GEMINI_INTEGRATION.md)).
   - *Security note:* Never hardcode API keys in `src/PaperFoldStudio.jsx` or commit `.env.local`. Never expose an unrestricted key on a public static host; use Bring Your Own Key (BYOK in `localStorage`) or a backend proxy if deploying publicly.
4. **Start the dev server:**
   ```bash
   npm run dev
   ```
5. **Production build check (optional):**
   ```bash
   npm run build && npm run preview
   ```

---

## A4 Printing Checklist (1:1 True Scale)

To keep printed pieces physically accurate when cutting and gluing:

1. Switch to **2D Print Sheets** and click **Print / Save PDF** (or **Download SVG** to open the standalone `210mm × 297mm` vector files).
2. In the print dialog, choose paper size **A4 (`210 mm × 297 mm`)**.
3. Set scaling to **100% / Actual size** — disable **Fit to page** / **Scale to fit**.
4. Set margins to **None** (the SVG already reserves `12 mm` print margins inside the `186 mm × 273 mm` printable area).
5. **Measure the `50 mm` calibration bar** in the bottom margin with a ruler before cutting.
6. Recommended stock: `160–220 gsm` matte cardstock; score dashed mountain-fold lines lightly before creasing.

---

## Repository Map

| Path | Description |
| :--- | :--- |
| `src/PaperFoldStudio.jsx` | Drop-in slot for the single-file React + Three.js application |
| `src/main.jsx`, `src/index.css` | Vite React entry point, Tailwind directives, and `@media print` A4 rules |
| `package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html` | Minimal Vite + Tailwind v3 wrapper |
| `.env.example`, `.gitignore`, `LICENSE` | Safe environment template, Git ignores, and MIT License |
| `examples/pembroke-corgi.json` | Reference 10-part Pembroke Corgi JSON matching the exact schema |
| `docs/BUILD_PROMPTS.md` | Exact 3-stage prompts to reproduce PaperFold Studio from scratch |
| `docs/SCHEMA.md` | Part schema contract, `attachFace` conventions, and `sanitizeModel()` rules |
| `docs/ARCHITECTURE.md` | Hinged face engine, exact SVG unfold math, `E1` lid split, and A4 shelf packer |
| `docs/GEMINI_INTEGRATION.md` | Offscreen JPEG resize, prompts, fence stripping, validation, and BYOK/env setup |
| `docs/BUILD_LOG.md` | The 4 real bugs encountered during iteration and how each was fixed |
| `docs/ARTICLE_X.md` | Long-form engineering write-up on the goal, process, bugs, and lessons |
| `docs/assets/` | Folder for optional cropped 3D/2D screenshots or cover image (see note inside) |

---

## Privacy & Open-Source Hygiene

- No API keys, credentials, emails, personal photos, or internal file paths are included in this repository.
- Before pushing any custom exported `.svg` files or screenshots, strip EXIF/GPS metadata from camera photos and crop screenshots tightly to the app viewport.
