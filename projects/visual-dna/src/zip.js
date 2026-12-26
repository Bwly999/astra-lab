/* A deliberately small ZIP subset for OOXML, using native browser inflate. */
(function (V) {
  'use strict';
  const utf8 = new TextEncoder(),
    decoder = new TextDecoder('utf-8', { fatal: true });
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let n = i;
    for (let k = 0; k < 8; k++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    crcTable[i] = n;
  }
  function crc(bytes) {
    let x = 0xffffffff;
    for (const byte of bytes) x = (x >>> 8) ^ crcTable[(x ^ byte) & 255];
    return (x ^ 0xffffffff) >>> 0;
  }
  function concat(chunks) {
    const bytes = new Uint8Array(chunks.reduce((n, item) => n + item.length, 0));
    let i = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, i);
      i += chunk.length;
    }
    return bytes;
  }
  function zipStore(entries) {
    const files = [],
      directory = [];
    let offset = 0;
    for (const [name, input] of Object.entries(entries)) {
      const file = utf8.encode(name),
        data = typeof input === 'string' ? utf8.encode(input) : input;
      const header = new DataView(new ArrayBuffer(30));
      header.setUint32(0, 0x04034b50, true);
      header.setUint16(4, 20, true);
      header.setUint16(6, 0x800, true);
      header.setUint16(12, 33, true); // DOS epoch, 1 Jan 1980
      header.setUint32(14, crc(data), true);
      header.setUint32(18, data.length, true);
      header.setUint32(22, data.length, true);
      header.setUint16(26, file.length, true);
      const raw = new Uint8Array(header.buffer);
      files.push(raw, file, data);
      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      new Uint8Array(central.buffer).set(raw.subarray(4), 6);
      central.setUint32(42, offset, true);
      directory.push(new Uint8Array(central.buffer), file);
      offset += 30 + file.length + data.length;
    }
    const listing = concat(directory),
      end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, directory.length / 2, true);
    end.setUint16(10, directory.length / 2, true);
    end.setUint32(12, listing.length, true);
    end.setUint32(16, offset, true);
    return concat([...files, listing, new Uint8Array(end.buffer)]);
  }
  function openSlidesZip(buffer) {
    const v = new DataView(buffer),
      bytes = new Uint8Array(buffer);
    const u16 = (i) => v.getUint16(i, true),
      u32 = (i) => v.getUint32(i, true);
    const invalid = () => {
      throw Error('Invalid or unsupported PowerPoint archive.');
    };
    let p = bytes.length - 22;
    const last = Math.max(0, p - 65535);
    while (p >= last && (u32(p) !== 0x06054b50 || p + 22 + u16(p + 20) !== bytes.length)) p--;
    if (p < last || u16(p + 4) || u16(p + 6) || u16(p + 8) !== u16(p + 10) || u16(p + 10) > 5000) invalid();
    const files = new Map(),
      count = u16(p + 10);
    let at = u32(p + 16);
    if (at + u32(p + 12) > p) invalid();
    for (let i = 0; i < count; i++) {
      if (at + 46 > p || u32(at) !== 0x02014b50) invalid();
      const n = u16(at + 28),
        next = at + 46 + n + u16(at + 30) + u16(at + 32);
      if (next > p) invalid();
      const name = decoder.decode(bytes.subarray(at + 46, at + 46 + n));
      if (
        /^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|theme\/theme1\.xml|slides\/(?:slide\d+\.xml|_rels\/slide\d+\.xml\.rels)|media\/[a-z0-9_.-]+\.(?:png|jpe?g|webp))$/i.test(
          name
        )
      ) {
        if (files.has(name) || u16(at + 8) & 1) invalid();
        files.set(name, {
          method: u16(at + 10),
          size: u32(at + 24),
          packed: u32(at + 20),
          offset: u32(at + 42),
          crc: u32(at + 16),
        });
      }
      at = next;
    }
    let budget = 12 * 1024 * 1024,
      mediaBudget = 24 * 1024 * 1024;
    async function readPart(name, binary = false) {
      const entry = files.get(name);
      if (!entry || binary !== name.startsWith('ppt/media/')) return null;
      const { offset, size, packed, method } = entry;
      if (binary) {
        if (size > 8 * 1024 * 1024 || size > mediaBudget)
          throw Error('Embedded picture exceeds the safe size limit.');
        mediaBudget -= size;
      } else {
        if (size > 2 * 1024 * 1024 || size > budget) throw Error('Slide XML exceeds the safe size limit.');
        budget -= size;
      }
      if (offset + 30 > p || u32(offset) !== 0x04034b50) invalid();
      const start = offset + 30 + u16(offset + 26) + u16(offset + 28);
      if (start + packed > p || u16(offset + 8) !== method) invalid();
      let data = bytes.subarray(start, start + packed);
      if (method === 8) {
        if (!globalThis.DecompressionStream)
          throw Error('Compressed slides need a browser with DecompressionStream.');
        const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const output = new Uint8Array(size);
        let pos = 0;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (pos + value.length > size) {
            await reader.cancel();
            invalid();
          }
          output.set(value, pos);
          pos += value.length;
        }
        if (pos !== size) invalid();
        data = output;
      } else if (method !== 0) invalid();
      if (data.length !== size || crc(data) !== entry.crc) invalid();
      return binary ? data : decoder.decode(data);
    }
    return {
      read: (name) => readPart(name),
      image: (name) => readPart(name, true),
      names: [...files.keys()].filter((name) => !name.startsWith('ppt/media/')),
    };
  }
  Object.assign(V, { openSlidesZip, zipStore });
})((globalThis.VisualDNA ||= {}));
