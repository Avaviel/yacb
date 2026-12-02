import Decimal from "decimal.js"
import makerjs from "makerjs"
import { parseKle } from "./KLEParser"
import { buildPlate } from "./PlateBuilder"
import { getExportAssembly } from "./otherPartsConfig"
import {
  buildExportAssembly,
  decorateAndExport,
  exportDownloadDxf,
  exportDownloadSvg,
} from "./OtherPartsBuilder"

const TWO_ZONE_KLE = `{
  name: "Split Test",
  _zones: {
    1: { offset: 16, fillet: 0, shape: "convex" },
    2: { offset: 4, fillet: 0, shape: "convex" }
  }
},
[{d:true,w:0.5,h:0.5,_z:1,_zi:0},"Z1.0",{x:1.5,d:true,w:0.5,h:0.5,_z:1,_zi:1},"Z1.1",{x:5,d:true,w:0.5,h:0.5,_z:2,_zi:0},"Z2.0",{x:1.5,d:true,w:0.5,h:0.5,_z:2,_zi:1},"Z2.1"],
[{y:-0.5},"A","B",{x:5},"C","D"],
[{y:0.5,d:true,w:0.5,h:0.5,_z:1,_zi:3},"Z1.3",{x:1.5,d:true,w:0.5,h:0.5,_z:1,_zi:2},"Z1.2",{x:5,d:true,w:0.5,h:0.5,_z:2,_zi:3},"Z2.3",{x:1.5,d:true,w:0.5,h:0.5,_z:2,_zi:2},"Z2.2"]`

function baseOpts(parsed, over = {}) {
  return {
    switchCutoutType: "mx-basic",
    stabilizerCutoutType: "mx-basic",
    acousticCutoutType: "none",
    switchFilletRadius: new Decimal(0.5),
    stabilizerFilletRadius: new Decimal(0.5),
    acousticFilletRadius: new Decimal(0.5),
    unitWidth: new Decimal(19.05),
    unitHeight: new Decimal(19.05),
    kerf: new Decimal(0),
    outlines: parsed.outlines,
    layerOutlines: {},
    stampFamilyId: "mx",
    skipEmbeddedOutlines: true,
    skipTitleBlock: true,
    ...over,
  }
}

test("per-zone _zones offsets are preserved on Zone 2+ in TopSwitchPlate and Shell", () => {
  const parsed = parseKle(TWO_ZONE_KLE)
  const opts = baseOpts(parsed)
  const assembly = getExportAssembly("mx", "betterfit", { includeDots: true, includeLed: false })
  const plate = buildPlate(parsed.keys, opts)
  const model = buildExportAssembly(assembly, parsed.keys, opts, plate)

  const z1Plate = makerjs.measure.modelExtents(model.models.TopSwitchPlate.models.LayerOutline.models.OutlineZone1)
  const z2Plate = makerjs.measure.modelExtents(model.models.TopSwitchPlate.models.LayerOutline.models.OutlineZone2)
  // Same 2U base width, but Zone 1 has offset 16 (+32 mm) and Zone 2 has offset 4 (+8 mm) -> diff = 24 mm!
  expect(z1Plate.width - z2Plate.width).toBeCloseTo(24, 3)

  const z1Shell = makerjs.measure.modelExtents(model.models.Shell.models.Inner.models.OutlineZone1)
  const z2Shell = makerjs.measure.modelExtents(model.models.Shell.models.Inner.models.OutlineZone2)
  expect(z1Shell.width - z2Shell.width).toBeCloseTo(24, 3)
  expect(z1Shell.width - z1Plate.width).toBeCloseTo(1, 3) // defaultShellFromPlate = 0.5 per side
})

test("empty Shell fromPlate string falls back to 0.5 while explicit 0 stays 0", () => {
  const parsed = parseKle(TWO_ZONE_KLE)
  const assembly = getExportAssembly("mx", "betterfit", { includeDots: false })

  const optsBlank = baseOpts(parsed, { layerOutlines: { Shell: { fromPlate: "", fromSelf: "" } } })
  const mBlank = buildExportAssembly(assembly, parsed.keys, optsBlank, buildPlate(parsed.keys, optsBlank))
  const pBlank = makerjs.measure.modelExtents(mBlank.models.TopSwitchPlate.models.LayerOutline.models.OutlineZone1)
  const sBlank = makerjs.measure.modelExtents(mBlank.models.Shell.models.Inner.models.OutlineZone1)
  expect(sBlank.width - pBlank.width).toBeCloseTo(1, 3)

  const optsZero = baseOpts(parsed, { layerOutlines: { Shell: { fromPlate: "0", fromSelf: "2" } } })
  const mZero = buildExportAssembly(assembly, parsed.keys, optsZero, buildPlate(parsed.keys, optsZero))
  const pZero = makerjs.measure.modelExtents(mZero.models.TopSwitchPlate.models.LayerOutline.models.OutlineZone1)
  const sZero = makerjs.measure.modelExtents(mZero.models.Shell.models.Inner.models.OutlineZone1)
  expect(sZero.width - pZero.width).toBeCloseTo(0, 3)
})

test("decorateAndExport supports skipTitleBlock and lazy DXF/SVG download generation", () => {
  const parsed = parseKle('[["A","B"]]')
  const opts = baseOpts(parsed)
  const assembly = getExportAssembly("mx", "betterfit", { includeDots: true })
  const model = buildExportAssembly(assembly, parsed.keys, opts, buildPlate(parsed.keys, opts))

  const withoutTB = decorateAndExport(model, { keyboardTitle: "Test", skipTitleBlock: true })
  expect(withoutTB.ready).toBe(true)
  expect(withoutTB.dxf).toBeUndefined()
  expect(withoutTB.svg).toBeUndefined()
  expect(withoutTB.decoratedModel.models.TitleBlock).toBeUndefined()

  const dxf = exportDownloadDxf(withoutTB.decoratedModel)
  const svg = exportDownloadSvg(withoutTB.decoratedModel)
  expect(dxf).toContain("Top-SWITCH_PLATE")
  expect(dxf).not.toContain("TITLE_BLOCK")
  expect(svg).toContain("<svg")

  const withTB = decorateAndExport(model, { keyboardTitle: "Test", skipTitleBlock: false })
  expect(withTB.decoratedModel.models.TitleBlock).toBeTruthy()
  const dxfWithTB = exportDownloadDxf(withTB.decoratedModel)
  expect(dxfWithTB).toContain("TITLE_BLOCK")
})

test("plateOnly assembly omits hotswap, dots, and back-cut layers", () => {
  const parsed = parseKle('[["A","B"]]')
  const opts = baseOpts(parsed, { switchCutoutType: "alps-skcm" })
  const assembly = getExportAssembly("mx", "betterfit", { plateOnly: true })
  const model = buildExportAssembly(assembly, parsed.keys, opts, buildPlate(parsed.keys, opts))
  expect(model.models.TopSwitchPlate).toBeTruthy()
  expect(model.models.Keys).toBeTruthy()
  expect(model.models.TopBackCut).toBeUndefined()
  expect(model.models.TopDots).toBeUndefined()
  expect(model.models.LinkHoleCuts).toBeUndefined()
  expect(model.models.LinkHotswap).toBeUndefined()
})
