# GUIDE: Build, chạy, test và deploy Vocab Burglary trên máy khác

Hướng dẫn từng bước để đưa project lên một máy mới, build, chạy thử, test và deploy lên GitHub Pages.

> Lưu ý: các lệnh dưới đây phải chạy trên **máy được phép thực thi** (không phải môi trường bị hạn chế của Claude Code).

---

## 1. Yêu cầu cài đặt

| Công cụ | Phiên bản | Kiểm tra |
|---|---|---|
| Node.js | **>= 20** (CI dùng 22) | `node -v` |
| npm | đi kèm Node | `npm -v` |
| Git | bất kỳ bản mới | `git --version` |
| Trình duyệt | **Microsoft Edge (Windows 11)** được khuyến nghị (nhiều giọng đọc TTS nhất) | |
| Tài khoản GitHub | repo **public** để dùng Pages miễn phí | |

Cài Node.js: https://nodejs.org (chọn bản LTS 22), hoặc dùng `nvm` / `fnm`.

---

## 2. Lấy source code về máy mới

### Cách A: Repo đã có trên GitHub

```bash
git clone https://github.com/<user>/<repo>.git
cd <repo>
```

### Cách B: Chưa có repo (copy thư mục từ máy cũ)

1. Copy toàn bộ thư mục project sang máy mới. **Không cần** copy `node_modules/` và `dist/`.
2. Tạo repo trống trên GitHub (public), rồi:

```bash
cd vocab-burglary
git init -b main
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```

> Kiểm tra `.gitignore` đã loại `node_modules/` và `dist/` trước khi `git add .`.

---

## 3. Cài dependency

```bash
npm ci
```

`npm ci` cài đúng phiên bản trong `package-lock.json` (giống CI). Nếu thư mục không có `package-lock.json` thì dùng `npm install`.

---

## 4. Chạy ở chế độ phát triển

```bash
npm run dev
```

Mở địa chỉ Vite in ra (thường là http://localhost:5173/). App dùng HashRouter nên URL có dạng `http://localhost:5173/#/...`.

Một số điểm cần biết khi chạy thử:

- Các ảnh asset (vd. `bg-aurora-dark.webp`, mascot) có thể chưa tồn tại: app sẽ hiển thị fallback (gradient, placeholder).
- TTS/ASR phụ thuộc trình duyệt. Firefox không có nhận dạng giọng nói (có nút Skip).
- Chấm điểm AI cần **Gemini API key** của chính bạn. Key được hỏi một lần trong hộp thoại chấm điểm và lưu trong IndexedDB trên trình duyệt đó.
- Dữ liệu học (tiến độ, nháp, key) nằm trong IndexedDB của từng trình duyệt/máy. Muốn chuyển sang máy khác: dùng chức năng **Export / Import** trong Settings.

---

## 5. Kiểm tra dữ liệu, test, lint

```bash
npm run validate   # JSON Schema + kiểm tra ngữ nghĩa cho public/data
npm test           # Vitest (unit test, chạy một lần)
npm run lint       # ESLint (tùy chọn)
```

Một lệnh test đơn lẻ:

```bash
npx vitest run src/engine/session-order.test.ts
```

Chế độ watch khi đang sửa code:

```bash
npx vitest
```

Kỳ vọng: tất cả test pass, `validate` không báo lỗi. Nếu lỗi, đọc thông báo (tên file + đường dẫn JSON) rồi sửa dữ liệu trong `public/data/`.

---

## 6. Build production

```bash
npm run build
```

Lệnh này chạy lần lượt:

1. `npm run catalog`: sinh `public/data/catalog.json` từ các course (**không sửa tay file này**).
2. `npm run validate`: kiểm tra schema và nội dung.
3. `tsc -b`: kiểm tra kiểu TypeScript (strict).
4. `vite build`: xuất ra thư mục `dist/`.

Xem thử bản build:

```bash
npm run preview
```

Mở địa chỉ được in ra (thường http://localhost:4173/). Vì `base: './'` nên có thể host `dist/` ở bất kỳ sub-path nào.

---

## 7. Deploy lên GitHub Pages

### 7.1. Cách khuyến nghị: GitHub Actions (tự động)

Workflow nằm ở `.github/workflows/deploy.yml`: chạy `npm ci`, `npm test`, `npm run build`, rồi deploy `dist/`.

1. Đảm bảo code đã push lên GitHub, nhánh **`main`** (workflow chỉ chạy khi push vào `main` hoặc chạy tay).
2. Vào repo trên GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push lên `main` (hoặc vào tab **Actions → Deploy to GitHub Pages → Run workflow**).
4. Theo dõi tab **Actions**: job `build` rồi `deploy` phải xanh.
5. Truy cập `https://<user>.github.io/<repo>/`.

Deep link ví dụ: `https://<user>.github.io/<repo>/#/course/en-vi-b1-work-life`.

Nếu workflow lỗi:

| Triệu chứng | Cách xử lý |
|---|---|
| `npm ci` lỗi do thiếu lockfile | Chạy `npm install` ở máy local, commit `package-lock.json` |
| `npm test` hoặc `validate` fail | Chạy lại local, sửa theo log |
| Deploy báo lỗi quyền / Pages chưa bật | Kiểm tra Settings → Pages → Source = GitHub Actions |
| Repo private bị chặn Pages | Chuyển repo sang public hoặc dùng gói GitHub hỗ trợ Pages cho private |
| Trang trắng | Kiểm tra `base: './'` trong `vite.config.ts` và dùng HashRouter (đã cấu hình sẵn) |

Pull request chạy `.github/workflows/validate-pr.yml` (`validate` + `test`) để kiểm tra trước khi merge.

### 7.2. Cách dự phòng: deploy thủ công bằng nhánh `gh-pages`

Dùng khi không muốn/không thể dùng Actions.

```bash
npm run deploy:manual
```

Lệnh này build rồi đẩy `dist/` lên nhánh `gh-pages` (dùng package `gh-pages`, cần đã đăng nhập git/GitHub trên máy). Sau đó:

1. **Settings → Pages → Source: Deploy from a branch**.
2. Chọn branch `gh-pages`, folder `/ (root)`.
3. Truy cập `https://<user>.github.io/<repo>/` sau vài phút.

### 7.3. Cách cuối: upload tay

Chạy `npm run build`, rồi upload nội dung thư mục `dist/` lên bất kỳ static host nào (hoặc commit vào nhánh Pages).

---

## 8. Checklist xác minh sau deploy (thủ công)

- [ ] `npm ci && npm run build && npm test` đều pass trên máy mới.
- [ ] Trang chủ tải được, thẻ khóa học hiển thị (asset thiếu thì có fallback).
- [ ] Mở khóa học `en-vi-b1-work-life`, bấm **Bắt đầu học**, session đầu là `1st_Unit01`.
- [ ] Hoàn thành được các lesson 1–4 của unit 01–02.
- [ ] Reload giữa chừng không mất nháp.
- [ ] Không có thanh cuộn của trang (chỉ từng vùng riêng cuộn).
- [ ] Export / Import tiến độ hoạt động.
- [ ] Mở link GitHub Pages trực tiếp ở tab mới và đường dẫn `#/...` vẫn vào đúng trang.

Xem thêm [README.md](README.md) và [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

---

## 9. Thêm khóa học mới (tóm tắt)

1. Chép thư mục khóa học xuất từ Course Builder vào `public/data/courses/<courseId>/`.
2. `npm run build` (tự sinh lại `catalog.json` và validate).
3. Commit, push lên `main`: CI tự deploy.

---

## 10. Các lệnh thường dùng

| Lệnh | Tác dụng |
|---|---|
| `npm ci` | Cài dependency theo lockfile |
| `npm run dev` | Dev server |
| `npm run catalog` | Sinh `catalog.json` |
| `npm run validate` | Kiểm tra schema + nội dung |
| `npm test` | Chạy Vitest |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run build` | catalog, validate, tsc, vite build |
| `npm run preview` | Chạy thử `dist/` |
| `npm run deploy:manual` | Build và đẩy lên nhánh `gh-pages` |
