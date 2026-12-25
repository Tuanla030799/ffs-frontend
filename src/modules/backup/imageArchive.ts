import { ZipBuilder } from '@/lib/zip'
import type { BackupImageList } from './types'

// Tải ảnh thẳng từ địa chỉ ảnh công khai (Cloudflare) rồi đóng ZIP ngay trong trình duyệt. Nhanh hơn
// nhiều so với tải qua backend, vì backend ở xa và phải đọc từng ảnh rồi mới gửi tiếp về máy.
// Điều kiện: bucket ảnh có CORS cho phép GET từ origin của trang quản trị.

const PARALLEL_DOWNLOADS = 8
// Mỗi file ZIP tối đa khoảng 1 GB (và 60.000 ảnh); nhiều hơn thì chia thành nhiều file.
const PART_MAX_BYTES = 1024 * 1024 * 1024
const PART_MAX_FILES = 60_000
// Ngần này ảnh lỗi liên tiếp nghĩa là kho ảnh hoặc mạng có vấn đề, không phải vài ảnh hỏng.
const MAX_CONSECUTIVE_FAILURES = 10

export interface ImageBackupProgress {
  total: number
  done: number
  bytes: number
}

export interface ImageBackupResult {
  images: number
  bytes: number
  missing: string[]
  failed: string[]
  parts: number
}

// Trình duyệt không đọc được ảnh từ địa chỉ ảnh (thường do bucket chưa cấu hình CORS).
export class DirectDownloadUnavailableError extends Error {
  constructor() {
    super('Trình duyệt không đọc được ảnh trực tiếp từ kho ảnh.')
    this.name = 'DirectDownloadUnavailableError'
  }
}

type FetchOutcome = { bytes: Uint8Array<ArrayBuffer> } | { missing: true }

async function fetchImage(url: string, signal: AbortSignal): Promise<FetchOutcome> {
  // Cloudflare lưu cache theo cả query string. Tham số riêng theo origin để không nhận lại bản cache
  // của thẻ <img> (được lưu khi request không có Origin nên thiếu header CORS).
  const target = `${url}${url.includes('?') ? '&' : '?'}backup=${encodeURIComponent(window.location.host)}`
  const response = await fetch(target, {
    mode: 'cors',
    credentials: 'omit',
    cache: 'no-store',
    signal,
  })
  if (response.status === 404) return { missing: true }
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return { bytes: new Uint8Array(await response.arrayBuffer()) }
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError'
}

function missingReport(missing: string[], failed: string[]) {
  const section = (title: string, paths: string[]) =>
    paths.length ? `${title}\n${paths.map((path) => `files/${path}`).join('\n')}\n\n` : ''
  return (
    section(
      'Database có ghi nhưng kho ảnh không có file (cần tải lại ảnh trong trang quản trị):',
      missing,
    ) + section('Tải bị lỗi, hãy tạo lại bản sao lưu ảnh sau ít phút:', failed)
  )
}

export async function buildImageBackup(
  list: BackupImageList,
  options: {
    signal: AbortSignal
    onProgress: (progress: ImageBackupProgress) => void
    // Gọi mỗi khi xong một file ZIP; `part` bắt đầu từ 1, `last` là file cuối cùng.
    onPart: (blob: Blob, part: number, last: boolean) => void
  },
): Promise<ImageBackupResult> {
  const { signal, onProgress, onPart } = options
  const files = list.files
  const missing: string[] = []
  const failed: string[] = []
  let images = 0
  let bytes = 0
  let done = 0
  let part = 1
  let partImages = 0
  let consecutiveFailures = 0
  let zip = new ZipBuilder()
  zip.addText('HUONG-DAN-KHOI-PHUC.txt', list.guide)

  const manifest = (last: boolean) =>
    JSON.stringify(
      {
        type: 'images',
        source: 'browser',
        ...(list.month ? { month: list.month } : {}),
        part,
        lastPart: last,
        imagesInThisFile: partImages,
        ...(last ? { images, bytes, missing: missing.length, failed: failed.length } : {}),
        completedAt: new Date().toISOString(),
      },
      null,
      2,
    )

  const closePart = (last: boolean) => {
    if (last && (missing.length || failed.length)) {
      zip.addText('ANH-BI-THIEU.txt', missingReport(missing, failed))
    }
    zip.addText('manifest.json', manifest(last))
    onPart(zip.finish(), part, last)
    if (!last) {
      part += 1
      partImages = 0
      zip = new ZipBuilder()
      zip.addText('HUONG-DAN-KHOI-PHUC.txt', list.guide)
    }
  }

  const store = (path: string, data: Uint8Array<ArrayBuffer>) => {
    const name = `files/${path}`
    if (
      partImages > 0 &&
      (zip.size + ZipBuilder.entrySize(name, data.length) > PART_MAX_BYTES ||
        partImages >= PART_MAX_FILES)
    ) {
      closePart(false)
    }
    zip.add(name, data)
    partImages += 1
    images += 1
    bytes += data.length
  }

  // Ảnh đầu tiên quyết định có tải thẳng được không: lỗi mạng/CORS ở đây thì báo để chuyển cách khác.
  let next = 0
  let stopped: unknown = null
  const worker = async () => {
    while (next < files.length && !stopped) {
      const file = files[next++]!
      let outcome: FetchOutcome | null = null
      for (let attempt = 0; attempt < 2 && !outcome; attempt++) {
        try {
          outcome = await fetchImage(file.url, signal)
        } catch (error) {
          if (isAbort(error) || signal.aborted) {
            stopped = stopped || error
            return
          }
          // TypeError = trình duyệt chặn (CORS) hoặc mất mạng; chưa tải được ảnh nào thì coi như
          // không tải thẳng được.
          if (error instanceof TypeError && images === 0 && attempt === 1) {
            stopped = new DirectDownloadUnavailableError()
            return
          }
        }
      }
      if (stopped) return
      if (!outcome) {
        failed.push(file.path)
        if (++consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          stopped = new Error('Quá nhiều ảnh tải lỗi liên tiếp, hãy thử lại sau ít phút.')
          return
        }
      } else if ('missing' in outcome) {
        missing.push(file.path)
      } else {
        consecutiveFailures = 0
        try {
          store(file.path, outcome.bytes)
        } catch (error) {
          stopped = error
          return
        }
      }
      done += 1
      onProgress({ total: files.length, done, bytes })
    }
  }

  onProgress({ total: files.length, done, bytes })
  await Promise.all(Array.from({ length: Math.min(PARALLEL_DOWNLOADS, files.length) }, worker))
  if (stopped) throw stopped
  if (signal.aborted) throw new DOMException('Đã huỷ', 'AbortError')

  closePart(true)
  return { images, bytes, missing, failed, parts: part }
}
