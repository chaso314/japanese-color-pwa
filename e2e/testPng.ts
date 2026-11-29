import { deflateSync } from "node:zlib";

export interface TestPngBand {
  readonly ratio: number;
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i] ?? 0;
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const lengthBytes = Buffer.alloc(4);
  lengthBytes.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBytes = Buffer.alloc(4);
  crcBytes.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lengthBytes, typeBytes, data, crcBytes]);
}

/**
 * 外部画像を使わずに E2E テスト用の最小 24bit RGB PNG バイナリを動的生成する。
 */
export function createStripedPngBuffer(
  width: number,
  height: number,
  bands: readonly TestPngBand[],
): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * height);

  let startY = 0;
  for (let i = 0; i < bands.length; i += 1) {
    const band = bands[i]!;
    const endY =
      i === bands.length - 1 ? height : Math.min(height, startY + Math.round(height * band.ratio));
    for (let y = startY; y < endY; y += 1) {
      const rowOffset = y * stride;
      raw[rowOffset] = 0; // filter type 0
      for (let x = 0; x < width; x += 1) {
        const pxOffset = rowOffset + 1 + x * 3;
        raw[pxOffset] = band.r;
        raw[pxOffset + 1] = band.g;
        raw[pxOffset + 2] = band.b;
      }
    }
    startY = endY;
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = deflateSync(raw);

  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}
