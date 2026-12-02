import Decimal from "decimal.js";
import json5 from "json5";
import { Key } from './Key'

// KLE raw data emits _zones:{1:{...}} — JSON5 cannot use bare numeric keys.
// Scan outside string literals so legends/notes containing ", 2:" or "{1:" stay intact.
export function quoteNumericKeys(text) {
    const src = String(text || "")
    const len = src.length
    let out = ""
    let i = 0
    while (i < len) {
        const ch = src[i]
        // String literal (single or double quoted)
        if (ch === '"' || ch === "'") {
            const quote = ch
            out += ch
            i += 1
            while (i < len) {
                const c = src[i]
                out += c
                i += 1
                if (c === "\\" && i < len) {
                    out += src[i]
                    i += 1
                } else if (c === quote) {
                    break
                }
            }
            continue
        }
        // Single-line comment
        if (ch === "/" && src[i + 1] === "/") {
            while (i < len && src[i] !== "\n") {
                out += src[i]
                i += 1
            }
            continue
        }
        // Block comment
        if (ch === "/" && src[i + 1] === "*") {
            out += "/*"
            i += 2
            while (i < len) {
                if (src[i] === "*" && src[i + 1] === "/") {
                    out += "*/"
                    i += 2
                    break
                }
                out += src[i]
                i += 1
            }
            continue
        }
        out += ch
        i += 1
        if (ch === "{" || ch === ",") {
            let j = i
            while (j < len && /\s/.test(src[j])) j += 1
            const numStart = j
            while (j < len && src[j] >= "0" && src[j] <= "9") j += 1
            const numEnd = j
            while (j < len && /\s/.test(src[j])) j += 1
            if (numEnd > numStart && j < len && src[j] === ":") {
                out += src.slice(i, numStart) + '"' + src.slice(numStart, numEnd) + '"' + src.slice(numEnd, j + 1)
                i = j + 1
            }
        }
    }
    return out
}

function parseKleJson(kleText) {
    const src = quoteNumericKeys(kleText)
    try {
        return { data: json5.parse(src), stripped: false }
    } catch (error) {
        return { data: json5.parse("[" + src + "]"), stripped: true }
    }
}

export function parseKle(kleText) {
    // Convert KLE text data to computable object
    // KLE has two data formats:
    // - Directly json5-parseable (data from downloaded JSON files)
    // - Parseable with outer brackets added (data from the "raw data" tab)
    // The two are tried in succession, and if neither work the system gives up

    let kleData = null

    try {
        kleData = parseKleJson(kleText).data
        if (!Array.isArray(kleData)) {
            kleData = [kleData]
        }
    } catch (error) {
        return null
    }


    // Parse the KLE data

    // KLE tags study
    // At the beginning of each array, the X cursor defaults to 0, and the Y cursor increments 1
    // Usually keys are defined by a string element in each array
    // - After each key is processed, the X cursor is incremented by 1
    // - After each row is processed, the Y cursor is incremented by 1

    // If there is a non-string bracketed element, it usually decorates the single next key
    // - w sets the width for the next key, and adjusts the cursor X increment accordingly 
    //   (i.e. a width-2 key makes the following key in the row appear further to the right)
    // - h sets the height for the next key, but does not necessarily increment the X or Y cursor in any unusual manner
    // - d: true sets the key to decal, aka sth that should be ignored by the plategen
    // - w2 and h2 define irregular-shaped keys such as ISO enter and stepped caps

    // *One major exception is x and y*, which offset the current cursor position.
    // - For example, a x:1 would add 1 to the x cursor. 
    //   Combined with the post-key-process increment, this would increment the X cursor by 2 rather than the usual 1, leaving a 1U gap between the previous key and next key.
    // - Similar applies to y.

    // *The other exception is rotated keys,* which persists for all future keys until reset (r, rx, ry).
    // - rx and ry default to 0 (rotation anchors)
    // - In addition, when rx and/or ry are given, they overwrite the current cursor positions 
    // - For example, if a decorator had rx:7 and x:2, the cursor would be set to 7, then 2 would be added as an offset
    // - All future rows will also continue with this rx as the offset in addition to the X and Y cursor (i.e. with rx:7, the next row will begin at 7 offset)

    // Therefore to calculate the global coordinate of a key, would need to do the following:
    // 1. Translate the cursor by rx and ry
    // 2. Rotate the cursor by r
    // 3. Translate the cursor by the total x and y saved to the Key object
    // 4. If wanting the center coords of the key, translate the cursor by half the width and height
    // 5. Multiply by unit size

    // Then after writing all the above, found that rotation handling is incorrect
    // I have very strong opinions about KLE syntax that I won't bother going into here, but whatever
    // Nobody should be using KLE to make exact rotated plates anyways

    // Solved by brute force by staring down the KLE source and trial and error
    // Still don't know how it works, so if you're wanting an in-depth explanation of kle rotation syntax look elsewhere

    // Tracker vars
    let keys = [];
    let currX = new Decimal(0);
    let currY = new Decimal(0);
    let currAngle = new Decimal(0);
    let currRotX = new Decimal(0);
    let currRotY = new Decimal(0);
    let clusterX = new Decimal(0);
    let clusterY = new Decimal(0);

    let decal = false;
    let width = new Decimal(1);
    let height = new Decimal(1);
    let width2 = null;
    let height2 = null;
    let x2 = null;
    let y2 = null;

    // Custom flags for this plategen
    // _rs: Rotate stabilizers independently of the key (useful for bottom row stabs)
    // _rc: Rotate switch cutouts independently of the key
    // _ss: Shift stabilizers (Mainly for 6U off-center). false = Unshifted (default), true = Shifted
    // _so: Skip automatic orientation fix 
    //      By default, the plategen will auto-rotate vertically tall switches so that they are treated as wide keys rotated 90deg
    //      Setting _so: true will skip this fix
    let stabilizerAngle = new Decimal(0)
    let independentSwitchAngle = new Decimal(0)
    let shift6UStabilizers = false
    let skipOrientationFix = false
    // CAD outline corners from KLE: _z / _zi, or a legend like Z1.0
    let cadZone = 0
    let cadIndex = 0
    let hasCadIndex = false
    const outlineVerts = []
    let zoneSettings = {}
    let layerNotes = {}
    let layerOutlines = {}
    let keyboardName = ""

    // The parsing bracket will be surrounded by a try-catch to expect malformed data

    try {

        // Begin parse
        for (const row of kleData) {

            // First object (not an array) is KLE keyboard metadata
            if (!Array.isArray(row)) {
                if (row && typeof row === "object") {
                    if (row._zones) {
                        zoneSettings = row._zones
                    }
                    if (row._layerNotes && typeof row._layerNotes === "object") {
                        layerNotes = row._layerNotes
                    }
                    if (row._layerOutlines && typeof row._layerOutlines === "object") {
                        layerOutlines = row._layerOutlines
                    }
                    if (typeof row.name === "string" && row.name.trim()) {
                        keyboardName = row.name.trim()
                    }
                }
                continue
            }

            for (const element of row) {

                // Case 1: Element is a string and therefore is a key
                if (typeof element === 'string') {
                    const labelMatch = String(element).trim().match(/^Z(\d+)\.(\d+)$/i)
                    const zoneFromLabel = labelMatch ? parseInt(labelMatch[1], 10) : 0
                    const indexFromLabel = labelMatch ? parseInt(labelMatch[2], 10) : 0
                    const zone = cadZone || zoneFromLabel
                    let index
                    if (hasCadIndex) {
                        index = cadIndex
                    } else if (labelMatch) {
                        index = indexFromLabel
                    } else {
                        index = outlineVerts.filter(v => v.zone === zone).length
                    }

                    if (zone > 0) {
                        const corner = new Key(currX, currY, width, height, width2, height2, currAngle, currRotX, currRotY, independentSwitchAngle, stabilizerAngle, shift6UStabilizers, skipOrientationFix)
                        outlineVerts.push({
                            zone,
                            index,
                            x: corner.x,
                            y: corner.y,
                            width: corner.width,
                            height: corner.height,
                            angle: corner.angle,
                            rotx: corner.rotx,
                            roty: corner.roty,
                            centerX: corner.centerX,
                            centerY: corner.centerY,
                        })
                    } else if (!decal) {
                        let newKey = new Key(currX, currY, width, height, width2, height2, currAngle, currRotX, currRotY, independentSwitchAngle, stabilizerAngle, shift6UStabilizers, skipOrientationFix)
                        newKey.x2 = x2
                        newKey.y2 = y2
                        keys.push(newKey)
                    }
                    decal = false
                    // Then conveniently use the current width value to increment the X cursor
                    currX = currX.plus(width)
                    // Finally reset the transients for the next key
                    width = new Decimal(1)
                    height = new Decimal(1)
                    width2 = null
                    height2 = null
                    x2 = null
                    y2 = null
                    independentSwitchAngle = new Decimal(0)
                    stabilizerAngle = new Decimal(0)
                    shift6UStabilizers = false
                    skipOrientationFix = false
                    cadZone = 0
                    cadIndex = 0
                    hasCadIndex = false
                    
                }

                // Case 2: Element is not a string and is therefore (should be) a decorator
                else if (element === Object(element)) {

                    // Check for fields

                    // Rotations
                    if (element.hasOwnProperty('r')) {
                        // Decimal.set({precision: 1000000, defaults: true})
                        currAngle = new Decimal(element.r)
                        // Decimal.set({defaults: true})
                    }
                    if (element.hasOwnProperty('rx')) {
                        currRotX = new Decimal(element.rx)
                        clusterX = new Decimal(element.rx)
                        currX = clusterX
                        currY = clusterY
                    }
                    if (element.hasOwnProperty('ry')) {
                        currRotY = new Decimal(element.ry)
                        clusterY = new Decimal(element.ry)
                        currX = clusterX
                        currY = clusterY
                    }

                    // Transients
                    if (element.hasOwnProperty('d')) {
                        decal = element.d
                    }
                    if (element.hasOwnProperty('w')) {
                        width = new Decimal(element.w)
                    }
                    if (element.hasOwnProperty('h')) {
                        height = new Decimal(element.h)
                    }
                    if (element.hasOwnProperty('w2')) {
                        width2 = new Decimal(element.w2)
                    }
                    if (element.hasOwnProperty('h2')) {
                        height2 = new Decimal(element.h2)
                    }
                    if (element.hasOwnProperty('x2')) {
                        x2 = new Decimal(element.x2)
                    }
                    if (element.hasOwnProperty('y2')) {
                        y2 = new Decimal(element.y2)
                    }
                    if (element.hasOwnProperty('_rs')) {
                        stabilizerAngle = new Decimal(element._rs)
                    }
                    if (element.hasOwnProperty('_rc')) {
                        independentSwitchAngle = new Decimal(element._rc)
                    }
                    if (element.hasOwnProperty('_ss')) {
                        shift6UStabilizers = element._ss
                    }
                    if (element.hasOwnProperty('_so')) {
                        skipOrientationFix = element._so
                    }
                    if (element.hasOwnProperty('_z')) {
                        cadZone = Number(element._z) || 0
                    }
                    if (element.hasOwnProperty('_zi')) {
                        cadIndex = Number(element._zi) || 0
                        hasCadIndex = true
                    }

                    // Cursor offsets
                    if (element.hasOwnProperty('x')) {
                        currX = currX.plus(element.x)
                    }
                    if (element.hasOwnProperty('y')) {
                        currY = currY.plus(element.y)
                    }

                }

                // Otherwise... malformed input (i.e. some random integer literal)
                else {

                    console.error("Invalid element found")
                    return null

                }

            }

            // All elements of a row are completed
            // Reset X cursor to default
            // Note: This was rotX rather than 0
            currX = currRotX
            // Increment Y cursor to prepare for next row
            currY = currY.plus(1)

        }

        // All rows were processed successfully

    } catch (error) {

        console.error(error)
        return null

    }

    // Group outline vertices by zone, then by order index
    const byZone = {}
    for (const vert of outlineVerts) {
        if (!byZone[vert.zone]) {
            byZone[vert.zone] = []
        }
        byZone[vert.zone].push(vert)
    }
    const outlines = Object.keys(byZone)
        .map(z => Number(z))
        .sort((a, b) => a - b)
        .map(zone => {
            const settings = (zoneSettings && (zoneSettings[zone] || zoneSettings[String(zone)])) || {}
            const rawFillet = settings.fillet
            const rawOffset = settings.offset
            return {
                zone,
                fillet: rawFillet != null && rawFillet !== "" && Number.isFinite(Number(rawFillet))
                    ? Number(rawFillet)
                    : undefined,
                offset: rawOffset != null && rawOffset !== "" && Number.isFinite(Number(rawOffset))
                    ? Number(rawOffset)
                    : undefined,
                shape: settings.shape === "path" ? "path" : "convex",
                vertices: byZone[zone].slice().sort((a, b) => a.index - b.index),
            }
        })

    // Parsing complete
    return { keys, outlines, zoneSettings, layerNotes, layerOutlines, name: keyboardName }

}

function tryParseKleArray(kleText) {
    if (!kleText || !String(kleText).trim()) {
        return null
    }
    try {
        const parsed = parseKleJson(kleText)
        if (Array.isArray(parsed.data)) {
            return parsed
        }
    } catch (error) {
        return null
    }
    return null
}

export const YAKB_SETTINGS_VERSION = 1

const YAKB_STRING_KEYS = [
    "switchCutoutType",
    "stabilizerCutoutType",
    "acousticCutoutType",
    "stampSwitchFamily",
    "stampFit",
    "chocSpacingId",
]
const YAKB_NUMBER_KEYS = [
    "switchRadius",
    "stabilizerRadius",
    "acousticRadius",
    "unitWidth",
    "unitHeight",
    "kerf",
]

export function normalizeYakbSettings(raw) {
    if (!raw || typeof raw !== "object") {
        return null
    }
    const out = { v: YAKB_SETTINGS_VERSION }
    for (const key of YAKB_STRING_KEYS) {
        if (raw[key] != null && String(raw[key]).trim() !== "") {
            out[key] = String(raw[key])
        }
    }
    for (const key of YAKB_NUMBER_KEYS) {
        if (raw[key] != null && raw[key] !== "" && Number.isFinite(Number(raw[key]))) {
            out[key] = Number(raw[key])
        }
    }
    if (raw.mirrorStamps != null) {
        out.mirrorStamps = !!raw.mirrorStamps
    }
    if (raw.includeDots != null) {
        out.includeDots = !!raw.includeDots
    }
    if (raw.includeLed != null) {
        out.includeLed = !!raw.includeLed
    }
    if (raw.includeTitleBlocks != null) {
        out.includeTitleBlocks = !!raw.includeTitleBlocks
    }
    return out
}

function kleMeta(parsed) {
    return parsed.data.find(row => row && typeof row === "object" && !Array.isArray(row)) || null
}

export function readKleLayerState(kleText) {
    const parsed = tryParseKleArray(kleText)
    if (!parsed) {
        return null
    }
    const meta = kleMeta(parsed) || {}
    const notes = {}
    if (meta._layerNotes && typeof meta._layerNotes === "object") {
        for (const [key, value] of Object.entries(meta._layerNotes)) {
            if (value != null && String(value).trim()) {
                notes[key] = String(value)
            }
        }
    }
    const outlines = {}
    if (meta._layerOutlines && typeof meta._layerOutlines === "object") {
        for (const [key, value] of Object.entries(meta._layerOutlines)) {
            if (value && typeof value === "object") {
                outlines[key] = { ...value }
            }
        }
    }
    if (notes["Link-BACK_CUT"] && !notes["Top-BACK_CUT"]) {
        notes["Top-BACK_CUT"] = notes["Link-BACK_CUT"]
        delete notes["Link-BACK_CUT"]
    }
    if (outlines["Link-BACK_CUT"] && !outlines["Top-BACK_CUT"]) {
        outlines["Top-BACK_CUT"] = outlines["Link-BACK_CUT"]
        delete outlines["Link-BACK_CUT"]
    }
    const name = typeof meta.name === "string" ? meta.name.trim() : ""
    let titleBlock = null
    if (meta._titleBlock && typeof meta._titleBlock === "object") {
        titleBlock = {
            date: meta._titleBlock.date != null ? String(meta._titleBlock.date) : "",
            designer: meta._titleBlock.designer != null ? String(meta._titleBlock.designer) : "",
            jobNo: meta._titleBlock.jobNo != null ? String(meta._titleBlock.jobNo) : "",
            notes: meta._titleBlock.notes != null ? String(meta._titleBlock.notes) : "",
        }
    }
    const yakb = normalizeYakbSettings(meta._yakb)
    return { notes, outlines, name, titleBlock, yakb }
}

export function writeKleLayerState(kleText, state) {
    const parsed = tryParseKleArray(kleText)
    if (!parsed) {
        return null
    }
    const data = parsed.data
    let meta = data[0]
    if (!meta || Array.isArray(meta) || typeof meta !== "object") {
        meta = {}
        data.unshift(meta)
    }
    const notes = {}
    for (const [key, value] of Object.entries((state && state.notes) || {})) {
        if (value != null && String(value).trim()) {
            notes[key] = String(value)
        }
    }
    if (Object.keys(notes).length) {
        meta._layerNotes = notes
    } else {
        delete meta._layerNotes
    }
    const outlines = {}
    for (const [key, value] of Object.entries((state && state.outlines) || {})) {
        if (value && typeof value === "object") {
            outlines[key] = { ...value }
        }
    }
    if (Object.keys(outlines).length) {
        meta._layerOutlines = outlines
    } else {
        delete meta._layerOutlines
    }
    if (state && state.name != null) {
        const name = String(state.name).trim()
        if (name) {
            meta.name = name
        }
    }
    const tb = state && state.titleBlock
    if (tb && typeof tb === "object") {
        const next = {}
        if (tb.date != null && String(tb.date).trim()) next.date = String(tb.date).trim()
        if (tb.designer != null && String(tb.designer).trim()) next.designer = String(tb.designer).trim()
        if (tb.jobNo != null && String(tb.jobNo).trim()) next.jobNo = String(tb.jobNo).trim()
        if (tb.notes != null && String(tb.notes).trim()) next.notes = String(tb.notes).trim()
        if (Object.keys(next).length) {
            meta._titleBlock = next
        } else {
            delete meta._titleBlock
        }
    }
    if (state && Object.prototype.hasOwnProperty.call(state, "yakb")) {
        const yakb = normalizeYakbSettings(state.yakb)
        if (yakb && Object.keys(yakb).length > 1) {
            meta._yakb = yakb
        } else {
            delete meta._yakb
        }
    }
    const pretty = JSON.stringify(data, null, 2)
    if (parsed.stripped) {
        return pretty.replace(/^\[/, "").replace(/\]\s*$/, "")
    }
    return pretty
}