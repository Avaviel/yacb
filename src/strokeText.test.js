import makerjs from "makerjs"
import { glyphOpeners, strokeTextModel, LETTER_SLIT_MM, slitToBox, measureStrokeWidth } from "./strokeText"

test("O and 0 get a bottom opener, R gets a top opener", () => {
  const o = glyphOpeners("O")
  const zero = glyphOpeners("0")
  const r = glyphOpeners("R")
  expect(o).toHaveLength(1)
  expect(zero).toHaveLength(1)
  expect(r).toHaveLength(1)
  expect(o[0].y).toBeLessThan(0.2)
  expect(r[0].y).toBeGreaterThan(0.9)
  const scale = 3 / 1.4
  const box = slitToBox(o[0], scale)
  expect(box.h * scale).toBeCloseTo(LETTER_SLIT_MM, 5)
  expect(LETTER_SLIT_MM).toBeCloseTo(0.01)
})

test("title-block text openers leave no closed chain on O 0 R B 8", () => {
  const model = strokeTextModel("O0RB8", 3, { breakProfiles: true })
  expect(Object.keys(model.paths).length).toBeGreaterThan(20)
  const chains = makerjs.model.findChains(model, { pointMatchingDistance: 0.004 }) || []
  const closed = chains.filter(chain => chain.endless)
  expect(closed).toHaveLength(0)
})

test("plain stroke text still draws a closed O (notes, not title block)", () => {
  const model = strokeTextModel("O", 3)
  const chains = makerjs.model.findChains(model, { pointMatchingDistance: 0.05 }) || []
  expect(chains.some(chain => chain.endless)).toBe(true)
})

test("apostrophe and curly quotes are not drawn as X", () => {
  const tick = strokeTextModel("Here's", 3)
  const curly = strokeTextModel("Here\u2019s", 3)
  const unknown = strokeTextModel("\u2603", 3)
  expect(Object.keys(tick.paths).length).toBe(Object.keys(curly.paths).length)
  expect(Object.keys(tick.paths).length).toBeGreaterThan(Object.keys(unknown.paths).length)
})

test("lowercase letters stay smaller than capitals", () => {
  const upper = measureStrokeWidth("HERE", 3)
  const lower = measureStrokeWidth("here", 3)
  expect(lower).toBeLessThan(upper)
})

test("semicolon gets an opener and unknown glyph fallback leaves no closed chains", () => {
  expect(glyphOpeners(";")).toHaveLength(1)
  const semi = strokeTextModel(";", 3, { breakProfiles: true })
  const semiChains = makerjs.model.findChains(semi, { pointMatchingDistance: 0.004 }) || []
  expect(semiChains.filter(c => c.endless)).toHaveLength(0)

  const unknown = strokeTextModel("\u2603", 3, { breakProfiles: true })
  const unkChains = makerjs.model.findChains(unknown, { pointMatchingDistance: 0.004 }) || []
  expect(unkChains.filter(c => c.endless)).toHaveLength(0)
})
