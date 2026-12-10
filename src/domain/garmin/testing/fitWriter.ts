/*
 * A small writer of FIT files for tests: definitions and data records in either byte order,
 * compressed-timestamp records and developer fields. Values are invented by each test.
 */

export type FieldSpec = { number: number; size: number; base: number };

export const UINT8 = 0x02;
export const UINT16 = 0x84;
export const UINT32 = 0x86;
export const ENUM = 0x00;

export class FitWriter {
  private bytes: number[] = [];

  definition(
    local: number,
    message: number,
    fields: FieldSpec[],
    options: { big?: boolean; developerSizes?: number[] } = {},
  ): this {
    const developer = options.developerSizes ?? [];
    this.bytes.push(0x40 | (developer.length > 0 ? 0x20 : 0) | local, 0, options.big ? 1 : 0);
    this.bytes.push(
      ...(options.big ? [message >> 8, message & 0xff] : [message & 0xff, message >> 8]),
    );
    this.bytes.push(fields.length);
    for (const field of fields) this.bytes.push(field.number, field.size, field.base);
    if (developer.length > 0) {
      this.bytes.push(developer.length);
      developer.forEach((size, index) => this.bytes.push(index, size, 0));
    }
    return this;
  }

  /** A data record; `values` in the order of the definition's fields, each of its field's size. */
  data(
    local: number,
    fields: FieldSpec[],
    values: number[],
    options: { big?: boolean; developer?: number[]; compressedOffset?: number } = {},
  ): this {
    if (options.compressedOffset !== undefined) {
      this.bytes.push(0x80 | (local << 5) | (options.compressedOffset & 0x1f));
    } else {
      this.bytes.push(local);
    }
    fields.forEach((field, index) => {
      const value = values[index] ?? 0;
      const little: number[] = [];
      for (let i = 0; i < field.size; i += 1) little.push(Math.floor(value / 256 ** i) & 0xff);
      this.bytes.push(...(options.big ? little.reverse() : little));
    });
    this.bytes.push(...(options.developer ?? []));
    return this;
  }

  /** The whole file: a 14-byte header, the records and a (not checked) two-byte CRC. */
  build(): Uint8Array {
    const size = this.bytes.length;
    const header = [
      14,
      0x20,
      0x08,
      0x08,
      size & 0xff,
      (size >> 8) & 0xff,
      (size >> 16) & 0xff,
      size >>> 24,
      0x2e,
      0x46,
      0x49,
      0x54,
      0,
      0,
    ];
    return new Uint8Array([...header, ...this.bytes, 0, 0]);
  }
}
