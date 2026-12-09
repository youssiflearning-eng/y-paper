/**
 * Just enough image parsing to know how big a picture is.
 *
 * The server never trusts the client's claim about the size of the page it
 * marked: it reads the dimensions out of the image itself.
 */
export interface ParsedImage {
  mimeType: string;
  base64: string;
  width: number;
  height: number;
  bytes: number;
}

export function parseImageDataUrl(dataUrl: string): ParsedImage | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const base64 = match[2];
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64, 'base64');
  } catch {
    return null;
  }
  if (buffer.length === 0) return null;

  if (mimeType === 'image/png') {
    const size = pngSize(buffer);
    return size ? { mimeType, base64, width: size.width, height: size.height, bytes: buffer.length } : null;
  }
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    const size = jpegSize(buffer);
    return size ? { mimeType, base64, width: size.width, height: size.height, bytes: buffer.length } : null;
  }
  return null;
}

function pngSize(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24) return null;
  const signature = buffer.subarray(0, 8).toString('hex');
  if (signature !== '89504e470d0a1a0a') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function jpegSize(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset < buffer.length - 9) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = buffer.readUInt16BE(offset + 2);
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}
