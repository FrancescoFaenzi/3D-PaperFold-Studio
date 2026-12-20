# Rebuild Prompts (From Scratch)

PaperFold Studio was built iteratively across three layered prompts rather than one monolithic prompt. Locking down deterministic 3D geometry first, then exact 1:1 mm SVG unfolding, and finally multimodal AI integration keeps debugging isolated and outputs predictable.

Paste these prompts sequentially into a React + Three.js Canvas (or an AI coding assistant) to reproduce the full app from scratch.

---

## Stage 1 — Core 3D Hinged Engine & Pembroke Corgi Preset

```text
Build an interactive React + Three.js web app called "PaperFold Studio" in Canvas.

Layout:
- Left sidebar: list of 3D parts (name, primitive type badge, color swatch, scale sliders, delete button).
- Right workspace: clean Three.js 3D viewport with OrbitControls, soft lighting, and a flat virtual cutting-mat grid at y = 0.
- Bottom bar: a "Fold / Assemble" slider from 0% (flat unfolded faces) to 100% (fully folded 3D model) plus a Play/Pause button.

Data & Geometry Rules:
- Every part uses this schema: { id, label, type ("box" | "cone" | "wedge"), dimensionsMm: [w, h, d], positionMm: [x, y, z], rotationDeg: [rx, ry, rz], parentId, attachFace, colorHex }.
- Do NOT render closed BoxGeometry. Build each primitive from individual flat faces hinged along shared crease edges so dragging the Fold slider smoothly interpolates every face from 0° (flat net) to its folded 3D angle.
- Add subtle dark crease lines (EdgesGeometry) and matte paper shading.
- Include a deterministic sanitizer function that clamps the whole model to y = 0 and snaps child parts flush against their parentId's attachFace.
- Preload a sample 10-part Pembroke Corgi (body, chest, head, snout, 2 cone ears, 4 legs) so the app works immediately.
```

> **Color-space note (Three.js r152+):** If the generated code emits `renderer.outputEncoding = THREE.sRGBEncoding`, replace it with `renderer.outputColorSpace = THREE.SRGBColorSpace` and set `texture.colorSpace = THREE.SRGBColorSpace` on the procedural cutting-mat texture.

---

## Stage 2 — 1:1 mm 2D SVG Unfolders, A4 Shelf Packer & Print/PDF Export

```text
Add a "2D Print Sheets" view toggle and a "Print Sheets" button to the app:

1. Write exact 2D SVG unfolders at true 1:1 millimeter scale for every primitive:
  - box: 6-face cross net
  - cone: circular sector (slant radius = sqrt(r^2 + h^2), arc angle = 2*pi*r / slantRadius) + base polygon
  - wedge: triangular prism net
2. Styling on each unfolded piece:
  - Solid black outer cut lines
  - Dashed gray inner mountain-fold lines
  - 7 mm trapezoidal glue tabs (45-degree chamfered corners) on open mating edges with matching pair codes (A1, A2, B1, B2)
  - Part label printed faintly on the inside face and dashed "glue here" outline on parent faces where children attach
3. Pack all pieces automatically onto A4 pages (210mm x 297mm, 12mm margins) with zero overlap using a shelf packer.
4. Wire two export buttons:
  - "Download SVG": downloads the current sheet(s)
  - "Print / Save PDF": triggers window.print() with clean @media print CSS (@page { size: A4; margin: 0; }) hiding the UI and printing only the true-scale SVG pages.
```

> **Scale invariant check:** Verify large box nets (like the Corgi Body `[52, 46, 92]`) do **not** shrink to fit the `186 mm × 273 mm` printable bounds; instead, the Top lid should detach along the Back–Top seam with matching `E1` codes so 1:1 mm fidelity stays intact across sheets. Include a `50 mm` calibration bar in the bottom margin.

---

## Stage 3 — Multimodal Gemini Decomposition & Natural-Language Editing

```text
Wire the Gemini feature into two controls in the app:

1. "Upload Photo" button in the top-left of the sidebar:
   - Accept JPG/PNG/WebP. Resize client-side on an offscreen canvas to max 1024px JPEG (quality 0.85) and extract the base64 payload.
   - Send the image to Gemini as inlineData with a prompt instructing it to decompose the main subject into 6 to 14 papercraft primitives using ONLY our exact JSON schema (type: "box" | "cone" | "wedge", real-world mm dimensions targeting ~140mm max size, accurate colors, grounded at y = 0, logical parentId and attachFace).
   - Instruct Gemini to return ONLY raw JSON with no markdown commentary.
   - Strip any markdown code fences before JSON.parse(), validate every part, pass the result through our geometry sanitizer, and update both the 3D viewer and 2D Print Sheets automatically.

2. "Change something" text input at the bottom of the sidebar:
   - Send the current parts JSON plus the user's edit instruction (e.g., "make the ears taller") to Gemini and replace the scene with the returned updated JSON.

Show a clear loading state while generating and display an inline error message (with raw response preview) if JSON parsing fails.
```

> **Local/production note:** Replace any sandbox-injected blank API key with `import.meta.env.VITE_GEMINI_API_KEY` (for local `.env.local` dev), a `localStorage` BYOK field, or a backend proxy — never hardcode keys in source files.
