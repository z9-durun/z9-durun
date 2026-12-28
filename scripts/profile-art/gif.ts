// 투명 배경 도트 그림을 위한 작은 GIF 인코더. 색이 255개를 넘으면 드문 색을 가까운 색에 합친다.
export interface Frame {
  data: Uint8Array | Uint8ClampedArray;
}

const TRANSPARENT = 0;
const MAX_COLORS = 255;
const OPAQUE_ALPHA = 128;

const colorAt = (data: Frame["data"], offset: number): number =>
  (data[offset]! << 16) | (data[offset + 1]! << 8) | data[offset + 2]!;

const distance = (a: number, b: number): number =>
  ((a >> 16) - (b >> 16)) ** 2 +
  (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 +
  ((a & 255) - (b & 255)) ** 2;

function buildPalette(frames: Frame[]) {
  const counts = new Map<number, number>();
  for (const { data } of frames) {
    for (let offset = 0; offset < data.length; offset += 4) {
      if (data[offset + 3]! < OPAQUE_ALPHA) continue;
      const color = colorAt(data, offset);
      counts.set(color, (counts.get(color) ?? 0) + 1);
    }
  }
  const byUse = [...counts.keys()].sort(
    (a, b) => counts.get(b)! - counts.get(a)!,
  );
  const colors = byUse.slice(0, MAX_COLORS);
  const indexOf = new Map(colors.map((color, index) => [color, index + 1]));
  for (const color of byUse.slice(MAX_COLORS)) {
    const nearest = colors.reduce((best, candidate) =>
      distance(color, candidate) < distance(color, best) ? candidate : best,
    );
    indexOf.set(color, indexOf.get(nearest)!);
  }
  return { colors, indexOf };
}

function lzw(pixels: Uint8Array): number[] {
  const clear = 256;
  const end = 257;
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  let size = 9;
  let next = 258;
  let table = new Map<number, number>();
  const write = (code: number): void => {
    buffer |= code << bits;
    bits += size;
    while (bits >= 8) {
      bytes.push(buffer & 255);
      buffer >>>= 8;
      bits -= 8;
    }
  };

  write(clear);
  let prefix = pixels[0]!;
  for (let index = 1; index < pixels.length; index += 1) {
    const pixel = pixels[index]!;
    const key = (prefix << 8) | pixel;
    const known = table.get(key);
    if (known !== undefined) {
      prefix = known;
      continue;
    }
    write(prefix);
    if (next === 4096) {
      write(clear);
      table = new Map();
      size = 9;
      next = 258;
    } else {
      if (next === 1 << size) size += 1;
      table.set(key, next);
      next += 1;
    }
    prefix = pixel;
  }
  write(prefix);
  write(end);
  if (bits > 0) bytes.push(buffer & 255);
  return bytes;
}

const u16 = (value: number): number[] => [value & 255, value >> 8];

export function encodeGif(
  frames: Frame[],
  width: number,
  height: number,
  fps: number,
): Buffer {
  const { colors, indexOf } = buildPalette(frames);
  const table = new Uint8Array(256 * 3);
  colors.forEach((color, index) => {
    table.set([color >> 16, (color >> 8) & 255, color & 255], (index + 1) * 3);
  });
  const chunks: Buffer[] = [
    Buffer.from("GIF89a"),
    Buffer.from([...u16(width), ...u16(height), 0xf7, TRANSPARENT, 0]),
    Buffer.from(table),
    // 끝없이 반복
    Buffer.from([0x21, 0xff, 0x0b, ...Buffer.from("NETSCAPE2.0"), 3, 1, 0, 0, 0]),
  ];
  const delay = Math.round(100 / fps);
  for (const { data } of frames) {
    const pixels = new Uint8Array(width * height);
    for (let pixel = 0; pixel < pixels.length; pixel += 1) {
      const offset = pixel * 4;
      pixels[pixel] =
        data[offset + 3]! < OPAQUE_ALPHA
          ? TRANSPARENT
          : indexOf.get(colorAt(data, offset))!;
    }
    // 프레임마다 지우고(dispose 2) 투명색을 쓴다
    chunks.push(
      Buffer.from([0x21, 0xf9, 4, 0b1001, ...u16(delay), TRANSPARENT, 0]),
      Buffer.from([0x2c, 0, 0, 0, 0, ...u16(width), ...u16(height), 0, 8]),
    );
    const body = Buffer.from(lzw(pixels));
    for (let offset = 0; offset < body.length; offset += 255) {
      const block = body.subarray(offset, offset + 255);
      chunks.push(Buffer.from([block.length]), block);
    }
    chunks.push(Buffer.from([0]));
  }
  chunks.push(Buffer.from([0x3b]));
  return Buffer.concat(chunks);
}
