const fs = require("fs")
const path = require("path")
const zlib = require("zlib")

// Create a valid 256x256 RGBA PNG

const W = 256, H = 256

// Raw pixel data: each row starts with filter byte 0 (None)
const raw = Buffer.alloc(H * (1 + W * 4))
for (let y = 0; y < H; y++) {
  const rowOff = y * (1 + W * 4)
  raw[rowOff] = 0 // filter: None
  for (let x = 0; x < W; x++) {
    const pxOff = rowOff + 1 + x * 4
    // Purple background (#6366f1)
    let r = 99, g = 102, b = 241, a = 255
    // Box border
    const margin = 20
    if (x === margin || x === W - 1 - margin || y === margin || y === H - 1 - margin) {
      r = 255; g = 255; b = 255 // white border
    }
    // Lid
    if (y >= margin && y <= margin + 30 && x >= margin - 10 && x <= W - 1 - margin + 10) {
      r = 255; g = 255; b = 255
    }
    // "I" letter
    const cx = Math.round(W / 2)
    if (x >= cx - 8 && x <= cx + 8 && y >= 90 && y <= 180) {
      r = 255; g = 255; b = 255
    }
    raw[pxOff] = r
    raw[pxOff + 1] = g
    raw[pxOff + 2] = b
    raw[pxOff + 3] = a
  }
}

// PNG signature
const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

// IHDR chunk
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0)   // width
ihdr.writeUInt32BE(H, 4)   // height
ihdr[8] = 8                 // bit depth
ihdr[9] = 6                 // color type RGBA (6)
ihdr[10] = 0                // compression
ihdr[11] = 0                // filter
ihdr[12] = 0                // interlace

const compressed = zlib.deflateSync(raw)

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = (c ^ buf[i]) & 0xff
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function makeChunk(type, data) {
  const lenB = Buffer.alloc(4)
  lenB.writeUInt32BE(data.length, 0)
  const typeB = Buffer.from(type, "ascii")
  const crcInput = Buffer.concat([typeB, data])
  const crcB = Buffer.alloc(4)
  crcB.writeUInt32BE(crc32(crcInput), 0)
  return Buffer.concat([lenB, typeB, data, crcB])
}

const png = Buffer.concat([
  sig,
  makeChunk("IHDR", ihdr),
  makeChunk("IDAT", compressed),
  makeChunk("IEND", Buffer.alloc(0)),
])

const outPath = path.join(__dirname, "..", "public", "icon.png")
fs.writeFileSync(outPath, png)
console.log("icon.png created: " + png.length + " bytes, valid PNG")
