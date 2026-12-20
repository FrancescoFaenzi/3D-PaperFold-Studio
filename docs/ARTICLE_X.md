# Turning a Flat Photo Into a Cut-and-Glue 3D Papercraft Model in the Browser

Most AI 3D demos stop at a spinning mesh on a dark canvas. They look impressive for ten seconds, then hit a dead end: you cannot hold them, print them on standard office paper, or fix a floating ear without opening Blender.

I wanted to test the opposite constraint. Take a single photo or text prompt, decompose it in the browser using Gemini, animate it folding from flat cardstock into 3D with Three.js, and export true 1:1 millimeter A4 sheets ready for scissors and glue.

The result is **PaperFold Studio**, a single-file React and Three.js app (`PaperFoldStudio.jsx`) built iteratively in Canvas. Building it exposed a sharp lesson about AI software engineering: the LLM is rarely the hard part. The hard part is enforcing deterministic geometry, print physics, and strict schema boundaries around probabilistic model outputs.

Here is the goal, the design process, the implementation story (including the bugs that broke it), and what actually came out of the build.

---

## The Goal: Physical Buildability, Not Just Pixels

Before writing a line of UI, I set four hard constraints that separated PaperFold Studio from a standard 3D viewer:

- **No closed Three.js primitives.** Calling `new THREE.BoxGeometry()` produces a solid digital shell that cannot unfold. Every part had to be constructed from individual flat polygon faces hinged along shared crease edges.
- **True 1:1 millimeter fidelity.** A model meant for cardstock needs real-world units from start to finish. A 40 mm box on screen has to print as 40 mm on A4 paper (`210 mm x 297 mm`), complete with `7 mm` glue tabs and a `50 mm` calibration bar to catch printers that silently rescale output.
- **Zero floating parts.** Generative models routinely miscalculate 3D offsets by a few millimeters, leaving heads hovering above chests or legs sinking below the floor. Placement had to be governed by code, not model guesswork.
- **Immediate usability without an API call.** Opening the app had to load a complete, working 10-part Pembroke Corgi (body, chest, head, snout, 2 cone ears, 4 legs) so the user could drag the fold slider and inspect the print sheets within seconds.

---

## The Process: Build in Three Tight Layers

Trying to generate 3D rendering, 2D SVG unfolding, and multimodal AI integration in a single prompt usually produces fragile code that fails silently. I split the build into three sequential layers, locking down each layer before adding the next.

### Layer 1: The Data Contract and Hinged 3D Engine

Everything in the app revolves around one flat JSON schema per part:

```json
{
  "id": "head",
  "label": "Head",
  "type": "box",
  "dimensionsMm": [42, 38, 40],
  "positionMm": [0, 0, 0],
  "rotationDeg": [0, 0, 0],
  "parentId": "body",
  "attachFace": "front",
  "colorHex": "#D98A4E"
}
```

Restricting the vocabulary to just three primitives (`box`, `cone`, and `wedge`) was a deliberate trade-off. Fewer primitive types limit sculptural curves, yet they guarantee exact, closed-form mathematical unfolders and reliable LLM decomposition. Low-poly papercraft looks intentional when the geometry is crisp.

Instead of closed meshes, each primitive builds a hierarchical tree of hinged face pivots. Dragging the bottom **Fold / Assemble** slider from `0%` to `100%` (or clicking Play) interpolates every crease hinge angle from flat coplanar cardstock (`0°`) to its assembled 3D angle. Adding `EdgesGeometry` for subtle dark crease lines, procedural matte cardstock grain, soft lighting, and a flat virtual cutting mat at `y = 0` with 10 mm and 50 mm gridlines gave the viewport a physical workbench feel.

### Layer 2: Exact 1:1 mm SVG Unfolders and A4 Packing

A 3D animation proves your hinges work. It does not let you pick up a craft knife.

The second iteration added a **2D Print Sheets** view toggle, a **Print Sheets** button, **Download SVG**, and **Print / Save PDF**. Every primitive gets an exact mathematical net generated directly in SVG millimeter coordinates:

- **Box:** 6-face cross net.
- **Cone:** Circular sector calculated from slant radius and arc angle, paired with a matching hexagonal base polygon.
- **Wedge:** 5-face triangular prism net with mating edge pairs (`A1`, `A2`, `B1`, `B2`, `C1`).

For a cone of base radius $r$ and height $h$, the unfolded fan geometry is governed by two exact equations:

$$s = \sqrt{r^2 + h^2}$$

$$\theta = \frac{2\pi r}{s}$$

Here $s$ is the slant radius of the sector and $\theta$ is the arc angle in radians. (Because the app renders faceted 6-sided cones in cardstock, the sector arc length matches the circular envelope closely enough for paper assembly, with radial seam tab `A1` and arc labels `B1` through `B6` indexing back to the hexagonal base.)

Every unfolded piece renders the visual grammar experienced papercraft builders expect:

- **Solid black outer lines** for cutting.
- **Dashed gray inner lines** for mountain folds.
- **7 mm trapezoidal glue tabs** with 45-degree chamfered corners on open mating edges, tagged with matching pair codes (`A1`, `A2`, `B1`, `B2`) so you do not have to guess which tab mates to which edge.
- **Faint inside face labels** plus dashed **"GLUE: ..."** outlines projected directly onto parent faces where child parts attach.
- **A 50 mm scale calibration bar** in the bottom margin of each sheet.

For layout, a **shelf packer** arranges pieces across A4 pages (`210 mm x 297 mm`) with `12 mm` margins on every side, leaving a printable box of `186 mm x 273 mm`. For export, standalone XML SVGs carry explicit `width="210mm" height="297mm"` dimensions, while `@media print` CSS (`@page { size: A4; margin: 0; }`) strips away all app chrome so `window.print()` produces clean PDF sheets.

### Layer 3: Multimodal Decomposition and Natural-Language Editing

Once the geometry engine and printer pipeline were deterministic, adding AI took far less code and carried far lower risk.

I wired Gemini (`gemini-3-flash-preview`) to two sidebar controls:

1. **Upload Photo (top-left of sidebar):** Accepts JPG, PNG, or WebP. Before any network call, the browser draws the image onto an offscreen `<canvas>`, resizes it so the longest side is at most `1024px`, and encodes it as JPEG at quality `0.85`. That base64 payload goes to Gemini as `inlineData` with instructions to decompose the main subject into 6 to 14 papercraft primitives targeting roughly `140 mm` max dimension, grounded at `y = 0`, using only the exact JSON schema and zero markdown commentary.
2. **"Change something" input (bottom of sidebar):** Sends the current parts JSON plus a natural-language edit instruction (such as `"make the ears taller"`) and replaces the active model with the returned JSON, refreshing both the 3D scene and 2D A4 print sheets automatically.

---

## The Implementation Story: Four Real Problems and How They Were Fixed

The difference between a prototype that looks fine in screenshots and a tool people can actually use lives in the edge cases. Four concrete technical issues surfaced during the build.

### 1. Three.js Color Space API Breakage

Right after the initial build, Three.js choked on deprecated color management properties. The first draft used `renderer.outputEncoding = THREE.sRGBEncoding`, which was removed in newer releases of Three.js (r152+).

**The fix:** Migrated the renderer to `renderer.outputColorSpace = THREE.SRGBColorSpace` and explicitly set `texture.colorSpace = THREE.SRGBColorSpace` on the procedural cutting-mat canvas texture. Matte cardstock colors immediately rendered accurately instead of looking washed out or throwing runtime warnings.

### 2. The Oversized Cross Net vs. True-Scale A4 Constraint

A 6-face cross net unfolds wide and tall at the same time. On the preloaded Pembroke Corgi, the body net grew larger than the `186 mm x 273 mm` printable area inside A4 margins.

The lazy fix is auto-scaling the SVG down to fit. That destroys the entire premise of printable papercraft, because parts shrunk on Page 1 will no longer match parts on Page 2.

**The fix:** Keep strict 1:1 millimeter scale everywhere. Whenever a box cross net exceeds the A4 printable bounds, the unfolder detects the overflow and detaches only the Top lid along the Back-Top seam, tagging both exposed edges with matching `E1` codes. Every part stays exact to the millimeter, and the model still fits on standard home printer paper.

### 3. Broken Patch Markers During Rapid Iteration

During the 2D print sheet upgrade, an incremental code edit left stray diff markers and a floating markdown code fence inside `PaperFoldStudio.jsx`. That truncated the top of the file right before `} from 'lucide-react';` and threw `ERROR: Unexpected "}"` on line 10.

**The fix:** Rather than chaining another partial patch on top of corrupted syntax, I regenerated a single clean, self-contained `PaperFoldStudio.jsx` containing the full 3D engine, preset Corgi, 2D unfolders, shelf packer, and print stylesheets. In single-file Canvas builds, a clean full-file write once a patch corrupts imports typically beats debugging cascading line-offset errors.

### 4. Probabilistic JSON Meets Strict Geometry

Even when you explicitly tell an LLM to return raw JSON with no markdown commentary, models occasionally wrap responses in triple-backtick fences, miss a required property, or miscalculate where a child box should sit relative to its parent.

To prevent bad generations from crashing the Three.js viewport or producing unbuildable paper nets, every Gemini response passes through a five-step defensive pipeline:

1. **Exponential backoff retries** on transient API failures, paired with visible loading banners and spinners.
2. **Code-fence stripping** before `JSON.parse()` runs.
3. **Strict per-part schema validation** checking primitive types, numeric arrays, and valid hex colors.
4. **Inline error UI with a raw response preview** whenever parsing or validation fails, leaving the existing working model intact instead of wiping the viewport.
5. **Deterministic post-processing via `sanitizeModel()`.** Rather than trusting Gemini's raw `y` coordinates or face offsets, the sanitizer topologically sorts the `parentId` graph, snaps every child part flush against its parent's `attachFace`, and clamps the lowest point of the entire assembled model to `y = 0` on the cutting mat.

That last step changes the prompting problem entirely. The LLM handles semantic shape decomposition, proportions, attachment intent, and color picking. Deterministic code handles Euclidean contact and gravity.

---

## The Outcome: What Works Today

In its current state, PaperFold Studio delivers an end-to-end digital-to-physical loop in a single React file:

- **Interactive 3D Workbench:** A preloaded 10-part Pembroke Corgi with left-sidebar controls for renaming, primitive type badges, cardstock color swatches, W/H/D millimeter scale sliders, attachment/pose adjustments, adding new parts, and deleting parts.
- **Live Unfolding Animation:** Smooth interpolation from `0%` flat face nets to `100%` folded 3D assembly, with play/pause playback on the virtual cutting mat.
- **Print-Ready A4 Vector Sheets:** True 1:1 mm SVG export and `@media print` PDF output with shelf packing, chamfered `7 mm` tabs, mating codes, parent glue-zone outlines, automatic large-lid splitting, and a `50 mm` scale verification bar.
- **Photo-to-Model and Text Editing:** Client-side `1024px` JPEG compression, Gemini-powered decomposition into 6 to 14 constrained primitives, natural-language model edits, and fault-tolerant JSON parsing that keeps the app usable when a model output misbehaves.

---

## Three Engineering Patterns Worth Stealing

If you are building any AI-powered creative, CAD, or engineering tool in the browser, the architecture behind PaperFold Studio generalizes cleanly:

- **Constrain the primitive alphabet before writing the prompt.** Restricting generation to `box`, `cone`, and `wedge` eliminated arbitrary non-manifold meshes and made exact SVG unfolding tractable. When downstream physics or manufacturing matters, a small parametric grammar usually beats unconstrained output.
- **Put a deterministic sanitizer between the LLM and the renderer.** Ask the model for topology and approximate dimensions (`parentId`, `attachFace`, `dimensionsMm`). Let deterministic TypeScript or JavaScript compute flush contact planes and ground clamping (`y = 0`).
- **Design for failure paths on day one.** Client-side canvas resizing cuts payload bloat before upload, fence stripping handles common LLM formatting drift, and an inline raw-response preview turns cryptic parse errors into diagnosable feedback.

Generative AI becomes genuinely useful when it sits inside tight geometric rules instead of replacing them. The next time you wire a multimodal model into a visual app, let the model handle perception and intent, keep the math deterministic, and verify that the output survives contact with a real sheet of A4 paper.
