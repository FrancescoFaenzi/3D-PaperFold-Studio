# Build Log: Four Real Issues & Fixes

During iterative development of PaperFold Studio in Canvas, four concrete bugs surfaced. Recording them here prevents regressions when modifying or rebuilding the app.

---

## 1. Removed Three.js Color-Space API (`sRGBEncoding` → `SRGBColorSpace`)

- **Symptom:** Runtime warning/error or washed-out cardstock colors on newer Three.js releases (r152+).
- **Root cause:** Initial draft assigned `renderer.outputEncoding = THREE.sRGBEncoding`, which was removed in modern Three.js.
- **Fix:** Migrated to `renderer.outputColorSpace = THREE.SRGBColorSpace` and explicitly set `texture.colorSpace = THREE.SRGBColorSpace` on the procedural cutting-mat canvas texture.

---

## 2. Oversized Box Cross Net Exceeding A4 Printable Area

- **Symptom:** The 6-face cross net for the preloaded Pembroke Corgi Body (`[52, 46, 92] mm`) reaches `276 mm` vertically before glue tabs — taller than the `273 mm` printable height left inside A4 (`210 × 297 mm` minus `12 mm` margins).
- **Anti-pattern rejected:** Auto-scaling the SVG down to fit breaks true 1:1 mm fidelity, leaving Page 1 parts mismatched against Page 2 parts.
- **Fix:** Kept exact 1:1 mm scale everywhere. Whenever a box cross net exceeds `186 × 273 mm`, the unfolder detaches **only the Top lid** along the Back–Top seam and labels both exposed edges with matching `E1` pair codes so the main cross net and detached lid both fit cleanly onto A4 sheets.

---

## 3. Corrupted Partial Patch During Incremental Editing

- **Symptom:** Build failed with `ERROR: Unexpected "}"` on line 10 right before `} from 'lucide-react';`.
- **Root cause:** An incremental edit accidentally left diff markers and a stray markdown code fence at the top of `PaperFoldStudio.jsx`, truncating imports.
- **Fix:** Stopped chaining partial patches and wrote a single clean, self-contained `PaperFoldStudio.jsx` containing the entire 3D engine, Corgi preset, 2D SVG unfolders, A4 shelf packer, and print stylesheets. In single-file React Canvas builds, a clean full-file regeneration beats chasing cascading line-offset errors after a patch corrupts imports.

---

## 4. Probabilistic LLM JSON vs. Strict Geometry

- **Symptom:** Models occasionally wrap JSON in triple-backtick markdown fences, omit fields, or emit slightly offset `y` coordinates that float ears above heads or sink paws below `y = 0`.
- **Fix:** Wrapped both Gemini entry points in a five-step pipeline: exponential backoff retries, fence stripping before `JSON.parse()`, strict per-part schema validation, inline error UI with raw-response preview (preserving the active model on failure), and deterministic `sanitizeModel()` contact-plane snapping + ground clamping.
