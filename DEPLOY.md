# Deploy lên Cloudflare Pages

Repo đã cấu hình sẵn `wrangler.toml`, `public/_redirects` và `public/_headers`.

## Kết nối Git trên Cloudflare Dashboard

1. Đăng nhập **Cloudflare dashboard**.
2. Vào mục **Workers & Pages**.
3. Chọn **Create**.
4. Chọn tab **Pages**.
5. Chọn **Connect to Git** và cấp quyền đọc repo GitHub nếu được hỏi.
6. Chọn repository **`ceiusk/the-regulars`**.
7. Cấu hình build:
   - **Production branch**: `main`
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
8. (Khuyến nghị) Thêm biến môi trường: `NODE_VERSION` = `22` (repo cũng đã có file `.nvmrc`).
9. Bấm **Save and Deploy**.

## Kiểm tra sau khi deploy

- `sw.js` và `manifest.webmanifest` trả header `Cache-Control: no-cache` (cấu hình trong `public/_headers`).
- Asset dưới `/assets/*` trả header `Cache-Control: public, max-age=604800` (cache 7 ngày).
- Mọi đường dẫn SPA fallback về `/index.html` (`public/_redirects`).
- Mở trên mobile (Safari iOS / Chrome Android) và chọn **Add to Home Screen** để kiểm tra chế độ `standalone` dọc và hoạt động offline.
