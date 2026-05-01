import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync, inflateSync } from "node:zlib";

const source = join("assets", "images", "stickers.pdf");
const outDir = join("assets", "images", "stickers", "extracted");
mkdirSync(outDir, { recursive: true });

const bytes = readFileSync(source);
const text = bytes.toString("latin1");
const objectPattern = /(\d+)\s+0\s+obj([\s\S]*?)endobj/g;
let match;
let jpgIndex = 0;
let pngIndex = 0;
const objects = new Map();

while ((match = objectPattern.exec(text))) {
  const body = match[2];
  if (!body.includes("/Subtype /Image")) continue;
  const stream = readStream(match);
  if (!stream) continue;
  const id = Number(match[1]);
  const info = {
    id,
    body,
    stream,
    width: Number(body.match(/\/Width\s+(\d+)/)?.[1] || 0),
    height: Number(body.match(/\/Height\s+(\d+)/)?.[1] || 0),
    colors: Number(body.match(/\/Colors\s+(\d+)/)?.[1] || (body.includes("/DeviceGray") ? 1 : 3)),
    smask: Number(body.match(/\/SMask\s+(\d+)\s+0\s+R/)?.[1] || 0),
    dct: body.includes("/DCTDecode"),
    flate: body.includes("/FlateDecode"),
  };
  objects.set(id, info);
}

for (const info of objects.values()) {
  if (info.dct) {
    const filename = `image-${String(jpgIndex + 1).padStart(2, "0")}-${info.width}x${info.height}.jpg`;
    writeFileSync(join(outDir, filename), info.stream);
    jpgIndex += 1;
  }
}

for (const info of objects.values()) {
  if (!info.flate || info.colors !== 3) continue;
  try {
    const rgb = decodeFlateImage(info);
    const maskInfo = objects.get(info.smask);
    const alpha = maskInfo?.flate ? decodeFlateImage(maskInfo) : null;
    const rgba = Buffer.alloc(info.width * info.height * 4);
    for (let px = 0; px < info.width * info.height; px += 1) {
      rgba[px * 4] = rgb[px * 3];
      rgba[px * 4 + 1] = rgb[px * 3 + 1];
      rgba[px * 4 + 2] = rgb[px * 3 + 2];
      rgba[px * 4 + 3] = alpha ? alpha[px] : 255;
    }
    const filename = `sticker-${String(pngIndex + 1).padStart(2, "0")}-${info.width}x${info.height}.png`;
    writeFileSync(join(outDir, filename), encodePng(info.width, info.height, rgba));
    pngIndex += 1;
  } catch (error) {
    console.warn(`Could not decode object ${info.id}: ${error.message}`);
  }
}

console.log(`Extracted ${jpgIndex} JPEG image(s) and ${pngIndex} PNG sticker image(s) to ${outDir}`);

function readStream(match) {
  const streamMarker = "stream";
  const endMarker = "endstream";
  const streamAtText = match.index + match[0].indexOf(streamMarker);
  const endAtText = match.index + match[0].indexOf(endMarker);
  if (streamAtText < 0 || endAtText < 0) return null;

  let streamStart = streamAtText + streamMarker.length;
  if (bytes[streamStart] === 0x0d && bytes[streamStart + 1] === 0x0a) streamStart += 2;
  else if (bytes[streamStart] === 0x0a) streamStart += 1;

  let streamEnd = endAtText;
  while (streamEnd > streamStart && (bytes[streamEnd - 1] === 0x0a || bytes[streamEnd - 1] === 0x0d)) streamEnd -= 1;
  return bytes.subarray(streamStart, streamEnd);
}

function decodeFlateImage(info) {
  const inflated = inflateSync(info.stream);
  const channels = info.colors;
  const rowLength = info.width * channels;
  const output = Buffer.alloc(info.width * info.height * channels);
  let inputOffset = 0;
  let outputOffset = 0;

  for (let y = 0; y < info.height; y += 1) {
    const filter = inflated[inputOffset++];
    const row = inflated.subarray(inputOffset, inputOffset + rowLength);
    inputOffset += rowLength;
    const prev = y === 0 ? null : output.subarray(outputOffset - rowLength, outputOffset);
    const decoded = output.subarray(outputOffset, outputOffset + rowLength);
    unfilter(filter, row, prev, decoded, channels);
    outputOffset += rowLength;
  }

  return output;
}

function unfilter(filter, row, prev, out, bpp) {
  for (let i = 0; i < row.length; i += 1) {
    const left = i >= bpp ? out[i - bpp] : 0;
    const up = prev ? prev[i] : 0;
    const upLeft = prev && i >= bpp ? prev[i - bpp] : 0;
    if (filter === 0) out[i] = row[i];
    else if (filter === 1) out[i] = (row[i] + left) & 255;
    else if (filter === 2) out[i] = (row[i] + up) & 255;
    else if (filter === 3) out[i] = (row[i] + Math.floor((left + up) / 2)) & 255;
    else if (filter === 4) out[i] = (row[i] + paeth(left, up, upLeft)) & 255;
    else throw new Error(`Unsupported PNG predictor filter ${filter}`);
  }
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
