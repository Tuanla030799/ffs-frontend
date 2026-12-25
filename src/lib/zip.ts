// Ghi file ZIP không nén (STORED) ngay trong trình duyệt, không cần thư viện. Ảnh đã được nén sẵn
// nên nén thêm không giảm dung lượng. Không hỗ trợ ZIP64: một file ZIP tối đa 4 GB và 65.535 mục,
// nơi gọi phải tự chia thành nhiều file khi vượt (xem ZIP_MAX_BYTES, ZIP_MAX_ENTRIES).

export const ZIP_MAX_BYTES = 0xffff_ffff
export const ZIP_MAX_ENTRIES = 0xffff

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array) {
  let crc = 0xffff_ffff
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffff_ffff) >>> 0
}

type CentralEntry = { name: Uint8Array<ArrayBuffer>; crc: number; size: number; offset: number }

// Bit 11: tên file là UTF-8.
const FLAG_UTF8 = 0x0800

export class ZipBuilder {
  private readonly parts: BlobPart[] = []
  private readonly entries: CentralEntry[] = []
  private readonly dosTime: number
  private readonly dosDate: number
  private offset = 0

  constructor(now = new Date()) {
    this.dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
    this.dosDate =
      ((Math.max(1980, now.getFullYear()) - 1980) << 9) |
      ((now.getMonth() + 1) << 5) |
      now.getDate()
  }

  get count() {
    return this.entries.length
  }

  // Dung lượng file ZIP nếu kết thúc ngay bây giờ.
  get size() {
    return this.offset + this.directorySize() + 22
  }

  // Dung lượng một mục sẽ chiếm thêm (phần đầu, dữ liệu và dòng trong mục lục).
  static entrySize(name: string, dataLength: number) {
    return 30 + 46 + new TextEncoder().encode(name).length * 2 + dataLength
  }

  add(name: string, data: Uint8Array<ArrayBuffer>) {
    if (this.entries.length >= ZIP_MAX_ENTRIES) throw new Error('ZIP: quá nhiều file')
    const nameBytes = new TextEncoder().encode(name)
    const crc = crc32(data)
    const header = new DataView(new ArrayBuffer(30))
    header.setUint32(0, 0x04034b50, true)
    header.setUint16(4, 20, true)
    header.setUint16(6, FLAG_UTF8, true)
    header.setUint16(8, 0, true)
    header.setUint16(10, this.dosTime, true)
    header.setUint16(12, this.dosDate, true)
    header.setUint32(14, crc, true)
    header.setUint32(18, data.length, true)
    header.setUint32(22, data.length, true)
    header.setUint16(26, nameBytes.length, true)
    header.setUint16(28, 0, true)

    this.entries.push({ name: nameBytes, crc, size: data.length, offset: this.offset })
    // Gói dữ liệu vào Blob để trình duyệt tự chuyển ra đĩa khi nhiều, thay vì giữ hết trong bộ nhớ JS.
    this.parts.push(header.buffer, nameBytes, new Blob([data]))
    this.offset += 30 + nameBytes.length + data.length
    if (this.size > ZIP_MAX_BYTES) throw new Error('ZIP: file vượt quá 4 GB')
  }

  addText(name: string, text: string) {
    this.add(name, new TextEncoder().encode(text))
  }

  finish() {
    const directoryOffset = this.offset
    const directory: BlobPart[] = []
    for (const entry of this.entries) {
      const record = new DataView(new ArrayBuffer(46))
      record.setUint32(0, 0x02014b50, true)
      record.setUint16(4, 20, true)
      record.setUint16(6, 20, true)
      record.setUint16(8, FLAG_UTF8, true)
      record.setUint16(10, 0, true)
      record.setUint16(12, this.dosTime, true)
      record.setUint16(14, this.dosDate, true)
      record.setUint32(16, entry.crc, true)
      record.setUint32(20, entry.size, true)
      record.setUint32(24, entry.size, true)
      record.setUint16(28, entry.name.length, true)
      record.setUint32(42, entry.offset, true)
      directory.push(record.buffer, entry.name)
    }
    const end = new DataView(new ArrayBuffer(22))
    end.setUint32(0, 0x06054b50, true)
    end.setUint16(8, this.entries.length, true)
    end.setUint16(10, this.entries.length, true)
    end.setUint32(12, this.directorySize(), true)
    end.setUint32(16, directoryOffset, true)
    return new Blob([...this.parts, ...directory, end.buffer], { type: 'application/zip' })
  }

  private directorySize() {
    return this.entries.reduce((total, entry) => total + 46 + entry.name.length, 0)
  }
}
