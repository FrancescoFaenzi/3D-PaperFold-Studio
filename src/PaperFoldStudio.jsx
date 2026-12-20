import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import {
  Play,
  Pause,
  Plus,
  Trash2,
  RotateCcw,
  Box,
  Triangle,
  Layers,
  ChevronDown,
  ChevronUp,
  Download,
  Check,
  Eye,
  EyeOff,
  PanelLeftClose,
  PanelLeftOpen,
  Grid,
  Camera,
  Scissors,
  AlertTriangle,
  Printer,
  FileText,
  ZoomIn,
  ZoomOut,
  Palette,
  Upload,
  Sparkles,
  Send,
  Loader2,
  X,
} from 'lucide-react';

// ============================================================================
// 1. CONSTANTS, PALETTE & PRELOADED 10-PART PEMBROKE CORGI DATASET
// ============================================================================

const DEG_TO_RAD = Math.PI / 180;
const CONE_SIDES = 6;
const ATTACH_FACES = ['top', 'bottom', 'front', 'back', 'left', 'right'];

const CARDSTOCK_SWATCHES = [
  { name: 'Corgi Ginger', hex: '#D98236' },
  { name: 'Toasted Tan', hex: '#C46E27' },
  { name: 'Cream White', hex: '#F7F1E5' },
  { name: 'Warm Sand', hex: '#E5CFAF' },
  { name: 'Charcoal Ink', hex: '#3D3A37' },
  { name: 'Blush Nose', hex: '#D98E8E' },
  { name: 'Sage Kraft', hex: '#7F9A83' },
  { name: 'Sky Paper', hex: '#7CA3BE' },
  { name: 'Buttercup', hex: '#E9C46A' },
  { name: 'Terracotta', hex: '#C85A3F' },
];

/**
 * Preloaded 10-part Pembroke Corgi papercraft model.
 * Schema: { id, label, type, dimensionsMm, positionMm, rotationDeg, parentId, attachFace, colorHex }
 */
const INITIAL_CORGI_PARTS = [
  {
    id: 'body',
    label: 'Body',
    type: 'box',
    dimensionsMm: [58, 48, 108],
    positionMm: [0, 56, 0],
    rotationDeg: [0, 0, 0],
    parentId: null,
    attachFace: null,
    colorHex: '#D98236',
  },
  {
    id: 'chest',
    label: 'Fluffy Chest',
    type: 'wedge',
    dimensionsMm: [52, 42, 24],
    positionMm: [0, 53, 66],
    rotationDeg: [0, 0, 0],
    parentId: 'body',
    attachFace: 'front',
    colorHex: '#F7F1E5',
  },
  {
    id: 'head',
    label: 'Head',
    type: 'box',
    dimensionsMm: [54, 48, 52],
    positionMm: [0, 104, 40],
    rotationDeg: [0, 0, 0],
    parentId: 'body',
    attachFace: 'top',
    colorHex: '#D98236',
  },
  {
    id: 'snout',
    label: 'Snout',
    type: 'box',
    dimensionsMm: [26, 20, 22],
    positionMm: [0, 96, 77],
    rotationDeg: [0, 0, 0],
    parentId: 'head',
    attachFace: 'front',
    colorHex: '#F7F1E5',
  },
  {
    id: 'ear_left',
    label: 'Left Ear',
    type: 'cone',
    dimensionsMm: [22, 36, 22],
    positionMm: [-17, 146, 36],
    rotationDeg: [0, 0, 14],
    parentId: 'head',
    attachFace: 'top',
    colorHex: '#C46E27',
  },
  {
    id: 'ear_right',
    label: 'Right Ear',
    type: 'cone',
    dimensionsMm: [22, 36, 22],
    positionMm: [17, 146, 36],
    rotationDeg: [0, 0, -14],
    parentId: 'head',
    attachFace: 'top',
    colorHex: '#C46E27',
  },
  {
    id: 'leg_fl',
    label: 'Front-Left Leg',
    type: 'box',
    dimensionsMm: [16, 32, 18],
    positionMm: [-18, 16, 36],
    rotationDeg: [0, 0, 0],
    parentId: 'body',
    attachFace: 'bottom',
    colorHex: '#F7F1E5',
  },
  {
    id: 'leg_fr',
    label: 'Front-Right Leg',
    type: 'box',
    dimensionsMm: [16, 32, 18],
    positionMm: [18, 16, 36],
    rotationDeg: [0, 0, 0],
    parentId: 'body',
    attachFace: 'bottom',
    colorHex: '#F7F1E5',
  },
  {
    id: 'leg_bl',
    label: 'Back-Left Leg',
    type: 'box',
    dimensionsMm: [16, 32, 18],
    positionMm: [-18, 16, -36],
    rotationDeg: [0, 0, 0],
    parentId: 'body',
    attachFace: 'bottom',
    colorHex: '#F7F1E5',
  },
  {
    id: 'leg_br',
    label: 'Back-Right Leg',
    type: 'box',
    dimensionsMm: [16, 32, 18],
    positionMm: [18, 16, -36],
    rotationDeg: [0, 0, 0],
    parentId: 'body',
    attachFace: 'bottom',
    colorHex: '#F7F1E5',
  },
];

// ============================================================================
// 2. GEOMETRY EXTENTS & DETERMINISTIC MODEL SANITIZER
// ============================================================================

/**
 * Returns local-space 3D vertices (in mm) of a folded primitive centered around (0,0,0).
 */
function getFoldedLocalVerticesMm(part) {
  const [w, h, d] = part.dimensionsMm;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  if (part.type === 'wedge') {
    return [
      [-hw, -hh, -hd],
      [hw, -hh, -hd],
      [hw, -hh, hd],
      [-hw, -hh, hd],
      [-hw, hh, -hd],
      [hw, hh, -hd],
    ];
  }

  if (part.type === 'cone') {
    const r = (w + d) / 4;
    const verts = [[0, hh, 0]];
    for (let i = 0; i < CONE_SIDES; i++) {
      const theta = (Math.PI * 2 * i) / CONE_SIDES + Math.PI / CONE_SIDES;
      verts.push([r * Math.cos(theta), -hh, r * Math.sin(theta)]);
    }
    return verts;
  }

  // Default: box
  return [
    [-hw, -hh, -hd],
    [hw, -hh, -hd],
    [hw, -hh, hd],
    [-hw, -hh, hd],
    [-hw, hh, -hd],
    [hw, hh, -hd],
    [hw, hh, hd],
    [-hw, hh, hd],
  ];
}

function getAttachFaceLocalNormal(face) {
  switch (face) {
    case 'top':
      return new THREE.Vector3(0, 1, 0);
    case 'bottom':
      return new THREE.Vector3(0, -1, 0);
    case 'front':
      return new THREE.Vector3(0, 0, 1);
    case 'back':
      return new THREE.Vector3(0, 0, -1);
    case 'right':
      return new THREE.Vector3(1, 0, 0);
    case 'left':
      return new THREE.Vector3(-1, 0, 0);
    default:
      return null;
  }
}

function getPartQuaternion(part) {
  const euler = new THREE.Euler(
    part.rotationDeg[0] * DEG_TO_RAD,
    part.rotationDeg[1] * DEG_TO_RAD,
    part.rotationDeg[2] * DEG_TO_RAD,
    'XYZ'
  );
  return new THREE.Quaternion().setFromEuler(euler);
}

/**
 * Computes the min and max signed projection of a part's rotated vertices along a unit world axis.
 */
function projectLocalVerticesAlongAxis(part, worldAxis) {
  const quat = getPartQuaternion(part);
  const verts = getFoldedLocalVerticesMm(part);
  const v = new THREE.Vector3();
  let minProj = Infinity;
  let maxProj = -Infinity;

  for (let i = 0; i < verts.length; i++) {
    v.set(verts[i][0], verts[i][1], verts[i][2]).applyQuaternion(quat);
    const p = v.dot(worldAxis);
    if (p < minProj) minProj = p;
    if (p > maxProj) maxProj = p;
  }
  return { minProj, maxProj };
}

/**
 * Deterministic model sanitizer:
 * 1. Clamps dimensions to valid printable papercraft bounds (8mm - 240mm).
 * 2. Topologically walks parent -> child chains and snaps every child flush against
 *    its parentId's attachFace plane (preserving tangential offsets).
 * 3. Translates the entire model vertically so its lowest 3D vertex rests strictly at y = 0.
 */
function sanitizeModel(rawParts) {
  if (!Array.isArray(rawParts) || rawParts.length === 0) return [];

  const cloned = rawParts.map((p) => ({
    ...p,
    type: p.type === 'cone' || p.type === 'wedge' ? p.type : 'box',
    dimensionsMm: [
      Math.max(8, Math.min(240, Number(p.dimensionsMm?.[0]) || 20)),
      Math.max(8, Math.min(240, Number(p.dimensionsMm?.[1]) || 20)),
      Math.max(8, Math.min(240, Number(p.dimensionsMm?.[2]) || 20)),
    ],
    positionMm: [
      Number(p.positionMm?.[0]) || 0,
      Number(p.positionMm?.[1]) || 0,
      Number(p.positionMm?.[2]) || 0,
    ],
    rotationDeg: [
      Number(p.rotationDeg?.[0]) || 0,
      Number(p.rotationDeg?.[1]) || 0,
      Number(p.rotationDeg?.[2]) || 0,
    ],
    parentId: p.parentId || null,
    attachFace: p.parentId && ATTACH_FACES.includes(p.attachFace) ? p.attachFace : null,
    colorHex: p.colorHex || '#D98236',
  }));

  const byId = new Map(cloned.map((p) => [p.id, p]));

  // Clean dangling or self-referential parentIds
  for (const part of cloned) {
    if (part.parentId && (!byId.has(part.parentId) || part.parentId === part.id)) {
      part.parentId = null;
      part.attachFace = null;
    }
  }

  // Topological order (parents before children, cycle-safe)
  const visited = new Set();
  const visiting = new Set();
  const ordered = [];

  const visit = (part) => {
    if (visited.has(part.id)) return;
    if (visiting.has(part.id)) {
      // Break cycle deterministically
      part.parentId = null;
      part.attachFace = null;
      return;
    }
    visiting.add(part.id);
    if (part.parentId && byId.has(part.parentId)) {
      visit(byId.get(part.parentId));
    }
    visiting.delete(part.id);
    visited.add(part.id);
    ordered.push(part);
  };

  for (const part of cloned) {
    visit(part);
  }

  // Snap each child flush against its parent's attachFace plane
  for (const child of ordered) {
    if (!child.parentId || !child.attachFace) continue;
    const parent = byId.get(child.parentId);
    if (!parent) continue;

    const localNormal = getAttachFaceLocalNormal(child.attachFace);
    if (!localNormal) continue;

    const parentQuat = getPartQuaternion(parent);
    const worldNormal = localNormal.clone().applyQuaternion(parentQuat).normalize();

    const parentExt = projectLocalVerticesAlongAxis(parent, worldNormal);
    const childExt = projectLocalVerticesAlongAxis(child, worldNormal);

    const parentCenter = new THREE.Vector3(...parent.positionMm);
    const childCenter = new THREE.Vector3(...child.positionMm);

    // Plane coordinate of parent's attachFace along worldNormal
    const parentFaceCoord = parentCenter.dot(worldNormal) + parentExt.maxProj;
    // Current coordinate of child's nearest surface facing the parent
    const childNearCoord = childCenter.dot(worldNormal) + childExt.minProj;

    // Shift child strictly along worldNormal so childNearCoord === parentFaceCoord
    const delta = parentFaceCoord - childNearCoord;
    childCenter.addScaledVector(worldNormal, delta);

    child.positionMm = [
      Math.round(childCenter.x * 100) / 100,
      Math.round(childCenter.y * 100) / 100,
      Math.round(childCenter.z * 100) / 100,
    ];
  }

  // Clamp entire assembled model vertically to y = 0 on the virtual cutting mat
  let globalMinY = Infinity;
  const v = new THREE.Vector3();

  for (const part of cloned) {
    const quat = getPartQuaternion(part);
    const verts = getFoldedLocalVerticesMm(part);
    const py = part.positionMm[1];
    for (let i = 0; i < verts.length; i++) {
      v.set(verts[i][0], verts[i][1], verts[i][2]).applyQuaternion(quat);
      const wy = v.y + py;
      if (wy < globalMinY) globalMinY = wy;
    }
  }

  if (Number.isFinite(globalMinY) && Math.abs(globalMinY) > 1e-4) {
    const shiftY = -globalMinY;
    for (const part of cloned) {
      part.positionMm = [
        part.positionMm[0],
        Math.round((part.positionMm[1] + shiftY) * 100) / 100,
        part.positionMm[2],
      ];
    }
  }

  return cloned;
}

// ============================================================================
// 2B. GEMINI AI CLIENT: IMAGE RESIZING, API BACKOFF & STRICT JSON VALIDATION
// ============================================================================

const GEMINI_MODEL = 'gemini-3-flash-preview';
const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'];

const PAPERCRAFT_SYSTEM_INSTRUCTION = `You are an expert 3D papercraft structural engineer for PaperFold Studio.
You design clean, buildable low-poly cardstock sculptures using ONLY these 3 primitives:
- "box": rectangular prism with dimensionsMm [widthX, heightY, depthZ].
- "cone": upright 6-sided tapered cone/pyramid pointing toward +Y with base width/depth and heightY (rotate via rotationDeg for angled ears, beaks, horns, or tails).
- "wedge": triangular prism with a flat bottom (-Y), vertical back (-Z), and sloped ramp facing +Z/+Y (rotate via rotationDeg to orient slopes).

Coordinate & assembly rules:
- Right-handed Y-up millimeter coordinate system. Floor is y = 0. Front faces +Z, back -Z, right +X, left -X, top +Y, bottom -Y.
- Target a real-world finished model size around 100mm to 140mm max overall dimension.
- Every part MUST follow this exact JSON object schema:
  {
    "id": "unique_snake_case_id",
    "label": "Human Readable Name",
    "type": "box" | "cone" | "wedge",
    "dimensionsMm": [w, h, d],
    "positionMm": [x, y, z],
    "rotationDeg": [rx, ry, rz],
    "parentId": "existing_part_id" | null,
    "attachFace": "top" | "bottom" | "front" | "back" | "left" | "right" | null,
    "colorHex": "#RRGGBB"
  }
- Use one primary torso/base root part with "parentId": null and "attachFace": null. Attach all other parts logically to a parent's "attachFace" (top, bottom, front, back, left, right) with accurate tangential offsets in positionMm so symmetrical parts (legs, ears, eyes, wings) sit cleanly without overlapping.
- Keep the entire model grounded at y = 0 and choose accurate, natural cardstock hex colors.
- CRITICAL OUTPUT RULE: Return ONLY a raw JSON array of part objects. Do NOT include markdown code fences, backticks, prose, explanations, or any text outside the JSON array.`;

/**
 * Resizes an uploaded JPG/PNG/WebP image file on an offscreen canvas to max 1024px
 * and encodes it as JPEG (quality 0.85), returning the raw base64 payload and preview URL.
 */
function resizeImageFileToJpegBase64(file, maxDim = 1024, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const extMatch = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    if (file.type && !ALLOWED_IMAGE_MIME.includes(file.type) && !extMatch) {
      reject(new Error('Unsupported file format. Please upload a JPG, PNG, or WebP image.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          throw new Error('Image dimensions could not be read.');
        }

        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not initialize offscreen canvas.');
        }

        // Fill white background so transparent PNG/WebP images convert cleanly to JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx === -1) {
          throw new Error('Failed to extract JPEG base64 payload.');
        }

        URL.revokeObjectURL(objectUrl);
        resolve({
          base64: dataUrl.slice(commaIdx + 1),
          dataUrl,
          width: targetW,
          height: targetH,
        });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Strips any accidental markdown code fences (```json ... ```) before JSON.parse().
 */
function stripMarkdownCodeFences(rawText) {
  let cleaned = String(rawText || '').trim();
  const fencedMatch = cleaned.match(/```(?:json|JSON)?\s*([\s\S]*?)\s*```/);
  if (fencedMatch && fencedMatch[1]) {
    cleaned = fencedMatch[1].trim();
  } else {
    cleaned = cleaned.replace(/^```(?:json|JSON)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  return cleaned;
}

/**
 * Strictly parses and validates a Gemini JSON response into our papercraft part schema,
 * then runs the deterministic sanitizer to snap child faces and clamp y = 0.
 */
function parseAndValidateGeminiParts(rawText) {
  const cleaned = stripMarkdownCodeFences(rawText);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const parseErr = new Error(`Invalid JSON returned by Gemini: ${err.message}`);
    parseErr.rawResponse = rawText;
    throw parseErr;
  }

  const candidateList = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.parts)
    ? parsed.parts
    : null;

  if (!candidateList || candidateList.length === 0) {
    const shapeErr = new Error('Expected a non-empty JSON array of papercraft parts.');
    shapeErr.rawResponse = rawText;
    throw shapeErr;
  }

  const seenIds = new Set();
  const validated = [];

  for (let i = 0; i < candidateList.length; i++) {
    const item = candidateList[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      const err = new Error(`Part #${i + 1} is not a valid JSON object.`);
      err.rawResponse = rawText;
      throw err;
    }

    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    const id = rawId && !seenIds.has(rawId) ? rawId : `part_${i + 1}`;
    seenIds.add(id);

    const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : `Part ${i + 1}`;

    if (item.type !== 'box' && item.type !== 'cone' && item.type !== 'wedge') {
      const err = new Error(`Part "${label}" has unsupported primitive type "${item.type}". Must be "box", "cone", or "wedge".`);
      err.rawResponse = rawText;
      throw err;
    }

    const isVec3 = (arr) =>
      Array.isArray(arr) &&
      arr.length === 3 &&
      arr.every((n) => typeof n === 'number' && Number.isFinite(n));

    if (!isVec3(item.dimensionsMm) || item.dimensionsMm.some((d) => d <= 0)) {
      const err = new Error(`Part "${label}" has invalid dimensionsMm (expected 3 positive numbers).`);
      err.rawResponse = rawText;
      throw err;
    }

    if (!isVec3(item.positionMm)) {
      const err = new Error(`Part "${label}" has invalid positionMm (expected 3 finite numbers).`);
      err.rawResponse = rawText;
      throw err;
    }

    const rotationDeg = isVec3(item.rotationDeg) ? item.rotationDeg : [0, 0, 0];

    let colorHex = typeof item.colorHex === 'string' ? item.colorHex.trim() : '';
    if (/^#[0-9a-fA-F]{3}$/.test(colorHex)) {
      colorHex = `#${colorHex[1]}${colorHex[1]}${colorHex[2]}${colorHex[2]}${colorHex[3]}${colorHex[3]}`;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(colorHex)) {
      colorHex = '#D98236';
    }

    const parentId = typeof item.parentId === 'string' && item.parentId.trim() ? item.parentId.trim() : null;
    const attachFace =
      parentId && typeof item.attachFace === 'string' && ATTACH_FACES.includes(item.attachFace.toLowerCase())
        ? item.attachFace.toLowerCase()
        : null;

    validated.push({
      id,
      label,
      type: item.type,
      dimensionsMm: [...item.dimensionsMm],
      positionMm: [...item.positionMm],
      rotationDeg: [...rotationDeg],
      parentId,
      attachFace,
      colorHex,
    });
  }

  return sanitizeModel(validated);
}

/**
 * Calls the Gemini generateContent endpoint with exponential backoff (1s, 2s, 4s, 8s)
 * and returns the raw text output.
 */
async function callGeminiGenerateContent(payload, maxRetries = 4) {
  const apiKey = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) || '';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.status === 429 || response.status >= 500) {
        const errBody = await response.text().catch(() => '');
        lastError = new Error(`Gemini service temporarily busy (HTTP ${response.status}).`);
        lastError.rawResponse = errBody;
        if (attempt < maxRetries) {
          await new Promise((res) => setTimeout(res, 1000 * Math.pow(2, attempt)));
          continue;
        }
        throw lastError;
      }

      const result = await response.json().catch(async () => {
        const textBody = await response.text().catch(() => '');
        const badJsonErr = new Error(`Gemini returned HTTP ${response.status} with non-JSON response.`);
        badJsonErr.rawResponse = textBody;
        throw badJsonErr;
      });

      if (!response.ok) {
        const missingKeyHint =
          !apiKey && (response.status === 400 || response.status === 403)
            ? ' (Set VITE_GEMINI_API_KEY in .env.local for local runs — see docs/GEMINI_INTEGRATION.md)'
            : '';
        const apiMsg = (result?.error?.message || `HTTP ${response.status}`) + missingKeyHint;
        const err = new Error(`Gemini API error: ${apiMsg}`);
        err.rawResponse = JSON.stringify(result, null, 2);
        throw err;
      }

      const partsArr = result?.candidates?.[0]?.content?.parts || [];
      const text = partsArr
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .filter(Boolean)
        .join('\n');

      if (!text.trim()) {
        const emptyErr = new Error('Gemini returned an empty response.');
        emptyErr.rawResponse = JSON.stringify(result, null, 2);
        throw emptyErr;
      }

      return text;
    } catch (err) {
      lastError = err;
      const isNetworkErr = err instanceof TypeError;
      if (isNetworkErr && attempt < maxRetries) {
        await new Promise((res) => setTimeout(res, 1000 * Math.pow(2, attempt)));
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Gemini request failed.');
}

/**
 * Computes a clean, non-overlapping flat-net layout on the cutting mat (y = 0)
 * used when unfolding parts with "Spread on Mat" active.
 */
function computeFlatMatLayout(parts) {
  const items = parts.map((p) => {
    const [w, h, d] = p.dimensionsMm;
    let flatW = w + 2 * h;
    let flatD = 2 * d + 2 * h;
    let zBias = d * 0.5; // cross net extends further toward -Z than +Z

    if (p.type === 'wedge') {
      const slopeLen = Math.hypot(h, d);
      flatW = w + 2 * h;
      flatD = d + h + slopeLen;
      zBias = (h - slopeLen) * 0.5;
    } else if (p.type === 'cone') {
      const r = (w + d) / 4;
      const apothem = r * Math.cos(Math.PI / CONE_SIDES);
      const slantH = Math.hypot(apothem, h);
      const diam = 2 * (apothem + slantH);
      flatW = diam;
      flatD = diam;
      zBias = 0;
    }

    return {
      id: p.id,
      h,
      flatW: flatW + 14,
      flatD: flatD + 14,
      zBias,
    };
  });

  // Sort largest pieces first for tidy shelf packing on the cutting mat
  const sorted = [...items].sort((a, b) => b.flatD - a.flatD);
  const maxRowW = 460;
  const rows = [];
  let curRow = { items: [], width: 0, depth: 0 };

  for (const it of sorted) {
    if (curRow.items.length > 0 && curRow.width + it.flatW > maxRowW) {
      rows.push(curRow);
      curRow = { items: [], width: 0, depth: 0 };
    }
    curRow.items.push(it);
    curRow.width += it.flatW;
    curRow.depth = Math.max(curRow.depth, it.flatD);
  }
  if (curRow.items.length > 0) rows.push(curRow);

  const totalDepth = rows.reduce((acc, r) => acc + r.depth, 0);
  const map = new Map();
  let cursorZ = -totalDepth / 2;

  for (const row of rows) {
    let cursorX = -row.width / 2;
    const rowCenterZ = cursorZ + row.depth / 2;
    for (const it of row.items) {
      const cx = cursorX + it.flatW / 2;
      const cz = rowCenterZ + it.zBias;
      // Place center at y = h/2 + 0.25 so the flat bottom face rests flush at y = 0.25mm
      map.set(it.id, [cx, it.h / 2 + 0.25, cz]);
      cursorX += it.flatW;
    }
    cursorZ += row.depth;
  }

  return map;
}

// ============================================================================
// 3. PROCEDURAL MATTE CARDSTOCK & VIRTUAL CUTTING MAT TEXTURES
// ============================================================================

function createPaperGrainTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;

  // Deterministic pseudo-random matte paper fiber noise
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const grain = 114 + Math.floor(rand() * 28);
    data[i] = grain;
    data[i + 1] = grain;
    data[i + 2] = grain;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  // Faint cardstock directional fibers
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 12;
    const a = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createCuttingMatTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Studio sage-teal self-healing cutting mat base
  ctx.fillStyle = '#2B5B53';
  ctx.fillRect(0, 0, size, size);

  // Subtle matte surface variation
  const grad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, 'rgba(255,255,255,0.045)');
  grad.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const margin = 48;
  const usable = size - margin * 2;
  const cells = 40; // 40 x 10mm = 400mm grid area
  const step = usable / cells;

  // 10mm minor grid lines
  ctx.strokeStyle = 'rgba(232, 245, 238, 0.17)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= cells; i++) {
    const pos = margin + i * step;
    ctx.moveTo(pos, margin);
    ctx.lineTo(pos, size - margin);
    ctx.moveTo(margin, pos);
    ctx.lineTo(size - margin, pos);
  }
  ctx.stroke();

  // 50mm major grid lines
  ctx.strokeStyle = 'rgba(232, 245, 238, 0.44)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= cells; i += 5) {
    const pos = margin + i * step;
    ctx.moveTo(pos, margin);
    ctx.lineTo(pos, size - margin);
    ctx.moveTo(margin, pos);
    ctx.lineTo(size - margin, pos);
  }
  ctx.stroke();

  // Center crosshair axes
  ctx.strokeStyle = 'rgba(255, 232, 179, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, margin);
  ctx.lineTo(size / 2, size - margin);
  ctx.moveTo(margin, size / 2);
  ctx.lineTo(size - margin, size / 2);
  ctx.stroke();

  // Outer cutting-mat border frame
  ctx.strokeStyle = 'rgba(232, 245, 238, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(margin, margin, usable, usable);

  // Millimeter ruler tick numbers
  ctx.fillStyle = 'rgba(232, 245, 238, 0.65)';
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= cells; i += 5) {
    const pos = margin + i * step;
    const cmVal = i; // each cell = 10mm = 1cm
    ctx.fillText(`${cmVal}`, pos, size - margin + 22);
    ctx.fillText(`${cmVal}`, pos, margin - 12);
  }

  ctx.textAlign = 'left';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 245, 238, 0.55)';
  ctx.fillText('PAPERFOLD STUDIO  •  10mm / 50mm METRIC CUTTING MAT', margin + 8, size - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

// ============================================================================
// 4. HINGED FLAT-FACE 3D PRIMITIVE BUILDERS (NO CLOSED BoxGeometry)
// ============================================================================

/**
 * Helper to create a single flat polygon face lying in the local XZ plane (y = 0)
 * from 2D [x, z] points, complete with matte cardstock material and dark EdgesGeometry creases.
 */
function createFlatXZFaceMesh(pointsXZ, faceMaterial, creaseMaterial, partId) {
  const shape = new THREE.Shape();
  // ShapeGeometry lives in XY; rotating -Math.PI/2 around X maps (x, y, 0) -> (x, 0, -y).
  // So we supply (x, -z) to land cleanly at (x, 0, z) in XZ!
  shape.moveTo(pointsXZ[0][0], -pointsXZ[0][1]);
  for (let i = 1; i < pointsXZ.length; i++) {
    shape.lineTo(pointsXZ[i][0], -pointsXZ[i][1]);
  }
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape);
  geom.rotateX(-Math.PI / 2);

  const mesh = new THREE.Mesh(geom, faceMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.partId = partId;

  const edgeGeom = new THREE.EdgesGeometry(geom, 1);
  const creaseLines = new THREE.LineSegments(edgeGeom, creaseMaterial);
  creaseLines.position.y = 0.08; // micro-offset prevents z-fighting on matte paper
  creaseLines.userData.isCreaseLine = true;
  mesh.add(creaseLines);

  return mesh;
}

/**
 * Builds a hinged 6-face BOX net from individual flat faces (no BoxGeometry).
 * At foldT = 0: flat 6-face cross net in XZ plane.
 * At foldT = 1: closed 3D rectangular prism spanning [-w/2,w/2] x [-h/2,h/2] x [-d/2,d/2].
 */
function createHingedBox(part, faceMat, creaseMat) {
  const [w, h, d] = part.dimensionsMm;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  const root = new THREE.Group();
  const baseAnchor = new THREE.Group();
  baseAnchor.position.set(0, -hh, 0);
  root.add(baseAnchor);

  // 1. Bottom face (fixed anchor of the net)
  const bottomFace = createFlatXZFaceMesh(
    [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ],
    faceMat,
    creaseMat,
    part.id
  );
  baseAnchor.add(bottomFace);

  // 2. Front face hinged along z = +hd
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0, hd);
  frontPivot.add(
    createFlatXZFaceMesh(
      [
        [-hw, 0],
        [hw, 0],
        [hw, h],
        [-hw, h],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(frontPivot);

  // 3. Back face hinged along z = -hd
  const backPivot = new THREE.Group();
  backPivot.position.set(0, 0, -hd);
  backPivot.add(
    createFlatXZFaceMesh(
      [
        [-hw, -h],
        [hw, -h],
        [hw, 0],
        [-hw, 0],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(backPivot);

  // 4. Top face hinged to far edge of Back face (z = -h in backPivot space)
  const topPivot = new THREE.Group();
  topPivot.position.set(0, 0, -h);
  topPivot.add(
    createFlatXZFaceMesh(
      [
        [-hw, -d],
        [hw, -d],
        [hw, 0],
        [-hw, 0],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  backPivot.add(topPivot);

  // 5. Right face hinged along x = +hw
  const rightPivot = new THREE.Group();
  rightPivot.position.set(hw, 0, 0);
  rightPivot.add(
    createFlatXZFaceMesh(
      [
        [0, -hd],
        [h, -hd],
        [h, hd],
        [0, hd],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(rightPivot);

  // 6. Left face hinged along x = -hw
  const leftPivot = new THREE.Group();
  leftPivot.position.set(-hw, 0, 0);
  leftPivot.add(
    createFlatXZFaceMesh(
      [
        [-h, -hd],
        [0, -hd],
        [0, hd],
        [-h, hd],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(leftPivot);

  const setFold = (t) => {
    const angle = t * (Math.PI / 2);
    frontPivot.rotation.x = -angle;
    backPivot.rotation.x = angle;
    topPivot.rotation.x = angle;
    rightPivot.rotation.z = angle;
    leftPivot.rotation.z = -angle;
  };

  setFold(1);
  return { root, setFold };
}

/**
 * Builds a hinged 5-face WEDGE (triangular prism) net from individual flat faces.
 */
function createHingedWedge(part, faceMat, creaseMat) {
  const [w, h, d] = part.dimensionsMm;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const slopeLen = Math.hypot(h, d);
  const slopeTargetAngle = Math.PI - Math.atan2(h, d);

  const root = new THREE.Group();
  const baseAnchor = new THREE.Group();
  baseAnchor.position.set(0, -hh, 0);
  root.add(baseAnchor);

  // 1. Bottom face
  baseAnchor.add(
    createFlatXZFaceMesh(
      [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );

  // 2. Vertical Back face hinged at z = -hd
  const backPivot = new THREE.Group();
  backPivot.position.set(0, 0, -hd);
  backPivot.add(
    createFlatXZFaceMesh(
      [
        [-hw, -h],
        [hw, -h],
        [hw, 0],
        [-hw, 0],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(backPivot);

  // 3. Sloped ramp face hinged at z = +hd
  const slopePivot = new THREE.Group();
  slopePivot.position.set(0, 0, hd);
  slopePivot.add(
    createFlatXZFaceMesh(
      [
        [-hw, 0],
        [hw, 0],
        [hw, slopeLen],
        [-hw, slopeLen],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(slopePivot);

  // 4. Right triangular side hinged at x = +hw
  const rightPivot = new THREE.Group();
  rightPivot.position.set(hw, 0, 0);
  rightPivot.add(
    createFlatXZFaceMesh(
      [
        [0, hd],
        [0, -hd],
        [h, -hd],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(rightPivot);

  // 5. Left triangular side hinged at x = -hw
  const leftPivot = new THREE.Group();
  leftPivot.position.set(-hw, 0, 0);
  leftPivot.add(
    createFlatXZFaceMesh(
      [
        [0, -hd],
        [0, hd],
        [-h, -hd],
      ],
      faceMat,
      creaseMat,
      part.id
    )
  );
  baseAnchor.add(leftPivot);

  const setFold = (t) => {
    const rightAngle = t * (Math.PI / 2);
    backPivot.rotation.x = rightAngle;
    slopePivot.rotation.x = -t * slopeTargetAngle;
    rightPivot.rotation.z = rightAngle;
    leftPivot.rotation.z = -rightAngle;
  };

  setFold(1);
  return { root, setFold };
}

/**
 * Builds a hinged faceted CONE net: hexagonal base + 6 triangular petals hinged
 * along each base edge so foldT=0 is a flat star net and foldT=1 is a closed cone.
 */
function createHingedCone(part, faceMat, creaseMat) {
  const [w, h, d] = part.dimensionsMm;
  const r = (w + d) / 4;
  const hh = h / 2;

  const root = new THREE.Group();
  const baseAnchor = new THREE.Group();
  baseAnchor.position.set(0, -hh, 0);
  root.add(baseAnchor);

  const baseVerts = [];
  for (let i = 0; i < CONE_SIDES; i++) {
    const theta = (Math.PI * 2 * i) / CONE_SIDES + Math.PI / CONE_SIDES;
    baseVerts.push([r * Math.cos(theta), r * Math.sin(theta)]);
  }

  // Base polygon face
  baseAnchor.add(createFlatXZFaceMesh(baseVerts, faceMat, creaseMat, part.id));

  const apothem = r * Math.cos(Math.PI / CONE_SIDES);
  const edgeLen = 2 * r * Math.sin(Math.PI / CONE_SIDES);
  const slantH = Math.hypot(apothem, h);
  const targetFoldAngle = Math.PI - Math.atan2(h, apothem);

  const petalHinges = [];
  for (let i = 0; i < CONE_SIDES; i++) {
    const p0 = baseVerts[i];
    const p1 = baseVerts[(i + 1) % CONE_SIDES];
    const mx = (p0[0] + p1[0]) / 2;
    const mz = (p0[1] + p1[1]) / 2;
    const phi = Math.atan2(mz, mx);

    const alignGroup = new THREE.Group();
    alignGroup.position.set(mx, 0, mz);
    alignGroup.rotation.y = -phi;
    baseAnchor.add(alignGroup);

    const hingeGroup = new THREE.Group();
    hingeGroup.add(
      createFlatXZFaceMesh(
        [
          [0, -edgeLen / 2],
          [slantH, 0],
          [0, edgeLen / 2],
        ],
        faceMat,
        creaseMat,
        part.id
      )
    );
    alignGroup.add(hingeGroup);
    petalHinges.push(hingeGroup);
  }

  const setFold = (t) => {
    const angle = t * targetFoldAngle;
    for (let i = 0; i < petalHinges.length; i++) {
      petalHinges[i].rotation.z = angle;
    }
  };

  setFold(1);
  return { root, setFold };
}

function buildHingedPrimitive(part, paperTex, isSelected) {
  const baseColor = new THREE.Color(part.colorHex);
  const faceMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: paperTex || null,
    bumpScale: 0.35,
    side: THREE.DoubleSide,
    emissive: isSelected ? new THREE.Color('#D97706') : new THREE.Color('#000000'),
    emissiveIntensity: isSelected ? 0.16 : 0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const creaseMat = new THREE.LineBasicMaterial({
    color: isSelected ? 0xb45309 : 0x292524,
    transparent: true,
    opacity: isSelected ? 0.95 : 0.42,
  });

  let built;
  if (part.type === 'wedge') {
    built = createHingedWedge(part, faceMat, creaseMat);
  } else if (part.type === 'cone') {
    built = createHingedCone(part, faceMat, creaseMat);
  } else {
    built = createHingedBox(part, faceMat, creaseMat);
  }

  return {
    ...built,
    faceMat,
    creaseMat,
  };
}

// ============================================================================
// 5. SMOOTH SELF-CONTAINED ORBIT CONTROLS (MOUSE + TOUCH + DAMPING)
// ============================================================================

class SmoothOrbitController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.target = new THREE.Vector3(0, 62, 6);
    this.spherical = new THREE.Spherical(310, 1.12, 0.72);
    this.sphericalDelta = new THREE.Spherical(0, 0, 0);
    this.panOffset = new THREE.Vector3();
    this.scale = 1;
    this.dampingFactor = 0.1;

    this.mode = 'none'; // 'orbit' | 'pan' | 'touch-zoom'
    this.pointerStart = new THREE.Vector2();
    this.pointerMoved = false;
    this.pinchDistStart = 0;

    this._onPointerDown = this.onPointerDown.bind(this);
    this._onPointerMove = this.onPointerMove.bind(this);
    this._onPointerUp = this.onPointerUp.bind(this);
    this._onWheel = this.onWheel.bind(this);
    this._onContextMenu = (e) => e.preventDefault();
    this._onTouchStart = this.onTouchStart.bind(this);
    this._onTouchMove = this.onTouchMove.bind(this);
    this._onTouchEnd = this.onTouchEnd.bind(this);

    domElement.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    domElement.addEventListener('wheel', this._onWheel, { passive: false });
    domElement.addEventListener('contextmenu', this._onContextMenu);
    domElement.addEventListener('touchstart', this._onTouchStart, { passive: false });
    domElement.addEventListener('touchmove', this._onTouchMove, { passive: false });
    domElement.addEventListener('touchend', this._onTouchEnd);

    this.update(true);
  }

  setView(radius, phi, theta, targetVec) {
    this.spherical.radius = radius;
    this.spherical.phi = phi;
    this.spherical.theta = theta;
    this.sphericalDelta.set(0, 0, 0);
    this.panOffset.set(0, 0, 0);
    if (targetVec) this.target.copy(targetVec);
    this.update(true);
  }

  onPointerDown(e) {
    if (e.pointerType === 'touch') return; // handled by touch listeners for pinch support
    this.pointerStart.set(e.clientX, e.clientY);
    this.pointerMoved = false;
    if (e.button === 2 || e.button === 1 || e.shiftKey) {
      this.mode = 'pan';
    } else if (e.button === 0) {
      this.mode = 'orbit';
    }
  }

  onPointerMove(e) {
    if (e.pointerType === 'touch' || this.mode === 'none') return;
    const dx = e.clientX - this.pointerStart.x;
    const dy = e.clientY - this.pointerStart.y;
    if (Math.hypot(dx, dy) > 3) this.pointerMoved = true;

    const rect = this.domElement.getBoundingClientRect();
    const h = Math.max(1, rect.height);

    if (this.mode === 'orbit') {
      this.sphericalDelta.theta -= (2 * Math.PI * dx) / h * 0.8;
      this.sphericalDelta.phi -= (2 * Math.PI * dy) / h * 0.8;
    } else if (this.mode === 'pan') {
      this.panByPixels(dx, dy, h);
    }

    this.pointerStart.set(e.clientX, e.clientY);
  }

  onPointerUp() {
    this.mode = 'none';
  }

  onWheel(e) {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.09 : 0.917;
    this.scale *= factor;
  }

  onTouchStart(e) {
    if (e.touches.length === 1) {
      this.mode = 'orbit';
      this.pointerStart.set(e.touches[0].clientX, e.touches[0].clientY);
      this.pointerMoved = false;
    } else if (e.touches.length === 2) {
      e.preventDefault();
      this.mode = 'touch-zoom';
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      this.pinchDistStart = Math.hypot(dx, dy);
      this.pointerStart.set(
        (e.touches[0].clientX + e.touches[1].clientX) / 2,
        (e.touches[0].clientY + e.touches[1].clientY) / 2
      );
      this.pointerMoved = true;
    }
  }

  onTouchMove(e) {
    if (e.touches.length === 1 && this.mode === 'orbit') {
      e.preventDefault();
      const dx = e.touches[0].clientX - this.pointerStart.x;
      const dy = e.touches[0].clientY - this.pointerStart.y;
      if (Math.hypot(dx, dy) > 4) this.pointerMoved = true;
      const h = Math.max(1, this.domElement.clientHeight);
      this.sphericalDelta.theta -= (2 * Math.PI * dx) / h * 0.9;
      this.sphericalDelta.phi -= (2 * Math.PI * dy) / h * 0.9;
      this.pointerStart.set(e.touches[0].clientX, e.touches[0].clientY);
    } else if (e.touches.length === 2 && this.mode === 'touch-zoom') {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (this.pinchDistStart > 0 && dist > 0) {
        this.scale *= this.pinchDistStart / dist;
      }
      this.pinchDistStart = dist;

      const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const h = Math.max(1, this.domElement.clientHeight);
      this.panByPixels(mx - this.pointerStart.x, my - this.pointerStart.y, h);
      this.pointerStart.set(mx, my);
    }
  }

  onTouchEnd() {
    this.mode = 'none';
  }

  panByPixels(dx, dy, viewportHeight) {
    const dist = this.spherical.radius;
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const targetHeight = 2 * Math.tan(fovRad / 2) * dist;

    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);

    right.multiplyScalar((-dx * targetHeight) / viewportHeight);
    up.multiplyScalar((dy * targetHeight) / viewportHeight);

    this.panOffset.add(right).add(up);
  }

  update(immediate = false) {
    const f = immediate ? 1 : this.dampingFactor;

    this.spherical.theta += this.sphericalDelta.theta * f;
    this.spherical.phi += this.sphericalDelta.phi * f;
    this.spherical.phi = Math.max(0.08, Math.min(Math.PI / 2 - 0.03, this.spherical.phi));

    this.spherical.radius *= 1 + (this.scale - 1) * Math.min(1, f * 2.5);
    this.spherical.radius = Math.max(95, Math.min(920, this.spherical.radius));

    this.target.addScaledVector(this.panOffset, f);
    this.target.y = Math.max(-10, Math.min(260, this.target.y));

    if (immediate) {
      this.sphericalDelta.set(0, 0, 0);
      this.panOffset.set(0, 0, 0);
      this.scale = 1;
    } else {
      this.sphericalDelta.theta *= 1 - f;
      this.sphericalDelta.phi *= 1 - f;
      this.panOffset.multiplyScalar(1 - f);
      this.scale = 1 + (this.scale - 1) * (1 - Math.min(1, f * 2.5));
    }

    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);
  }

  dispose() {
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.domElement.removeEventListener('wheel', this._onWheel);
    this.domElement.removeEventListener('contextmenu', this._onContextMenu);
    this.domElement.removeEventListener('touchstart', this._onTouchStart);
    this.domElement.removeEventListener('touchmove', this._onTouchMove);
    this.domElement.removeEventListener('touchend', this._onTouchEnd);
  }
}

// ============================================================================
// 6. THREE.JS 3D STUDIO VIEWPORT COMPONENT
// ============================================================================

function ThreeViewport({
  parts,
  foldPercent,
  spreadOnMat,
  showCreases,
  selectedPartId,
  onSelectPart,
}) {
  const containerRef = useRef(null);
  const sceneCtxRef = useRef(null);
  const builtPartsRef = useRef(new Map());
  const foldStateRef = useRef({ foldPercent, spreadOnMat, showCreases });
  const partsRef = useRef(parts);
  const onSelectRef = useRef(onSelectPart);

  foldStateRef.current = { foldPercent, spreadOnMat, showCreases };
  partsRef.current = parts;
  onSelectRef.current = onSelectPart;

  const flatLayoutMap = useMemo(() => computeFlatMatLayout(parts), [parts]);
  const flatLayoutRef = useRef(flatLayoutMap);
  flatLayoutRef.current = flatLayoutMap;

  // Apply fold angle, flat-mat spread interpolation, and crease visibility immediately
  const applyFoldPose = useCallback(() => {
    const { foldPercent: fp, spreadOnMat: spread, showCreases: creases } = foldStateRef.current;
    const t = Math.max(0, Math.min(1, fp / 100));
    // Smoothstep easing for tactile folding feel
    const foldEase = t * t * (3 - 2 * t);
    // Position transitions cleanly from flat cutting mat to assembled 3D model
    const posEase = Math.min(1, Math.max(0, (t - 0.08) / 0.84));
    const posSmooth = posEase * posEase * (3 - 2 * posEase);

    const layoutMap = flatLayoutRef.current;
    const currentParts = partsRef.current;

    for (const part of currentParts) {
      const entry = builtPartsRef.current.get(part.id);
      if (!entry) continue;

      entry.setFold(foldEase);
      entry.creaseMat.visible = creases;

      const assembledPos = part.positionMm;
      const assembledRot = [
        part.rotationDeg[0] * DEG_TO_RAD,
        part.rotationDeg[1] * DEG_TO_RAD,
        part.rotationDeg[2] * DEG_TO_RAD,
      ];

      if (spread) {
        const flatPos = layoutMap.get(part.id) || [assembledPos[0], part.dimensionsMm[1] / 2 + 0.25, assembledPos[2]];
        entry.root.position.set(
          THREE.MathUtils.lerp(flatPos[0], assembledPos[0], posSmooth),
          THREE.MathUtils.lerp(flatPos[1], assembledPos[1], posSmooth),
          THREE.MathUtils.lerp(flatPos[2], assembledPos[2], posSmooth)
        );
        entry.root.rotation.set(
          THREE.MathUtils.lerp(0, assembledRot[0], posSmooth),
          THREE.MathUtils.lerp(0, assembledRot[1], posSmooth),
          THREE.MathUtils.lerp(0, assembledRot[2], posSmooth)
        );
      } else {
        entry.root.position.set(assembledPos[0], assembledPos[1], assembledPos[2]);
        entry.root.rotation.set(assembledRot[0], assembledRot[1], assembledRot[2]);
      }
    }
  }, []);

  // Initialize Three.js Scene, Lighting, Virtual Cutting Mat & OrbitControls
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFECE6');
    scene.fog = new THREE.Fog('#EFECE6', 580, 1280);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, width / height, 1, 2400);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    container.appendChild(renderer.domElement);

    // Soft daylight papercraft studio lighting
    const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xc9c2b8, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ed, 1.08);
    keyLight.position.set(175, 290, 210);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 40;
    keyLight.shadow.camera.far = 900;
    const shadowBound = 290;
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.42);
    fillLight.position.set(-200, 140, -160);
    scene.add(fillLight);

    // Virtual cutting-mat plane strictly at y = 0
    const matTexture = createCuttingMatTexture();
    const matGeom = new THREE.PlaneGeometry(520, 520);
    matGeom.rotateX(-Math.PI / 2);
    const matMaterial = new THREE.MeshStandardMaterial({
      map: matTexture,
      roughness: 0.92,
      metalness: 0.0,
    });
    const cuttingMat = new THREE.Mesh(matGeom, matMaterial);
    cuttingMat.position.y = 0;
    cuttingMat.receiveShadow = true;
    scene.add(cuttingMat);

    // Subtle tabletop plane beneath the cutting mat
    const deskGeom = new THREE.PlaneGeometry(2400, 2400);
    deskGeom.rotateX(-Math.PI / 2);
    const deskMesh = new THREE.Mesh(
      deskGeom,
      new THREE.MeshStandardMaterial({ color: '#E8E3D9', roughness: 0.96, metalness: 0 })
    );
    deskMesh.position.y = -0.5;
    deskMesh.receiveShadow = true;
    scene.add(deskMesh);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const paperTex = createPaperGrainTexture();
    const controls = new SmoothOrbitController(camera, renderer.domElement);

    sceneCtxRef.current = {
      scene,
      camera,
      renderer,
      controls,
      modelGroup,
      paperTex,
      matTexture,
    };

    // Click-to-select raycasting
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handleClick = (e) => {
      if (controls.pointerMoved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(modelGroup.children, true);
      const hitMesh = hits.find((h) => h.object?.userData?.partId);
      if (hitMesh) {
        onSelectRef.current(hitMesh.object.userData.partId);
      } else {
        onSelectRef.current(null);
      }
    };
    renderer.domElement.addEventListener('click', handleClick);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Render loop
    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('click', handleClick);
      controls.dispose();
      matGeom.dispose();
      matMaterial.dispose();
      if (matTexture) matTexture.dispose();
      if (paperTex) paperTex.dispose();
      deskGeom.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneCtxRef.current = null;
    };
  }, []);

  // Rebuild hinged part meshes whenever parts or selection change
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { modelGroup, paperTex } = ctx;

    // Cleanly dispose prior geometries & materials
    while (modelGroup.children.length > 0) {
      const child = modelGroup.children[0];
      modelGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    builtPartsRef.current.clear();

    for (const part of parts) {
      const built = buildHingedPrimitive(part, paperTex, part.id === selectedPartId);
      modelGroup.add(built.root);
      builtPartsRef.current.set(part.id, built);
    }

    applyFoldPose();
  }, [parts, selectedPartId, applyFoldPose]);

  // Smoothly update hinges & mat-spread on every fold slider tick (zero mesh rebuilds)
  useEffect(() => {
    applyFoldPose();
  }, [foldPercent, spreadOnMat, showCreases, flatLayoutMap, applyFoldPose]);

  const setCameraPreset = (preset) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { controls } = ctx;
    if (preset === 'iso') {
      controls.setView(310, 1.12, 0.72, new THREE.Vector3(0, 62, 6));
    } else if (preset === 'front') {
      controls.setView(290, 1.32, 0.0, new THREE.Vector3(0, 66, 0));
    } else if (preset === 'side') {
      controls.setView(305, 1.32, Math.PI / 2, new THREE.Vector3(0, 62, 6));
    } else if (preset === 'top') {
      controls.setView(440, 0.14, 0.0, new THREE.Vector3(0, 0, 0));
    }
  };

  return (
    <div className="flex-1 relative min-h-0 overflow-hidden bg-[#EFECE6]">
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-right camera preset pills */}
      <div className="absolute top-3 right-3 flex items-center gap-1 bg-white/85 backdrop-blur-md border border-stone-200/90 rounded-xl p-1 shadow-sm">
        <Camera className="w-3.5 h-3.5 text-stone-400 ml-1.5 mr-0.5 hidden sm:block" />
        {[
          { id: 'iso', label: '3/4' },
          { id: 'front', label: 'Front' },
          { id: 'side', label: 'Side' },
          { id: 'top', label: 'Top' },
        ].map((cam) => (
          <button
            key={cam.id}
            type="button"
            onClick={() => setCameraPreset(cam.id)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-stone-600 hover:bg-stone-900 hover:text-white transition-colors"
          >
            {cam.label}
          </button>
        ))}
      </div>

      {/* Bottom-left subtle viewport navigation hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 hidden sm:flex items-center gap-2 bg-stone-900/65 backdrop-blur-md text-stone-100 text-[11px] px-3 py-1.5 rounded-lg">
        <span>Drag: Orbit</span>
        <span className="text-stone-400">•</span>
        <span>Right-Drag / Shift: Pan</span>
        <span className="text-stone-400">•</span>
        <span>Scroll: Zoom</span>
        <span className="text-stone-400">•</span>
        <span>Click Part: Select</span>
      </div>
    </div>
  );
}

// ============================================================================
// 6B. 2D 1:1 MM SVG UNFOLDERS, GLUE-HERE PROJECTION & A4 SHELF PACKER
// ============================================================================

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const A4_MARGIN_MM = 12;
const A4_USABLE_W_MM = A4_WIDTH_MM - A4_MARGIN_MM * 2; // 186mm
const A4_USABLE_H_MM = A4_HEIGHT_MM - A4_MARGIN_MM * 2; // 273mm
const TAB_DEPTH_MM = 7;
const PIECE_GAP_MM = 6;

function fmtMm(n) {
  return (Math.round(n * 100) / 100).toString();
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Normalizes a text rotation angle into [-90, 90] degrees so labels never print upside down.
 */
function normalizeReadableAngle(deg) {
  let a = ((deg % 360) + 360) % 360;
  if (a > 180) a -= 360;
  if (a > 90) a -= 180;
  if (a < -90) a += 180;
  return a;
}

/**
 * Builds a 7mm trapezoidal glue tab with 45-degree chamfered corners along edge p0 -> p1.
 * Gracefully clamps depth only on very short edges (<18mm) to avoid bowtie self-intersection.
 */
function buildTrapezoidTab(p0, p1, outwardNormal, code, targetDepth = TAB_DEPTH_MM) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return null;

  const ux = dx / len;
  const uy = dy / len;
  const depth = len >= 18 ? targetDepth : Math.min(targetDepth, Math.max(3.0, len * 0.4));
  const inset = Math.min(depth, len * 0.36);

  const t0 = [
    p0[0] + ux * inset + outwardNormal[0] * depth,
    p0[1] + uy * inset + outwardNormal[1] * depth,
  ];
  const t1 = [
    p1[0] - ux * inset + outwardNormal[0] * depth,
    p1[1] - uy * inset + outwardNormal[1] * depth,
  ];

  const center = [
    (p0[0] + p1[0]) / 2 + outwardNormal[0] * (depth * 0.52),
    (p0[1] + p1[1]) / 2 + outwardNormal[1] * (depth * 0.52),
  ];

  const angleDeg = normalizeReadableAngle((Math.atan2(dy, dx) * 180) / Math.PI);

  return {
    polygon: [p0, t0, t1, p1],
    cutSegments: [
      [p0, t0],
      [t0, t1],
      [t1, p1],
    ],
    foldSegment: [p0, p1],
    code,
    labelPos: center,
    labelAngle: angleDeg,
    fontSize: Math.min(2.7, Math.max(1.7, depth * 0.38)),
  };
}

/**
 * Computes a mating edge pair-code label positioned cleanly just inside the mating face.
 */
function buildEdgeCodeLabel(p0, p1, inwardNormal, code, offsetMm = 2.6) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  const angleDeg = normalizeReadableAngle((Math.atan2(dy, dx) * 180) / Math.PI);
  return {
    text: code,
    x: (p0[0] + p1[0]) / 2 + inwardNormal[0] * offsetMm,
    y: (p0[1] + p1[1]) / 2 + inwardNormal[1] * offsetMm,
    angle: angleDeg,
    fontSize: Math.min(2.7, Math.max(1.7, len * 0.14)),
  };
}

/**
 * Projects each attached child part onto its parent's local coordinate system so
 * dashed "glue here" outlines can be drawn at exact 1:1 mm position on parent faces.
 */
function computeChildGlueOutlinesByParent(parts) {
  const byParent = new Map();
  const partMap = new Map(parts.map((p) => [p.id, p]));

  for (const child of parts) {
    if (!child.parentId || !child.attachFace) continue;
    const parent = partMap.get(child.parentId);
    if (!parent) continue;

    const pInvQuat = getPartQuaternion(parent).invert();
    const pPos = new THREE.Vector3(...parent.positionMm);
    const cQuat = getPartQuaternion(child);
    const cPos = new THREE.Vector3(...child.positionMm);

    const localVerts = getFoldedLocalVerticesMm(child);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const v = new THREE.Vector3();
    for (let i = 0; i < localVerts.length; i++) {
      v.set(localVerts[i][0], localVerts[i][1], localVerts[i][2])
        .applyQuaternion(cQuat)
        .add(cPos)
        .sub(pPos)
        .applyQuaternion(pInvQuat);
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }

    if (!byParent.has(parent.id)) byParent.set(parent.id, []);
    byParent.get(parent.id).push({
      childId: child.id,
      childLabel: child.label,
      childType: child.type,
      attachFace: child.attachFace,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ },
    });
  }

  return byParent;
}

/**
 * Maps a parent-local 3D child footprint onto the exact 2D unfolded face rectangle
 * of a box (or detached box lid) and clamps it inside the face bounds.
 */
function projectGlueOutlineToBoxNet(entry, w, h, d, detachedTop = false) {
  const { minX, maxX, minY, maxY, minZ, maxZ } = entry.bounds;
  const clamp = (val, lo, hi) => Math.max(lo, Math.min(hi, val));
  const face = entry.attachFace;

  let x0, y0, x1, y1, fMinX, fMaxX, fMinY, fMaxY;

  if (face === 'bottom') {
    fMinX = -w / 2;
    fMaxX = w / 2;
    fMinY = -d / 2;
    fMaxY = d / 2;
    x0 = minX;
    x1 = maxX;
    y0 = minZ;
    y1 = maxZ;
  } else if (face === 'front') {
    fMinX = -w / 2;
    fMaxX = w / 2;
    fMinY = d / 2;
    fMaxY = d / 2 + h;
    x0 = minX;
    x1 = maxX;
    y0 = d / 2 + (minY + h / 2);
    y1 = d / 2 + (maxY + h / 2);
  } else if (face === 'back') {
    fMinX = -w / 2;
    fMaxX = w / 2;
    fMinY = -d / 2 - h;
    fMaxY = -d / 2;
    x0 = minX;
    x1 = maxX;
    y0 = -d / 2 - (maxY + h / 2);
    y1 = -d / 2 - (minY + h / 2);
  } else if (face === 'top') {
    if (detachedTop) {
      fMinX = -w / 2;
      fMaxX = w / 2;
      fMinY = -d / 2;
      fMaxY = d / 2;
      x0 = minX;
      x1 = maxX;
      y0 = -maxZ;
      y1 = -minZ;
    } else {
      fMinX = -w / 2;
      fMaxX = w / 2;
      fMinY = -d / 2 - h - d;
      fMaxY = -d / 2 - h;
      x0 = minX;
      x1 = maxX;
      y0 = -d / 2 - h - (maxZ + d / 2);
      y1 = -d / 2 - h - (minZ + d / 2);
    }
  } else if (face === 'right') {
    fMinX = w / 2;
    fMaxX = w / 2 + h;
    fMinY = -d / 2;
    fMaxY = d / 2;
    x0 = w / 2 + (minY + h / 2);
    x1 = w / 2 + (maxY + h / 2);
    y0 = minZ;
    y1 = maxZ;
  } else if (face === 'left') {
    fMinX = -w / 2 - h;
    fMaxX = -w / 2;
    fMinY = -d / 2;
    fMaxY = d / 2;
    x0 = -w / 2 - (maxY + h / 2);
    x1 = -w / 2 - (minY + h / 2);
    y0 = minZ;
    y1 = maxZ;
  } else {
    return null;
  }

  const rx0 = clamp(Math.min(x0, x1), fMinX + 0.8, fMaxX - 0.8);
  const rx1 = clamp(Math.max(x0, x1), fMinX + 0.8, fMaxX - 0.8);
  const ry0 = clamp(Math.min(y0, y1), fMinY + 0.8, fMaxY - 0.8);
  const ry1 = clamp(Math.max(y0, y1), fMinY + 0.8, fMaxY - 0.8);

  if (rx1 - rx0 < 1.5 || ry1 - ry0 < 1.5) return null;

  return {
    shape: entry.childType === 'cone' ? 'ellipse' : 'rect',
    x: rx0,
    y: ry0,
    width: rx1 - rx0,
    height: ry1 - ry0,
    label: entry.childLabel,
  };
}

/**
 * Normalizes an unfolded 2D piece so its tight bounding box (including faces,
 * circular arcs, and 7mm glue tabs) starts cleanly at (0, 0).
 */
function finalizeNetPiece(piece) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includePt = (pt) => {
    if (pt[0] < minX) minX = pt[0];
    if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] < minY) minY = pt[1];
    if (pt[1] > maxY) maxY = pt[1];
  };

  piece.faces.forEach((f) => f.points.forEach(includePt));
  piece.tabs.forEach((t) => t.polygon.forEach(includePt));
  piece.cutSegments.forEach(([a, b]) => {
    includePt(a);
    includePt(b);
  });
  piece.foldSegments.forEach(([a, b]) => {
    includePt(a);
    includePt(b);
  });
  if (piece.extraBoundsPts) piece.extraBoundsPts.forEach(includePt);

  const ox = minX;
  const oy = minY;
  const shiftPt = (p) => [p[0] - ox, p[1] - oy];

  return {
    ...piece,
    width: maxX - minX,
    height: maxY - minY,
    faces: piece.faces.map((f) => ({
      ...f,
      points: f.points.map(shiftPt),
    })),
    sectorArcs: (piece.sectorArcs || []).map((a) => ({
      ...a,
      cx: a.cx - ox,
      cy: a.cy - oy,
      start: shiftPt(a.start),
      end: shiftPt(a.end),
    })),
    tabs: piece.tabs.map((t) => ({
      ...t,
      polygon: t.polygon.map(shiftPt),
      cutSegments: t.cutSegments.map(([p0, p1]) => [shiftPt(p0), shiftPt(p1)]),
      foldSegment: [shiftPt(t.foldSegment[0]), shiftPt(t.foldSegment[1])],
      labelPos: shiftPt(t.labelPos),
    })),
    cutSegments: piece.cutSegments.map(([p0, p1]) => [shiftPt(p0), shiftPt(p1)]),
    foldSegments: piece.foldSegments.map(([p0, p1]) => [shiftPt(p0), shiftPt(p1)]),
    edgeCodes: piece.edgeCodes.map((c) => ({ ...c, x: c.x - ox, y: c.y - oy })),
    glueOutlines: piece.glueOutlines.map((g) => ({ ...g, x: g.x - ox, y: g.y - oy })),
    partLabels: piece.partLabels.map((l) => ({ ...l, x: l.x - ox, y: l.y - oy })),
  };
}

/**
 * Unfolds a BOX primitive into an exact 1:1 mm 6-face cross net.
 * If the intact 6-face cross exceeds A4 printable limits (186x273mm), cleanly detaches
 * the Top lid along the Back-Top crease with matching pair code E1 to preserve 1:1 scale.
 */
function unfoldBoxPart(part, childOutlines) {
  const [w, h, d] = part.dimensionsMm;
  const hw = w / 2;
  const hd = d / 2;

  const fullW = w + 2 * h;
  const fullH = 2 * d + 2 * h + TAB_DEPTH_MM;
  const fitsIntact =
    (fullW <= A4_USABLE_W_MM && fullH <= A4_USABLE_H_MM) ||
    (fullH <= A4_USABLE_W_MM && fullW <= A4_USABLE_H_MM);

  const rectPts = (x0, y0, x1, y1) => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];

  if (fitsIntact) {
    const faces = [
      { id: 'bottom', points: rectPts(-hw, -hd, hw, hd) },
      { id: 'front', points: rectPts(-hw, hd, hw, hd + h) },
      { id: 'back', points: rectPts(-hw, -hd - h, hw, -hd) },
      { id: 'top', points: rectPts(-hw, -hd - h - d, hw, -hd - h) },
      { id: 'right', points: rectPts(hw, -hd, hw + h, hd) },
      { id: 'left', points: rectPts(-hw - h, -hd, -hw, hd) },
    ];

    const foldSegments = [
      [[-hw, hd], [hw, hd]],
      [[-hw, -hd], [hw, -hd]],
      [[-hw, -hd - h], [hw, -hd - h]],
      [[hw, -hd], [hw, hd]],
      [[-hw, -hd], [-hw, hd]],
    ];

    const tabs = [
      buildTrapezoidTab([hw, hd], [hw, hd + h], [1, 0], 'A1'),
      buildTrapezoidTab([-hw, hd + h], [-hw, hd], [-1, 0], 'A2'),
      buildTrapezoidTab([hw, -hd - h], [hw, -hd], [1, 0], 'B1'),
      buildTrapezoidTab([-hw, -hd], [-hw, -hd - h], [-1, 0], 'B2'),
      buildTrapezoidTab([hw, -hd - h - d], [hw, -hd - h], [1, 0], 'C1'),
      buildTrapezoidTab([-hw, -hd - h], [-hw, -hd - h - d], [-1, 0], 'C2'),
      buildTrapezoidTab([-hw, -hd - h - d], [hw, -hd - h - d], [0, -1], 'D1'),
    ].filter(Boolean);

    const cutSegments = [
      [[hw, hd], [hw + h, hd]],
      [[-hw - h, hd], [-hw, hd]],
      [[hw, -hd], [hw + h, -hd]],
      [[-hw - h, -hd], [-hw, -hd]],
      [[hw + h, -hd], [hw + h, hd]],
      [[-hw - h, -hd], [-hw - h, hd]],
      [[-hw, hd + h], [hw, hd + h]],
    ];

    const edgeCodes = [
      buildEdgeCodeLabel([hw, hd], [hw + h, hd], [0, -1], 'A1'),
      buildEdgeCodeLabel([-hw - h, hd], [-hw, hd], [0, -1], 'A2'),
      buildEdgeCodeLabel([hw, -hd], [hw + h, -hd], [0, 1], 'B1'),
      buildEdgeCodeLabel([-hw - h, -hd], [-hw, -hd], [0, 1], 'B2'),
      buildEdgeCodeLabel([hw + h, -hd], [hw + h, hd], [-1, 0], 'C1'),
      buildEdgeCodeLabel([-hw - h, -hd], [-hw - h, hd], [1, 0], 'C2'),
      buildEdgeCodeLabel([-hw, hd + h], [hw, hd + h], [0, -1], 'D1'),
    ];

    const glueOutlines = childOutlines
      .map((entry) => projectGlueOutlineToBoxNet(entry, w, h, d, false))
      .filter(Boolean);

    const partLabels = [
      {
        title: part.label,
        subtitle: `Box • ${Math.round(w)}×${Math.round(h)}×${Math.round(d)}mm`,
        x: 0,
        y: 0,
        maxWidth: w - 4,
      },
    ];

    return [
      finalizeNetPiece({
        pieceId: part.id,
        partId: part.id,
        label: part.label,
        type: 'box',
        colorHex: part.colorHex,
        faces,
        tabs,
        cutSegments,
        foldSegments,
        edgeCodes,
        glueOutlines,
        partLabels,
        splitNote: null,
      }),
    ];
  }

  // Oversized for a single A4 sheet: cleanly detach Top lid along Back-Top seam (E1)
  const mainFaces = [
    { id: 'bottom', points: rectPts(-hw, -hd, hw, hd) },
    { id: 'front', points: rectPts(-hw, hd, hw, hd + h) },
    { id: 'back', points: rectPts(-hw, -hd - h, hw, -hd) },
    { id: 'right', points: rectPts(hw, -hd, hw + h, hd) },
    { id: 'left', points: rectPts(-hw - h, -hd, -hw, hd) },
  ];

  const mainFolds = [
    [[-hw, hd], [hw, hd]],
    [[-hw, -hd], [hw, -hd]],
    [[hw, -hd], [hw, hd]],
    [[-hw, -hd], [-hw, hd]],
  ];

  const mainTabs = [
    buildTrapezoidTab([hw, hd], [hw, hd + h], [1, 0], 'A1'),
    buildTrapezoidTab([-hw, hd + h], [-hw, hd], [-1, 0], 'A2'),
    buildTrapezoidTab([hw, -hd - h], [hw, -hd], [1, 0], 'B1'),
    buildTrapezoidTab([-hw, -hd], [-hw, -hd - h], [-1, 0], 'B2'),
    buildTrapezoidTab([-hw, -hd - h], [hw, -hd - h], [0, -1], 'E1'),
  ].filter(Boolean);

  const mainCuts = [
    [[hw, hd], [hw + h, hd]],
    [[-hw - h, hd], [-hw, hd]],
    [[hw, -hd], [hw + h, -hd]],
    [[-hw - h, -hd], [-hw, -hd]],
    [[hw + h, -hd], [hw + h, hd]],
    [[-hw - h, -hd], [-hw - h, hd]],
    [[-hw, hd + h], [hw, hd + h]],
  ];

  const mainEdgeCodes = [
    buildEdgeCodeLabel([hw, hd], [hw + h, hd], [0, -1], 'A1'),
    buildEdgeCodeLabel([-hw - h, hd], [-hw, hd], [0, -1], 'A2'),
    buildEdgeCodeLabel([hw, -hd], [hw + h, -hd], [0, 1], 'B1'),
    buildEdgeCodeLabel([-hw - h, -hd], [-hw, -hd], [0, 1], 'B2'),
    buildEdgeCodeLabel([hw + h, -hd], [hw + h, hd], [-1, 0], 'C1'),
    buildEdgeCodeLabel([-hw - h, -hd], [-hw - h, hd], [1, 0], 'C2'),
    buildEdgeCodeLabel([-hw, hd + h], [hw, hd + h], [0, -1], 'D1'),
  ];

  const mainGlue = childOutlines
    .filter((e) => e.attachFace !== 'top')
    .map((entry) => projectGlueOutlineToBoxNet(entry, w, h, d, false))
    .filter(Boolean);

  const mainPiece = finalizeNetPiece({
    pieceId: `${part.id}__main`,
    partId: part.id,
    label: `${part.label} (Net)`,
    type: 'box',
    colorHex: part.colorHex,
    faces: mainFaces,
    tabs: mainTabs,
    cutSegments: mainCuts,
    foldSegments: mainFolds,
    edgeCodes: mainEdgeCodes,
    glueOutlines: mainGlue,
    partLabels: [
      {
        title: `${part.label} (5-Face Net)`,
        subtitle: `Box • ${Math.round(w)}×${Math.round(h)}×${Math.round(d)}mm • Join Lid at E1`,
        x: 0,
        y: 0,
        maxWidth: w - 4,
      },
    ],
    splitNote: '1:1 mm split lid',
  });

  const lidFaces = [{ id: 'top', points: rectPts(-hw, -hd, hw, hd) }];
  const lidTabs = [
    buildTrapezoidTab([hw, -hd], [hw, hd], [1, 0], 'C1'),
    buildTrapezoidTab([-hw, hd], [-hw, -hd], [-1, 0], 'C2'),
    buildTrapezoidTab([-hw, -hd], [hw, -hd], [0, -1], 'D1'),
  ].filter(Boolean);
  const lidCuts = [[[-hw, hd], [hw, hd]]];
  const lidEdgeCodes = [buildEdgeCodeLabel([-hw, hd], [hw, hd], [0, -1], 'E1')];
  const lidGlue = childOutlines
    .filter((e) => e.attachFace === 'top')
    .map((entry) => projectGlueOutlineToBoxNet(entry, w, h, d, true))
    .filter(Boolean);

  const lidPiece = finalizeNetPiece({
    pieceId: `${part.id}__lid`,
    partId: part.id,
    label: `${part.label} (Top Lid)`,
    type: 'box',
    colorHex: part.colorHex,
    faces: lidFaces,
    tabs: lidTabs,
    cutSegments: lidCuts,
    foldSegments: [],
    edgeCodes: lidEdgeCodes,
    glueOutlines: lidGlue,
    partLabels: [
      {
        title: `${part.label} — Top Lid`,
        subtitle: `${Math.round(w)}×${Math.round(d)}mm • Mates C1/C2/D1/E1`,
        x: 0,
        y: 0,
        maxWidth: w - 4,
      },
    ],
    splitNote: '1:1 mm top lid',
  });

  return [mainPiece, lidPiece];
}

/**
 * Unfolds a WEDGE (triangular prism) primitive into an exact 1:1 mm net
 * with 3 rectangular faces, 2 right-triangular sides, and 5 mating glue-tab pairs.
 */
function unfoldWedgePart(part, childOutlines) {
  const [w, h, d] = part.dimensionsMm;
  const hw = w / 2;
  const hd = d / 2;
  const slopeLen = Math.hypot(h, d);

  const rectPts = (x0, y0, x1, y1) => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];

  const faces = [
    { id: 'bottom', points: rectPts(-hw, -hd, hw, hd) },
    { id: 'back', points: rectPts(-hw, -hd - h, hw, -hd) },
    { id: 'slope', points: rectPts(-hw, hd, hw, hd + slopeLen) },
    { id: 'right', points: [[hw, hd], [hw, -hd], [hw + h, -hd]] },
    { id: 'left', points: [[-hw, -hd], [-hw, hd], [-hw - h, -hd]] },
  ];

  const foldSegments = [
    [[-hw, -hd], [hw, -hd]],
    [[-hw, hd], [hw, hd]],
    [[hw, -hd], [hw, hd]],
    [[-hw, -hd], [-hw, hd]],
  ];

  const tabs = [
    buildTrapezoidTab([hw, -hd - h], [hw, -hd], [1, 0], 'A1'),
    buildTrapezoidTab([-hw, -hd], [-hw, -hd - h], [-1, 0], 'A2'),
    buildTrapezoidTab([hw, hd], [hw, hd + slopeLen], [1, 0], 'B1'),
    buildTrapezoidTab([-hw, hd + slopeLen], [-hw, hd], [-1, 0], 'B2'),
    buildTrapezoidTab([-hw, -hd - h], [hw, -hd - h], [0, -1], 'C1'),
  ].filter(Boolean);

  const rHypDx = h;
  const rHypDy = -d;
  const rHypLen = Math.hypot(rHypDx, rHypDy);
  const rInNormal = [rHypDy / rHypLen, -rHypDx / rHypLen];

  const lHypDx = -h;
  const lHypDy = -d;
  const lHypLen = Math.hypot(lHypDx, lHypDy);
  const lInNormal = [-lHypDy / lHypLen, lHypDx / lHypLen];

  const cutSegments = [
    [[hw, -hd], [hw + h, -hd]],
    [[-hw - h, -hd], [-hw, -hd]],
    [[hw, hd], [hw + h, -hd]],
    [[-hw, hd], [-hw - h, -hd]],
    [[-hw, hd + slopeLen], [hw, hd + slopeLen]],
  ];

  const edgeCodes = [
    buildEdgeCodeLabel([hw, -hd], [hw + h, -hd], [0, 1], 'A1', 2.4),
    buildEdgeCodeLabel([-hw - h, -hd], [-hw, -hd], [0, 1], 'A2', 2.4),
    buildEdgeCodeLabel([hw, hd], [hw + h, -hd], rInNormal, 'B1', 2.6),
    buildEdgeCodeLabel([-hw, hd], [-hw - h, -hd], lInNormal, 'B2', 2.6),
    buildEdgeCodeLabel([-hw, hd + slopeLen], [hw, hd + slopeLen], [0, -1], 'C1', 2.6),
  ];

  const glueOutlines = childOutlines
    .map((entry) => {
      const f = entry.attachFace;
      if (f === 'bottom' || f === 'back') {
        return projectGlueOutlineToBoxNet(entry, w, h, d, false);
      }
      if (f === 'front' || f === 'top') {
        const { minX, maxX, minY, maxY } = entry.bounds;
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const rx0 = clamp(minX, -hw + 1, hw - 1);
        const rx1 = clamp(maxX, -hw + 1, hw - 1);
        const t0 = clamp((minY + h / 2) / h, 0.05, 0.95);
        const t1 = clamp((maxY + h / 2) / h, 0.05, 0.95);
        const ry0 = hd + Math.min(t0, t1) * slopeLen;
        const ry1 = hd + Math.max(t0, t1) * slopeLen;
        if (rx1 - rx0 < 1.5 || ry1 - ry0 < 1.5) return null;
        return {
          shape: entry.childType === 'cone' ? 'ellipse' : 'rect',
          x: rx0,
          y: ry0,
          width: rx1 - rx0,
          height: ry1 - ry0,
          label: entry.childLabel,
        };
      }
      return null;
    })
    .filter(Boolean);

  return [
    finalizeNetPiece({
      pieceId: part.id,
      partId: part.id,
      label: part.label,
      type: 'wedge',
      colorHex: part.colorHex,
      faces,
      tabs,
      cutSegments,
      foldSegments,
      edgeCodes,
      glueOutlines,
      partLabels: [
        {
          title: part.label,
          subtitle: `Wedge • ${Math.round(w)}×${Math.round(h)}×${Math.round(d)}mm`,
          x: 0,
          y: hd + slopeLen * 0.5,
          maxWidth: w - 4,
        },
      ],
      splitNote: null,
    }),
  ];
}

/**
 * Unfolds a CONE primitive into two exact 1:1 mm pieces:
 * 1. Circular sector: slantRadius = sqrt(r^2 + h^2), arcAngle = (2 * pi * r) / slantRadius
 * 2. Matching base polygon with 7mm chamfered glue tabs (B1..B6).
 */
function unfoldConePart(part, childOutlines) {
  const [w, h, d] = part.dimensionsMm;
  const r = (w + d) / 4;
  const slantRadius = Math.hypot(r, h);
  const arcAngle = Math.min(Math.PI * 1.98, (2 * Math.PI * r) / slantRadius);

  const aStart = Math.PI / 2 - arcAngle / 2;
  const aEnd = Math.PI / 2 + arcAngle / 2;
  const apex = [0, 0];
  const pStart = [slantRadius * Math.cos(aStart), slantRadius * Math.sin(aStart)];
  const pEnd = [slantRadius * Math.cos(aEnd), slantRadius * Math.sin(aEnd)];

  const rightOutNormal = [Math.sin(aStart), -Math.cos(aStart)];
  const leftInNormal = [Math.sin(aEnd), -Math.cos(aEnd)];

  const seamTab = buildTrapezoidTab(apex, pStart, rightOutNormal, 'A1');

  const extraBoundsPts = [apex, pStart, pEnd];
  const arcSamples = 40;
  for (let i = 1; i < arcSamples; i++) {
    const a = aStart + (arcAngle * i) / arcSamples;
    extraBoundsPts.push([slantRadius * Math.cos(a), slantRadius * Math.sin(a)]);
  }

  const sectorEdgeCodes = [buildEdgeCodeLabel(apex, pEnd, leftInNormal, 'A1', 2.8)];
  for (let k = 0; k < CONE_SIDES; k++) {
    const midA = aStart + ((k + 0.5) / CONE_SIDES) * arcAngle;
    const rad = Math.max(4, slantRadius - 2.6);
    const tangentDeg = normalizeReadableAngle(((midA + Math.PI / 2) * 180) / Math.PI);
    sectorEdgeCodes.push({
      text: `B${k + 1}`,
      x: rad * Math.cos(midA),
      y: rad * Math.sin(midA),
      angle: tangentDeg,
      fontSize: Math.min(2.3, Math.max(1.5, (arcAngle * slantRadius) / 36)),
    });
  }

  const sectorPiece = finalizeNetPiece({
    pieceId: `${part.id}__sector`,
    partId: part.id,
    label: `${part.label} (Cone)`,
    type: 'cone',
    colorHex: part.colorHex,
    faces: [],
    sectorArcs: [
      {
        cx: 0,
        cy: 0,
        radius: slantRadius,
        start: pStart,
        end: pEnd,
        largeArcFlag: arcAngle > Math.PI ? 1 : 0,
      },
    ],
    tabs: seamTab ? [seamTab] : [],
    cutSegments: [[apex, pEnd]],
    foldSegments: [],
    edgeCodes: sectorEdgeCodes,
    glueOutlines: [],
    partLabels: [
      {
        title: part.label,
        subtitle: `R=${fmtMm(slantRadius)}mm • ${Math.round((arcAngle * 180) / Math.PI)}°`,
        x: 0,
        y: slantRadius * 0.62,
        maxWidth: Math.max(
          14,
          2 * slantRadius * Math.sin(Math.min(Math.PI / 2, arcAngle / 2)) * 0.55
        ),
      },
    ],
    extraBoundsPts,
    splitNote: null,
  });

  const basePts = [];
  for (let i = 0; i < CONE_SIDES; i++) {
    const theta = (Math.PI * 2 * i) / CONE_SIDES + Math.PI / CONE_SIDES;
    basePts.push([r * Math.cos(theta), r * Math.sin(theta)]);
  }

  const baseTabs = [];
  for (let i = 0; i < CONE_SIDES; i++) {
    const p0 = basePts[i];
    const p1 = basePts[(i + 1) % CONE_SIDES];
    const midX = (p0[0] + p1[0]) / 2;
    const midY = (p0[1] + p1[1]) / 2;
    const mLen = Math.hypot(midX, midY) || 1;
    const outN = [midX / mLen, midY / mLen];
    const tab = buildTrapezoidTab(p0, p1, outN, `B${i + 1}`);
    if (tab) baseTabs.push(tab);
  }

  const baseGlue = childOutlines
    .filter((e) => e.attachFace === 'bottom')
    .map((entry) => {
      const { minX, maxX, minZ, maxZ } = entry.bounds;
      const bw = Math.min(r * 1.4, Math.max(3, maxX - minX));
      const bh = Math.min(r * 1.4, Math.max(3, maxZ - minZ));
      return {
        shape: entry.childType === 'cone' ? 'ellipse' : 'rect',
        x: -bw / 2,
        y: -bh / 2,
        width: bw,
        height: bh,
        label: entry.childLabel,
      };
    });

  const basePiece = finalizeNetPiece({
    pieceId: `${part.id}__base`,
    partId: part.id,
    label: `${part.label} (Base)`,
    type: 'cone',
    colorHex: part.colorHex,
    faces: [{ id: 'base', points: basePts }],
    sectorArcs: [],
    tabs: baseTabs,
    cutSegments: [],
    foldSegments: [],
    edgeCodes: [],
    glueOutlines: baseGlue,
    partLabels: [
      {
        title: `${part.label}`,
        subtitle: `Base r=${fmtMm(r)}mm`,
        x: 0,
        y: 0,
        maxWidth: r * 1.5,
      },
    ],
    splitNote: null,
  });

  return [sectorPiece, basePiece];
}

/**
 * Shelf-packs all unfolded 2D pieces onto A4 pages (210mm x 297mm, 12mm margins)
 * with zero overlap, automatically choosing 0° or 90° orientation per piece.
 */
function packPiecesOntoA4Pages(pieces) {
  const sorted = [...pieces].sort(
    (a, b) => Math.max(b.width, b.height) - Math.max(a.width, a.height)
  );

  const pages = [];

  const createPage = () => ({
    pageNumber: pages.length + 1,
    shelves: [],
    usedHeight: 0,
    placements: [],
  });

  const getOrientations = (piece) => {
    const opts = [];
    if (piece.width <= A4_USABLE_W_MM && piece.height <= A4_USABLE_H_MM) {
      opts.push({ rotated: false, w: piece.width, h: piece.height });
    }
    if (piece.height <= A4_USABLE_W_MM && piece.width <= A4_USABLE_H_MM) {
      opts.push({ rotated: true, w: piece.height, h: piece.width });
    }
    if (opts.length === 0) {
      const rot = piece.width > piece.height;
      opts.push({
        rotated: rot,
        w: rot ? piece.height : piece.width,
        h: rot ? piece.width : piece.height,
      });
    }
    return opts;
  };

  for (const piece of sorted) {
    const orientations = getOrientations(piece);
    let placed = false;

    let bestExisting = null;
    for (const page of pages) {
      for (const shelf of page.shelves) {
        for (const orient of orientations) {
          const nextX = shelf.cursorX === 0 ? 0 : shelf.cursorX + PIECE_GAP_MM;
          if (nextX + orient.w <= A4_USABLE_W_MM + 0.01 && orient.h <= shelf.height + 0.01) {
            const waste = shelf.height - orient.h;
            if (!bestExisting || waste < bestExisting.waste) {
              bestExisting = { page, shelf, orient, x: nextX, waste };
            }
          }
        }
      }
    }

    if (bestExisting) {
      const { page, shelf, orient, x } = bestExisting;
      page.placements.push({
        piece,
        x: A4_MARGIN_MM + x,
        y: A4_MARGIN_MM + shelf.y,
        placedW: orient.w,
        placedH: orient.h,
        rotated: orient.rotated,
      });
      shelf.cursorX = x + orient.w;
      placed = true;
    }

    if (!placed) {
      const byShortest = [...orientations].sort((a, b) => a.h - b.h);
      for (const page of pages) {
        for (const orient of byShortest) {
          const nextY = page.shelves.length === 0 ? 0 : page.usedHeight + PIECE_GAP_MM;
          if (nextY + orient.h <= A4_USABLE_H_MM + 0.01) {
            const shelf = { y: nextY, height: orient.h, cursorX: orient.w };
            page.shelves.push(shelf);
            page.usedHeight = nextY + orient.h;
            page.placements.push({
              piece,
              x: A4_MARGIN_MM,
              y: A4_MARGIN_MM + nextY,
              placedW: orient.w,
              placedH: orient.h,
              rotated: orient.rotated,
            });
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }

    if (!placed) {
      const page = createPage();
      pages.push(page);
      const orient = [...orientations].sort((a, b) => a.h - b.h)[0];
      const shelf = { y: 0, height: orient.h, cursorX: orient.w };
      page.shelves.push(shelf);
      page.usedHeight = orient.h;
      page.placements.push({
        piece,
        x: A4_MARGIN_MM,
        y: A4_MARGIN_MM,
        placedW: orient.w,
        placedH: orient.h,
        rotated: orient.rotated,
      });
    }
  }

  return pages.length > 0 ? pages : [createPage()];
}

function buildPrintSheets(parts) {
  const outlinesByParent = computeChildGlueOutlinesByParent(parts);
  const allPieces = [];

  for (const part of parts) {
    const childOutlines = outlinesByParent.get(part.id) || [];
    if (part.type === 'wedge') {
      allPieces.push(...unfoldWedgePart(part, childOutlines));
    } else if (part.type === 'cone') {
      allPieces.push(...unfoldConePart(part, childOutlines));
    } else {
      allPieces.push(...unfoldBoxPart(part, childOutlines));
    }
  }

  const pages = packPiecesOntoA4Pages(allPieces);
  return {
    pages,
    totalPieces: allPieces.length,
    totalParts: parts.length,
  };
}

/**
 * Serializes a single packed A4 page into a standalone 1:1 millimeter SVG XML document.
 */
function serializeSheetToSvgString(page, totalPages, { inkSaver = false } = {}) {
  const partsOut = [];
  partsOut.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  partsOut.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${A4_WIDTH_MM}mm" height="${A4_HEIGHT_MM}mm" viewBox="0 0 ${A4_WIDTH_MM} ${A4_HEIGHT_MM}">`
  );
  partsOut.push(`<rect x="0" y="0" width="${A4_WIDTH_MM}" height="${A4_HEIGHT_MM}" fill="#FFFFFF"/>`);

  partsOut.push(
    `<rect x="${A4_MARGIN_MM}" y="${A4_MARGIN_MM}" width="${A4_USABLE_W_MM}" height="${A4_USABLE_H_MM}" fill="none" stroke="#E5E7EB" stroke-width="0.2" stroke-dasharray="1.5,2.5"/>`
  );

  partsOut.push(
    `<text x="${A4_MARGIN_MM}" y="8.2" font-family="system-ui, -apple-system, sans-serif" font-size="3.2" font-weight="700" fill="#374151">PaperFold Studio — 1:1 mm Papercraft Pattern</text>`
  );
  partsOut.push(
    `<text x="${A4_WIDTH_MM - A4_MARGIN_MM}" y="8.2" text-anchor="end" font-family="ui-monospace, Menlo, monospace" font-size="2.8" fill="#6B7280">A4 (210×297mm) • Sheet ${page.pageNumber} of ${totalPages}</text>`
  );

  const calY = A4_HEIGHT_MM - 5.5;
  partsOut.push(
    `<g font-family="system-ui, -apple-system, sans-serif" font-size="2.3" fill="#6B7280">` +
      `<line x1="${A4_MARGIN_MM}" y1="${calY}" x2="${A4_MARGIN_MM + 50}" y2="${calY}" stroke="#111111" stroke-width="0.35"/>` +
      `<line x1="${A4_MARGIN_MM}" y1="${calY - 1.5}" x2="${A4_MARGIN_MM}" y2="${calY + 1.5}" stroke="#111111" stroke-width="0.35"/>` +
      `<line x1="${A4_MARGIN_MM + 50}" y1="${calY - 1.5}" x2="${A4_MARGIN_MM + 50}" y2="${calY + 1.5}" stroke="#111111" stroke-width="0.35"/>` +
      `<text x="${A4_MARGIN_MM + 25}" y="${calY - 1.8}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="2.1">50 mm scale check (print at 100%)</text>` +
      `<line x1="86" y1="${calY}" x2="94" y2="${calY}" stroke="#111111" stroke-width="0.35"/>` +
      `<text x="95.5" y="${calY + 0.8}">Cut</text>` +
      `<line x1="108" y1="${calY}" x2="116" y2="${calY}" stroke="#6B7280" stroke-width="0.3" stroke-dasharray="2.2,1.4"/>` +
      `<text x="117.5" y="${calY + 0.8}">Mountain Fold</text>` +
      `<rect x="148" y="${calY - 1.4}" width="6" height="2.8" fill="#F3F4F6" stroke="#111111" stroke-width="0.25"/>` +
      `<text x="155.5" y="${calY + 0.8}">7mm Glue Tab (Match A1/B1)</text>` +
      `</g>`
  );

  for (const pl of page.placements) {
    const { piece, x, y, rotated } = pl;
    const transform = rotated
      ? `translate(${fmtMm(x + piece.height)} ${fmtMm(y)}) rotate(90)`
      : `translate(${fmtMm(x)} ${fmtMm(y)})`;

    const faceFill = inkSaver ? '#FFFFFF' : piece.colorHex;
    const faceFillOpacity = inkSaver ? '1' : '0.24';

    partsOut.push(`<g data-part="${escapeXml(piece.pieceId)}" transform="${transform}">`);

    for (const tab of piece.tabs) {
      const ptsStr = tab.polygon.map((p) => `${fmtMm(p[0])},${fmtMm(p[1])}`).join(' ');
      partsOut.push(`<polygon points="${ptsStr}" fill="#F3F4F6" stroke="none"/>`);
    }

    for (const face of piece.faces) {
      const ptsStr = face.points.map((p) => `${fmtMm(p[0])},${fmtMm(p[1])}`).join(' ');
      partsOut.push(
        `<polygon points="${ptsStr}" fill="${faceFill}" fill-opacity="${faceFillOpacity}" stroke="none"/>`
      );
    }
    for (const arc of piece.sectorArcs || []) {
      const dPath = `M ${fmtMm(arc.cx)} ${fmtMm(arc.cy)} L ${fmtMm(arc.start[0])} ${fmtMm(arc.start[1])} A ${fmtMm(arc.radius)} ${fmtMm(arc.radius)} 0 ${arc.largeArcFlag} 1 ${fmtMm(arc.end[0])} ${fmtMm(arc.end[1])} Z`;
      partsOut.push(
        `<path d="${dPath}" fill="${faceFill}" fill-opacity="${faceFillOpacity}" stroke="none"/>`
      );
    }

    for (const g of piece.glueOutlines) {
      if (g.shape === 'ellipse') {
        partsOut.push(
          `<ellipse cx="${fmtMm(g.x + g.width / 2)}" cy="${fmtMm(g.y + g.height / 2)}" rx="${fmtMm(g.width / 2)}" ry="${fmtMm(g.height / 2)}" fill="#6B7280" fill-opacity="0.06" stroke="#4B5563" stroke-width="0.28" stroke-dasharray="1.8,1.2"/>`
        );
      } else {
        partsOut.push(
          `<rect x="${fmtMm(g.x)}" y="${fmtMm(g.y)}" width="${fmtMm(g.width)}" height="${fmtMm(g.height)}" fill="#6B7280" fill-opacity="0.06" stroke="#4B5563" stroke-width="0.28" stroke-dasharray="1.8,1.2"/>`
        );
      }
      const gFont = Math.min(
        2.4,
        Math.max(1.4, Math.min(g.width / Math.max(5, g.label.length + 5), g.height * 0.34))
      );
      partsOut.push(
        `<text x="${fmtMm(g.x + g.width / 2)}" y="${fmtMm(g.y + g.height / 2 + gFont * 0.35)}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${fmtMm(gFont)}" font-weight="600" fill="#4B5563" fill-opacity="0.72">GLUE: ${escapeXml(g.label)}</text>`
      );
    }

    for (const lbl of piece.partLabels) {
      const titleSize = Math.min(
        4.2,
        Math.max(2.1, lbl.maxWidth / Math.max(6, lbl.title.length * 0.65))
      );
      const subSize = Math.max(1.6, titleSize * 0.58);
      partsOut.push(
        `<text x="${fmtMm(lbl.x)}" y="${fmtMm(lbl.y - subSize * 0.25)}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${fmtMm(titleSize)}" font-weight="700" fill="#374151" fill-opacity="0.45">${escapeXml(lbl.title)}</text>`
      );
      partsOut.push(
        `<text x="${fmtMm(lbl.x)}" y="${fmtMm(lbl.y + subSize * 1.15)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="${fmtMm(subSize)}" fill="#4B5563" fill-opacity="0.4">${escapeXml(lbl.subtitle)}</text>`
      );
    }

    const allFolds = [...piece.foldSegments, ...piece.tabs.map((t) => t.foldSegment)];
    for (const [p0, p1] of allFolds) {
      partsOut.push(
        `<line x1="${fmtMm(p0[0])}" y1="${fmtMm(p0[1])}" x2="${fmtMm(p1[0])}" y2="${fmtMm(p1[1])}" stroke="#6B7280" stroke-width="0.3" stroke-dasharray="2.4,1.6" stroke-linecap="round"/>`
      );
    }

    const allCuts = [...piece.cutSegments, ...piece.tabs.flatMap((t) => t.cutSegments)];
    for (const [p0, p1] of allCuts) {
      partsOut.push(
        `<line x1="${fmtMm(p0[0])}" y1="${fmtMm(p0[1])}" x2="${fmtMm(p1[0])}" y2="${fmtMm(p1[1])}" stroke="#111111" stroke-width="0.35" stroke-linecap="round" stroke-linejoin="round"/>`
      );
    }
    for (const arc of piece.sectorArcs || []) {
      const arcPath = `M ${fmtMm(arc.start[0])} ${fmtMm(arc.start[1])} A ${fmtMm(arc.radius)} ${fmtMm(arc.radius)} 0 ${arc.largeArcFlag} 1 ${fmtMm(arc.end[0])} ${fmtMm(arc.end[1])}`;
      partsOut.push(
        `<path d="${arcPath}" fill="none" stroke="#111111" stroke-width="0.35" stroke-linecap="round"/>`
      );
    }

    for (const tab of piece.tabs) {
      partsOut.push(
        `<text x="${fmtMm(tab.labelPos[0])}" y="${fmtMm(tab.labelPos[1])}" text-anchor="middle" dominant-baseline="central" font-family="ui-monospace, monospace" font-size="${fmtMm(tab.fontSize)}" font-weight="700" fill="#374151" transform="rotate(${fmtMm(tab.labelAngle)} ${fmtMm(tab.labelPos[0])} ${fmtMm(tab.labelPos[1])})">${escapeXml(tab.code)}</text>`
      );
    }
    for (const c of piece.edgeCodes) {
      partsOut.push(
        `<text x="${fmtMm(c.x)}" y="${fmtMm(c.y)}" text-anchor="middle" dominant-baseline="central" font-family="ui-monospace, monospace" font-size="${fmtMm(c.fontSize)}" font-weight="700" fill="#4B5563" transform="rotate(${fmtMm(c.angle)} ${fmtMm(c.x)} ${fmtMm(c.y)})">${escapeXml(c.text)}</text>`
      );
    }

    partsOut.push(`</g>`);
  }

  partsOut.push(`</svg>`);
  return partsOut.join('\n');
}

/**
 * Interactive React A4 1:1 mm SVG Sheet component (shared by screen preview & @media print).
 */
function A4SheetSvg({
  page,
  totalPages,
  inkSaver,
  selectedPartId,
  onSelectPart,
  forPrint = false,
}) {
  const calY = A4_HEIGHT_MM - 5.5;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={forPrint ? `${A4_WIDTH_MM}mm` : '100%'}
      height={forPrint ? `${A4_HEIGHT_MM}mm` : undefined}
      viewBox={`0 0 ${A4_WIDTH_MM} ${A4_HEIGHT_MM}`}
      className={forPrint ? 'block' : 'w-full h-auto block bg-white'}
    >
      <rect x={0} y={0} width={A4_WIDTH_MM} height={A4_HEIGHT_MM} fill="#FFFFFF" />

      <rect
        x={A4_MARGIN_MM}
        y={A4_MARGIN_MM}
        width={A4_USABLE_W_MM}
        height={A4_USABLE_H_MM}
        fill="none"
        stroke="#E5E7EB"
        strokeWidth={0.2}
        strokeDasharray="1.5,2.5"
      />

      <text
        x={A4_MARGIN_MM}
        y={8.2}
        fontFamily="system-ui, -apple-system, sans-serif"
        fontSize={3.2}
        fontWeight={700}
        fill="#374151"
      >
        PaperFold Studio — 1:1 mm Papercraft Pattern
      </text>
      <text
        x={A4_WIDTH_MM - A4_MARGIN_MM}
        y={8.2}
        textAnchor="end"
        fontFamily="ui-monospace, Menlo, monospace"
        fontSize={2.8}
        fill="#6B7280"
      >
        {`A4 (210×297mm) • Sheet ${page.pageNumber} of ${totalPages}`}
      </text>

      <g fontFamily="system-ui, -apple-system, sans-serif" fontSize={2.3} fill="#6B7280">
        <line x1={A4_MARGIN_MM} y1={calY} x2={A4_MARGIN_MM + 50} y2={calY} stroke="#111111" strokeWidth={0.35} />
        <line x1={A4_MARGIN_MM} y1={calY - 1.5} x2={A4_MARGIN_MM} y2={calY + 1.5} stroke="#111111" strokeWidth={0.35} />
        <line x1={A4_MARGIN_MM + 50} y1={calY - 1.5} x2={A4_MARGIN_MM + 50} y2={calY + 1.5} stroke="#111111" strokeWidth={0.35} />
        <text x={A4_MARGIN_MM + 25} y={calY - 1.8} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={2.1}>
          50 mm scale check (print at 100%)
        </text>
        <line x1={86} y1={calY} x2={94} y2={calY} stroke="#111111" strokeWidth={0.35} />
        <text x={95.5} y={calY + 0.8}>Cut</text>
        <line x1={108} y1={calY} x2={116} y2={calY} stroke="#6B7280" strokeWidth={0.3} strokeDasharray="2.2,1.4" />
        <text x={117.5} y={calY + 0.8}>Mountain Fold</text>
        <rect x={148} y={calY - 1.4} width={6} height={2.8} fill="#F3F4F6" stroke="#111111" strokeWidth={0.25} />
        <text x={155.5} y={calY + 0.8}>7mm Glue Tab (Match A1/B1)</text>
      </g>

      {page.placements.map((pl) => {
        const { piece, x, y, rotated } = pl;
        const isSelected = !forPrint && selectedPartId === piece.partId;
        const transform = rotated
          ? `translate(${fmtMm(x + piece.height)} ${fmtMm(y)}) rotate(90)`
          : `translate(${fmtMm(x)} ${fmtMm(y)})`;

        const faceFill = inkSaver ? '#FFFFFF' : piece.colorHex;
        const faceOpacity = inkSaver ? 1 : isSelected ? 0.36 : 0.24;

        const allFolds = [...piece.foldSegments, ...piece.tabs.map((t) => t.foldSegment)];
        const allCuts = [...piece.cutSegments, ...piece.tabs.flatMap((t) => t.cutSegments)];

        return (
          <g
            key={piece.pieceId}
            transform={transform}
            onClick={
              !forPrint && onSelectPart
                ? (e) => {
                    e.stopPropagation();
                    onSelectPart(piece.partId);
                  }
                : undefined
            }
            style={!forPrint ? { cursor: 'pointer' } : undefined}
          >
            {isSelected && (
              <rect
                x={-1.5}
                y={-1.5}
                width={piece.width + 3}
                height={piece.height + 3}
                rx={1.5}
                fill="#F59E0B"
                fillOpacity={0.07}
                stroke="#D97706"
                strokeWidth={0.45}
                strokeDasharray="2.5,1.5"
              />
            )}

            {piece.tabs.map((tab, idx) => (
              <polygon
                key={`tf-${idx}`}
                points={tab.polygon.map((p) => `${fmtMm(p[0])},${fmtMm(p[1])}`).join(' ')}
                fill="#F3F4F6"
                stroke="none"
              />
            ))}

            {piece.faces.map((face) => (
              <polygon
                key={face.id}
                points={face.points.map((p) => `${fmtMm(p[0])},${fmtMm(p[1])}`).join(' ')}
                fill={faceFill}
                fillOpacity={faceOpacity}
                stroke="none"
              />
            ))}

            {(piece.sectorArcs || []).map((arc, idx) => {
              const dPath = `M ${fmtMm(arc.cx)} ${fmtMm(arc.cy)} L ${fmtMm(arc.start[0])} ${fmtMm(arc.start[1])} A ${fmtMm(arc.radius)} ${fmtMm(arc.radius)} 0 ${arc.largeArcFlag} 1 ${fmtMm(arc.end[0])} ${fmtMm(arc.end[1])} Z`;
              return (
                <path
                  key={`sf-${idx}`}
                  d={dPath}
                  fill={faceFill}
                  fillOpacity={faceOpacity}
                  stroke="none"
                />
              );
            })}

            {piece.glueOutlines.map((g, idx) => {
              const gFont = Math.min(
                2.4,
                Math.max(1.4, Math.min(g.width / Math.max(5, g.label.length + 5), g.height * 0.34))
              );
              return (
                <g key={`gl-${idx}`}>
                  {g.shape === 'ellipse' ? (
                    <ellipse
                      cx={g.x + g.width / 2}
                      cy={g.y + g.height / 2}
                      rx={g.width / 2}
                      ry={g.height / 2}
                      fill="#6B7280"
                      fillOpacity={0.06}
                      stroke="#4B5563"
                      strokeWidth={0.28}
                      strokeDasharray="1.8,1.2"
                    />
                  ) : (
                    <rect
                      x={g.x}
                      y={g.y}
                      width={g.width}
                      height={g.height}
                      fill="#6B7280"
                      fillOpacity={0.06}
                      stroke="#4B5563"
                      strokeWidth={0.28}
                      strokeDasharray="1.8,1.2"
                    />
                  )}
                  <text
                    x={g.x + g.width / 2}
                    y={g.y + g.height / 2 + gFont * 0.35}
                    textAnchor="middle"
                    fontFamily="system-ui, sans-serif"
                    fontSize={gFont}
                    fontWeight={600}
                    fill="#4B5563"
                    fillOpacity={0.72}
                  >
                    {`GLUE: ${g.label}`}
                  </text>
                </g>
              );
            })}

            {piece.partLabels.map((lbl, idx) => {
              const titleSize = Math.min(
                4.2,
                Math.max(2.1, lbl.maxWidth / Math.max(6, lbl.title.length * 0.65))
              );
              const subSize = Math.max(1.6, titleSize * 0.58);
              return (
                <g key={`pl-${idx}`}>
                  <text
                    x={lbl.x}
                    y={lbl.y - subSize * 0.25}
                    textAnchor="middle"
                    fontFamily="system-ui, sans-serif"
                    fontSize={titleSize}
                    fontWeight={700}
                    fill="#374151"
                    fillOpacity={0.45}
                  >
                    {lbl.title}
                  </text>
                  <text
                    x={lbl.x}
                    y={lbl.y + subSize * 1.15}
                    textAnchor="middle"
                    fontFamily="ui-monospace, monospace"
                    fontSize={subSize}
                    fill="#4B5563"
                    fillOpacity={0.4}
                  >
                    {lbl.subtitle}
                  </text>
                </g>
              );
            })}

            {allFolds.map(([p0, p1], idx) => (
              <line
                key={`fl-${idx}`}
                x1={p0[0]}
                y1={p0[1]}
                x2={p1[0]}
                y2={p1[1]}
                stroke="#6B7280"
                strokeWidth={0.3}
                strokeDasharray="2.4,1.6"
                strokeLinecap="round"
              />
            ))}

            {allCuts.map(([p0, p1], idx) => (
              <line
                key={`ct-${idx}`}
                x1={p0[0]}
                y1={p0[1]}
                x2={p1[0]}
                y2={p1[1]}
                stroke="#111111"
                strokeWidth={0.35}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {(piece.sectorArcs || []).map((arc, idx) => {
              const arcPath = `M ${fmtMm(arc.start[0])} ${fmtMm(arc.start[1])} A ${fmtMm(arc.radius)} ${fmtMm(arc.radius)} 0 ${arc.largeArcFlag} 1 ${fmtMm(arc.end[0])} ${fmtMm(arc.end[1])}`;
              return (
                <path
                  key={`sa-${idx}`}
                  d={arcPath}
                  fill="none"
                  stroke="#111111"
                  strokeWidth={0.35}
                  strokeLinecap="round"
                />
              );
            })}

            {piece.tabs.map((tab, idx) => (
              <text
                key={`tc-${idx}`}
                x={tab.labelPos[0]}
                y={tab.labelPos[1]}
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="ui-monospace, monospace"
                fontSize={tab.fontSize}
                fontWeight={700}
                fill="#374151"
                transform={`rotate(${fmtMm(tab.labelAngle)} ${fmtMm(tab.labelPos[0])} ${fmtMm(tab.labelPos[1])})`}
              >
                {tab.code}
              </text>
            ))}

            {piece.edgeCodes.map((c, idx) => (
              <text
                key={`ec-${idx}`}
                x={c.x}
                y={c.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="ui-monospace, monospace"
                fontSize={c.fontSize}
                fontWeight={700}
                fill="#4B5563"
                transform={`rotate(${fmtMm(c.angle)} ${fmtMm(c.x)} ${fmtMm(c.y)})`}
              >
                {c.text}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Interactive 2D Print Sheets workspace with A4 page browser, zoom, ink-saver toggle,
 * Download SVG, and Print / Save PDF buttons.
 */
function PrintSheetsWorkspace({
  sheetData,
  inkSaver,
  onToggleInkSaver,
  selectedPartId,
  onSelectPart,
  onDownloadSvg,
  onPrintPdf,
}) {
  const [activeSheetIdx, setActiveSheetIdx] = useState(-1);
  const [zoomPct, setZoomPct] = useState(100);

  const { pages, totalPieces } = sheetData;
  const clampedIdx = activeSheetIdx >= pages.length ? -1 : activeSheetIdx;
  const visiblePages = clampedIdx === -1 ? pages : [pages[clampedIdx]];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#E6E2DA]">
      <div className="bg-white/95 backdrop-blur-sm border-b border-stone-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-stone-500 mr-1">
            {pages.length} A4 {pages.length === 1 ? 'Sheet' : 'Sheets'} · {totalPieces} Pieces
          </span>
          <button
            type="button"
            onClick={() => setActiveSheetIdx(-1)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
              clampedIdx === -1
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All ({pages.length})
          </button>
          {pages.map((pg, idx) => (
            <button
              key={pg.pageNumber}
              type="button"
              onClick={() => setActiveSheetIdx(idx)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                clampedIdx === idx
                  ? 'bg-amber-600 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Sheet {pg.pageNumber}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="hidden sm:flex items-center bg-stone-100 rounded-lg p-0.5 border border-stone-200/80">
            <button
              type="button"
              title="Zoom out"
              onClick={() => setZoomPct((z) => Math.max(55, z - 15))}
              className="p-1 rounded-md text-stone-600 hover:bg-white transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono font-semibold text-stone-700 min-w-[44px] text-center">
              {zoomPct}%
            </span>
            <button
              type="button"
              title="Zoom in"
              onClick={() => setZoomPct((z) => Math.min(160, z + 15))}
              className="p-1 rounded-md text-stone-600 hover:bg-white transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleInkSaver}
            title="Switch between light cardstock tint and pure B&W ink-saver sheets"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              inkSaver
                ? 'bg-stone-800 text-white border-stone-800'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            {inkSaver ? 'Ink-Saver B&W' : 'Color Tint'}
          </button>

          <button
            type="button"
            onClick={() => onDownloadSvg(clampedIdx)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-stone-300 text-stone-800 hover:bg-stone-50 shadow-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-amber-600" />
            Download SVG
          </button>

          <button
            type="button"
            onClick={onPrintPdf}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 sm:p-8" onClick={() => onSelectPart(null)}>
        <div className="flex flex-col items-center gap-8 pb-8">
          {visiblePages.map((page) => (
            <div
              key={page.pageNumber}
              style={{ width: `${Math.round((680 * zoomPct) / 100)}px`, maxWidth: '100%' }}
              className="transition-[width] duration-150"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-stone-600 mb-2 px-1">
                <span>
                  Sheet {page.pageNumber} of {pages.length} — {page.placements.length}{' '}
                  {page.placements.length === 1 ? 'piece' : 'pieces'}
                </span>
                <span className="font-mono text-stone-500">210 × 297 mm (12mm margins • 1:1)</span>
              </div>

              <div className="bg-white rounded-sm shadow-[0_10px_35px_rgba(28,25,23,0.16)] ring-1 ring-stone-300/80 overflow-hidden">
                <A4SheetSvg
                  page={page}
                  totalPages={pages.length}
                  inkSaver={inkSaver}
                  selectedPartId={selectedPartId}
                  onSelectPart={onSelectPart}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. SIDEBAR PART CARD COMPONENT
// ============================================================================

function PrimitiveBadge({ type }) {
  const styles = {
    box: 'bg-amber-100/90 text-amber-800 border-amber-200',
    cone: 'bg-emerald-100/90 text-emerald-800 border-emerald-200',
    wedge: 'bg-sky-100/90 text-sky-800 border-sky-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
        styles[type] || styles.box
      }`}
    >
      {type === 'box' && <Box className="w-2.5 h-2.5" />}
      {type === 'wedge' && <Triangle className="w-2.5 h-2.5" />}
      {type === 'cone' && <Layers className="w-2.5 h-2.5" />}
      {type}
    </span>
  );
}

function PartCard({ part, allParts, isSelected, onSelect, onUpdate, onDelete }) {
  const [showSwatches, setShowSwatches] = useState(false);

  const handleDimChange = (axisIdx, value) => {
    const nextDims = [...part.dimensionsMm];
    nextDims[axisIdx] = Number(value);
    onUpdate(part.id, { dimensionsMm: nextDims });
  };

  const handlePosChange = (axisIdx, value) => {
    const nextPos = [...part.positionMm];
    nextPos[axisIdx] = Number(value);
    onUpdate(part.id, { positionMm: nextPos });
  };

  const handleRotChange = (axisIdx, value) => {
    const nextRot = [...part.rotationDeg];
    nextRot[axisIdx] = Number(value);
    onUpdate(part.id, { rotationDeg: nextRot });
  };

  const parentCandidates = allParts.filter((p) => p.id !== part.id);

  return (
    <div
      className={`rounded-xl border transition-all ${
        isSelected
          ? 'bg-white border-amber-400 shadow-sm ring-2 ring-amber-400/20'
          : 'bg-white/75 border-stone-200/90 hover:border-stone-300 hover:bg-white'
      }`}
    >
      {/* Header Row */}
      <div
        onClick={() => onSelect(isSelected ? null : part.id)}
        className="flex items-center gap-2 px-2.5 py-2 cursor-pointer select-none"
      >
        <button
          type="button"
          title="Change cardstock color"
          onClick={(e) => {
            e.stopPropagation();
            if (!isSelected) onSelect(part.id);
            setShowSwatches((v) => !v);
          }}
          className="w-5 h-5 rounded-md border border-stone-900/20 shadow-inner shrink-0 transition-transform hover:scale-110"
          style={{ backgroundColor: part.colorHex }}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-stone-800 truncate">{part.label}</span>
            <PrimitiveBadge type={part.type} />
          </div>
          <div className="text-[10px] font-mono text-stone-400 mt-0.5">
            {`${Math.round(part.dimensionsMm[0])}×${Math.round(part.dimensionsMm[1])}×${Math.round(part.dimensionsMm[2])} mm`}
            {part.parentId && part.attachFace ? ` · → ${part.attachFace}` : ' · root'}
          </div>
        </div>

        <button
          type="button"
          title={`Delete ${part.label}`}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(part.id);
          }}
          className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>

        <div className="text-stone-400">
          {isSelected ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </div>
      </div>

      {/* Expanded Inspector */}
      {isSelected && (
        <div className="px-3 pb-3 pt-1 border-t border-stone-100 space-y-3">
          {/* Name & Color Picker */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={part.label}
              onChange={(e) => onUpdate(part.id, { label: e.target.value })}
              aria-label="Part Name"
              className="flex-1 min-w-0 text-xs font-semibold bg-stone-50 border border-stone-200 rounded-lg px-2 py-1 focus:outline-none focus:border-amber-500"
            />
            <input
              type="color"
              value={part.colorHex}
              onChange={(e) => onUpdate(part.id, { colorHex: e.target.value })}
              title="Custom cardstock hex color"
              className="w-7 h-7 rounded-lg border border-stone-200 cursor-pointer bg-white p-0.5"
            />
          </div>

          {/* Cardstock Swatches */}
          {showSwatches && (
            <div className="flex flex-wrap gap-1.5 p-2 bg-stone-50 rounded-lg border border-stone-200/70">
              {CARDSTOCK_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.name}
                  onClick={() => onUpdate(part.id, { colorHex: sw.hex })}
                  className={`w-5 h-5 rounded-md border transition-transform hover:scale-110 ${
                    part.colorHex.toLowerCase() === sw.hex.toLowerCase()
                      ? 'ring-2 ring-amber-500 border-white'
                      : 'border-stone-900/15'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          )}

          {/* Scale Sliders (W / H / D in mm) */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Dimensions (mm)
            </div>
            {[
              { label: 'W', idx: 0, min: 10, max: 140 },
              { label: 'H', idx: 1, min: 10, max: 140 },
              { label: 'D', idx: 2, min: 10, max: 160 },
            ].map((axis) => (
              <div key={axis.label} className="flex items-center gap-2">
                <span className="w-4 text-[11px] font-mono font-bold text-stone-500">
                  {axis.label}
                </span>
                <input
                  type="range"
                  min={axis.min}
                  max={axis.max}
                  step={1}
                  value={Math.round(part.dimensionsMm[axis.idx])}
                  onChange={(e) => handleDimChange(axis.idx, e.target.value)}
                  className="flex-1 accent-amber-600 h-1.5 bg-stone-200 rounded-lg cursor-pointer"
                />
                <span className="w-9 text-right text-[11px] font-mono text-stone-700">
                  {Math.round(part.dimensionsMm[axis.idx])}
                </span>
              </div>
            ))}
          </div>

          {/* Attachment Snap Controls */}
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-0.5">
                Parent Part
              </label>
              <select
                value={part.parentId || ''}
                onChange={(e) => {
                  const nextParent = e.target.value || null;
                  onUpdate(part.id, {
                    parentId: nextParent,
                    attachFace: nextParent ? part.attachFace || 'top' : null,
                  });
                }}
                className="w-full text-[11px] bg-stone-50 border border-stone-200 rounded-lg px-1.5 py-1 focus:outline-none focus:border-amber-500"
              >
                <option value="">None (Root)</option>
                {parentCandidates.map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    {cand.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-0.5">
                Attach Face
              </label>
              <select
                disabled={!part.parentId}
                value={part.attachFace || ''}
                onChange={(e) => onUpdate(part.id, { attachFace: e.target.value || null })}
                className="w-full text-[11px] bg-stone-50 border border-stone-200 rounded-lg px-1.5 py-1 disabled:opacity-45 focus:outline-none focus:border-amber-500"
              >
                {!part.parentId && <option value="">—</option>}
                {ATTACH_FACES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Compact Offset & Tilt Controls */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {['X', 'Y', 'Z'].map((axis, idx) => (
              <div key={axis}>
                <label className="block text-[10px] font-mono text-stone-400">Pos {axis}</label>
                <input
                  type="number"
                  step={2}
                  value={Math.round(part.positionMm[idx])}
                  onChange={(e) => handlePosChange(idx, e.target.value)}
                  className="w-full text-[11px] font-mono bg-stone-50 border border-stone-200 rounded-md px-1.5 py-0.5"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {['RX', 'RY', 'RZ'].map((axis, idx) => (
              <div key={axis}>
                <label className="block text-[10px] font-mono text-stone-400">{axis}°</label>
                <input
                  type="number"
                  step={5}
                  value={Math.round(part.rotationDeg[idx])}
                  onChange={(e) => handleRotChange(idx, e.target.value)}
                  className="w-full text-[11px] font-mono bg-stone-50 border border-stone-200 rounded-md px-1.5 py-0.5"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 8. MAIN APPLICATION & ERROR BOUNDARY
// ============================================================================

function PaperFoldStudioApp() {
  const [parts, setParts] = useState(() => sanitizeModel(INITIAL_CORGI_PARTS));
  const [selectedPartId, setSelectedPartId] = useState('body');
  const [modelTitle, setModelTitle] = useState('Pembroke Corgi');
  const [activeView, setActiveView] = useState('3d'); // '3d' | '2d'
  const [inkSaver, setInkSaver] = useState(false);
  const [foldPercent, setFoldPercent] = useState(100);
  const [isPlaying, setIsPlaying] = useState(false);
  const [spreadOnMat, setSpreadOnMat] = useState(true);
  const [showCreases, setShowCreases] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  // Gemini Photo-to-Papercraft & Edit states
  const [aiStatus, setAiStatus] = useState(null); // { mode: 'photo' | 'edit', message: string } | null
  const [aiError, setAiError] = useState(null); // { title: string, detail: string, rawResponse?: string } | null
  const [showRawError, setShowRawError] = useState(true);
  const [editPrompt, setEditPrompt] = useState('');
  const [uploadedPhotoThumb, setUploadedPhotoThumb] = useState(null);
  const fileInputRef = useRef(null);

  const [newLabel, setNewLabel] = useState('Tail');
  const [newType, setNewType] = useState('wedge');
  const [newColor, setNewColor] = useState('#F7F1E5');
  const [newParentId, setNewParentId] = useState('body');
  const [newAttachFace, setNewAttachFace] = useState('back');

  const sheetData = useMemo(() => buildPrintSheets(parts), [parts]);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2400);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Smooth ping-pong fold animation loop when Play is active
  const playDirRef = useRef(-1);
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      setFoldPercent((prev) => {
        let next = prev + playDirRef.current * dt * 36;
        if (next <= 0) {
          next = 0;
          playDirRef.current = 1;
        } else if (next >= 100) {
          next = 100;
          playDirRef.current = -1;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const handleUpdatePart = useCallback((id, patch) => {
    setParts((prev) => sanitizeModel(prev.map((p) => (p.id === id ? { ...p, ...patch } : p))));
  }, []);

  const handleDeletePart = useCallback(
    (id) => {
      setParts((prev) => {
        const remaining = prev
          .filter((p) => p.id !== id)
          .map((p) => (p.parentId === id ? { ...p, parentId: null, attachFace: null } : p));
        return sanitizeModel(remaining);
      });
      if (selectedPartId === id) setSelectedPartId(null);
      showToast('Part removed');
    },
    [selectedPartId, showToast]
  );

  const handleAddPart = (e) => {
    e.preventDefault();
    const id = `part_${Date.now().toString(36)}`;
    const parent = parts.find((p) => p.id === newParentId);
    const created = {
      id,
      label: newLabel.trim() || 'New Part',
      type: newType,
      dimensionsMm: newType === 'cone' ? [22, 34, 22] : newType === 'wedge' ? [22, 22, 24] : [26, 26, 26],
      positionMm: parent ? [...parent.positionMm] : [0, 30, 0],
      rotationDeg: [0, 0, 0],
      parentId: parent ? parent.id : null,
      attachFace: parent ? newAttachFace : null,
      colorHex: newColor,
    };

    setParts((prev) => sanitizeModel([...prev, created]));
    setSelectedPartId(id);
    setShowAddForm(false);
    setNewLabel('New Part');
    showToast(`Added "${created.label}"`);
  };

  const handleResetCorgi = () => {
    setParts(sanitizeModel(INITIAL_CORGI_PARTS));
    setSelectedPartId('body');
    setModelTitle('Pembroke Corgi');
    setUploadedPhotoThumb(null);
    setAiError(null);
    setFoldPercent(100);
    setIsPlaying(false);
    showToast('Reset to 10-part Pembroke Corgi');
  };

  /**
   * Handles uploading a JPG/PNG/WebP photo, resizing to max 1024px JPEG (0.85) on an
   * offscreen canvas, and calling Gemini to decompose the main subject into 6-14 parts.
   */
  const handlePhotoUploadChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || aiStatus) return;

    setAiError(null);
    setIsPlaying(false);
    setAiStatus({ mode: 'photo', message: 'Resizing photo to 1024px JPEG...' });

    try {
      const resized = await resizeImageFileToJpegBase64(file, 1024, 0.85);
      setUploadedPhotoThumb({
        name: file.name,
        dataUrl: resized.dataUrl,
        dims: `${resized.width}×${resized.height}`,
      });

      setAiStatus({
        mode: 'photo',
        message: 'Gemini is decomposing photo into 6–14 papercraft primitives...',
      });

      const userPrompt = `Analyze the main subject in this photo and decompose it into 6 to 14 buildable papercraft primitives.
Requirements:
- Use ONLY primitive types "box", "cone", or "wedge".
- Target realistic proportions around ~140mm max overall size in real-world millimeters.
- Match the subject's actual colors accurately using #RRGGBB hex codes.
- Ground the entire model cleanly at y = 0.
- Use a logical parentId and attachFace hierarchy (with one root part having parentId: null and attachFace: null).
- Return ONLY the raw JSON array matching the exact schema, with no markdown fences and no commentary.`;

      const payload = {
        systemInstruction: {
          parts: [{ text: PAPERCRAFT_SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              { text: userPrompt },
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: resized.base64,
                },
              },
            ],
          },
        ],
      };

      const rawText = await callGeminiGenerateContent(payload);
      const nextParts = parseAndValidateGeminiParts(rawText);

      const cleanBaseName = (file.name || 'Photo Model')
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim();

      setParts(nextParts);
      setSelectedPartId(nextParts[0]?.id || null);
      setModelTitle(cleanBaseName || 'Photo Model');
      setFoldPercent(100);
      showToast(`Built ${nextParts.length}-part papercraft model from photo`);
    } catch (err) {
      setAiError({
        title: 'Photo Decomposition Failed',
        detail: err?.message || 'Unable to generate papercraft parts from photo.',
        rawResponse: err?.rawResponse || '',
      });
      setShowRawError(true);
    } finally {
      setAiStatus(null);
    }
  };

  /**
   * Sends the current parts JSON + user edit instruction to Gemini and updates
   * both the 3D viewport and 2D Print Sheets with the sanitized returned model.
   */
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const instruction = editPrompt.trim();
    if (!instruction || aiStatus) return;

    setAiError(null);
    setIsPlaying(false);
    setAiStatus({
      mode: 'edit',
      message: `Applying "${instruction}" with Gemini...`,
    });

    try {
      const userPrompt = `Here is the current papercraft model as a JSON array:
${JSON.stringify(parts, null, 2)}

User edit request: "${instruction}"

Apply this change thoughtfully while preserving valid parentId/attachFace attachments, grounding at y = 0, and realistic papercraft millimeter dimensions.
Return ONLY the complete updated raw JSON array matching the exact schema, with no markdown code fences and no commentary.`;

      const payload = {
        systemInstruction: {
          parts: [{ text: PAPERCRAFT_SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
      };

      const rawText = await callGeminiGenerateContent(payload);
      const nextParts = parseAndValidateGeminiParts(rawText);

      setParts(nextParts);
      setSelectedPartId((prevId) =>
        nextParts.some((p) => p.id === prevId) ? prevId : nextParts[0]?.id || null
      );
      setEditPrompt('');
      showToast(`Updated model (${nextParts.length} parts)`);
    } catch (err) {
      setAiError({
        title: 'Edit Request Failed',
        detail: err?.message || 'Unable to apply edit instruction.',
        rawResponse: err?.rawResponse || '',
      });
      setShowRawError(true);
    } finally {
      setAiStatus(null);
    }
  };

  const handleExportJson = () => {
    try {
      const blob = new Blob([JSON.stringify(parts, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'paperfold-corgi-model.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported model JSON');
    } catch {
      showToast('Unable to export JSON');
    }
  };

  const handleDownloadSvg = useCallback(
    (sheetIdx = -1) => {
      try {
        const { pages } = sheetData;
        const targets = sheetIdx >= 0 && sheetIdx < pages.length ? [pages[sheetIdx]] : pages;

        targets.forEach((page, i) => {
          const svgMarkup = serializeSheetToSvgString(page, pages.length, { inkSaver });
          const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `paperfold-sheet-${page.pageNumber}-of-${pages.length}.svg`;
          setTimeout(() => {
            a.click();
            URL.revokeObjectURL(url);
          }, i * 160);
        });

        showToast(
          targets.length === 1
            ? `Downloaded Sheet ${targets[0].pageNumber} SVG (1:1 mm)`
            : `Downloaded ${targets.length} A4 SVG sheets (1:1 mm)`
        );
      } catch {
        showToast('Unable to download SVG');
      }
    },
    [sheetData, inkSaver, showToast]
  );

  const handlePrintSheets = useCallback(() => {
    setIsPlaying(false);
    window.print();
  }, []);

  const togglePlay = () => {
    if (!isPlaying) {
      if (foldPercent >= 99) playDirRef.current = -1;
      else if (foldPercent <= 1) playDirRef.current = 1;
      if (activeView !== '3d') setActiveView('3d');
    }
    setIsPlaying((v) => !v);
  };

  return (
    <>
      {/* True-Scale A4 Print Stylesheet */}
      <style>{`
        @page {
          size: A4 portrait;
          margin: 0;
        }
        .paperfold-print-root {
          display: none;
        }
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            width: 210mm !important;
            height: auto !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .paperfold-screen-ui {
            display: none !important;
          }
          .paperfold-print-root {
            display: block !important;
          }
          .paperfold-print-page {
            width: 210mm !important;
            height: 297mm !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            page-break-after: always;
            break-after: page;
          }
          .paperfold-print-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          .paperfold-print-page svg {
            display: block !important;
            width: 210mm !important;
            height: 297mm !important;
          }
        }
      `}</style>

      {/* Print-Only True-Scale 1:1 mm A4 SVG Pages */}
      <div className="paperfold-print-root" aria-hidden="true">
        {sheetData.pages.map((page) => (
          <div key={page.pageNumber} className="paperfold-print-page">
            <A4SheetSvg
              page={page}
              totalPages={sheetData.pages.length}
              inkSaver={inkSaver}
              forPrint={true}
            />
          </div>
        ))}
      </div>

      {/* Interactive Screen UI */}
      <div className="paperfold-screen-ui h-screen w-screen flex flex-col overflow-hidden bg-[#F4F1EB] text-stone-900 font-sans">
        <div className="flex-1 flex min-h-0 relative">
          {/* Mobile Sidebar Toggle when collapsed */}
          {!sidebarOpen && (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="sm:hidden absolute top-14 left-3 z-20 flex items-center gap-1.5 bg-white/90 backdrop-blur-md border border-stone-200 shadow-sm rounded-xl px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-white transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4 text-amber-600" />
              Parts ({parts.length})
            </button>
          )}

          {/* LEFT SIDEBAR: Parts List */}
          <aside
            className={`${
              sidebarOpen ? 'w-80 sm:w-[310px]' : 'w-0 overflow-hidden border-r-0'
            } shrink-0 bg-[#FAF8F4] border-r border-stone-200/90 flex flex-col transition-all duration-200 z-20`}
          >
            {/* Brand Header */}
            <div className="px-4 py-3 border-b border-stone-200/80 flex items-center justify-between bg-white/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Scissors className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm font-extrabold tracking-tight text-stone-900 truncate">
                    PaperFold Studio
                  </h1>
                  <p className="text-[11px] text-stone-500 truncate">
                    {modelTitle} • {parts.length} parts
                  </p>
                </div>
              </div>

              <button
                type="button"
                title="Collapse sidebar"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            {/* Top-Left Gemini Photo Upload Control */}
            <div className="px-3 py-2.5 border-b border-stone-200/80 bg-gradient-to-br from-amber-50/80 via-white to-stone-50 space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUploadChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={Boolean(aiStatus)}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 disabled:opacity-60 disabled:cursor-not-allowed text-white shadow-sm transition-colors"
              >
                {aiStatus?.mode === 'photo' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                    Analyzing Photo...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    Upload Photo
                    <span className="ml-auto text-[10px] font-medium text-stone-400">
                      JPG · PNG · WebP
                    </span>
                  </>
                )}
              </button>

              {uploadedPhotoThumb && (
                <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white border border-stone-200/80">
                  <img
                    src={uploadedPhotoThumb.dataUrl}
                    alt={uploadedPhotoThumb.name}
                    className="w-8 h-8 rounded-md object-cover border border-stone-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-stone-700 truncate">
                      {uploadedPhotoThumb.name}
                    </div>
                    <div className="text-[10px] font-mono text-stone-400">
                      JPEG {uploadedPhotoThumb.dims}
                    </div>
                  </div>
                </div>
              )}

              {/* Active Gemini Loading Indicator */}
              {aiStatus && (
                <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-100/75 border border-amber-300/80 text-[11px] text-amber-950">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700 shrink-0 mt-0.5" />
                  <span className="leading-snug font-medium">{aiStatus.message}</span>
                </div>
              )}

              {/* Inline Gemini Error Message + Raw Response Preview */}
              {aiError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-red-900 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5 min-w-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold leading-tight">{aiError.title}</div>
                        <p className="text-[11px] text-red-700 leading-snug mt-0.5 break-words">
                          {aiError.detail}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Dismiss error"
                      onClick={() => setAiError(null)}
                      className="p-0.5 rounded text-red-400 hover:text-red-700 hover:bg-red-100 transition-colors shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {aiError.rawResponse && (
                    <div className="pt-1 border-t border-red-200/80">
                      <button
                        type="button"
                        onClick={() => setShowRawError((v) => !v)}
                        className="text-[10px] font-bold uppercase tracking-wider text-red-700 hover:text-red-900 flex items-center gap-1"
                      >
                        {showRawError ? 'Hide' : 'Show'} Raw Response Preview
                      </button>
                      {showRawError && (
                        <pre className="mt-1.5 max-h-32 overflow-auto rounded-lg bg-white/90 border border-red-200/80 p-2 text-[10px] font-mono text-stone-700 whitespace-pre-wrap break-all">
                          {aiError.rawResponse.slice(0, 2000)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sidebar Quick Actions */}
            <div className="px-3 py-2 border-b border-stone-200/70 flex items-center gap-1.5 bg-stone-50/70">
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Part
              </button>
              <button
                type="button"
                title="Reset to default Pembroke Corgi"
                onClick={handleResetCorgi}
                className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Export model schema JSON"
                onClick={handleExportJson}
                className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Inline Add Part Form */}
            {showAddForm && (
              <form
                onSubmit={handleAddPart}
                className="p-3 bg-amber-50/70 border-b border-amber-200/80 space-y-2"
              >
                <div className="text-[11px] font-bold text-amber-900">New Papercraft Primitive</div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Part name"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    className="flex-1 min-w-0 text-xs bg-white border border-amber-200 rounded-lg px-2 py-1 focus:outline-none focus:border-amber-500"
                  />
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="text-xs bg-white border border-amber-200 rounded-lg px-2 py-1"
                  >
                    <option value="box">Box</option>
                    <option value="wedge">Wedge</option>
                    <option value="cone">Cone</option>
                  </select>
                </div>

                <div className="flex gap-1.5">
                  <select
                    value={newParentId}
                    onChange={(e) => setNewParentId(e.target.value)}
                    className="flex-1 min-w-0 text-[11px] bg-white border border-amber-200 rounded-lg px-2 py-1"
                  >
                    <option value="">Root (No Parent)</option>
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        Attach to: {p.label}
                      </option>
                    ))}
                  </select>
                  {newParentId && (
                    <select
                      value={newAttachFace}
                      onChange={(e) => setNewAttachFace(e.target.value)}
                      className="text-[11px] bg-white border border-amber-200 rounded-lg px-1.5 py-1"
                    >
                      {ATTACH_FACES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <div className="flex items-center gap-1">
                    {CARDSTOCK_SWATCHES.slice(0, 6).map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setNewColor(sw.hex)}
                        className={`w-4 h-4 rounded-sm border ${
                          newColor === sw.hex ? 'ring-2 ring-amber-600 border-white' : 'border-stone-900/15'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-2 py-1 text-[11px] font-semibold text-stone-600 hover:text-stone-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-600 text-white hover:bg-amber-700"
                    >
                      Create
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Parts List */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {parts.map((part) => (
                <PartCard
                  key={part.id}
                  part={part}
                  allParts={parts}
                  isSelected={selectedPartId === part.id}
                  onSelect={setSelectedPartId}
                  onUpdate={handleUpdatePart}
                  onDelete={handleDeletePart}
                />
              ))}
              {parts.length === 0 && (
                <div className="text-center py-10 px-4 text-xs text-stone-400">
                  No parts yet. Click <strong>Add Part</strong> or <strong>Reset</strong> to load the Corgi.
                </div>
              )}
            </div>

            {/* Bottom Sidebar Control: "Change something" Gemini Edit Input */}
            <form
              onSubmit={handleEditSubmit}
              className="p-2.5 border-t border-stone-200/90 bg-white space-y-1.5"
            >
              <label
                htmlFor="paperfold-ai-edit-input"
                className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-stone-500"
              >
                <Sparkles className="w-3 h-3 text-amber-600" />
                Change something
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="paperfold-ai-edit-input"
                  type="text"
                  value={editPrompt}
                  disabled={Boolean(aiStatus)}
                  onChange={(e) => setEditPrompt(e.target.value)}
                  placeholder='e.g. "make the ears taller"'
                  className="flex-1 min-w-0 text-xs bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 focus:outline-none focus:bg-white focus:border-amber-500 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={Boolean(aiStatus) || !editPrompt.trim()}
                  title="Send edit instruction to Gemini"
                  className="p-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed text-white shadow-sm transition-colors shrink-0"
                >
                  {aiStatus?.mode === 'edit' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            </form>
          </aside>

          {/* RIGHT WORKSPACE: Top Mode Bar + 3D Viewport / 2D Print Sheets */}
          <main className="flex-1 flex flex-col min-w-0 relative">
            <header className="bg-white/90 backdrop-blur-md border-b border-stone-200/90 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 z-10">
              <div className="flex items-center gap-2">
                {!sidebarOpen && (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    title="Open parts sidebar"
                    className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
                  >
                    <PanelLeftOpen className="w-3.5 h-3.5 text-amber-600" />
                    Parts
                  </button>
                )}

                <div
                  role="tablist"
                  aria-label="Workspace View"
                  className="inline-flex items-center bg-stone-100 p-0.5 rounded-xl border border-stone-200/80"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === '3d'}
                    onClick={() => setActiveView('3d')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeView === '3d'
                        ? 'bg-white text-stone-900 shadow-sm'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5 text-amber-600" />
                    3D Viewport
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === '2d'}
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveView('2d');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeView === '2d'
                        ? 'bg-white text-stone-900 shadow-sm'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    2D Print Sheets
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-amber-100 text-amber-800">
                      {sheetData.pages.length} A4
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintSheets}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white shadow-sm transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Sheets
                </button>
              </div>
            </header>

            {activeView === '3d' ? (
              <ThreeViewport
                parts={parts}
                foldPercent={foldPercent}
                spreadOnMat={spreadOnMat}
                showCreases={showCreases}
                selectedPartId={selectedPartId}
                onSelectPart={setSelectedPartId}
              />
            ) : (
              <PrintSheetsWorkspace
                sheetData={sheetData}
                inkSaver={inkSaver}
                onToggleInkSaver={() => setInkSaver((v) => !v)}
                selectedPartId={selectedPartId}
                onSelectPart={setSelectedPartId}
                onDownloadSvg={handleDownloadSvg}
                onPrintPdf={handlePrintSheets}
              />
            )}

            {toastMsg && (
              <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-stone-900/90 text-white text-xs font-medium px-3.5 py-2 rounded-full shadow-lg">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                {toastMsg}
              </div>
            )}

            {/* Centered Workspace Loading Pill while Gemini Generates */}
            {aiStatus && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-stone-900/10 backdrop-blur-[1px]">
                <div className="flex items-center gap-2.5 bg-white/95 border border-stone-200 shadow-xl rounded-2xl px-4 py-3 text-xs font-semibold text-stone-800">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                  <span>{aiStatus.message}</span>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* BOTTOM BAR: Fold / Assemble Slider + Play/Pause + View Controls */}
        <footer className="bg-white border-t border-stone-200 px-4 py-2.5 z-20">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={togglePlay}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors shrink-0 ${
                isPlaying
                  ? 'bg-stone-900 text-white hover:bg-stone-800'
                  : 'bg-amber-600 text-white hover:bg-amber-700'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play Fold'}
            </button>

            <div className="flex-1 min-w-[190px] flex items-center gap-3">
              <div className="hidden md:flex flex-col text-right shrink-0">
                <span className="text-[11px] font-bold text-stone-700">Fold / Assemble</span>
                <span className="text-[10px] text-stone-400">
                  {foldPercent <= 2
                    ? 'Flat Unfolded Nets'
                    : foldPercent >= 98
                    ? 'Fully Folded 3D'
                    : 'Folding Creases...'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setFoldPercent(0);
                }}
                className="text-[11px] font-mono font-semibold text-stone-500 hover:text-stone-900 shrink-0"
              >
                0%
              </button>

              <input
                type="range"
                min={0}
                max={100}
                step={0.5}
                value={foldPercent}
                onChange={(e) => {
                  setIsPlaying(false);
                  setFoldPercent(Number(e.target.value));
                }}
                aria-label="Fold and Assemble Progress"
                className="flex-1 h-2 bg-stone-200 rounded-lg accent-amber-600 cursor-pointer"
              />

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setFoldPercent(100);
                }}
                className="text-[11px] font-mono font-semibold text-stone-500 hover:text-stone-900 shrink-0"
              >
                100%
              </button>

              <span className="w-11 text-center font-mono text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200/80 rounded-lg py-1 shrink-0">
                {Math.round(foldPercent)}%
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSpreadOnMat((v) => !v)}
                title="Lay unfolded nets out flat on the cutting mat at 0%"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  spreadOnMat
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                Mat Spread
              </button>

              <button
                type="button"
                onClick={() => setShowCreases((v) => !v)}
                title="Toggle dark EdgesGeometry crease lines"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  showCreases
                    ? 'bg-stone-900 border-stone-900 text-white'
                    : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                {showCreases ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                Creases
              </button>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}

class StudioErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex items-center justify-center bg-[#F4F1EB] p-6">
          <div className="max-w-md bg-white border border-stone-200 rounded-2xl p-6 shadow-md text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" />
            <h2 className="text-base font-bold text-stone-900">PaperFold Studio hit a snag</h2>
            <p className="text-xs text-stone-600 font-mono">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 text-white hover:bg-amber-700"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <StudioErrorBoundary>
      <PaperFoldStudioApp />
    </StudioErrorBoundary>
  );
}