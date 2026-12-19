# Vocab Burglary: Bộ đặc tả, dữ liệu mẫu và prompt

Ứng dụng học ngoại ngữ chạy hoàn toàn trên GitHub Pages và trình duyệt (IndexedDB + Gemini API do người học tự cung cấp key). Phong cách Frutiger Aero, tông đen kính bóng bẩy, có hai mascot là cáo Kit và chó Mochi.

## Nội dung

| Thư mục | Nội dung |
|---|---|
| `01-db-design/` | Thiết kế DB NoSQL dạng JSON: tổng quan và sơ đồ quan hệ (`00`), mô tả từng entity (`01`), cú pháp đánh dấu nội dung (`02`), thiết kế IndexedDB và máy trạng thái tiến độ (`03`), thuật toán sắp xếp session (`04`), cùng **13 JSON Schema** trong `schemas/` |
| `02-sample-data/public/data/` | Dữ liệu mẫu: course EN→VI gồm **2 unit đầy đủ** (mỗi unit 15 từ × 4 ví dụ, 3 ngữ pháp, 180 bài tập, 1 bài nghe–nói, 1 bài đọc–viết) và 13 unit ở trạng thái `planned`; kèm `app-config`, `catalog`, chuỗi giao diện `vi`, kịch bản mascot `vi` |
| `03-reference-code/` | Code tham chiếu **đã chạy thử**: thuật toán RandomWalk, parser markup, ngắt trang mascot, dựng prompt Gemini động, script kiểm tra dữ liệu, script sinh catalog |
| `04-prompts/00-all-in-one.md` | Prompt duy nhất để dựng toàn bộ app, dành cho AI đủ mạnh |
| `04-prompts/features/01…17` | 17 prompt nhỏ theo từng tính năng, chạy lần lượt (luôn đính kèm `00-shared-context.md`) |
| `04-prompts/course-builder/` | Prompt dựng **Course Builder** cho cộng đồng giảng viên, xuất zip course để commit hoặc tạo PR |
| `05-assets/ASSETS.md` | Danh sách hình ảnh cần chuẩn bị, tên file, kích thước, mô tả nhân vật và câu lệnh mẫu để vẽ bằng AI |

## Cách dùng prompt
1. Tạo repo **public** trên GitHub. GitHub Actions dùng runner chuẩn miễn phí cho repo public, nên build và deploy không mất phí.
2. Đính kèm cho AI các thư mục `01`, `02`, `03` và file `05-assets/ASSETS.md`.
3. Nếu AI đủ mạnh, dùng `00-all-in-one.md`. Nếu không, chạy `features/01` → `17` theo thứ tự, mỗi lần dán `00-shared-context.md` trước rồi mới dán prompt tính năng.
4. Course Builder chạy sau khi app đã có prompt 01–03 (vì dùng chung code).

## Các quyết định đã chốt (và điểm khác so với yêu cầu ban đầu)

| Chủ đề | Quyết định |
|---|---|
| Tech stack | Vite + React + TypeScript. GitHub Actions build và deploy (miễn phí với repo public). Phương án dự phòng không cần CI: build trên máy rồi đẩy `dist/` lên nhánh `gh-pages` (output chỉ vài file). |
| Thứ tự session | Giữ **nguyên luật** của thuật toán RandomWalk anh/chị gửi, nhưng đổi cách tìm sang **DFS ngẫu nhiên có quay lui**. Lý do: random walk thuần cần trung vị khoảng 2.000 lần chạy lại cho 15 unit và vẫn thất bại khoảng 38 % số seed khi giới hạn 5.000 lần. Bản DFS thành công 500/500 seed, mỗi lần dưới 0,5 giây. Thứ tự ví dụ anh/chị gửi được xác nhận là hợp lệ. |
| Số unit | Với lịch mặc định `[1,3,5]/[2,6,13]`, course có **≤ 5 unit thì không có thứ tự hợp lệ**, còn 9–12 unit thì rất khó tạo. **Nên cố định 15 unit.** Mỗi course có sẵn 20 thứ tự dự phòng (`sessionOrderPresets`). |
| Đáp án MCQ | Lưu tách `answer` + 3 `distractors`, nên người làm data không thể vô tình để đáp án đúng ở vị trí đầu. Client tự shuffle và lưu lại thứ tự đã shuffle. |
| Bài tập lesson 2 | Sinh tự động từ 3–4 ví dụ không dùng cho flashcard. Mỗi lần làm gồm 4 dạng × 5 câu, không lặp câu trong một lần làm, ưu tiên câu chưa từng làm. |
| Ngắt câu mascot | Kết hợp hai cách: ưu tiên `pages[]` do người làm data tự khai báo; nếu không có thì tự ngắt theo câu bằng `Intl.Segmenter` (tối đa 160 ký tự/trang). |
| Gemini | Popup nhập key chỉ hiện khi **chưa có key**. Đã có key thì chấm bằng AI ngay. Nếu lỗi thì báo lỗi và mở lại popup (key được điền sẵn, có thể sửa). Không có màn hình xem/xóa key. |
| Model Gemini mặc định | **Đổi từ `gemini-2.5-flash` sang `gemini-3.5-flash-lite`**, tự chuyển sang `gemini-3.8-flash` rồi `gemini-2.5-flash` nếu model trước trả lỗi 404. Lý do: Google hiện chỉ mở dòng 2.5 cho người đã dùng trước đó và khuyến nghị dự án mới dùng 3.5 Flash-Lite hoặc 3.8 Flash. Danh sách này cấu hình trong `app-config.json`. |
| Ngưỡng "kết quả tốt" | Có rubric: đạt ≥ 60 % tiêu chí. Không rubric: ≥ 60 % số câu đạt. Chính tả và trắc nghiệm: sai dưới 2 câu. |
| Chấm chính tả | Không phân biệt hoa/thường, bỏ qua dấu câu, chấp nhận các đáp án thay thế khai báo trong data. |
| Khi bỏ qua phần nói | Lesson vẫn được tính là hoàn thành. |
| Tiến độ | Có sao lưu (không bao gồm API key), khôi phục, đặt lại từng course, xóa toàn bộ. Course đã hoàn thành thì được ôn bất kỳ bài nào trong 60 bài, hoặc bấm "Ôn ngẫu nhiên"; số lần làm khi ôn không giới hạn. |
| Màn hình hẹp | Dưới 1024 px, hai khung trái/phải chuyển thành tab. Trang tổng thể vẫn không cuộn. |

## Kiểm tra đã chạy
- 17 file dữ liệu mẫu hợp lệ với JSON Schema; `validate-content.mjs` báo 0 lỗi, 0 cảnh báo; khi cố tình làm hỏng dữ liệu, script bắt được lỗi.
- Thuật toán session order: thứ tự ví dụ của anh/chị hợp lệ; 500/500 seed sinh thành công và đều khác nhau.
- Phần dựng prompt Gemini và cơ chế chuyển model khi gặp 404 đã được thử với fetch giả lập.
