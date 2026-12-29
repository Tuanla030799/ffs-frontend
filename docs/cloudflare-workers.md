# Deploy FE lên Cloudflare Workers

FE (Nuxt SSR) chạy trên Cloudflare Workers. BE, database và xử lý ảnh chạy riêng trên Heroku;
Worker chỉ render HTML và phục vụ static assets.

## Hạ tầng production hiện tại

| Thành phần         | Cấu hình                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| FE                 | Worker `thepocketshoes-frontend`, Custom Domain `thepocketshoes.store`                            |
| URL test           | Preview URL của từng version (`wrangler versions upload`). URL `*.workers.dev` chính đã tắt       |
| `www`              | DNS `A www 192.0.2.1` (Proxied) + Redirect Rule 301 sang `https://thepocketshoes.store`, giữ path |
| BE                 | Heroku, FE gọi qua `NUXT_PUBLIC_API_BASE_URL`                                                     |
| VM `34.126.106.86` | Ngừng dùng. `deploy.yml` chỉ còn chạy tay, giữ lại để có thể quay về VM                           |
| Nhánh              | `dev`: phát triển và cũng là nhánh deploy Cloudflare (không còn nhánh release riêng)              |

## Kiến trúc

| Thành phần                                 | Docker/VM (cũ, dự phòng)        | Cloudflare Workers                                            |
| ------------------------------------------ | ------------------------------- | ------------------------------------------------------------- |
| Nitro preset                               | `node-server` (`npm run build`) | `cloudflare_module` (`npm run build:cf`)                      |
| Trang public                               | SSR                             | SSR                                                           |
| `/admin/**`, `/checkout`, `/order-success` | `ssr: false`                    | `ssr: false` (giữ nguyên)                                     |
| `/api`, `/files`                           | Nginx proxy sang BE             | Không có proxy: trình duyệt và SSR gọi thẳng URL HTTPS của BE |
| Cache `swr: 300`                           | Bật (cache trong process Node)  | Tắt, thay bằng Workers Cache và Cache API (xem mục Cache)     |

Phiên bản đã xác minh: Nuxt 4.4.5, nitropack 2.13.4, wrangler 4.x.

File liên quan:

- `wrangler.jsonc`: `main` = `.output/server/index.mjs`, `assets.directory` = `.output/public/`,
  `compatibility_flags: ["nodejs_compat"]`, `compatibility_date: "2026-05-11"`.
  `cache.enabled` bật Workers Cache và phải đi cùng var `WORKERS_CACHE_ENABLED` (xem mục Cache).
  `workers_dev: false` tắt URL `*.workers.dev` chính (bản sao công khai của site, không có cache);
  `preview_urls: true` giữ preview URL của từng version để kiểm thử.
- `nuxt.config.ts`: `nitro.cloudflare = { deployConfig: false, nodeCompat: true }`. Preset chỉ được
  chọn qua `NITRO_PRESET` trong script `build:cf`, nên `npm run dev`, `npm run build` và Docker không đổi.
  Riêng bản Cloudflare còn có hai tuỳ chọn để Worker khởi động nhẹ hơn (bundle JS nhỏ hơn khoảng 17%,
  CPU của lần render đầu giảm 12-17%): `nitro.alias` trỏ `axios` sang bản trình duyệt (chỉ có adapter
  `fetch`, bỏ adapter `http` của Node) và `experimental.externalVue: false` (gộp Vue vào bundle, bỏ
  trình biên dịch template, thứ Nuxt vốn không dùng khi chưa bật `vue.runtimeCompiler`).

## Scripts

```bash
npm run build:cf    # NITRO_PRESET=cloudflare_module nuxt build
npm run preview:cf  # wrangler dev: chạy bản build trên runtime workerd local
npm run deploy:cf   # wrangler deploy (cần đăng nhập/CLOUDFLARE_API_TOKEN), thay bản đang chạy production
```

Phát triển hằng ngày vẫn dùng `npm run dev`.

## Biến môi trường

Tất cả đều là giá trị **public** (được gửi xuống trình duyệt qua runtime config). Không đưa
secrets vào `NUXT_PUBLIC_*`.

| Biến                            | Ví dụ production                  | Ghi chú                                                                                                                                                                        |
| ------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NUXT_PUBLIC_API_BASE_URL`      | `https://<app>.herokuapp.com/api` | Bắt buộc là URL HTTPS đầy đủ, gồm API root. Service chỉ khai báo `/products`, `/admin/...`.                                                                                    |
| `NUXT_PUBLIC_API_TIMEOUT`       | `15000`                           | Timeout Axios (ms) trên trình duyệt. Lúc SSR timeout tối đa là 5000 ms (`SSR_API_TIMEOUT_MS` trong `httpClient.ts`), xem mục Cache.                                            |
| `NUXT_PUBLIC_FILE_BASE_URL`     | để trống hoặc origin kho ảnh      | Origin phục vụ `/files/...`. Để trống thì dùng origin của `NUXT_PUBLIC_API_BASE_URL`. Không thêm `/files` (nếu lỡ thêm, `resolveFileUrl` vẫn không ghép trùng `/files/files`). |
| `NUXT_PUBLIC_SITE_URL`          | `https://thepocketshoes.store`    | Domain FE cho canonical, `og:url`, `og:image`, `robots.txt`, `sitemap.xml`.                                                                                                    |
| `NUXT_PUBLIC_GA_MEASUREMENT_ID` | để trống hoặc `G-XXXXXXXXXX`      | Measurement ID của Google Analytics 4. Để trống (mặc định): tắt tracking, không tải `gtag.js`. Xem mục Google Analytics.                                                       |
| `NUXT_PUBLIC_ADSENSE_CLIENT_ID` | để trống hoặc `ca-pub-` + 16 số   | Mã tài khoản Google AdSense. Để trống (mặc định): không có quảng cáo. Xem mục Google AdSense.                                                                                  |
| `NUXT_PUBLIC_ADSENSE_SLOT_ID`   | để trống hoặc dãy số              | Mã đơn vị quảng cáo. Để trống: chưa hiện quảng cáo dù đã có mã tài khoản.                                                                                                      |

Cách giá trị đến Worker:

1. **Lúc build**: `nuxt.config.ts` đọc `process.env` và bake làm giá trị mặc định. `og:image`
   mặc định trong `app.head` **chỉ** lấy từ build, nên `NUXT_PUBLIC_SITE_URL` phải đúng lúc build.
2. **Lúc chạy**: Nitro đọc Worker vars mỗi request (`useRuntimeConfig(event)`), ghi đè giá trị build.
   Đã kiểm chứng bằng `wrangler dev`: build với một URL, `.dev.vars` với URL khác, robots/sitemap/
   canonical và các call API SSR dùng giá trị của `.dev.vars`.

Workflow `deploy-cloudflare.yml` dùng cùng một nguồn (GitHub Environment variables) cho cả hai bước.

Lưu ý: lúc SSR, `src/config/env.ts` đọc theo thứ tự: runtime config → Worker vars (`process.env`) →
giá trị lúc build (`vite.define`, `__BUILD_PUBLIC_ENV__`). Vì vậy nếu Worker lỡ mất vars (ví dụ
chạy `wrangler deploy` không kèm `--var`), SSR vẫn dùng URL BE lúc build. Vẫn nên deploy qua workflow
để vars trên dashboard khớp với build.

Preview local: tạo `.dev.vars` (đã gitignore) cùng format `.env`:

```env
NUXT_PUBLIC_API_BASE_URL=https://<app>.herokuapp.com/api
NUXT_PUBLIC_API_TIMEOUT=15000
NUXT_PUBLIC_FILE_BASE_URL=
NUXT_PUBLIC_SITE_URL=https://thepocketshoes.store
NUXT_PUBLIC_GA_MEASUREMENT_ID=
NUXT_PUBLIC_ADSENSE_CLIENT_ID=
NUXT_PUBLIC_ADSENSE_SLOT_ID=
```

## Yêu cầu CORS ở BE

Khi FE và BE khác origin, trình duyệt gửi preflight. BE cần (chỉnh ở repo BE, không thuộc repo này):

- `Access-Control-Allow-Origin`: liệt kê chính xác domain FE: `https://thepocketshoes.store` và các
  preview URL dạng `https://<version-prefix>-thepocketshoes-frontend.thepocketshoes.workers.dev` nếu
  dùng để test admin. URL `https://thepocketshoes-frontend.thepocketshoes.workers.dev` đã tắt nên có
  thể bỏ khỏi danh sách.
  `www` luôn redirect về apex nên không cần, nhưng thêm cũng không sao. Không dùng `*` cho route admin.
- `Access-Control-Allow-Methods`: `GET, POST, PUT, PATCH, DELETE, OPTIONS`.
- `Access-Control-Allow-Headers`: `Authorization, Content-Type, Accept, X-Requested-With`.
- Trả `204/200` cho `OPTIONS` (gồm `/api/admin/auth/login`, `/api/admin/auth/refresh`,
  `/api/admin/files/upload`, `/api/admin/logs/stream`, `/api/orders`).
- Không cần `Access-Control-Allow-Credentials`: FE gửi token qua header `Authorization`,
  không dùng cookie (`withCredentials` không bật).
- `Vary: Origin` nếu BE trả origin động.
- Ảnh hiển thị qua `<img>` nên không cần CORS. Trang _Sao lưu dữ liệu_ trong admin không còn tải ảnh
  về máy (backend tự sao lưu lên Google Drive), nên bucket R2 không cần CORS policy cho trang quản trị.
- Log stream (`/api/admin/logs/stream`, SSE qua `fetch`): trên Heroku, router cắt kết nối nếu không có
  dữ liệu trong 55 giây, nên BE cần gửi heartbeat định kỳ.
- Upload: giới hạn kích thước body cấu hình ở BE (Nginx cũ đặt `client_max_body_size 20m`).

## Cache và SSR

Một lần render SSR tốn nhiều hơn 10 ms CPU của gói Free, nên mục tiêu là Worker render càng ít càng
tốt. HTML public được cache ở hai lớp, cả hai do `server/plugins/edge-cache.ts` điều khiển (quy tắc
nằm ở `server/utils/edgeCacheRules.ts`):

|               | Lớp 1: Workers Cache                                                 | Lớp 2: Cache API (`caches.default`)                                         |
| ------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Bật ở đâu     | `cache.enabled` + var `WORKERS_CACHE_ENABLED` trong `wrangler.jsonc` | Luôn có trên custom domain (không hoạt động trên `*.workers.dev`)           |
| Vị trí        | Trước Worker: HIT không gọi Worker, không tốn CPU                    | Trong Worker: HIT vẫn gọi Worker (khoảng 1-2 ms CPU)                        |
| Phạm vi       | Từng data center (đã thấy HKG và SIN giữ bản riêng)                  | Từng data center                                                            |
| Thời gian giữ | Trang chủ và `/blogs` 1 giờ, trang khác 24 giờ, trang 404 10 phút    | 5 phút; giữ thêm tới 3 ngày chỉ để trả khi API lỗi                          |
| Phục vụ       | URL sạch (không có query) và link quảng cáo (qua lời gọi vòng)       | Link quảng cáo trong 5 phút sau mỗi lần render; cả URL sạch khi lớp 1 tắt   |
| Làm mới       | `POST /_cache/purge` xoá toàn bộ; mỗi version Worker có cache riêng  | Tự hết hạn; khoá gắn build ID nên bản deploy mới không dùng HTML của bản cũ |
| Header debug  | `cf-cache-status: HIT\|MISS\|EXPIRED...`                             | `x-edge-cache: HIT\|MISS\|STALE`, `x-edge-cache-layer`                      |

- **Trang được cache**: `/`, `/products`, `/products/<slug>`, `/collections[/<slug>]`,
  `/brands[/<slug>]`, `/blogs[/<slug>]`, `/about`, `/faq` (`CACHEABLE_PATHS`). Chỉ cache request
  GET trả 200, không có query ngoài tham số đo lường, không có header `Authorization`, không có
  `set-cookie` và không lỗi dữ liệu SSR (`src/nuxt-plugins/edge-cache-guard.server.ts` hoặc trang
  tự đặt `event.context.skipEdgeCache`). `/admin/**`, `/checkout`, `/order-success` và trang có bộ
  lọc/phân trang không bao giờ được cache.
- **Trang 404**: Workers Cache giữ 10 phút (`NOT_FOUND_TTL_SECONDS`) cho mọi đường dẫn GET không
  có query nằm ngoài `/admin`, `/checkout`, `/order-success`, để bot và link hỏng không bắt Worker
  dựng lại trang mỗi lần. Chỉ 404 thật mới được cache: đường dẫn không khớp trang nào, hoặc BE trả
  404 cho slug (`event.context.ssrNotFound`). BE lỗi 5xx hay timeout ra 503 `no-store`, không bao
  giờ thành 404. Tạo sản phẩm hay bài viết mới ở admin xoá luôn các bản 404 này.
- **Header khi bật Workers Cache**: thiếu `Cache-Control` thì Workers Cache tự giữ response 200
  trong 2 giờ và 404 trong 3 phút, nên plugin đặt header cho mọi HTML:
  - trang được cache: `Cache-Control: public, max-age=0` (trình duyệt luôn hỏi lại edge) và
    `Cloudflare-CDN-Cache-Control: public, max-age=3600, stale-if-error=259200` (trang chủ và
    `/blogs`, nơi có banner hẹn giờ và bài viết đặt lịch đăng) hoặc `max-age=86400`;
  - trang 404: `Cache-Control: public, max-age=0` và
    `Cloudflare-CDN-Cache-Control: public, max-age=600`;
  - còn lại: `Cache-Control: private, no-cache` và `Cloudflare-CDN-Cache-Control: no-store`.

  Server route phải tự đặt `Cache-Control`; route quên đặt được plugin gán `no-store`.

- **Xoá cache khi admin sửa**: sau mỗi request ghi thành công tới `/admin/**`, trang admin gọi
  `POST /_cache/purge` (`src/lib/edgeCachePurge.ts`: chờ 4 giây sau request cuối, tối đa một lần mỗi
  15 giây, thử lại 2 lần rồi báo bằng toast). Đơn hàng, khách hàng, mã giảm giá, tài khoản, upload,
  sao lưu và log không kích hoạt vì không xuất hiện trong HTML public. Nút **Xoá cache** trên thanh
  trên cùng của admin gọi cùng endpoint. Endpoint (`server/routes/_cache/purge.post.ts`) không dùng
  secret: nó kiểm tra access token admin bằng một request đọc tới BE rồi gọi
  `ctx.cache.purge({ purgeEverything: true })`. Trên build Docker endpoint trả `purged: false`.
- **Những gì không tự làm mới**: thay đổi không đi qua trang admin (sửa thẳng DB, banner tới giờ
  hẹn, đơn hàng trừ tồn kho) chờ hết TTL hoặc bấm **Xoá cache**. Link quảng cáo có thể thấy HTML cũ
  tối đa 5 phút sau khi sửa (bản ở lớp 2). Giá và tồn kho ở trang chi tiết vẫn đúng vì `ProductDetailPage.vue`
  gọi lại API trong `onMounted`: **giữ nguyên** lời gọi đó.
- **Khi BE lỗi hoặc chậm**:
  - Lúc SSR, mỗi request API chờ tối đa 5 giây (trình duyệt vẫn dùng `NUXT_PUBLIC_API_TIMEOUT`).
  - Render lỗi mà lớp 2 còn bản HTML của trang (giữ tới 3 ngày, theo từng data center) thì Worker
    trả bản đó: `x-edge-cache: STALE`, Workers Cache giữ 60 giây để không render lại cho từng khách.
  - Không có bản nào và lỗi là do BE (5xx, timeout, mất kết nối): trang trả **503** thay cho 200,
    `no-store`. Nhờ vậy Workers Cache trả tiếp bản đã hết hạn của nó (`stale-if-error`, chỉ khi bản
    đó chưa bị xoá bằng purge), không nơi nào lưu trang lỗi và Google không lập chỉ mục nó. Quy tắc
    503 áp dụng cho cả bản Docker, nơi `swr` của Nitro từng giữ trang lỗi 200 trong 5 phút.
  - Lỗi 4xx của BE (tham số sai) vẫn là trang 200 không cache như trước; 404 không bao giờ được thay
    bằng bản cũ (sản phẩm, bài viết đã xoá không hiện lại).
  - Lỗi từng phần ở trang chủ (`Promise.allSettled`): có bản cũ thì trả bản cũ, không thì trả trang
    thiếu phần đó (200, không cache); mọi API đều lỗi thì coi như BE hỏng (503).
  - Trang chi tiết sản phẩm giữ nội dung SSR khi lần gọi lại API sau hydrate thất bại (trừ 404),
    nên bản cũ không biến thành trang lỗi trên trình duyệt.
- **Link quảng cáo**: khoá của Workers Cache gồm cả query string nên mỗi `fbclid` là một khoá
  riêng và request luôn tới Worker. Khi query chỉ gồm tham số đo lường (`TRACKING_PARAMS`), Worker
  không render mà lấy HTML của URL sạch theo thứ tự:
  1. bản ở lớp 2 còn mới (dưới 5 phút): `x-edge-cache: HIT`, `x-edge-cache-layer: cache-api`;
  2. tự gọi lại mình bằng URL sạch qua `ctx.exports.default.fetch()`. Theo tài liệu Workers Cache,
     lời gọi qua `ctx.exports` đi qua cache như request của trình duyệt, nên mọi link quảng cáo dùng
     chung bản cache của URL sạch (cùng TTL, cùng bị xoá khi admin lưu): `x-edge-cache: HIT|MISS`,
     `x-edge-cache-layer: workers-cache`. Lần `MISS` là lúc URL sạch chưa có trong cache, Worker
     render một lần cho cả hai;
  3. không gọi vòng được (Workers Cache tắt, lời gọi lỗi): render từ URL sạch như trước.

  Response của link quảng cáo luôn là `private, no-cache` (`cf-cache-status: BYPASS`), không tạo
  thêm khoá cache; xem `x-edge-cache` để biết có phải render hay không. Không redirect để bỏ tham số
  vì GA4 đọc chúng từ thanh địa chỉ. HTML luôn được render từ URL sạch: Nuxt ghi URL lúc render vào
  payload và client dùng lại nó thay cho query thật. Query có tham số khác (bộ lọc, phân trang) vẫn
  render riêng và không cache. `ctx.exports` cần `compatibility_date` từ `2025-11-17`.

- **404 sớm**: đường dẫn của bot dò lỗ hổng (`/.env`, `/wp-login.php`, `/actuator/...`, `/api/...`)
  và file không tồn tại (`/meta.json`) nhận `404 Not Found` dạng text, cache 1 giờ, không dựng trang
  404 của Nuxt (`isJunkPath`). Trang 404 có giao diện vẫn dành cho đường dẫn giống trang thật. Thấy
  đường dẫn bot quét nhiều trong Workers Logs thì thêm tiền tố vào `SCANNER_PREFIXES`.
- **Chunk `/_nuxt` không tồn tại**: trả 404 `no-store`. Mặc định Cloudflare gắn header `immutable`
  1 năm của thư mục cho cả 404; hook `nitro:config` trong `nuxt.config.ts` đưa các request này vào
  Nitro để tránh điều đó. Workflow deploy còn giữ lại chunk của các bản trước (xem GitHub Actions).
  Cũng hook đó khai báo header cache của `/_nuxt` bằng rule `/:file` (chỉ khớp file nằm trực tiếp
  trong thư mục) thay cho `/*`: Cloudflare nối header của mọi rule khớp, nên trước đây
  `/_nuxt/builds/latest.json` nhận cùng lúc `max-age=31536000` và `max-age=1`.
- **Tắt Workers Cache**: đặt `cache.enabled: false` và `WORKERS_CACHE_ENABLED: "false"` rồi deploy.
  Khi đó lớp 2 phục vụ cả URL sạch trong 5 phút như trước đây.
- `swr: 300` của Nitro dùng memory của từng isolate trên Workers (không bền, không chia sẻ) nên bản
  Cloudflare tắt `swr`; bản Docker vẫn bật. Không dùng KV làm cache: gói Free giới hạn 1.000 lượt
  ghi/ngày.
- `/about` và `/faq` render SSR như các trang public khác (nội dung do admin soạn ở BE), không
  render sẵn lúc build.
- SSR không mang dữ liệu cá nhân: token admin chỉ nằm ở `localStorage` và được nạp ở plugin client;
  Pinia được Nuxt tạo theo từng request.

Kiểm tra sau khi deploy (lần gọi thứ hai phải là `cf-cache-status: HIT`; với link quảng cáo
`cf-cache-status` luôn là `BYPASS`, lần gọi thứ hai phải có `x-edge-cache: HIT`):

```bash
curl -sI https://thepocketshoes.store/ | grep -i 'cf-cache-status\|cache-control'
# hai fbclid khác nhau dùng chung một bản; sau 5 phút phải là HIT kèm x-edge-cache-layer: workers-cache
curl -s -o /dev/null -D - 'https://thepocketshoes.store/?utm_source=ig&fbclid=A1' | grep -iE '^HTTP|cache'
curl -s -o /dev/null -D - 'https://thepocketshoes.store/?utm_source=ig&fbclid=B2' | grep -iE '^HTTP|cache'
# trang 404: lần hai là cf-cache-status: HIT
curl -s -o /dev/null -D - https://thepocketshoes.store/khong-ton-tai-123 | grep -iE '^HTTP|cache'
curl -sI https://thepocketshoes.store/admin/login | grep -i 'cf-cache-status\|cache-control'
curl -sI https://thepocketshoes.store/_nuxt/khong-ton-tai.js | grep -i 'cache-control'
# chỉ được có một giá trị: public, max-age=1, immutable
curl -sI https://thepocketshoes.store/_nuxt/builds/latest.json | grep -i 'cache-control'
```

## Google Analytics

Tracking GA4 (gtag.js) **tắt mặc định**. Chỉ bật khi `NUXT_PUBLIC_GA_MEASUREMENT_ID` có giá trị
dạng `G-XXXXXXXXXX` (GitHub Environment `cloudflare-production`, hoặc `.env` trên Docker). Nên để
trống ở `cloudflare-preview` và khi chạy local để dữ liệu test không lẫn vào báo cáo.

- Chỉ chạy trên trình duyệt (`src/nuxt-plugins/analytics.client.ts`): HTML SSR và cache edge không
  đổi, Worker không tốn thêm CPU. `gtag.js` được tải sau khi app sẵn sàng.
- Không tải script và không gửi gì ở `/admin/**` (cờ `ga-disable-<ID>` của gtag được bật khi vào
  admin).
- `page_view` do FE tự gửi cho lần tải đầu và mỗi lần đổi route (`send_page_view: false`). Trong GA
  (Admin → Data streams → Enhanced measurement → Page views → Advanced) cần **bỏ chọn "Page changes
  based on browser history events"**, nếu không mỗi lần đổi trang bị đếm hai lần.
- FE gửi ba nhóm sự kiện (`src/composables/useAnalytics.ts`):
  - `page_view`: mọi trang public. Báo cáo Reports → Engagement → Pages and screens cho biết sản
    phẩm, bài blog nào được xem nhiều nhất.
  - `view_item`: trang chi tiết sản phẩm, sau khi có dữ liệu sản phẩm, mỗi sản phẩm một lần.
    `item_id` là id sản phẩm, kèm tên, thương hiệu, danh mục và giá (`VND`), nên xem được sản phẩm
    nào được xem nhiều theo tên thay vì theo URL.
  - Sự kiện tính năng, gửi bằng `trackFeature` mỗi lần khách dùng một tính năng. Danh sách tên nằm
    ở `src/modules/analytics/events.ts`, nhãn tiếng Việt ở `eventLabels.ts`:

    | Sự kiện                                                                                           | Khi nào gửi                                                            |
    | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
    | `search`                                                                                          | Gửi ô tìm kiếm ở header với từ khoá khác rỗng                          |
    | `filter_category`, `filter_brand`, `filter_gender`, `filter_size`, `filter_color`, `filter_price` | Chọn thêm một giá trị trong bộ lọc sản phẩm (bỏ chọn không tính)       |
    | `sort_products`                                                                                   | Đổi cách sắp xếp danh sách sản phẩm                                    |
    | `select_color`, `select_size`                                                                     | Chọn màu, chọn size khác với lựa chọn hiện tại                         |
    | `view_product_image`                                                                              | Lần đầu bấm ảnh nhỏ, mũi tên hoặc vuốt ảnh của một sản phẩm            |
    | `view_size_guide`, `view_shipping_info`                                                           | Mở hướng dẫn chọn size; mở tab cách mua hàng và vận chuyển             |
    | `add_to_cart`, `remove_from_cart`                                                                 | Thêm vào giỏ thành công; bấm "Xóa" ở trang đặt hàng                    |
    | `open_cart`                                                                                       | Bấm biểu tượng giỏ hàng ở header                                       |
    | `apply_coupon`                                                                                    | Backend trả kết quả kiểm tra mã giảm giá (`coupon_valid`)              |
    | `purchase`                                                                                        | Tạo đơn thành công: mã đơn, tổng tiền, mã giảm giá, sản phẩm           |
    | `click_banner_buy`, `click_banner_pdf`                                                            | Bấm hai nút trên banner trang chủ                                      |
    | `click_facebook`, `click_instagram`, `click_tiktok`                                               | Bấm link mạng xã hội ở footer, trang Về chúng tôi, đặt hàng            |
    | `open_menu`, `open_faq`                                                                           | Mở menu trên điện thoại; mở một câu hỏi thường gặp                     |
    | `click_external_product`                                                                          | Bấm một sản phẩm liên kết (`link_position`: `home`, `product`, `blog`) |

  - Mỗi tính năng là một tên sự kiện riêng vì GA4 chỉ thống kê theo tham số khi tham số đó đã được
    đăng ký làm custom dimension, còn tên sự kiện thì đọc được ngay.
  - Không sự kiện nào mang tên, số điện thoại, email hay địa chỉ của khách.

- Trang Tổng quan của admin đọc lại số liệu qua backend (`GET /admin/analytics/traffic`): lượt xem,
  khách, phiên, thời gian ở lại, khách quay lại, khách ở tỉnh/thành nào và đến từ nguồn nào (đặt tên
  tiếng Việt ở `src/modules/analytics/origins.ts`), và bảng "Tính năng được dùng nhiều nhất" xếp hạng
  đúng các sự kiện tính năng ở trên. Sự kiện chỉ có số liệu từ ngày bản FE gửi nó được deploy.

- Giá trị được bake lúc build và ghi đè bằng Worker var lúc chạy như các biến khác. Đổi ID cần
  deploy lại; bản deploy mới có cache riêng nên HTML mang ID cũ không còn được trả.
- Chưa có banner xin đồng ý cookie (Consent Mode). Cần quyết định trước khi chạy quảng cáo hoặc phục
  vụ khách ở khu vực yêu cầu (EU/EEA).

## Google AdSense

Tắt mặc định. Bật bằng hai biến ở GitHub Environment `cloudflare-production` rồi deploy lại:

1. Đặt `NUXT_PUBLIC_ADSENSE_CLIENT_ID` (`ca-pub-` và 16 chữ số) rồi deploy. Lúc này website có thẻ
   `google-adsense-account` và `/ads.txt` để Google xác minh, chưa có quảng cáo nào.
2. Khi AdSense duyệt website, tạo một đơn vị quảng cáo hiển thị (Display ad, kích thước Responsive),
   đặt mã của nó vào `NUXT_PUBLIC_ADSENSE_SLOT_ID` rồi deploy lại.

- Quảng cáo nằm ở cuối trang chủ, cuối trang sản phẩm và cuối bài viết
  (`src/components/storefront/DisplayUnit.vue`). Script của Google chỉ tải khi khách cuộn gần tới ô
  đó. Không có quảng cáo phù hợp hoặc bị trình chặn quảng cáo chặn thì ô tự ẩn.
- **Không bật Auto ads** trong tài khoản AdSense: script vẫn còn trong tab khi khách chuyển sang
  trang đặt hàng, nên Auto ads có thể chèn quảng cáo vào đó.
- Quảng cáo dùng cookie của Google: trang Chính sách bảo mật (admin, mục Trang nội dung) phải nói rõ
  điều này. Khách ở EU/EEA, Anh, Thuỵ Sĩ cần banner xin đồng ý cookie, website chưa có.
- Để trống cả hai biến ở `cloudflare-preview` và khi chạy local.

## Ảnh và đường dẫn file

`resolveFileUrl`:

- URL tuyệt đối (`https://`, `//`), `data:`, `blob:` giữ nguyên.
- Đường dẫn tương đối (`/files/...`) được ghép với `NUXT_PUBLIC_FILE_BASE_URL`, nếu trống thì với
  origin của `NUXT_PUBLIC_API_BASE_URL` (khi là URL tuyệt đối). Docker với `/api` giữ hành vi cũ.

Rủi ro cần xử lý ở BE:

- **Ổ đĩa dyno Heroku là tạm thời**: file upload lưu trên dyno mất khi dyno khởi động lại (ít nhất
  mỗi ngày và mỗi lần deploy). Ảnh cần nằm ở object storage (R2, S3, Cloudinary...).
- **URL ảnh cũ trong rich text**: trình soạn thảo cũ (TinyMCE) lưu URL ảnh tuyệt đối theo domain lúc upload
  (`relative_urls: false`, `remove_script_host: false`). Nội dung chứa
  `https://thepocketshoes.store/files/...` sẽ 404 vì domain giờ trỏ vào Worker, Worker không phục vụ
  `/files`. Xử lý bằng cách migrate URL trong DB, hoặc Redirect Rule `/files/*` sang nơi lưu ảnh mới.

## Hạn mức Workers Free (theo tài liệu Cloudflare hiện hành)

| Hạn mức            | Free                                                     | Hiện trạng bản build                                                             |
| ------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Request/ngày       | 100.000 (request vào static assets miễn phí, không tính) | Theo tài liệu Workers Cache, khi bật cache thì request static asset cũng bị tính |
| CPU/request        | 10 ms                                                    | 25-28/12/2026: P50 55 ms, P90 127 ms, P99 208 ms, chưa request nào bị ngắt       |
| Memory/isolate     | 128 MB                                                   | Chưa đo                                                                          |
| Subrequest/request | 50                                                       | SSR mỗi trang gọi 1-2 API                                                        |
| Kích thước Worker  | 64 MiB (uncompressed)                                    | 2.246 KiB, gzip 499 KiB (`wrangler deploy --dry-run`)                            |
| Startup time       | 1 s                                                      | P50 57 ms (khoảng một nửa số lần gọi Worker là cold start)                       |
| Static assets      | 20.000 file/version, 25 MiB/file                         | 96 file                                                                          |

Sau khi bật Workers Cache, theo dõi số request/ngày trong dashboard: mỗi trang tải vài chục file
`/_nuxt`, nếu chúng bị tính vào hạn mức 100.000 thì cần cân nhắc lại (tắt cache hoặc lên gói Paid).

CPU của một lần render chủ yếu là chi phí chạy code lần đầu sau cold start: đo trong Node, trang chủ
tốn khoảng 165 ms CPU ở lần đầu và 21 ms ở các lần sau, trang 404 là 62 ms và 7 ms. Số sản phẩm hay
bộ lọc trong trang chỉ chiếm 10-20%, nên cách giảm hiệu quả là không phải render (cache) chứ không
phải render ít nội dung hơn. Code chạy lúc SSR của trang public không dùng `Intl.*`,
`localeCompare` hay `toLocale*`: lần gọi ICU đầu tiên trong một isolate tốn 8-11 ms CPU (`money()`
và `compareSizeLabels()` tự ghép chuỗi vì lý do này).

Thời gian chờ của một lần render là thời gian gọi BE: mỗi request tới Heroku mất 0,9-1,2 giây, trong
đó khoảng 0,6 giây là bắt tay TCP và TLS (RTT gần 300 ms), BE xử lý chỉ 15-50 ms. Mỗi trang gọi các
API song song trong một vòng nên không rút ngắn thêm được ở FE; muốn nhanh hơn phải đưa Worker lại
gần BE (Smart Placement) hoặc BE lại gần khách.

Tài liệu Cloudflare ghi SSR thường tốn 10-20 ms CPU, tức có thể vượt 10 ms của gói Free. Theo dõi
CPU time trong Workers Logs (`observability.enabled = true` trong `wrangler.jsonc`) cho `/`, `/products`,
`/products/<slug>`, `/blogs/<slug>`. Nếu vượt, lỗi trả về là 1102 (`exceededCpu`); khi đó cần gói
Workers Paid hoặc giảm SSR. Dyno Heroku Eco ngủ sau 30 phút không có request; thời gian chờ BE thức
không tính vào CPU của Worker nhưng có thể chạm timeout 15 giây của Axios.

## GitHub Actions

- `ci.yml`: lint, typecheck, build Node và Docker trên PR và push `dev`.
- `ci-cloudflare.yml`: `npm run build:cf` và `wrangler deploy --dry-run` trên PR và push `dev`.
  Không cần credentials.
- `deploy.yml`: deploy VM, **chỉ chạy tay** (đã bỏ trigger tự động sau khi ngừng dùng VM).
- `deploy-cloudflare.yml`: **chỉ chạy tay** (_Actions → Deploy Cloudflare → Run workflow_, chọn nhánh
  `dev`), input `target`:
  - `preview`: `wrangler versions upload` (tạo version + preview URL, không đổi bản đang chạy).
  - `production`: chạy `scripts/carry-over-assets.mjs` rồi `wrangler deploy`. Script tải về các file
    `/_nuxt` của những bản build trước (theo `/asset-history.json` của site đang chạy, giữ 30 ngày) và
    đưa vào bản mới, để tab đang mở với HTML cũ không gặp 404 khi tải chunk. Lần deploy đầu tiên có
    script chưa có danh sách nên chưa giữ được gì. Lỗi tải chỉ tạo cảnh báo, không chặn deploy.

Cấu hình cần tạo trong GitHub (Settings → Environments), không ghi token vào repo:

| Environment             | Secrets                                         | Variables                                                                                                                                                                                                                                               |
| ----------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cloudflare-preview`    | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | `NUXT_PUBLIC_API_BASE_URL`, `NUXT_PUBLIC_API_TIMEOUT`, `NUXT_PUBLIC_FILE_BASE_URL`, `NUXT_PUBLIC_SITE_URL`, `NUXT_PUBLIC_GA_MEASUREMENT_ID` (tuỳ chọn), `NUXT_PUBLIC_ADSENSE_CLIENT_ID`, `NUXT_PUBLIC_ADSENSE_SLOT_ID` (tuỳ chọn, chỉ đặt ở production) |
| `cloudflare-production` | như trên (nên bật Required reviewers)           | như trên                                                                                                                                                                                                                                                |

API token tối thiểu (Cloudflare → My Profile → API Tokens → Custom token):

- Account → **Workers Scripts → Edit**, giới hạn đúng account.
- Không cần quyền zone vì Custom Domain được gắn trên dashboard, không khai báo trong `wrangler.jsonc`.

## Quy trình phát hành

1. Phát triển trên `dev` (PR vào `dev`, CI kiểm tra cả build Node lẫn build Cloudflare).
2. Deploy từ `dev`, chọn một cách:
   - Máy local (đã `npx wrangler login`):

     ```bash
     git checkout dev && git pull && npm ci
     export NUXT_PUBLIC_API_BASE_URL=https://<app>.herokuapp.com/api
     export NUXT_PUBLIC_API_TIMEOUT=15000
     export NUXT_PUBLIC_FILE_BASE_URL=
     export NUXT_PUBLIC_SITE_URL=https://thepocketshoes.store
     export NUXT_PUBLIC_ADSENSE_CLIENT_ID=   # ca-pub-... khi đã có AdSense; trống = tắt
     export NUXT_PUBLIC_ADSENSE_SLOT_ID=
     export NUXT_PUBLIC_GA_MEASUREMENT_ID=   # G-XXXXXXXXXX khi đã có Google Analytics; trống = tắt
     npm run build:cf
     node scripts/carry-over-assets.mjs   # giữ chunk /_nuxt của các bản trước
     npx wrangler deploy \
       --var NUXT_PUBLIC_API_BASE_URL:$NUXT_PUBLIC_API_BASE_URL \
       --var NUXT_PUBLIC_API_TIMEOUT:$NUXT_PUBLIC_API_TIMEOUT \
       --var NUXT_PUBLIC_FILE_BASE_URL:$NUXT_PUBLIC_FILE_BASE_URL \
       --var NUXT_PUBLIC_SITE_URL:$NUXT_PUBLIC_SITE_URL \
       --var NUXT_PUBLIC_GA_MEASUREMENT_ID:$NUXT_PUBLIC_GA_MEASUREMENT_ID \
       --var NUXT_PUBLIC_ADSENSE_CLIENT_ID:$NUXT_PUBLIC_ADSENSE_CLIENT_ID \
       --var NUXT_PUBLIC_ADSENSE_SLOT_ID:$NUXT_PUBLIC_ADSENSE_SLOT_ID
     ```

   - GitHub Actions: _Deploy Cloudflare → Run workflow_, nhánh `dev`. Có thể chạy
     `preview` trước để kiểm tra trên preview URL rồi mới chạy `production`.

3. Kiểm tra `https://thepocketshoes.store`: trang chủ, `/products/<slug>` (xem source có nội dung và
   metadata), ảnh, `/robots.txt`, `/sitemap.xml`, admin login, upload. Chạy các lệnh `curl` ở mục
   Cache, sửa thử một nội dung trong admin rồi xem trang public đổi sau vài giây. Theo dõi Workers Logs.

## Rollback

- Lỗi code: `npx wrangler deployments list` rồi `npx wrangler rollback <version-id>`, hoặc chọn version
  cũ trong dashboard (Worker → _Deployments_).
- Quay về VM: dựng VM, cập nhật secrets `VM_*`, chạy tay `deploy.yml`, gỡ Custom Domain của Worker và
  tạo lại bản ghi DNS `A thepocketshoes.store` trỏ về VM (Proxied). Khi quay lại, thay `ssh-keyscan`
  trong `deploy.yml` bằng host key cố định lưu trong secret.
