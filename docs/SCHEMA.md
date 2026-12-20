# Part Schema & Sanitizer Specification

Every part rendered in the 3D viewport and unfolded onto 2D A4 print sheets conforms to one flat JSON schema.

## Part Object

```json
{
  "id": "head",
  "label": "Head",
  "type": "box",
  "dimensionsMm": [44, 38, 38],
  "positionMm": [0, 93, 28],
  "rotationDeg": [0, 0, 0],
  "parentId": "body",
  "attachFace": "top",
  "colorHex": "#D98A4E"
}
```

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Unique identifier referenced by child `parentId` fields |
| `label` | `string` | Human-readable name displayed in the sidebar, inside unfolded faces, and in parent `"GLUE: ..."` outlines |
| `type` | `"box" \| "cone" \| "wedge"` | Constrained primitive alphabet guaranteeing exact closed-form unfolding |
| `dimensionsMm` | `[w, h, d]` | Real-world millimeter extents (width `X`, height `Y`, depth `Z`), positive numbers |
| `positionMm` | `[x, y, z]` | Center coordinate in millimeters relative to world origin (`y = 0` is the cutting mat) |
| `rotationDeg` | `[rx, ry, rz]` | Euler rotation in degrees |
| `parentId` | `string \| null` | ID of the parent part this piece attaches to (`null` for root parts such as `body`) |
| `attachFace` | `"top" \| "bottom" \| "front" \| "back" \| "left" \| "right" \| null` | Parent face where this part seats flush (`null` when `parentId` is `null`) |
| `colorHex` | `string` | CSS 6-digit hex cardstock color (e.g., `#D98A4E`) |

## Coordinate Convention

- **Units:** `1 unit = 1 mm` end-to-end across Three.js, SVG viewBoxes, and print output.
- **Axes:** `+Y` points upward (`y = 0` is the virtual cutting mat), `+Z` points toward the front of the model, `+X` points toward the model's right side.

## Why Only 3 Primitives?

Restricting the vocabulary to `box`, `cone`, and `wedge` trades sculptural curves for three critical guarantees:

1. **Exact unfoldability:** Every part maps cleanly to a closed-form 2D paper net with no self-intersections.
2. **Reliable LLM output:** A compact 3-type schema drastically reduces malformed geometry from multimodal decomposition.
3. **Intentional low-poly craft aesthetic:** Planar facets read as deliberate cardstock modeling rather than rough approximations.

## Deterministic Sanitizer (`sanitizeModel`)

LLMs routinely miscalculate Euclidean contact planes by several millimeters, causing floating ears or sunken legs. `sanitizeModel(parts)` runs automatically on preset load, manual edits, and every Gemini response:

1. **Cycle-safe topological sort:** Orders roots (`parentId === null`) first, then processes children only after their parent's final world position is resolved.
2. **Flush `attachFace` snapping:** Computes the parent's boundary plane along the requested `attachFace` (`±w/2`, `±h/2`, or `±d/2`) and snaps the child's opposing face flush against it (preserving lateral tangent offsets along the two remaining axes so legs stay spaced on the corners of the belly and ears stay spaced on top of the head).
3. **Ground clamping (`y = 0`):** Calculates the global minimum `Y` bound across all positioned parts and shifts the entire model vertically so the lowest point rests strictly at `y = 0` on the cutting mat.

See [`../examples/pembroke-corgi.json`](../examples/pembroke-corgi.json) for a complete 10-part reference model (~138 mm total height).
