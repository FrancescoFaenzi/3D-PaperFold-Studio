# Architecture & Geometry Math

PaperFold Studio is organized around three deterministic engineering layers, keeping probabilistic AI strictly outside core geometry and print math.

```text
[ Photo / Text Edit ]
        │
        ▼
[ Layer 3: Gemini Integration ] ──► Fence strip → JSON.parse() → Schema validation
                                                                        │
                                                                        ▼
                                                             [ sanitizeModel() ]
                                                                (topo sort, flush snap,
                                                                 clamp min Y to 0 mm)
                                                                        │
                              ┌─────────────────────────────────────────┴─────────────────────────────────────────┐
                              ▼                                                                                   ▼
          [ Layer 1: Hinged 3D Engine ]                                                    [ Layer 2: 2D A4 SVG Unfolder ]
   Individual planar face pivots (no BoxGeometry)                                  Exact 1:1 mm nets + 7 mm chamfered tabs
   Fold slider: 0% flat net ──► 100% assembled 3D                                  Pair codes (A1/A2...) + parent glue zones
   EdgesGeometry creases + SRGB matte cardstock                                    E1 lid split when box exceeds 186×273 mm
   Virtual cutting mat (10 mm / 50 mm grid, y = 0)                                 A4 shelf packer + 50 mm calibration bar
```

---

## Layer 1 — Hinged Flat-Face 3D Engine

- **Zero closed `BoxGeometry`:** Each primitive is constructed from individual flat polygon faces attached to nested pivot groups along shared crease edges.
- **Smooth interpolation:** The bottom **Fold / Assemble** slider maps `t ∈ [0, 1]` directly to every hinge rotation angle from `0°` (coplanar flat net on the mat) to the target folded 3D dihedral angle. A **Play/Pause** toggle animates `t` continuously.
- **Paper & workbench cues:** Subtle dark `EdgesGeometry` crease lines, procedural matte cardstock grain, soft lighting, and a cutting-mat grid at `y = 0` with `10 mm` minor and `50 mm` major markings.
- **Color management:** Targets Three.js r152+ using `renderer.outputColorSpace = THREE.SRGBColorSpace` and `texture.colorSpace = THREE.SRGBColorSpace`.

---

## Layer 2 — Exact 1:1 mm SVG Unfolders

Every SVG sheet declares physical millimeter dimensions (`width="210mm" height="297mm"` and `viewBox="0 0 210 297"`), preserving 1:1 scale across software and print dialogs.

### Primitive Net Rules

- **`box` (6-face cross net):** Lays out Bottom, Front, Back, Left, Right, and Top connected along shared fold lines.
  - **Oversize lid-splitting rule (`E1`):** With A4 dimensions `210 mm × 297 mm` and `12 mm` margins on all sides, the printable bounding box is **`186 mm × 273 mm`**. If a box's cross net exceeds that box (for instance, the Corgi Body `[52, 46, 92]` spans `276 mm` vertically before tabs), PaperFold Studio **never scales the SVG down**. Instead, it detaches only the Top lid along the Back–Top seam and marks both exposed edges with matching `E1` codes so exact millimeter scale is preserved across pages.
- **`cone` (circular sector + hexagonal base):**
  For base radius $r$ and height $h$:
  $$s = \sqrt{r^2 + h^2}$$
  $$\theta = \frac{2\pi r}{s}$$
  where $s$ is the slant radius and $\theta$ is the sector arc angle in radians. Radial seam tab `A1` closes the cone body; arc codes `B1–B6` index directly onto the matching hexagonal base polygon.
- **`wedge` (5-face triangular prism net):** Unfolds base, back vertical wall, sloped ramp, and two triangular side cheeks with mating edge pair codes (`A1`, `A2`, `B1`, `B2`, `C1`).

### Papercraft Styling Conventions

- **Cut lines:** Solid black outer perimeter paths.
- **Mountain-fold lines:** Dashed gray internal crease paths.
- **Glue tabs:** `7 mm` trapezoidal tabs with `45°` chamfered corners on open mating edges, tagged with matching pair codes (`A1`, `A2`, `B1`, `B2`, ...).
- **Assembly guides:** Faint centered part labels printed inside each face, plus dashed **`GLUE: <child label>`** outlines projected onto parent faces where children attach.
- **Scale check:** A `50 mm` calibration bar sits in the bottom margin of every sheet to expose accidental printer auto-scaling.

### A4 Shelf Packer & Print CSS

- Pieces are placed left-to-right into horizontal shelves inside the `186 mm × 273 mm` printable rectangle, starting a new shelf (or a new A4 page) whenever a piece exceeds remaining width or height.
- **Download SVG:** Exports standalone XML files with `width="210mm" height="297mm"`.
- **Print / Save PDF:** Calls `window.print()` with `@media print` CSS (`@page { size: A4; margin: 0; }`) that hides all viewport chrome, sidebars, and sliders so only the true-scale SVG pages print.
