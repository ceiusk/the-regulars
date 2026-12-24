# THE REGULARS — Spec

## Tổng quan
Web app / PWA chọn đối thủ cờ vua cho **THE REGULARS**, thiết kế tối giản theo phong cách tranh mực manga giấy nguội, tối ưu cho màn hình dọc mobile và sẵn sàng deploy Cloudflare Pages.

- Branch làm việc: `feat/menu-pwa-cloudflare` (mở Pull Request vào `main`, không push thẳng `main`).
- Stack: Vite + React + TypeScript, CSS thuần, không dùng UI library, không dùng CDN ngoài.
- Node version: `22` (`.nvmrc`).

## Asset gốc (`assets-upload/`)
1. `idle_sheet.jpg`: sheet 7 nhân vật trạng thái idle, mặt trung tính (`683 × 1024 px`).
2. `picked_sheet.jpg`: sheet 7 nhân vật trạng thái picked, mặt phản ứng (`683 × 1024 px`).
3. `picked_gemini_sheet.jpg`: sheet picked bản sửa tay Accountant và Queen (`683 × 1024 px`).
4. `cafe_panorama.webp`: ảnh ngang interior quán không có người, 7 góc liền mạch (`1344 × 506 px`).

> Lưu ý: `cafe_panorama.webp` đã được tạo lại theo prompt 7 góc liền mạch không người do file gốc bị rỗng. Cấm tự vẽ nhân vật thay thế bằng SVG, CSS, emoji hay ảnh AI khác.

## Xử lý asset (`scripts/crop-panels.mjs`)
- Copy `assets-upload/cafe_panorama.webp` → `public/assets/cafe_panorama.webp`.
- Dùng `sharp` crop sheet thành panel riêng trong `public/assets/panels/` đặt tên `{id}-idle.jpg` và `{id}-picked.jpg`:
  - **Idle** (cả 7): lấy từ `idle_sheet.jpg`.
  - **Picked** (`intern`, `gremlin`, `monk`, `sumo`, `mirror`): lấy từ `picked_sheet.jpg`.
  - **Picked** (`accountant`, `queen`): lấy từ `picked_gemini_sheet.jpg`.
- Tỉ lệ crop theo phần trăm:
  - Hàng 1 (`y: 0.8%–33.6%`):
    - `intern`: `x: 0.8%–32.8%`
    - `gremlin`: `x: 33.7%–66.0%`
    - `accountant`: `x: 66.9%–99.2%`
  - Hàng 2 (`y: 35.3%–67.2%`):
    - `monk`: `x: 0.8%–34.8%`
    - `sumo`: `x: 35.7%–99.2%`
  - Hàng 3 (`y: 68.9%–99.2%`):
    - `queen`: `x: 0.8%–63.2%`
    - `mirror`: `x: 64.1%–99.2%`
- Icon PWA tạm (crop vuông từ panel `queen`):
  - `public/icons/icon-192.png` (192×192)
  - `public/icons/icon-512.png` (512×512)
  - `public/icons/icon-512-maskable.png` (512×512, có vùng đệm an toàn nền giấy nguội)
  - `public/icons/apple-touch-icon.png` (180×180)

## Màn chọn đối thủ
- Khung mobile dọc, full màn hình, dùng `dvh` và `safe-area-inset-*`.
- Chặn scroll, zoom, pull-to-refresh trong vùng game.
- **Vùng trên (78%)**:
  - Lớp 1: `cafe_panorama.webp` làm nền, rộng khoảng `300vw`, `filter: saturate(0.55) contrast(1.05)` + lớp phủ xám xanh nhẹ, trượt chậm hơn panel để tạo parallax.
  - Lớp 2: panel nhân vật ở giữa, rộng khoảng `78vw`, viền mực đen sắc cạnh, luôn thấy interior ở hai mép.
- **Vùng dưới (22%)**: lề giấy trắng nguội gồm tên, rating, thoại, nút `"Ngồi xuống"` và 7 chấm vị trí.
- **Ràng buộc UI**: chỉ hiện một người tại một thời điểm. Cấm grid, list, card bo góc, carousel thumbnail, gradient, emoji, icon game mobile.

## Tương tác
- Vuốt trái/phải trượt sang góc kế tiếp, snap từng góc, dùng pointer events; vuốt quá `40px` không tính là tap.
- Tap panel (nhân vật không khóa): cắt cứng sang ảnh `picked` (không fade), panel `scale(1.03)` trong `120ms`, interior tối xuống `35%` và blur nhẹ, hiện thoại và nút `"Ngồi xuống"` chữ mực đen gạch chân.
- Vuốt sang người khác hoặc tap ra ngoài thì quay về `idle`.
- Bấm `"Ngồi xuống"` chuyển sang placeholder bàn cờ trống, không popup xác nhận.
- Phím mũi tên trái/phải chuyển người khi test trên desktop.

## Dữ liệu 7 nhân vật (đúng thứ tự)
1. `intern` — `400` — `"...Thật luôn? Ok, một ván thôi."`
2. `gremlin` — `800` — `"Heh. Đừng khóc khi thua nha."`
3. `accountant` — `1200` — `"Ngồi đi. Đừng phí thời gian của tôi."`
4. `monk` — `1600` — `"Ngồi."`
5. `sumo` — `1800` — `"Ngồi xuống! Ăn hành no luôn!"`
6. `queen` — `2000` — `"Me? ...Được thôi."`
7. `mirror` — `2400` — **KHÓA**: tên `"???"`, rating `"----"`, chỉ hiện `idle`, tap chỉ rung nhẹ `2px`, không `picked`, không thoại, không nút.

## PWA (`vite-plugin-pwa`)
- `registerType: "autoUpdate"`.
- Manifest:
  - `name`: `"THE REGULARS"`
  - `short_name`: `"REGULARS"`
  - `display`: `"standalone"`
  - `orientation`: `"portrait"`
  - `theme_color` và `background_color`: màu giấy nguội (`#eef0f2`).
- Precache toàn bộ asset game gồm panorama, 14 panel, và icon PWA; tăng giới hạn `maximumFileSizeToCacheInBytes` để không file nào bị loại.
- `index.html`: `viewport-fit=cover`, `theme-color`, `apple-mobile-web-app-capable`.

## Cloudflare Pages
- `wrangler.toml`: `name = "the-regulars"`, `pages_build_output_dir = "dist"`, `compatibility_date` ngày tạo project (`2026-12-24`).
- `public/_redirects`: SPA fallback về `/index.html`.
- `public/_headers`: `sw.js` và `manifest.webmanifest` dùng `no-cache`; `/assets/*` cache 7 ngày (`public, max-age=604800`).
