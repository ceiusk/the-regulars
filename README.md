# THE REGULARS

PWA chọn đối thủ cờ vua lấy bối cảnh quán cà phê sách **the regulars** (Vite + React + TypeScript + CSS thuần + `vite-plugin-pwa`, sẵn sàng deploy Cloudflare Pages).

## Chạy local

Yêu cầu Node.js `22` (xem `.nvmrc`).

```bash
npm install
npm run dev
```

Các lệnh khác:

```bash
npm run crop-panels   # Crop lại 14 panel + icon PWA tạm từ assets-upload/
npm run room-assets   # Tách nền, khử ám xanh, chỉnh tone da và xuất bộ ảnh phòng vào public/assets/room/
npm run build         # Build production vào dist/ (kèm PWA service worker)
npm run preview       # Xem thử bản build tại local
```

## Deploy lên Cloudflare Pages

Xem hướng dẫn chi tiết từng bước tại [DEPLOY.md](./DEPLOY.md).

## Game (nhánh feat/the-regulars-game)

Luồng: Menu → Chọn chế độ (Normal / Rapid / Nightmare) → Chọn đối thủ → ván cờ. Cờ chuẩn (chess.js), engine chạy trong Web Worker, song ngữ Việt/Anh (nút VI/EN ở menu và Settings).
Nightmare mở khoá sau khi thắng Monk: đối thủ mạnh hơn, 5 trái tim (mỗi inaccuracy/mistake/blunder trừ máu), thoại ác hơn. Normal có đi lại nước.
Màn chọn đối thủ nằm trong `src/regulars/`: một căn phòng liền mạch (nền interior, 6 cutout nhân vật, foreground), camera lia ngang rồi zoom theo `src/data/roomLayout.json`; không card, không panel, không chấm vị trí. Sau mỗi ván, kết quả ở lại trong phòng với hai lựa chọn **Ngồi lại** / **Đứng dậy**. Gói gốc nằm ở `assets-upload/room/`; chạy `npm run room-assets` khi thay asset phòng.

## Cấu trúc chính

- `assets-upload/` — ảnh gốc (`idle_sheet.jpg`, `picked_sheet.jpg`, `picked_gemini_sheet.jpg`, `cafe_panorama.webp`)
- `scripts/crop-panels.mjs` — script dùng `sharp` crop 14 panel nhân vật và 4 icon PWA tạm
- `public/assets/` — `cafe_panorama.webp` và 14 panel trong `panels/`
- `public/icons/` — icon PWA tạm thời
- `src/components/OpponentSelect.tsx` — màn chọn đối thủ 2 lớp có parallax
- `src/data/regulars.ts` — dữ liệu 7 nhân vật
- `src/platform/storage.ts` — wrapper `localStorage` cho lõi game
- `SPEC.md` & `AGENTS.md` — đặc tả và quy tắc phát triển

## TODO

- [ ] Thay bộ icon PWA tạm trong `public/icons/` (hiện crop vuông từ panel `queen`) bằng logo chính thức của **THE REGULARS**.
- [ ] Thay màn placeholder bàn cờ trống bằng gameplay cờ vua thực tế.