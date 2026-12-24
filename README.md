# Pet Health Care — Mã nguồn hoàn chỉnh (Full-Stack)

Ứng dụng web **Pet Health Care** (React + TypeScript + Tailwind CSS + Vite + Express + Firebase Firestore) đã được cấu trúc gọn gàng, tối ưu tách trang theo từng đường dẫn URL để mở và triển khai trực tiếp trên VS Code, WebStorm hoặc bất kỳ IDE nào.

## 1. Cấu trúc thư mục

```text
.
├── index.html                  # Trang HTML gốc, SEO, OpenGraph, JSON-LD
├── server.ts                   # Express backend (API, SSR sitemap/robots, static & Vite dev middleware)
├── server/                     # Module backend (oauthHelpers.ts, petCareStore.ts)
├── public/                     # Tài nguyên tĩnh (robots.txt, sitemap.xml, hình ảnh)
├── src/
│   ├── main.tsx                # Điểm khởi chạy React
│   ├── App.tsx                 # Điều phối định tuyến URL, trạng thái tài khoản, giỏ hàng & trợ lý
│   ├── index.css               # Tailwind CSS v4 & animation GPU
│   ├── firebase.ts             # Kết nối Firebase Firestore (client)
│   ├── config/routes.ts        # Bản đồ URL sạch, tiêu đề/mô tả động & sitemap metadata
│   ├── pages/                  # 5 trang tách riêng (tải theo nhu cầu)
│   │   ├── HomePage.tsx        # /
│   │   ├── BookingPage.tsx     # /dat-lich
│   │   ├── ProfilesPage.tsx    # /ho-so-thu-cung
│   │   ├── Shop3DPage.tsx      # /thu-do-3d
│   │   └── PetCatPage.tsx      # /vuot-meo-nhan-thuong
│   ├── components/             # Các component giao diện, 3D, mascot, đặt lịch, giỏ hàng, footer
│   ├── data/                   # Dữ liệu bác sĩ, vắc-xin, sản phẩm, địa chỉ Việt Nam
│   ├── types/                  # Định nghĩa kiểu TypeScript
│   ├── utils/                  # Tiện ích định dạng ngày giờ, giá VNĐ, lọc nội dung
│   └── assets/images/          # Hình ảnh WebP tối ưu dung lượng
├── firebase-applet-config.json # Cấu hình Firebase client
├── firestore.rules             # Quy tắc bảo mật Firestore
├── vite.config.ts              # Cấu hình build Vite
├── tsconfig.json               # Cấu hình TypeScript
├── package.json                # Danh sách thư viện & lệnh chạy
└── .env.example                # Mẫu biến môi trường (sao chép thành .env khi chạy local)
```

## 2. Yêu cầu hệ thống

- **Node.js** `20+` (khuyến nghị `22+`)
- **npm** đi kèm Node.js

## 3. Cài đặt và chạy trên IDE (Local)

```bash
# 1. Cài đặt thư viện
npm install

# 2. Tạo file biến môi trường từ file mẫu
cp .env.example .env
# Sau đó điền các giá trị cần thiết vào .env (GEMINI_API_KEY, APP_URL, v.v.)

# 3. Chạy chế độ phát triển (Frontend + Backend tại http://localhost:3000)
npm run dev
```

## 4. Kiểm tra, Build và Triển khai (Production)

```bash
# Kiểm tra kiểu TypeScript
npm run lint

# Build giao diện tĩnh vào thư mục dist/
npm run build

# Chạy production server
npm start
# (Nếu Node.js < 22.6 không chạy trực tiếp file .ts, dùng: npx tsx server.ts)
```

## 5. Biến môi trường tham khảo

Xem chi tiết trong `.env.example`:
- `GEMINI_API_KEY`: Khóa API Gemini (chỉ dùng phía server trong `server.ts`, không đưa ra client).
- `APP_URL`: Tên miền thực tế của website (dùng cho `sitemap.xml`, `robots.txt` và callback).
- `PORT`: Cổng chạy server (mặc định `3000`).
- `REWARD_SIGNING_SECRET`: Khóa ký bảo mật cho điểm thưởng vuốt mèo và lượt hỏi trợ lý (nếu triển khai production).
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: Cấu hình nếu sử dụng OAuth Google riêng.

## 6. Lưu ý Firebase

- File `firebase-applet-config.json` và `firestore.rules` đã được đính kèm sẵn.
- Nếu chuyển sang Firebase project riêng, hãy cập nhật cấu hình trong `firebase-applet-config.json` và deploy lại `firestore.rules`.
