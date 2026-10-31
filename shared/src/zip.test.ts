import { describe, expect, it } from 'vitest';
import { crc32, makeZip, uniqueFileNames } from './zip';

describe('zip', () => {
  it('crc32 bate com o valor de referência', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('monta um zip só com armazenamento, legível pelo diretório central', () => {
    const files = [
      { name: 'Goblin.webp', data: new Uint8Array([1, 2, 3]) },
      { name: 'Môrgæn.webp', data: new TextEncoder().encode('olá') },
    ];
    const zip = makeZip(files, new Date(2026, 9, 31, 12, 0, 0));
    const v = new DataView(zip.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    const end = zip.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    // Percorre o diretório central e confere nome, tamanho e conteúdo de cada arquivo.
    let p = v.getUint32(end + 16, true);
    const dec = new TextDecoder();
    for (const f of files) {
      expect(v.getUint32(p, true)).toBe(0x02014b50);
      const size = v.getUint32(p + 24, true);
      const nameLen = v.getUint16(p + 28, true);
      const local = v.getUint32(p + 42, true);
      expect(dec.decode(zip.slice(p + 46, p + 46 + nameLen))).toBe(f.name);
      expect(size).toBe(f.data.length);
      const dataStart = local + 30 + v.getUint16(local + 26, true);
      expect([...zip.slice(dataStart, dataStart + size)]).toEqual([...f.data]);
      expect(v.getUint32(p + 16, true)).toBe(crc32(f.data));
      p += 46 + nameLen;
    }
  });

  it('nomes de arquivo seguros e sem repetição', () => {
    expect(uniqueFileNames(['Goblin.webp', 'goblin.webp', 'Goblin.webp', 'A/B: "C"?.png', '...webp'])).toEqual([
      'Goblin.webp',
      'goblin (2).webp',
      'Goblin (3).webp',
      'AB C.png',
      'arquivo.webp',
    ]);
  });
});
