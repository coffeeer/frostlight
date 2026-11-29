# Giáng Sinh 3D

Website Giáng sinh 3D tương tác: cây thông ghép từ hàng nghìn điểm sáng, tuyết rơi phủ dần mặt đất, xẻng xúc tuyết đổ lên xe tải do một chú lùn lái, nặn người tuyết, thả quà và nghe nhạc Giáng sinh trên máy hát đĩa.

## Tính năng

- **Cây thông điểm sáng** xoay chậm. Lướt chuột qua thì đèn sáng lên, kéo để xoay cây. Có 4 chế độ đèn và chỉnh được số điểm sáng.
- **Tuyết rơi** chỉnh được lượng tuyết. Tuyết đọng dần trên mặt đất, chỗ nào xúc đi sẽ để lại vết.
- **Xẻng**: xúc tuyết hoặc xúc luôn người tuyết, rồi bấm vào xe để đổ. Xe đầy sẽ tự chạy đi đổ tuyết rồi lùi về.
- **Chú lùn lái xe**:
  - biết vẫy tay, nhún nhảy, cười khi bị bấm vào;
  - tự xuống xe sửa đèn pha bị hỏng;
  - bấm còi khi phải chờ lâu, và nhảy xuống giậm chân nếu chờ quá lâu.
- **Người tuyết** mỗi lần nặn một kiểu khác nhau: kích thước, số khối thân, mũ, khăn, mặt, tay đều ngẫu nhiên.
- **Quà** rơi từ trên trời xuống và nảy trên mặt tuyết.
- **Nhạc** được tổng hợp trực tiếp bằng Web Audio. Bấm vào đĩa than để phát hoặc dừng, cần đĩa sẽ đặt lên hoặc nhấc ra khỏi đĩa.
- **Ghi nhớ cài đặt** (lượng tuyết, số điểm sáng, chế độ đèn, hướng dẫn, nhạc, bài hát), tải lại trang không bị mất.
- Giao diện dùng được từ điện thoại đến máy tính.

## Phím tắt

| Phím    | Chức năng                                   |
| ------- | ------------------------------------------- |
| `1`–`4` | Đũa phép / Xẻng / Nặn người tuyết / Thả quà |
| `M`     | Phát / dừng nhạc                            |
| `H`     | Bật / tắt hướng dẫn                         |

## Công nghệ

- [three.js](https://threejs.org/) cho đồ họa 3D: shader point sprite, hiệu ứng bloom, bản đồ độ cao cho lớp tuyết.
- [Vite](https://vitejs.dev/) để chạy dev và build.
- Web Audio API cho nhạc và hiệu ứng âm thanh (không dùng file âm thanh nào).
- ESLint và Prettier để kiểm tra và định dạng code.

## Yêu cầu

- Node.js 20 trở lên
- pnpm 10 trở lên (dự án chỉ dùng pnpm)

## Cài đặt và chạy

```bash
pnpm install
```

```bash
pnpm dev
```

Mở http://localhost:5173.

Build bản production vào thư mục `dist/`:

```bash
pnpm build
```

```bash
pnpm preview
```

## Scripts

| Lệnh                | Mô tả                                  |
| ------------------- | -------------------------------------- |
| `pnpm dev`          | Chạy server phát triển                 |
| `pnpm build`        | Build production                       |
| `pnpm preview`      | Xem thử bản build                      |
| `pnpm lint`         | Kiểm tra code bằng ESLint              |
| `pnpm lint:fix`     | Tự sửa lỗi ESLint                      |
| `pnpm format`       | Định dạng code bằng Prettier           |
| `pnpm format:check` | Kiểm tra định dạng                     |
| `pnpm check`        | Chạy lint, kiểm tra định dạng và build |

## Cấu trúc thư mục

```
├── index.html          # Khung trang, menu, máy hát đĩa
├── public/             # favicon
└── src/
    ├── main.js         # Khởi tạo scene, giao diện, xử lý chuột/chạm, vòng lặp
    ├── tree.js         # Cây thông điểm sáng, quả châu, tất, ngôi sao
    ├── snow.js         # Tuyết rơi và lớp tuyết trên mặt đất
    ├── props.js        # Người tuyết và hộp quà
    ├── truck.js        # Xe chở tuyết
    ├── gnome.js        # Chú lùn lái xe
    ├── lines.js        # Câu thoại của chú lùn
    ├── audio.js        # Nhạc và hiệu ứng âm thanh
    ├── settings.js     # Lưu cài đặt người dùng
    ├── cursor.js       # Con trỏ theo công cụ
    ├── particles.js    # Hiệu ứng hạt lấp lánh
    ├── icons.js        # Icon SVG
    └── style.css       # Giao diện và responsive
```

## Ghi chú

- Trình duyệt không cho phát âm thanh khi người dùng chưa tương tác với trang. Nhạc được bật sẵn và sẽ bắt đầu ở lần bấm, chạm hoặc gõ phím đầu tiên.
- Cài đặt được lưu trong `localStorage` của trình duyệt với khoá `xmas3d.settings.v1`.
- Các bài nhạc (Jingle Bells, We Wish You a Merry Christmas, Silent Night) đều là nhạc thuộc phạm vi công cộng.
- Quy ước code cho người đóng góp (và cho Claude) nằm trong [CLAUDE.md](CLAUDE.md).
