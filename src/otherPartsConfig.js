// Static stamp imports for MX and Kailh Choc PG1350 workflows.
// To convert new DXF stamp templates locally, use scripts/convert-stamp.js.

import mxHotswapBetterfit from './stamps/MX-hotswap-betterfit.json'
import mxHotswapTight from './stamps/MX-hotswap-tight.json'
import holeCutsStamp from './stamps/hole_cuts.json'
import chocHotswapStamp from './stamps/choc-hotswap.json'
import chocHoleCutsStamp from './stamps/choc-hole-cuts.json'

const stampMap = {
  'mx-hotswap-betterfit': {
    id: 'mx-hotswap-betterfit',
    label: 'MX Hotswap Betterfit',
    description: 'Stamp pattern from MX-hotswap-betterfit.json',
    file: 'stamps/MX-hotswap-betterfit.json',
    layerName: 'MX_HOTSWAP_BETTERFIT',
    stampData: mxHotswapBetterfit,
    type: 'stamp',
  },
  'mx-hotswap-tight': {
    id: 'mx-hotswap-tight',
    label: 'MX Hotswap Tight',
    description: 'Stamp pattern from MX-hotswap-tight.json',
    file: 'stamps/MX-hotswap-tight.json',
    layerName: 'MX_HOTSWAP_TIGHT',
    stampData: mxHotswapTight,
    type: 'stamp',
  },
  'hole-cuts': {
    id: 'hole-cuts',
    label: 'Hole Cuts',
    description: 'Stamp pattern from hole_cuts.json',
    file: 'stamps/hole_cuts.json',
    layerName: 'HOLE_CUTS',
    stampData: holeCutsStamp,
    type: 'stamp',
  },
  'choc-hotswap': {
    id: 'choc-hotswap',
    label: 'Choc Hotswap',
    description: 'Stamp pattern from choc-hotswap.json',
    file: 'stamps/choc-hotswap.json',
    layerName: 'CHOC_HOTSWAP',
    stampData: chocHotswapStamp,
    type: 'stamp',
  },
  'choc-hole-cuts': {
    id: 'choc-hole-cuts',
    label: 'Choc Hole Cuts',
    description: 'Stamp pattern from choc-hole-cuts.json',
    file: 'stamps/choc-hole-cuts.json',
    layerName: 'CHOC_HOLE_CUTS',
    stampData: chocHoleCutsStamp,
    type: 'stamp',
  },
}

function stampOrNull(id, labelOverride, descriptionOverride) {
  const stamp = stampMap[id]
  if (!stamp) {
    return null
  }
  return {
    ...stamp,
    label: labelOverride || stamp.label,
    description: descriptionOverride || stamp.description,
  }
}

/**
 * Switch families supported by the multi-layer hotswap stamp workflow.
 */
export const switchFamilies = [
  {
    id: 'mx',
    label: '★ MX',
    description: 'Cherry MX compatible hotswap and plate helper stamps',
    cutoutType: 'mx-basic',
    includeDots: true,
    holeCutsStampId: 'hole-cuts',
    backCutGenerated: true,
    defaultBackCutBump: 2,
    fits: [
      {
        id: 'betterfit',
        label: 'Better fit',
        hotswapStampId: 'mx-hotswap-betterfit',
        hotswapLayerName: 'Link-MX_HOTSWAP_BF',
        hotswapNoteId: 'Link-MX_HOTSWAP',
      },
      {
        id: 'tight',
        label: 'Tight',
        hotswapStampId: 'mx-hotswap-tight',
        hotswapLayerName: 'Link-MX_HOTSWAP_TIGHT',
        hotswapNoteId: 'Link-MX_HOTSWAP',
      },
    ],
    defaultFitId: 'betterfit',
    defaultUnitWidth: 19.05,
    defaultUnitHeight: 19.05,
    supportsMirror: true,
  },
  {
    id: 'choc',
    label: '★ Kailh Choc PG1350',
    description: 'Kailh Choc PG1350 (Choc v1) hotswap and plate helper stamps',
    cutoutType: 'choc-cpg1350',
    includeDots: false,
    holeCutsStampId: 'choc-hole-cuts',
    backCutGenerated: true,
    defaultBackCutBump: 0,
    fits: [
      {
        id: 'standard',
        label: 'Standard',
        hotswapStampId: 'choc-hotswap',
        hotswapLayerName: 'Link-CHOC_HOTSWAP',
        hotswapNoteId: 'Link-CHOC_HOTSWAP',
      },
    ],
    defaultFitId: 'standard',
    defaultUnitWidth: 18,
    defaultUnitHeight: 17,
    supportsMirror: true,
  },
]

export const chocSpacingPresets = [
  { id: '18x17', label: '18 × 17 mm (standard)', width: 18, height: 17 },
  { id: '18x18', label: '18 × 18 mm', width: 18, height: 18 },
  { id: '17x17', label: '17 × 17 mm', width: 17, height: 17 },
  { id: '19.05', label: '19.05 × 19.05 mm (MX grid)', width: 19.05, height: 19.05 },
]

export const supportedCutoutTypes = ['mx-basic', 'choc-cpg1350']

export function familyForCutoutType(cutoutType) {
  return switchFamilies.find(f => f.cutoutType === cutoutType) || null
}

/**
 * Single multi-layer export: all geometry in one DXF/SVG, separated by layer name.
 *
 * Top-*  = primary / switch-plate related
 * Link-* = secondary / hotswap plate layers (MX or Choc PG1350)
 *
 * Layers:
 *   Top-SWITCH_PLATE  — switch/stab/acoustic cutouts + the Top outline
 *   Top-BACK_CUT      — back-cut pocket (Top part)
 *   Top-Dots          — 3.0 mm support bosses (Top-Dots layer, MX only)
 *   Top-LED           — optional 7×1.5 mm LED slot 5.1 mm below each switch
 *   Link-HOLE_CUTS    — hole stamps + the Link outline
 *   Link-*_HOTSWAP*   — selected hotswap fit
 *   Shell             — inner/outer case outline
 *   Keys              — per-key outline rectangles (drawing 3.2)
 *   Keys-MASS         — combined key mass for case design (drawing 3.3)
 */
export function getExportAssembly(switchFamilyId, fitId, options = {}) {
  if (options.plateOnly) {
    const layerList = ['Top-SWITCH_PLATE', 'Shell', 'Keys', 'Keys-MASS']
    return {
      id: 'FullExport',
      label: 'Plate export',
      description: 'Plate-only DXF/SVG (Top-SWITCH_PLATE + Shell + Keys + Keys-MASS)',
      includeMainPlate: true,
      mainPlateLayerName: 'Top-SWITCH_PLATE',
      stamps: [],
      layerSummary: layerList.join(' · '),
      layerGroups: [
        {
          group: 'Top',
          layers: [
            { id: 'Top-SWITCH_PLATE', layerName: 'Top-SWITCH_PLATE', label: 'Top-SWITCH_PLATE', outlineKind: 'plate' },
          ],
        },
        {
          group: 'Shell',
          layers: [
            { id: 'Shell', layerName: 'Shell', label: 'Shell', outlineKind: 'shell' },
          ],
        },
        {
          group: 'Keys',
          layers: [
            { id: 'Keys', layerName: 'Keys', label: 'Keys', outlineKind: 'keys' },
            { id: 'Keys-MASS', layerName: 'Keys-MASS', label: 'Keys-MASS', outlineKind: 'keys-mass' },
          ],
        },
      ],
    }
  }

  const family = switchFamilies.find(f => f.id === switchFamilyId) || switchFamilies[0]
  const fit = (family?.fits || []).find(f => f.id === fitId)
    || (family?.fits || []).find(f => f.id === family?.defaultFitId)
    || (family?.fits || [])[0]

  const topDots = family.includeDots === false || options.includeDots === false
    ? null
    : { type: 'dots', modelKey: 'TopDots', layerName: 'Top-Dots', noteId: 'Top-Dots', hasOutline: false }
  const led = options.includeLed
    ? { type: 'led', modelKey: 'TopLed', layerName: 'Top-LED', noteId: 'Top-LED', hasOutline: false }
    : null
  const holeCuts = stampOrNull(family.holeCutsStampId || 'hole-cuts', 'Hole cuts', 'Hole cut stamp')
  const hotswapLayer = fit?.hotswapLayerName || 'Link-MX_HOTSWAP'
  const hotswapNoteId = fit?.hotswapNoteId || hotswapLayer
  const hotswap = fit?.hotswapStampId
    ? stampOrNull(
      fit.hotswapStampId,
      `Hotswap (${fit.label})`,
      `Hotswap socket — ${fit.label.toLowerCase()} clearance`
    )
    : null

  const stamps = [
    { type: 'backcut', modelKey: 'TopBackCut', layerName: 'Top-BACK_CUT', noteId: 'Top-BACK_CUT', hasOutline: false },
    topDots,
    led,
    holeCuts && { ...holeCuts, modelKey: 'LinkHoleCuts', layerName: 'Link-HOLE_CUTS', noteId: 'Link-HOLE_CUTS', hasOutline: true },
    hotswap && { ...hotswap, modelKey: 'LinkHotswap', layerName: hotswapLayer, noteId: hotswapNoteId, hasOutline: false },
  ].filter(Boolean)

  const layerList = [
    'Top-SWITCH_PLATE',
    'Top-BACK_CUT',
    topDots ? 'Top-Dots' : null,
    led ? 'Top-LED' : null,
    'Link-HOLE_CUTS',
    hotswapLayer,
    'Shell',
    'Keys',
    'Keys-MASS',
  ].filter(Boolean)

  return {
    id: 'FullExport',
    label: 'Plate export',
    description: 'All drawings in one multi-layer DXF/SVG (Top + Link + Shell + Keys + Keys-MASS)',
    includeMainPlate: true,
    mainPlateLayerName: 'Top-SWITCH_PLATE',
    stamps,
    layerSummary: layerList.join(' · '),
    layerGroups: [
      {
        group: 'Top',
        layers: [
          { id: 'Top-SWITCH_PLATE', layerName: 'Top-SWITCH_PLATE', label: 'Top-SWITCH_PLATE', outlineKind: 'plate' },
          { id: 'Top-BACK_CUT', layerName: 'Top-BACK_CUT', label: 'Top-BACK_CUT', outlineKind: 'backcut' },
          topDots ? { id: 'Top-Dots', layerName: 'Top-Dots', label: 'Top-Dots', outlineKind: 'dots' } : null,
          led ? { id: 'Top-LED', layerName: 'Top-LED', label: 'Top-LED', outlineKind: 'led' } : null,
        ].filter(Boolean),
      },
      {
        group: 'Link',
        layers: [
          { id: 'Link-HOLE_CUTS', layerName: 'Link-HOLE_CUTS', label: 'Link-HOLE_CUTS', outlineKind: 'plate' },
          { id: hotswapNoteId, layerName: hotswapLayer, label: hotswapLayer },
        ],
      },
      {
        group: 'Shell',
        layers: [
          { id: 'Shell', layerName: 'Shell', label: 'Shell', outlineKind: 'shell' },
        ],
      },
      {
        group: 'Keys',
        layers: [
          { id: 'Keys', layerName: 'Keys', label: 'Keys', outlineKind: 'keys' },
          { id: 'Keys-MASS', layerName: 'Keys-MASS', label: 'Keys-MASS', outlineKind: 'keys-mass' },
        ],
      },
    ],
  }
}

export const defaultShellFromPlate = 0.5
export const defaultShellFromSelf = 5

const LAYER_FEATURE_DEFAULTS = {
  "Top-SWITCH_PLATE": { op: "extrude", opMm: 3 },
  "Top-Dots": { op: "extrude", opMm: 1.8 },
  "Top-LED": { op: "cut", opMm: "" },
}

export function layerFeatureDefault(id) {
  return LAYER_FEATURE_DEFAULTS[id] || { op: "cut", opMm: "" }
}

/** Short summary of layers for UI helper text. */
export function getExportSummary(switchFamilyId, fitId, options) {
  return getExportAssembly(switchFamilyId, fitId, options)?.layerSummary || '—'
}

export const defaultSwitchFamilyId = switchFamilies[0]?.id || 'mx'
export const defaultFitId = switchFamilies[0]?.defaultFitId || 'betterfit'
