import { parseKle, quoteNumericKeys, readKleLayerState, writeKleLayerState } from "./KLEParser"

const compactDeskHead = `{name:"CAD desk (split islands)",_zones:{1:{offset:16,fillet:6,shape:"convex"},2:{offset:16,fillet:6,shape:"convex"}}},
[{y:0.25,x:1,w:2},"Napping"]`

test("compact raw data with bare numeric _zones keys still parses", () => {
  const parsed = parseKle(compactDeskHead)
  expect(parsed).toBeTruthy()
  expect(parsed.name).toBe("CAD desk (split islands)")
  expect(parsed.zoneSettings[1].offset).toBe(16)
  expect(parsed.zoneSettings[2].fillet).toBe(6)
  expect(parsed.keys.length).toBeGreaterThan(0)
})

test("yakb plate settings write back and survive a second key row", () => {
  const written = writeKleLayerState(compactDeskHead, {
    notes: {},
    outlines: {},
    name: "CAD desk (split islands)",
    yakb: {
      switchCutoutType: "choc-cpg1350",
      stabilizerCutoutType: "mx-spec",
      unitWidth: 18,
      unitHeight: 17,
      chocSpacingId: "18x17",
      stampSwitchFamily: "choc",
      stampFit: "standard",
      includeDots: false,
      includeLed: true,
    },
  })
  expect(written).toContain("_yakb")
  expect(written).toContain("choc-cpg1350")
  expect(written).toContain("includeDots")
  expect(written).toContain("includeLed")
  expect(written).toContain("Napping")
  const state = readKleLayerState(written)
  expect(state.yakb.switchCutoutType).toBe("choc-cpg1350")
  expect(state.yakb.unitWidth).toBe(18)
  expect(state.yakb.chocSpacingId).toBe("18x17")
  expect(state.yakb.includeDots).toBe(false)
  expect(state.yakb.includeLed).toBe(true)
  const withExtraKey = written.replace('"Napping"', '"Napping"],\n  [{w:1},"Esc"')
  const again = writeKleLayerState(withExtraKey, {
    notes: {},
    outlines: {},
    name: "CAD desk (split islands)",
    yakb: state.yakb,
  })
  expect(again).toContain("Esc")
  expect(readKleLayerState(again).yakb.switchCutoutType).toBe("choc-cpg1350")
})

test("title block writes back into KLE meta and reads out again", () => {
  const written = writeKleLayerState(compactDeskHead, {
    notes: {},
    outlines: {
      "Top-SWITCH_PLATE": { op: "extrude", opMm: "2", offset: "1" },
    },
    name: "CAD desk (split islands)",
    titleBlock: { date: "2026-08-16", designer: "Avaviel", jobNo: "J-1", notes: "cut 2mm" },
  })
  expect(written).toContain("_titleBlock")
  expect(written).toContain("extrude")
  const state = readKleLayerState(written)
  expect(state.titleBlock.designer).toBe("Avaviel")
  expect(state.titleBlock.jobNo).toBe("J-1")
  expect(state.name).toBe("CAD desk (split islands)")
  expect(state.outlines["Top-SWITCH_PLATE"].op).toBe("extrude")
  expect(state.outlines["Top-SWITCH_PLATE"].opMm).toBe("2")
})

test("quoteNumericKeys ignores numeric-colon patterns inside quoted strings", () => {
  const raw = `{name:"Test {1: a}, 2: b",_zones:{1:{offset:16,fillet:6},2:{offset:8}}},["Ratio, 2:1","{1:x}",'alt, 3:4']`
  const quoted = quoteNumericKeys(raw)
  expect(quoted).toContain('"Test {1: a}, 2: b"')
  expect(quoted).toContain('"Ratio, 2:1"')
  expect(quoted).toContain('"{1:x}"')
  expect(quoted).toContain("'alt, 3:4'")
  const parsed = parseKle(raw)
  expect(parsed).toBeTruthy()
  expect(parsed.name).toBe("Test {1: a}, 2: b")
  expect(parsed.keys).toHaveLength(3)
  expect(parsed.zoneSettings[1].offset).toBe(16)
  expect(parsed.zoneSettings[2].offset).toBe(8)
})

test("missing _zones offset and fillet remain undefined so defaults resolve to 16 / 6", () => {
  const raw = `{_zones:{1:{shape:"convex"},2:{offset:0,fillet:0}}},[{d:true,_z:1,_zi:0},"Z1.0",{d:true,_z:1,_zi:1},"Z1.1",{d:true,_z:2,_zi:0},"Z2.0",{d:true,_z:2,_zi:1},"Z2.1"]`
  const parsed = parseKle(raw)
  expect(parsed.outlines).toHaveLength(2)
  expect(parsed.outlines[0].offset).toBeUndefined()
  expect(parsed.outlines[0].fillet).toBeUndefined()
  expect(parsed.outlines[1].offset).toBe(0)
  expect(parsed.outlines[1].fillet).toBe(0)
})

test("corner with _z set and no _zi falls back to label index", () => {
  const raw = `[[{d:true,_z:1},"Z1.2",{d:true,_z:1},"Z1.0",{d:true,_z:1},"Z1.1"]]`
  const parsed = parseKle(raw)
  expect(parsed.outlines[0].vertices.map(v => v.index)).toEqual([0, 1, 2])
})
