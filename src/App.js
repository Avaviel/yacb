import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { Button, Container, Card, Form, Row, Col, Tab, Nav, Alert } from 'react-bootstrap'
import { parseKle, readKleLayerState, writeKleLayerState, normalizeYakbSettings } from "./KLEParser"
import { buildPlate, zoneOutlineDefaults } from "./PlateBuilder"
import {
  switchFamilies,
  defaultSwitchFamilyId,
  defaultFitId,
  getExportAssembly,
  defaultShellFromPlate,
  defaultShellFromSelf,
  layerFeatureDefault,
  chocSpacingPresets,
  supportedCutoutTypes,
  familyForCutoutType,
} from "./otherPartsConfig"
import { backCutDefaultsForFamily } from "./BackCutBuilder"
import { KEYS_DEFAULTS, KEYS_MASS_DEFAULTS } from "./KeyOutlineBuilder"
import { todayISODate } from "./TitleBlockBuilder"
import {
  buildExportAssembly,
  decorateAndExport,
  exportDownloadDxf,
  exportDownloadSvg,
  makeDownloadFilename,
  sanitizeFilenamePart,
} from "./OtherPartsBuilder"
import Decimal from "decimal.js"
import fileDownload from 'js-file-download'
import './App.css'
import { DataHelpPane, SwitchCutoutPane, OtherCutoutPane, AdvancedPane, CompanionPane, AboutPane } from './HelpPanes'

const SAMPLE_MACROPAD_KLE = JSON.stringify([
  {
    name: "Sample 4x4 Macropad",
    _zones: { 1: { offset: 14, fillet: 5, shape: "convex" } },
  },
  [{ d: true, w: 0.5, h: 0.5, _z: 1, _zi: 0 }, "Z1.0", { x: 3, d: true, w: 0.5, h: 0.5, _z: 1, _zi: 1 }, "Z1.1"],
  [{ y: -1 }, "7", "8", "9", "/"],
  ["4", "5", "6", "*"],
  ["1", "2", "3", { h: 2 }, "Enter"],
  [{ w: 2 }, "0", "."],
  [{ y: -0.5, d: true, w: 0.5, h: 0.5, _z: 1, _zi: 3 }, "Z1.3", { x: 3, d: true, w: 0.5, h: 0.5, _z: 1, _zi: 2 }, "Z1.2"],
], null, 2)

function parseValidNumber(raw) {
  if (raw == null || String(raw).trim() === "") return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

function FieldBox({ title, children }) {
  return (
    <div className="field-box">
      <div className="field-box-title">{title}</div>
      {children}
    </div>
  )
}

function App() {

  const [kleText, setKleText] = useState("")
  const [keyboardTitle, setKeyboardTitle] = useState("Keyboard")
  const [titleDate, setTitleDate] = useState(() => todayISODate())
  const [titleDesigner, setTitleDesigner] = useState("")
  const [titleJobNo, setTitleJobNo] = useState("")
  const [titleNotes, setTitleNotes] = useState("")
  const [appliedTitle, setAppliedTitle] = useState(() => ({
    keyboardTitle: "Keyboard",
    date: todayISODate(),
    designer: "",
    jobNo: "",
    notes: "",
  }))
  const [clipStatus, setClipStatus] = useState("")
  const [layerNotes, setLayerNotes] = useState({})
  const [layerOutlines, setLayerOutlines] = useState({})
  const [appliedOutlines, setAppliedOutlines] = useState({})

  const [switchCutoutType, setSwitchCutoutType] = useState("mx-basic")
  const [stabilizerCutoutType, setStabilizerCutoutType] = useState("mx-basic")
  const [acousticCutoutType, setAcousticCutoutType] = useState("none")

  const [switchRadius, setSwitchRadius] = useState(0.5)
  const [stabilizerRadius, setStabilizerRadius] = useState(0.5)
  const [acousticRadius, setAcousticRadius] = useState(0.5)

  const [unitWidth, setUnitWidth] = useState(19.05)
  const [unitHeight, setUnitHeight] = useState(19.05)
  const [kerf, setKerf] = useState(0)

  // Stamp options: switch family + fit; one multi-layer export
  const [stampSwitchFamily, setStampSwitchFamily] = useState(defaultSwitchFamilyId)
  const [stampFit, setStampFit] = useState(defaultFitId)
  // Left-right mirror of stamp geometry only
  const [mirrorStamps, setMirrorStamps] = useState(false)
  const [includeDots, setIncludeDots] = useState(true)
  const [includeLed, setIncludeLed] = useState(false)
  const [includeTitleBlocks, setIncludeTitleBlocks] = useState(true)
  // Single full export (previews + decorated model for lazy download)
  const [exportOutput, setExportOutput] = useState(null)
  const [geometryModel, setGeometryModel] = useState(null)
  const [appliedNotes, setAppliedNotes] = useState({})
  const [previewMode, setPreviewMode] = useState("together")
  const [previewLayout, setPreviewLayout] = useState("landscape")
  const [chocSpacingId, setChocSpacingId] = useState("18x17")

  const kleTextRef = useRef(kleText)
  kleTextRef.current = kleText
  const skipNextPersistRef = useRef(false)
  const clipTimerRef = useRef(null)

  useEffect(() => () => {
    if (clipTimerRef.current) {
      window.clearTimeout(clipTimerRef.current)
    }
  }, [])

  const isSupportedWorkflow = supportedCutoutTypes.includes(switchCutoutType)
  const isChocWorkflow = switchCutoutType === "choc-cpg1350"

  const selectedFamily = useMemo(
    () => switchFamilies.find(f => f.id === stampSwitchFamily) || switchFamilies[0],
    [stampSwitchFamily]
  )

  const exportAssembly = useMemo(
    () => getExportAssembly(stampSwitchFamily, stampFit, {
      includeDots: includeDots && selectedFamily?.includeDots !== false,
      includeLed: !!includeLed,
      plateOnly: !isSupportedWorkflow,
    }),
    [stampSwitchFamily, stampFit, includeDots, includeLed, selectedFamily, isSupportedWorkflow]
  )

  const exportSummary = exportAssembly?.layerSummary || '—'

  // Parse KLE text once per change and reuse across validation, outlines, and geometry build.
  const parsedKle = useMemo(() => {
    if (!kleText || !String(kleText).trim()) return undefined
    return parseKle(kleText)
  }, [kleText])

  const parsedOutlines = useMemo(
    () => (parsedKle && parsedKle.outlines) || [],
    [parsedKle]
  )

  const zoneDefaults = useMemo(
    () => zoneOutlineDefaults(parsedOutlines),
    [parsedOutlines]
  )

  const numericValidation = useMemo(() => {
    const swR = parseValidNumber(switchRadius)
    const stR = parseValidNumber(stabilizerRadius)
    const acR = parseValidNumber(acousticRadius)
    const uW = parseValidNumber(unitWidth)
    const uH = parseValidNumber(unitHeight)
    const k = parseValidNumber(kerf)

    const errors = []
    if (uW == null || uW <= 0) errors.push("Unit Width must be a positive number.")
    if (uH == null || uH <= 0) errors.push("Unit Height must be a positive number.")
    if (swR == null || swR < 0) errors.push("Switch Cutout Fillet Radius must be 0 or greater.")
    if (stR == null || stR < 0) errors.push("Stabilizer Cutout Fillet Radius must be 0 or greater.")
    if (acR == null || acR < 0) errors.push("Acoustic Cutout Fillet Radius must be 0 or greater.")
    if (k == null) errors.push("Kerf must be a valid number.")

    return {
      valid: errors.length === 0,
      errorMessage: errors.join(" "),
      values: { swR, stR, acR, uW, uH, k },
    }
  }, [switchRadius, stabilizerRadius, acousticRadius, unitWidth, unitHeight, kerf])

  const kleErrorMessage = useMemo(() => {
    if (!kleText || !String(kleText).trim()) return ""
    if (parsedKle === null) {
      return "Could not parse KLE data. Check for syntax errors such as missing brackets, quotes, or commas."
    }
    if (!parsedKle.keys || parsedKle.keys.length === 0) {
      return "No keys found in the KLE data."
    }
    return ""
  }, [kleText, parsedKle])

  const outlineField = (id, field, fallback) => {
    const saved = layerOutlines[id]
    if (saved && saved[field] != null && saved[field] !== "") {
      return saved[field]
    }
    return fallback
  }

  // Geometry-only outline overrides (excludes title-block op/opMm so typing those skips rebuilds).
  const appliedOutlineGeom = useMemo(() => {
    const next = {}
    for (const [id, row] of Object.entries(appliedOutlines || {})) {
      if (!row || typeof row !== "object") continue
      const copy = { ...row }
      delete copy.op
      delete copy.opMm
      if (Object.keys(copy).length) next[id] = copy
    }
    return next
  }, [appliedOutlines])

  // Stable key/outline geometry signature so title-only KLE edits skip heavy plate/stamp rebuilds.
  const kleGeometrySignature = useMemo(() => {
    const keys = (parsedKle && parsedKle.keys) || []
    const keySig = keys.map(key => [
      String(key.centerX),
      String(key.centerY),
      String(key.width),
      String(key.height),
      String(key.width2),
      String(key.height2),
      String(key.x2),
      String(key.y2),
      String(key.angle),
      String(key.independentSwitchAngle),
      String(key.stabilizerAngle),
      !!key.shift6UStabilizers,
      !!key.skipOrientationFix,
    ])
    return JSON.stringify({ keySig, outlines: parsedOutlines })
  }, [parsedKle, parsedOutlines])

  const latestKleGeometryRef = useRef({ keys: [], outlines: [] })
  latestKleGeometryRef.current = {
    keys: (parsedKle && parsedKle.keys) || [],
    outlines: parsedOutlines,
  }

  // Heavy plate + stamps geometry build. Skips title-only edits.
  useEffect(() => {
    const { keys, outlines } = latestKleGeometryRef.current
    if (!keys.length || !numericValidation.valid) {
      setGeometryModel(null)
      setExportOutput({
        id: exportAssembly.id,
        label: exportAssembly.label,
        description: exportAssembly.description,
        layerSummary: exportAssembly.layerSummary,
        ready: false,
      })
      return
    }

    const { swR, stR, acR, uW, uH, k } = numericValidation.values
    const generatorOptions = {
      switchCutoutType,
      stabilizerCutoutType,
      acousticCutoutType,
      switchFilletRadius: new Decimal(swR),
      stabilizerFilletRadius: new Decimal(stR),
      acousticFilletRadius: new Decimal(acR),
      unitWidth: new Decimal(uW),
      unitHeight: new Decimal(uH),
      kerf: new Decimal(k),
      mirrorStamps: !!mirrorStamps,
      outlines,
      layerOutlines: appliedOutlineGeom,
      stampFamilyId: stampSwitchFamily,
      skipEmbeddedOutlines: true,
      skipTitleBlock: true,
    }

    try {
      const mainPlateModel = buildPlate(keys, generatorOptions)
      const model = buildExportAssembly(exportAssembly, keys, generatorOptions, mainPlateModel)
      setGeometryModel(model)
      setExportOutput(current => ({
        ...(current || {}),
        id: exportAssembly.id,
        label: exportAssembly.label,
        description: exportAssembly.description,
        layerSummary: exportAssembly.layerSummary,
      }))
    } catch (error) {
      setGeometryModel(null)
      setExportOutput({
        id: exportAssembly.id,
        label: exportAssembly.label,
        description: exportAssembly.description,
        layerSummary: exportAssembly.layerSummary,
        ready: false,
      })
    }
  }, [
    kleGeometrySignature,
    exportAssembly,
    numericValidation,
    switchCutoutType,
    stabilizerCutoutType,
    acousticCutoutType,
    mirrorStamps,
    appliedOutlineGeom,
    stampSwitchFamily,
  ])

  // Title blocks + lightweight preview SVGs only. Download DXF/SVG generated lazily on click.
  useEffect(() => {
    if (!geometryModel) {
      return
    }
    try {
      const decorated = decorateAndExport(geometryModel, {
        layerNotes: appliedNotes,
        layerOutlines: appliedOutlines,
        keyboardTitle: appliedTitle.keyboardTitle || "Keyboard",
        titleBlock: {
          date: appliedTitle.date || todayISODate(),
          designer: appliedTitle.designer,
          jobNo: appliedTitle.jobNo,
          notes: appliedTitle.notes,
        },
        skipTitleBlock: !includeTitleBlocks,
      })
      setExportOutput(current => ({
        id: exportAssembly.id,
        label: exportAssembly.label,
        description: exportAssembly.description,
        layerSummary: exportAssembly.layerSummary,
        ...(current || {}),
        ...decorated,
      }))
    } catch (error) {
      setExportOutput(current => ({
        ...(current || {}),
        ready: false,
      }))
    }
  }, [geometryModel, exportAssembly, appliedTitle, appliedNotes, appliedOutlines, includeTitleBlocks])

  const handleDownloadDxf = () => {
    if (!exportOutput?.decoratedModel) return
    const dxf = exportDownloadDxf(exportOutput.decoratedModel)
    if (dxf) {
      fileDownload(dxf, makeDownloadFilename(keyboardTitle, ".dxf"))
    }
  }

  const handleDownloadSvg = () => {
    if (!exportOutput?.decoratedModel) return
    const svg = exportDownloadSvg(exportOutput.decoratedModel)
    if (svg) {
      fileDownload(svg, makeDownloadFilename(keyboardTitle, ".svg"))
    }
  }

  const currentYakbSettings = useCallback(() => normalizeYakbSettings({
    switchCutoutType,
    stabilizerCutoutType,
    acousticCutoutType,
    switchRadius,
    stabilizerRadius,
    acousticRadius,
    unitWidth,
    unitHeight,
    kerf,
    stampSwitchFamily,
    stampFit,
    mirrorStamps,
    includeDots,
    includeLed,
    includeTitleBlocks,
    chocSpacingId,
  }), [
    switchCutoutType,
    stabilizerCutoutType,
    acousticCutoutType,
    switchRadius,
    stabilizerRadius,
    acousticRadius,
    unitWidth,
    unitHeight,
    kerf,
    stampSwitchFamily,
    stampFit,
    mirrorStamps,
    includeDots,
    includeLed,
    includeTitleBlocks,
    chocSpacingId,
  ])

  const applyYakbSettings = (raw) => {
    const yakb = normalizeYakbSettings(raw)
    if (!yakb) return
    if (yakb.stampSwitchFamily) setStampSwitchFamily(yakb.stampSwitchFamily)
    if (yakb.stampFit) setStampFit(yakb.stampFit)
    if (yakb.switchCutoutType) setSwitchCutoutType(yakb.switchCutoutType)
    if (yakb.stabilizerCutoutType) setStabilizerCutoutType(yakb.stabilizerCutoutType)
    if (yakb.acousticCutoutType) setAcousticCutoutType(yakb.acousticCutoutType)
    if (yakb.switchRadius != null) setSwitchRadius(yakb.switchRadius)
    if (yakb.stabilizerRadius != null) setStabilizerRadius(yakb.stabilizerRadius)
    if (yakb.acousticRadius != null) setAcousticRadius(yakb.acousticRadius)
    if (yakb.unitWidth != null) setUnitWidth(yakb.unitWidth)
    if (yakb.unitHeight != null) setUnitHeight(yakb.unitHeight)
    if (yakb.kerf != null) setKerf(yakb.kerf)
    if (yakb.chocSpacingId) setChocSpacingId(yakb.chocSpacingId)
    if (yakb.mirrorStamps != null) setMirrorStamps(!!yakb.mirrorStamps)
    if (yakb.includeDots != null) setIncludeDots(!!yakb.includeDots)
    if (yakb.includeLed != null) setIncludeLed(!!yakb.includeLed)
    if (yakb.includeTitleBlocks != null) setIncludeTitleBlocks(!!yakb.includeTitleBlocks)
  }

  const persistLayerState = useCallback((notes, outlines, title, titleBlock) => {
    const currentText = kleTextRef.current
    if (!currentText || !String(currentText).trim()) {
      return null
    }
    const written = writeKleLayerState(currentText, {
      notes,
      outlines,
      name: title != null ? title : keyboardTitle,
      titleBlock: titleBlock || {
        date: titleDate,
        designer: titleDesigner,
        jobNo: titleJobNo,
        notes: titleNotes,
      },
      yakb: currentYakbSettings(),
    })
    if (written != null && written !== currentText) {
      setKleText(written)
    }
    return written
  }, [keyboardTitle, titleDate, titleDesigner, titleJobNo, titleNotes, currentYakbSettings])

  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false
      return undefined
    }
    const timer = window.setTimeout(() => {
      setAppliedTitle({
        keyboardTitle,
        date: titleDate,
        designer: titleDesigner,
        jobNo: titleJobNo,
        notes: titleNotes,
      })
      setAppliedNotes(layerNotes)
      setAppliedOutlines(layerOutlines)
      persistLayerState(layerNotes, layerOutlines, keyboardTitle)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [
    keyboardTitle,
    titleDate,
    titleDesigner,
    titleJobNo,
    titleNotes,
    layerNotes,
    layerOutlines,
    persistLayerState,
  ])

  const flashClip = (msg) => {
    if (clipTimerRef.current) {
      window.clearTimeout(clipTimerRef.current)
    }
    setClipStatus(msg)
    clipTimerRef.current = window.setTimeout(() => {
      clipTimerRef.current = null
      setClipStatus("")
    }, 2000)
  }

  const copyKleLayout = async () => {
    try {
      const written = persistLayerState(layerNotes, layerOutlines, keyboardTitle)
      await navigator.clipboard.writeText(written != null ? written : (kleText || ""))
      flashClip("Copied")
    } catch (error) {
      flashClip("Copy failed")
    }
  }

  const pasteKleLayout = async () => {
    try {
      const text = await navigator.clipboard.readText()
      handleKleTextChange(text)
      flashClip("Pasted")
    } catch (error) {
      flashClip("Paste failed")
    }
  }

  const handleKleTextChange = (text) => {
    const parsed = readKleLayerState(text)
    if (!parsed) {
      setKleText(text)
      return
    }
    const nextTitle = parsed.name || "Keyboard"
    const nextDate = (parsed.titleBlock && parsed.titleBlock.date) ? parsed.titleBlock.date : todayISODate()
    const nextDesigner = (parsed.titleBlock && parsed.titleBlock.designer) || ""
    const nextJobNo = (parsed.titleBlock && parsed.titleBlock.jobNo) || ""
    const nextNotes = (parsed.titleBlock && parsed.titleBlock.notes) || ""
    const nextLayerNotes = parsed.notes || {}
    const nextLayerOutlines = parsed.outlines || {}

    skipNextPersistRef.current = true
    setKeyboardTitle(nextTitle)
    setTitleDate(nextDate)
    setTitleDesigner(nextDesigner)
    setTitleJobNo(nextJobNo)
    setTitleNotes(nextNotes)
    setAppliedTitle({
      keyboardTitle: nextTitle,
      date: nextDate,
      designer: nextDesigner,
      jobNo: nextJobNo,
      notes: nextNotes,
    })
    setLayerNotes(nextLayerNotes)
    setAppliedNotes(nextLayerNotes)
    setLayerOutlines(nextLayerOutlines)
    setAppliedOutlines(nextLayerOutlines)
    if (parsed.yakb) {
      applyYakbSettings(parsed.yakb)
    }
    setKleText(text)
  }

  const loadSampleLayout = () => {
    handleKleTextChange(SAMPLE_MACROPAD_KLE)
    flashClip("Sample loaded")
  }

  const handleLayerNoteChange = (id, value) => {
    const next = { ...layerNotes }
    if (String(value).trim()) {
      next[id] = value
    } else {
      delete next[id]
    }
    setLayerNotes(next)
  }

  const handleLayerOutlineChange = (id, field, value) => {
    const next = {
      ...layerOutlines,
      [id]: {
        ...(layerOutlines[id] || {}),
        [field]: value,
      },
    }
    setLayerOutlines(next)
  }

  const handleStampFamilyChange = (familyId) => {
    setStampSwitchFamily(familyId)
    const family = switchFamilies.find(f => f.id === familyId)
    if (family?.defaultFitId) {
      setStampFit(family.defaultFitId)
    } else if (family?.fits?.length) {
      setStampFit(family.fits[0].id)
    }
    if (family?.cutoutType && family.cutoutType !== switchCutoutType) {
      setSwitchCutoutType(family.cutoutType)
    }
    if (family?.defaultUnitWidth != null) {
      setUnitWidth(family.defaultUnitWidth)
    }
    if (family?.defaultUnitHeight != null) {
      setUnitHeight(family.defaultUnitHeight)
    }
    if (familyId === "choc") {
      setChocSpacingId("18x17")
    }
  }

  const handleSwitchCutoutChange = (value) => {
    setSwitchCutoutType(value)
    const family = familyForCutoutType(value)
    if (family) {
      handleStampFamilyChange(family.id)
    }
  }

  const handleChocSpacing = (id) => {
    setChocSpacingId(id)
    if (id === "custom") {
      setUnitWidth("")
      setUnitHeight("")
      return
    }
    const preset = chocSpacingPresets.find(p => p.id === id)
    if (preset) {
      setUnitWidth(preset.width)
      setUnitHeight(preset.height)
    }
  }

  const handleUnitSizeChange = (axis, value) => {
    if (axis === "width") {
      setUnitWidth(value)
    } else {
      setUnitHeight(value)
    }
    const nextWidth = axis === "width" ? value : unitWidth
    const nextHeight = axis === "height" ? value : unitHeight
    const match = chocSpacingPresets.find(
      p => Number(p.width) === Number(nextWidth) && Number(p.height) === Number(nextHeight)
    )
    setChocSpacingId(match ? match.id : "custom")
  }

  return (
    <Container className="App justify-content-center" style={{ textAlign: "center" }}>

      <div className="pt-4 pb-4">
        <h1 style={{ textTransform: "none" }}>YACB</h1>
        <h5 className="text-muted pb-2">Yet Another CAD Builder — multi-layer plates and hotswap stamps for 3D-printed keyboards</h5>
      </div>

      <Card className="rounded shadow overflow-hidden mb-5">
        <Card.Body className="p-0">
          <Row>
            <Col xl={5} className="pt-3 pb-0 ps-4 pe-4">
              <h3>KLE Data</h3>
              <Form className="mt-3 mb-3 text-start" onSubmit={e => e.preventDefault()}>
                <h5 className="mb-2">Title block</h5>
                <Form.Label>Title</Form.Label>
                <Form.Control
                  type="text"
                  value={keyboardTitle}
                  placeholder="e.g. Macropad"
                  onChange={e => setKeyboardTitle(e.target.value)}
                  aria-label="keyboard-title"
                  autoComplete="off"
                />
                <Form.Text className="text-muted d-block mb-3">
                  Saved into the layout automatically; Copy / Paste carries your title block and plate settings.
                  Drawing numbers (1.1–3.3) and cut/extrude amounts live on each drawing. Notes here print only on the overall title block.
                </Form.Text>
                <Row className="g-2">
                  <Col md={6}>
                    <Form.Label>Date</Form.Label>
                    <Form.Control
                      type="date"
                      value={titleDate}
                      onChange={e => setTitleDate(e.target.value)}
                      aria-label="title-block-date"
                    />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Designer</Form.Label>
                    <Form.Control
                      type="text"
                      value={titleDesigner}
                      placeholder="Your name"
                      onChange={e => setTitleDesigner(e.target.value)}
                      aria-label="title-block-designer"
                      autoComplete="name"
                    />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Job / Project No.</Form.Label>
                    <Form.Control
                      type="text"
                      value={titleJobNo}
                      placeholder="Optional"
                      onChange={e => setTitleJobNo(e.target.value)}
                      aria-label="title-block-job"
                      autoComplete="off"
                    />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Notes</Form.Label>
                    <Form.Control
                      type="text"
                      value={titleNotes}
                      placeholder="Optional short note"
                      onChange={e => setTitleNotes(e.target.value)}
                      aria-label="title-block-notes"
                      autoComplete="off"
                    />
                  </Col>
                </Row>
                <Form.Text className="text-muted d-block mt-2 mb-0">
                  Title and notes apply without rebuilding the plate.
                </Form.Text>
              </Form>
            </Col>
            <Col xl={7} className="pe-xl-3 pb-3">
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2 pt-3 pe-2">
                <Button size="sm" variant="outline-secondary" onClick={copyKleLayout}>Copy layout</Button>
                <Button size="sm" variant="outline-secondary" onClick={pasteKleLayout}>Paste layout</Button>
                <Button size="sm" variant="outline-primary" onClick={loadSampleLayout}>Sample layout</Button>
                {clipStatus ? <span className="text-muted small">{clipStatus}</span> : null}
              </div>
              <Form onSubmit={e => e.preventDefault()}>
                <Form.Control
                  as="textarea"
                  type="text"
                  aria-label="kle-data"
                  style={{ fontFamily: 'monospace', height: '20vh', minHeight: "225px" }}
                  spellCheck="false"
                  placeholder="Paste KLE raw data or JSON here, or click Sample layout"
                  value={kleText}
                  onChange={e => handleKleTextChange(e.target.value)}
                />
              </Form>
              {(kleErrorMessage || !numericValidation.valid) && (
                <Alert variant="danger" className="text-start mt-2 mb-0 py-2 small">
                  {kleErrorMessage}
                  {kleErrorMessage && !numericValidation.valid ? <br /> : null}
                  {!numericValidation.valid ? numericValidation.errorMessage : null}
                </Alert>
              )}
            </Col>
          </Row>

        </Card.Body>
      </Card>

      {!isSupportedWorkflow && (
        <Alert variant="warning" className="text-start">
          This switch type is not part of the MX / Choc PG1350 stamp workflow yet.
          Plate, Shell, and Keys layers will generate without hotswap or helper stamps.
          If you want it added,{' '}
          <a href="https://github.com/Avaviel/yacb" target="_blank" rel="noopener noreferrer">clone the repository</a>
          {' '}and add stamps, or{' '}
          <a href="https://github.com/Avaviel/yacb/issues" target="_blank" rel="noopener noreferrer">raise an issue</a>.
        </Alert>
      )}

      <Card className="rounded shadow overflow-hidden mb-5">
        <Card.Body>
          <Row>
            <Col lg={4}>
              <h3>Cutouts</h3>
              <Form className="ms-3 me-3">
                <Form.Label>Switch Cutout Type</Form.Label>
                <Form.Select aria-label="switch-cutout-type"
                  value={switchCutoutType}
                  className="mb-4"
                  onChange={e => handleSwitchCutoutChange(e.target.value)}
                >
                  <option value="mx-basic">★ Cherry MX Basic</option>
                  <option value="choc-cpg1350">★ Kailh Choc CPG1350</option>
                  <option value="choc-cpg1232">Kailh Mini Choc CPG1232</option>
                  <option value="alps-skcm">Alps SKCM/L</option>
                  <option value="omron-b3g">Omron B3G/B3G-S</option>
                  <option value="alps-skcp">Alps SKCP</option>
                  <option value="hitek-725">Hi-Tek 725</option>
                  <option value="i-rocks">i-Rocks</option>
                  <option value="futaba-ma">Futaba MA</option>
                </Form.Select>
                <Form.Label>Stabilizer Cutout Type</Form.Label>
                <Form.Select aria-label="stabilizer-cutout-type"
                  value={stabilizerCutoutType}
                  className="mb-4"
                  onChange={e => setStabilizerCutoutType(e.target.value)}
                >
                  <option value="mx-basic">Cherry MX Basic</option>
                  <option value="mx-small">Cherry MX Tight Fit</option>
                  <option value="mx-spec">Cherry MX Spec</option>
                  <option value="alps-aek">Alps AEK</option>
                  <option value="alps-at101">Alps AT101</option>
                  <option value="none">None</option>

                </Form.Select>
                <Form.Label>Acoustic Cutout Type</Form.Label>
                <Form.Select aria-label="acoustic-cutout-type"
                  value={acousticCutoutType}
                  className="mb-4"
                  onChange={e => setAcousticCutoutType(e.target.value)}
                >
                  <option value="none">None</option>
                  <option value="mx-basic">Cherry MX Basic</option>
                  <option value="mx-extreme">Cherry MX Extreme</option>
                </Form.Select>
              </Form>
            </Col>

            <Col lg={4}>
              <h3>Filleting</h3>
              <p>Switch-hole corner radius, not the plate outline. 0.5 mm works; larger radii can cause fitment issues.</p>
              <Form className="ms-3 me-3">
                <Form.Label>Switch Cutout Fillet Radius</Form.Label>
                <Form.Control
                  type="number"
                  required
                  step=".001"
                  min="0"
                  max="100"
                  value={switchRadius}
                  id="switch-cutout-fillet-radius"
                  className="mb-4"
                  onChange={e => setSwitchRadius(e.target.value)}
                />
                <Form.Label>Stabilizer Cutout Fillet Radius</Form.Label>
                <Form.Control
                  type="number"
                  required
                  step=".001"
                  min="0"
                  max="100"
                  value={stabilizerRadius}
                  id="stabilizer-cutout-fillet-radius"
                  className="mb-4"
                  onChange={e => setStabilizerRadius(e.target.value)}
                />
                <Form.Label>Acoustic Cutout Fillet Radius</Form.Label>
                <Form.Control
                  type="number"
                  required
                  step=".001"
                  min="0"
                  max="100"
                  value={acousticRadius}
                  id="acoustic-cutout-fillet-radius"
                  className="mb-4"
                  onChange={e => setAcousticRadius(e.target.value)}
                />
              </Form>
            </Col>

            <Col lg={4}>
              <h3>Advanced</h3>
              <Form className="ms-3 me-3">
                {isChocWorkflow && (
                  <>
                    <Form.Label>Choc unit size</Form.Label>
                    <Form.Select
                      aria-label="choc-unit-size"
                      value={chocSpacingId}
                      className="mb-2"
                      onChange={e => handleChocSpacing(e.target.value)}
                    >
                      {chocSpacingPresets.map(preset => (
                        <option key={preset.id} value={preset.id}>{preset.label}</option>
                      ))}
                      <option value="custom">Custom</option>
                    </Form.Select>
                    <Form.Text className="text-muted d-block mb-4">
                      Standard Choc is 18×17 mm (not 19.05 MX). Custom clears the boxes so you can type your own.
                    </Form.Text>
                  </>
                )}
                <Form.Label>Unit Width</Form.Label>
                <Form.Control
                  type="number"
                  required
                  step=".001"
                  min="0"
                  max="100"
                  value={unitWidth}
                  id="unit-width"
                  className="mb-4"
                  placeholder={isChocWorkflow ? "Width mm" : undefined}
                  onChange={e => handleUnitSizeChange("width", e.target.value)}
                />
                <Form.Label>Unit Height</Form.Label>
                <Form.Control
                  type="number"
                  required
                  step=".001"
                  min="0"
                  max="100"
                  value={unitHeight}
                  id="unit-height"
                  className="mb-4"
                  placeholder={isChocWorkflow ? "Height mm" : undefined}
                  onChange={e => handleUnitSizeChange("height", e.target.value)}
                />
                <Form.Label>Kerf</Form.Label>
                <Form.Control
                  type="number"
                  required
                  step=".001"
                  min="0"
                  max="100"
                  value={kerf}
                  id="kerf"
                  className="mb-4"
                  onChange={e => setKerf(e.target.value)}
                />
              </Form>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Card className="p-0 rounded shadow bg-dark mb-5 overflow-hidden">
        <Card.Header className="d-flex flex-wrap align-items-start justify-content-between gap-2">
          <div>
            <h3 className="mt-2 text-white">{exportOutput?.label || 'Plate export'}</h3>
            <p className="text-white-50 mb-0 small">
              {exportOutput?.description || ''}
              {exportOutput?.layerSummary ? ` · ${exportOutput.layerSummary}` : ''}
              {exportOutput && !exportOutput.ready ? ' · paste KLE data to generate' : ''}
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2 mt-2">
            <div className="btn-group" role="group" aria-label="Preview mode">
              {[
                { id: "together", label: "Together" },
                { id: "split", label: "Split" },
                { id: "layers", label: "Layers" },
                { id: "each", label: "Each" },
              ].map(mode => (
                <Button
                  key={mode.id}
                  variant={previewMode === mode.id ? "light" : "outline-light"}
                  size="sm"
                  onClick={() => setPreviewMode(mode.id)}
                >
                  {mode.label}
                </Button>
              ))}
            </div>
            <div className="btn-group" role="group" aria-label="Preview layout">
              {[
                { id: "portrait", label: "Portrait" },
                { id: "landscape", label: "Landscape" },
              ].map(layout => (
                <Button
                  key={layout.id}
                  variant={previewLayout === layout.id ? "light" : "outline-light"}
                  size="sm"
                  onClick={() => setPreviewLayout(layout.id)}
                >
                  {layout.label}
                </Button>
              ))}
            </div>
          </div>
        </Card.Header>
        {previewMode === "together" ? (
          <Card.Body
            className={`bg-dark plate-preview py-2 px-3 preview-layout-${previewLayout}`}
            dangerouslySetInnerHTML={{ __html: exportOutput?.ready ? exportOutput.previewSvg : '' }}
          />
        ) : (
          <Card.Body className={`bg-dark py-2 px-3 preview-panes preview-layout-${previewLayout}`}>
            {(previewMode === "split"
              ? [
                  { title: "Top + Shell", svg: exportOutput?.previewTopShell },
                  ...(exportOutput?.previewLink ? [{ title: "Link", svg: exportOutput.previewLink }] : []),
                ]
              : previewMode === "layers"
              ? [
                  { title: "Top", svg: exportOutput?.previewTop },
                  ...(exportOutput?.previewLink ? [{ title: "Link", svg: exportOutput.previewLink }] : []),
                  { title: "Shell", svg: exportOutput?.previewShell },
                  { title: "Keys", svg: exportOutput?.previewKeys },
                  { title: "Keys-MASS", svg: exportOutput?.previewKeysMass },
                ]
              : (exportOutput?.previewEach || [])
            ).map(pane => (
              <div key={pane.title} className="preview-pane">
                <div className="text-white-50 small mb-1">{pane.title}</div>
                <div
                  className="plate-preview"
                  dangerouslySetInnerHTML={{ __html: exportOutput?.ready ? (pane.svg || '') : '' }}
                />
              </div>
            ))}
          </Card.Body>
        )}
        <Card.Footer>
          {exportOutput?.ready && exportOutput.decoratedModel ? (
            <>
              <Button
                variant="light"
                className="me-3"
                onClick={handleDownloadDxf}
              >
                Download DXF
              </Button>
              <Button
                variant="light"
                onClick={handleDownloadSvg}
              >
                Download SVG
              </Button>
            </>
          ) : (
            <>
              <Button variant="light" className="me-3" disabled>Download DXF</Button>
              <Button variant="light" disabled>Download SVG</Button>
            </>
          )}
        </Card.Footer>
      </Card>

      <Card className="rounded shadow overflow-hidden mb-5">
        <Card.Body>
          <Row>
            <Col lg={12}>
              <h3>Other plate parts</h3>
              <p className="mb-3">
                One multi-layer DXF/SVG with all drawings on separate layers.
              </p>
              <Form className="ms-3 me-3 text-start">
                <Row>
                  <Col md={6} className="mb-3">
                    <Form.Label>Switch type</Form.Label>
                    <Form.Select
                      aria-label="stamp-switch-type"
                      value={stampSwitchFamily}
                      onChange={e => handleStampFamilyChange(e.target.value)}
                    >
                      {switchFamilies.map(family => (
                        <option key={family.id} value={family.id} disabled={!!family.disabled}>
                          {family.label}{family.disabled ? ' (coming soon)' : ''}
                        </option>
                      ))}
                    </Form.Select>
                    <Form.Text className="text-muted">
                      Stamp layers only exist for ★ MX and ★ Choc PG1350; other types still generate a plate.
                    </Form.Text>
                  </Col>
                  <Col md={6} className="mb-3">
                    <Form.Label>Hotswap fit</Form.Label>
                    <Form.Select
                      aria-label="stamp-hotswap-fit"
                      value={stampFit}
                      onChange={e => setStampFit(e.target.value)}
                      disabled={!isSupportedWorkflow || !selectedFamily?.fits?.length}
                    >
                      {(selectedFamily?.fits || []).map(fit => (
                        <option key={fit.id} value={fit.id}>{fit.label}</option>
                      ))}
                    </Form.Select>
                  </Col>
                </Row>
                <Row>
                  <Col md={12} className="mb-3">
                    <Form.Check
                      type="checkbox"
                      id="include-dots"
                      className="mb-2"
                      checked={isSupportedWorkflow && includeDots && selectedFamily?.includeDots !== false}
                      disabled={!isSupportedWorkflow || selectedFamily?.includeDots === false}
                      onChange={e => setIncludeDots(e.target.checked)}
                      label={
                        <span>
                          <strong>Include Top-Dots</strong>{' '}
                          <span className="text-muted">
                            3.0 mm support bosses (1.8 mm tall) for a printed sandwich. Uncheck for a plain laser/CNC plate,
                            or to place bosses yourself.
                          </span>
                        </span>
                      }
                    />
                    <Form.Check
                      type="checkbox"
                      id="include-led"
                      className="mb-2"
                      checked={isSupportedWorkflow && !!includeLed}
                      disabled={!isSupportedWorkflow}
                      onChange={e => setIncludeLed(e.target.checked)}
                      label={
                        <span>
                          <strong>Include LED cutouts</strong>{' '}
                          <span className="text-muted">
                            Drawing 1.4 Top-LED: a 7 × 1.5 mm slot with 0.75 mm round ends,
                            centred 5.1 mm below each switch. Leave off unless you need through-plate LEDs.
                          </span>
                        </span>
                      }
                    />
                    <Form.Check
                      type="checkbox"
                      id="mirror-stamps"
                      className="mb-2"
                      checked={mirrorStamps}
                      disabled={!isSupportedWorkflow}
                      onChange={e => setMirrorStamps(e.target.checked)}
                      label={
                        <span>
                          <strong>Mirror stamps</strong>{' '}
                          <span className="text-muted">
                            Flips stamp geometry left-right (hotswap, hole cuts, back cut, dots, LED).
                          </span>
                        </span>
                      }
                    />
                    <Form.Check
                      type="checkbox"
                      id="include-title-blocks"
                      checked={includeTitleBlocks}
                      onChange={e => setIncludeTitleBlocks(e.target.checked)}
                      label={
                        <span>
                          <strong>Include title blocks</strong>{' '}
                          <span className="text-muted">
                            Adds stroked CAD title blocks to the export. Uncheck for clean geometry-only imports (SolidCraft, FreeCAD, slicers).
                          </span>
                        </span>
                      }
                    />
                  </Col>
                </Row>
                <div className="mt-3 mb-2">
                  <h5 style={{ textTransform: "none" }}>Drawings</h5>
                  <p className="text-muted small">
                    Each drawing below is a DXF layer. Part outline grows the silhouette from the zone
                    corners, not the switch holes. Its title block holds the cut/extrude amount and notes.
                  </p>
                  {(exportAssembly.layerGroups || []).map(group => (
                    <div key={group.group} className="mb-4">
                      <div className="fw-bold mb-2">{group.group}</div>
                      {group.layers.map(layer => (
                        <div key={layer.id} className="border rounded p-2 mb-2">
                          <div
                            className="mb-2"
                            style={{ color: "#212529", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontWeight: 600 }}
                          >
                            {layer.label}
                          </div>
                          {layer.outlineKind === "shell" ? (
                            <FieldBox title="Case outline">
                              <Row className="g-2 mb-2">
                                <Col md={4}>
                                  <Form.Label className="mb-1">Outline from plate (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "fromPlate", defaultShellFromPlate)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "fromPlate", e.target.value)}
                                    aria-label={`${layer.id}-from-plate`}
                                  />
                                </Col>
                                <Col md={4}>
                                  <Form.Label className="mb-1">Outline from self (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "fromSelf", defaultShellFromSelf)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "fromSelf", e.target.value)}
                                    aria-label={`${layer.id}-from-self`}
                                  />
                                </Col>
                                <Col md={4}>
                                  <Form.Label className="mb-1">Outline rounding (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "fillet", zoneDefaults.fillet)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "fillet", e.target.value)}
                                    aria-label={`${layer.id}-fillet`}
                                  />
                                </Col>
                              </Row>
                            </FieldBox>
                          ) : layer.outlineKind === "backcut" ? (
                            <FieldBox title="Back-cut pocket">
                              <Row className="g-2 mb-2">
                                <Col md={stampSwitchFamily === "choc" ? 12 : 4}>
                                  <Form.Label className="mb-1">Grow from switch + stabs (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "offset", backCutDefaultsForFamily(stampSwitchFamily).offset)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "offset", e.target.value)}
                                    aria-label={`${layer.id}-offset`}
                                  />
                                </Col>
                                {stampSwitchFamily !== "choc" && (
                                  <>
                                    <Col md={4}>
                                      <Form.Label className="mb-1">Bump out (mm)</Form.Label>
                                      <Form.Control
                                        type="number"
                                        step="any"
                                        value={outlineField(layer.id, "bump", backCutDefaultsForFamily(stampSwitchFamily).bump)}
                                        onChange={e => handleLayerOutlineChange(layer.id, "bump", e.target.value)}
                                        aria-label={`${layer.id}-bump`}
                                      />
                                    </Col>
                                    <Col md={4}>
                                      <Form.Label className="mb-1">Blend / notch (mm)</Form.Label>
                                      <Form.Control
                                        type="number"
                                        step="any"
                                        value={outlineField(layer.id, "notch", backCutDefaultsForFamily(stampSwitchFamily).notch)}
                                        onChange={e => handleLayerOutlineChange(layer.id, "notch", e.target.value)}
                                        aria-label={`${layer.id}-notch`}
                                      />
                                    </Col>
                                  </>
                                )}
                              </Row>
                              <Form.Text className="text-muted d-block mb-0">
                                Grows the back-cut pocket around the switch and stab housings, not the
                                plate silhouette. Relief tabs sit at the top and bottom of each switch.
                              </Form.Text>
                            </FieldBox>
                          ) : layer.outlineKind === "keys" ? (
                            <FieldBox title="Key rectangles">
                              <Row className="g-2 mb-2">
                                <Col md={6}>
                                  <Form.Label className="mb-1">Key-corner rounding (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "fillet", KEYS_DEFAULTS.fillet)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "fillet", e.target.value)}
                                    aria-label={`${layer.id}-fillet`}
                                  />
                                </Col>
                              </Row>
                              <Form.Text className="text-muted d-block mb-0">
                                Layout cell (1U = unit × unit), default 1 mm. Not the plate outline.
                                Drawing 3.2.
                              </Form.Text>
                            </FieldBox>
                          ) : layer.outlineKind === "keys-mass" ? (
                            <FieldBox title="Key-mass outline">
                              <Row className="g-2 mb-2">
                                <Col md={6}>
                                  <Form.Label className="mb-1">Grow key-mass (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "offset", KEYS_MASS_DEFAULTS.offset)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "offset", e.target.value)}
                                    aria-label={`${layer.id}-offset`}
                                  />
                                </Col>
                                <Col md={6}>
                                  <Form.Label className="mb-1">Mass rounding (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "round", KEYS_MASS_DEFAULTS.round)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "round", e.target.value)}
                                    aria-label={`${layer.id}-round`}
                                  />
                                </Col>
                              </Row>
                              <Form.Text className="text-muted d-block mb-0">
                                Union of touching keys, then grow and round, for case design. Drawing 3.3.
                              </Form.Text>
                            </FieldBox>
                          ) : layer.outlineKind === "plate" ? (
                            <FieldBox title="Part outline">
                              <Row className="g-2 mb-2">
                                <Col md={6}>
                                  <Form.Label className="mb-1">Outline offset (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "offset", zoneDefaults.offset)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "offset", e.target.value)}
                                    aria-label={`${layer.id}-offset`}
                                  />
                                </Col>
                                <Col md={6}>
                                  <Form.Label className="mb-1">Outline rounding (mm)</Form.Label>
                                  <Form.Control
                                    type="number"
                                    step="any"
                                    value={outlineField(layer.id, "fillet", zoneDefaults.fillet)}
                                    onChange={e => handleLayerOutlineChange(layer.id, "fillet", e.target.value)}
                                    aria-label={`${layer.id}-fillet`}
                                  />
                                </Col>
                              </Row>
                              <Form.Text className="text-muted d-block mb-0">
                                + grows out from the zone corners; 0 runs through the markers (looks inset).
                                Not the switch-hole fillet.
                              </Form.Text>
                            </FieldBox>
                          ) : null}
                          <FieldBox title="Title block">
                            <Row className="g-2 mb-2">
                              <Col md={6}>
                                <Form.Label className="mb-1">Cut or extrude</Form.Label>
                                <Form.Select
                                  value={outlineField(layer.id, "op", layerFeatureDefault(layer.id).op)}
                                  onChange={e => handleLayerOutlineChange(layer.id, "op", e.target.value)}
                                  aria-label={`${layer.id}-op`}
                                >
                                  <option value="cut">Cut</option>
                                  <option value="extrude">Extrude</option>
                                </Form.Select>
                              </Col>
                              <Col md={6}>
                                <Form.Label className="mb-1">Amount (mm)</Form.Label>
                                <Form.Control
                                  type="number"
                                  step="any"
                                  value={outlineField(layer.id, "opMm", layerFeatureDefault(layer.id).opMm)}
                                  onChange={e => handleLayerOutlineChange(layer.id, "opMm", e.target.value)}
                                  aria-label={`${layer.id}-op-mm`}
                                  placeholder="e.g. 1.5"
                                />
                              </Col>
                            </Row>
                            <Form.Label className="mb-1">Note</Form.Label>
                            <Form.Control
                              type="text"
                              value={layerNotes[layer.id] || ""}
                              placeholder="prints on this drawing's title block"
                              onChange={e => handleLayerNoteChange(layer.id, e.target.value)}
                              aria-label={`layer-note-${layer.id}`}
                            />
                          </FieldBox>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <p className="text-muted small mb-0">
                  Layers: {exportSummary || '—'}
                  {' '}· one file like{' '}
                  <code>{sanitizeFilenamePart(keyboardTitle || 'Keyboard')}.abc123.dxf</code>
                </p>
              </Form>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Card className="rounded shadow overflow-hidden mb-4">
        <Tab.Container id="help-tabs" defaultActiveKey="data">
          <Row>
            <Col lg={4} as={Card.Header}>
              <Nav variant="pills" className="flex-column">
                <Nav.Item className="me-0">
                  <Nav.Link eventKey="data">Custom flags</Nav.Link>
                </Nav.Item>
                <Nav.Item className="me-0">
                  <Nav.Link eventKey="switch-cutout">Switch Cutout Types</Nav.Link>
                </Nav.Item>
                <Nav.Item className="me-0">
                  <Nav.Link eventKey="other-cutout">Other Cutout Types</Nav.Link>
                </Nav.Item>
                <Nav.Item className="me-0">
                  <Nav.Link eventKey="advanced">Advanced</Nav.Link>
                </Nav.Item>
                <Nav.Item className="me-0">
                  <Nav.Link eventKey="companion">Layout editor</Nav.Link>
                </Nav.Item>
                <Nav.Item className="me-0">
                  <Nav.Link eventKey="about">About</Nav.Link>
                </Nav.Item>
              </Nav>
            </Col>
            <Col lg={8} as={Card.Body} className="p-4">
              <Tab.Content>
                <Tab.Pane eventKey="data" style={{ textAlign: "left" }}>
                  <DataHelpPane />
                </Tab.Pane>
                <Tab.Pane eventKey="switch-cutout" style={{ textAlign: "left" }}>
                  <SwitchCutoutPane />
                </Tab.Pane>
                <Tab.Pane eventKey="other-cutout" style={{ textAlign: "left" }}>
                  <OtherCutoutPane />
                </Tab.Pane>
                <Tab.Pane eventKey="advanced" style={{ textAlign: "left" }}>
                  <AdvancedPane />
                </Tab.Pane>
                <Tab.Pane eventKey="companion" style={{ textAlign: "left" }}>
                  <CompanionPane />
                </Tab.Pane>
                <Tab.Pane eventKey="about" style={{ textAlign: "left" }}>
                  <AboutPane />
                </Tab.Pane>
              </Tab.Content>
            </Col>
          </Row>
        </Tab.Container>
      </Card>

      <footer className="app-footer">
        <div>
          YACB is free software under{' '}
          <a href="https://github.com/Avaviel/yacb/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">AGPL-3.0</a>
          {' · '}
          <a href="https://github.com/Avaviel/yacb" target="_blank" rel="noopener noreferrer">Corresponding Source</a>
          {' · '}
          <a href="https://avaviel.com/kle-cad" target="_blank" rel="noopener noreferrer">KLE-CAD</a>
          {' · '}
          Based on{' '}
          <a href="https://github.com/ai03-2725/yet-another-keyboard-builder" target="_blank" rel="noopener noreferrer">ai03&apos;s YAKB</a>
        </div>
      </footer>

    </Container>
  );
}

export default App;
