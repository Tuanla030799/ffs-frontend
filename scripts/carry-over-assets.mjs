// Giữ lại file /_nuxt của các bản build trước trong bản sắp deploy.
//
// Mỗi lần deploy, Cloudflare thay toàn bộ thư mục asset: chunk JS/CSS của bản trước biến mất,
// nên tab đang mở (HTML cũ) gặp 404 khi tải chunk. Script này chạy sau `npm run build:cf` và
// trước `wrangler deploy`:
//   1. đọc /asset-history.json của site đang chạy (danh sách file /_nuxt và ngày build gần nhất);
//   2. tải về những file không còn trong bản build mới, nếu còn trong hạn giữ;
//   3. ghi asset-history.json mới vào .output/public để lần deploy sau dùng tiếp.
// Lần deploy đầu tiên có script này chưa có danh sách nên chưa giữ được gì. Mọi lỗi chỉ cảnh báo,
// không chặn deploy.
//
// Dùng: node scripts/carry-over-assets.mjs [siteUrl]   (mặc định: NUXT_PUBLIC_SITE_URL)
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const OUTPUT_DIR = process.env.ASSET_OUTPUT_DIR || '.output/public'
const ASSET_DIR = join(OUTPUT_DIR, '_nuxt')
const HISTORY_FILE = 'asset-history.json'
const RETENTION_DAYS = 30
// Workers Static Assets giới hạn 20.000 file mỗi version; một bản build có khoảng 120 file.
const MAX_CARRIED_FILES = 3000
const CONCURRENCY = 8
const REQUEST_TIMEOUT_MS = 20000
// builds/latest.json luôn phải là của bản mới: client dựa vào nó để biết đã có bản build khác.
const NEVER_CARRIED = new Set(['builds/latest.json'])
const SAFE_PATH = /^[\w.-]+(\/[\w.-]+)*$/

const siteUrl = String(process.argv[2] || process.env.NUXT_PUBLIC_SITE_URL || '').replace(
  /\/+$/,
  '',
)

function warn(message) {
  console.warn(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `[carry-over] ${message}`)
}

function isSafePath(file) {
  return (
    SAFE_PATH.test(file) &&
    !file.split('/').some((segment) => segment === '.' || segment === '..') &&
    !NEVER_CARRIED.has(file)
  )
}

async function listFiles(dir, prefix = '') {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) files.push(...(await listFiles(join(dir, entry.name), path)))
    else files.push(path)
  }
  return files
}

async function request(url) {
  return fetch(url, {
    headers: { 'user-agent': 'asset-carry-over' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
}

async function loadPreviousHistory() {
  // Query đổi mỗi lần để không nhận bản đã cache ở edge.
  const response = await request(`${siteUrl}/${HISTORY_FILE}?t=${Date.now()}`)
  if (response.status === 404) return {}
  if (!response.ok) throw new Error(`${HISTORY_FILE} trả HTTP ${response.status}`)
  const body = await response.json()
  return body && typeof body.files === 'object' && body.files ? body.files : {}
}

async function download(file) {
  const response = await request(`${siteUrl}/_nuxt/${file}`)
  const type = response.headers.get('content-type') || ''
  // Trang 404/chặn bot trả HTML: không được lưu thành file .js/.css.
  if (!response.ok || type.startsWith('text/html')) {
    throw new Error(`HTTP ${response.status} ${type}`)
  }
  const target = join(ASSET_DIR, file)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, Buffer.from(await response.arrayBuffer()))
}

async function main() {
  const now = new Date()
  const current = (await listFiles(ASSET_DIR)).filter((file) => !NEVER_CARRIED.has(file))
  const history = Object.fromEntries(current.map((file) => [file, now.toISOString()]))

  let previous = {}
  if (!/^https:\/\//.test(siteUrl)) {
    warn('Không có URL HTTPS của site đang chạy: bỏ qua việc giữ asset bản trước.')
  } else {
    try {
      previous = await loadPreviousHistory()
    } catch (error) {
      warn(`Không đọc được ${HISTORY_FILE} của ${siteUrl}: ${error.message}`)
    }
  }

  const oldest = now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000
  const wanted = Object.entries(previous)
    .filter(([file, builtAt]) => {
      const time = Date.parse(String(builtAt))
      return isSafePath(file) && !(file in history) && time >= oldest && time <= now.getTime()
    })
    .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
    .slice(0, MAX_CARRIED_FILES)

  let carried = 0
  const failed = []
  const queue = [...wanted]
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        const [file, builtAt] = item
        try {
          await download(file)
          history[file] = builtAt
          carried += 1
        } catch (error) {
          failed.push(`${file} (${error.message})`)
        }
      }
    }),
  )

  await writeFile(
    join(OUTPUT_DIR, HISTORY_FILE),
    `${JSON.stringify({ version: 1, generatedAt: now.toISOString(), files: history })}\n`,
  )

  console.log(
    `[carry-over] Bản mới: ${current.length} file. Giữ lại từ bản trước: ${carried}/${wanted.length}.`,
  )
  if (failed.length) {
    warn(
      `Không tải được ${failed.length} file của bản trước, ví dụ: ${failed.slice(0, 3).join('; ')}`,
    )
  }
}

main().catch((error) => {
  warn(`Giữ asset bản trước thất bại, vẫn deploy tiếp: ${error.stack || error}`)
})
