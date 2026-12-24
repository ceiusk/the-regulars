# Deploy lên Cloudflare (Workers Builds)

Repo đã cấu hình sẵn `wrangler.toml` (chạy `npm run build` rồi đẩy thư mục `dist` lên dạng Workers static assets, SPA fallback), `public/_headers`.

Dự án hiện kết nối Git theo kiểu Workers Builds: Cloudflare chỉ chạy `npm clean-install` rồi `npx wrangler deploy`. Bước build nằm trong `wrangler.toml` (`[build] command`), nên không cần đặt Build command trên dashboard. Nếu dùng Pages thay vì Workers, làm theo các bước dưới và bỏ `[build]`/`[assets]` trong `wrangler.toml` bằng `pages_build_output_dir = "dist"`.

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
- Mọi đường dẫn SPA fallback về `/index.html` (`not_found_handling` trong `wrangler.toml`; nếu dùng Pages thì thêm lại `public/_redirects` với dòng `/* /index.html 200`).
- Mở trên mobile (Safari iOS / Chrome Android) và chọn **Add to Home Screen** để kiểm tra chế độ `standalone` dọc và hoạt động offline.
