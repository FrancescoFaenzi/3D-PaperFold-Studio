# Gemini Multimodal Integration

PaperFold Studio keeps AI isolated behind a strict validation boundary so a malformed response never crashes Three.js or wipes an existing model.

## Two Sidebar Entry Points

1. **Upload Photo (top-left of sidebar)**
   - Accepts `JPG`, `PNG`, and `WebP`.
   - Draws the image onto an offscreen `<canvas>` **client-side**, proportionally resizes it so the longest edge is at most **`1024 px`**, and encodes it as JPEG at quality **`0.85`**.
   - Extracts the base64 payload and sends it as `inlineData` to Gemini (`gemini-3-flash-preview` in the original Canvas build).
   - Prompt instructs the model to decompose the main subject into **6 to 14 primitives** using only `"box" | "cone" | "wedge"`, targeting **`~140 mm` maximum real-world dimension**, grounded at `y = 0`, with accurate hex colors, logical `parentId`/`attachFace`, and **raw JSON only (no markdown commentary)**.

2. **"Change something" Text Input (bottom of sidebar)**
   - Sends the **current parts JSON** together with the user's natural-language edit instruction (e.g., `"make the ears taller"`).
   - Expects the full updated parts JSON array in return and swaps the active scene cleanly (updating both 3D viewport and 2D A4 print sheets).

---

## Five-Step Defensive Pipeline

Every Gemini response passes through five safeguards before reaching state:

1. **Exponential backoff retries** on transient network/API errors, paired with explicit loading spinners/banners in the sidebar.
2. **Markdown fence stripping:** Removes accidental ```` ```json ```` / ```` ``` ```` wrappers before calling `JSON.parse()`.
3. **Strict per-part schema validation:** Confirms array shape, unique IDs, valid primitive type (`box` | `cone` | `wedge`), positive numeric `dimensionsMm` triplet, numeric `positionMm`/`rotationDeg` triplets, and valid `#RRGGBB` hex colors.
4. **Inline error preview:** If parsing or validation fails, leaves the current working 3D model untouched and renders an inline error box displaying a preview of the raw response for quick diagnosis.
5. **Deterministic post-processing (`sanitizeModel()`):** Resolves parent-child attachment planes and clamps `min Y = 0` regardless of minor coordinate drift from the LLM.

---

## Local & Public API Key Hygiene

In the sandboxed Canvas environment, API calls can run without embedding a key directly in source code. Outside Canvas:

- **Local development (recommended):**
  1. Copy `.env.example` to `.env.local` (git-ignored).
  2. Set `VITE_GEMINI_API_KEY=your_key_here`.
  3. Read it inside `src/PaperFoldStudio.jsx`:
     ```js
     const apiKey = import.meta.env.VITE_GEMINI_API_KEY || "";
     ```
  4. If `apiKey` is empty, disable AI requests gracefully with an inline prompt telling the user to configure their key while keeping the Corgi preset, sliders, and 2D printing fully functional.
- **Static public hosting:** Do **not** bundle a personal key via `VITE_GEMINI_API_KEY` at build time (Vite inlines `VITE_*` variables into client JS bundles!). Either offer a **Bring Your Own Key (BYOK)** input stored only in the visitor's browser `localStorage`, or route requests through a server-side proxy (e.g., Cloudflare Worker, Vercel Function, or Cloud Run) holding the key as a server secret.
