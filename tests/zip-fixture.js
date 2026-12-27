import { zipSync, strToU8 } from 'fflate';

export function makeZip(entries) {
  return zipSync(Object.fromEntries(Object.entries(entries).map(([name, text]) => [name, strToU8(text)])));
}

export function falsifyUncompressedSize(input, actualSize = 1) {
  const bytes = input.slice();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < bytes.length - 30; i++) {
    if (view.getUint32(i, true) === 0x04034b50) view.setUint32(i + 22, actualSize, true);
    if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, actualSize, true);
  }
  return bytes;
}

export const browserFile = (name, bytes) => ({
  name,
  size: bytes.byteLength,
  lastModified: 1,
  slice: (start, end) => new Blob([bytes.slice(start, end)])
});
