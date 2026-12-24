# AGENTS.md

Quy tắc bắt buộc cho mọi task tiếp theo trong repo **THE REGULARS**:

1. **Đọc `SPEC.md` trước khi làm** — kiểm tra mọi ràng buộc về bố cục, dữ liệu, asset và hành vi trước khi chỉnh sửa code.
2. **Menu chỉ hiện một người tại một thời điểm** — tuyệt đối **cấm** grid, list, card bo góc, carousel thumbnail, gradient, emoji hoặc icon game mobile trong màn chọn đối thủ.
3. **Lõi game không gọi thẳng API trình duyệt** — mọi thao tác lưu trữ, âm thanh, rung, vòng đời hay nền tảng phải đi qua lớp adapter trong `src/platform/` (ví dụ `src/platform/storage.ts`).
4. **Layout co giãn theo khung** — sử dụng `dvh`, `vw`, `env(safe-area-inset-*)` và clamp linh hoạt; giữ đúng tỉ lệ 78% vùng cảnh / 22% lề giấy nguội, chặn scroll/zoom/pull-to-refresh trong vùng game.
5. **Asset và font nằm hoàn toàn trong project** — không dùng CDN bên ngoài, không tải font từ Google Fonts hay dịch vụ ngoài; mọi asset cần dùng offline phải được precache trong PWA.
6. **Không tự vẽ nhân vật thay thế** — giữ nguyên bản asset gốc trong `assets-upload/`; khi thay đổi cách crop phải cập nhật và chạy lại `npm run crop-panels`.
7. **Quy trình Git** — không push thẳng `main`; làm trên nhánh riêng, chạy `npm run build` pass trước khi mở Pull Request.
