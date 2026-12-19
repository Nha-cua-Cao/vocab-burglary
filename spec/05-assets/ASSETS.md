# Danh sách asset cần chuẩn bị

Đặt toàn bộ file vào thư mục `public/assets/` của repo app, đúng tên và đúng đường dẫn như bảng dưới. Trong lúc chưa có asset, app vẫn chạy bình thường: mascot sẽ hiện emoji 🦊/🐶 trong vòng tròn kính, logo hiện dạng chữ, còn nền dùng gradient CSS.

## 1. Dùng PNG có ổn không?

**PNG hoàn toàn ổn.** Không bắt buộc phải có SVG. Chỉ cần lưu ý mấy điểm sau:

| Tiêu chí | Yêu cầu |
|---|---|
| Kích thước mascot | **1024 × 1024 px** (vuông). Trên desktop app chỉ hiển thị mascot cao khoảng 180 px; với màn hình Retina 2–3x thì cần khoảng 540 px, nên 1024 px còn dư để không bị vỡ hình. |
| Nền | **Trong suốt** (PNG có kênh alpha). Nếu công cụ AI không xuất được nền trong suốt, hãy tạo trên nền trắng trơn rồi tách nền bằng Windows Photos, Canva, remove.bg hoặc Photoshop. |
| Bố cục | Nhân vật **toàn thân**, đứng giữa khung, chân cách đáy khoảng 4 %, chiếm khoảng 85 % chiều cao khung. **Mọi tư thế phải cùng tỷ lệ và cùng góc máy** (3/4 chính diện) để khi đổi tư thế nhân vật không bị "nhảy". |
| Hướng | Các tư thế *pointing* thì chỉ tay về **bên phải người xem**. App sẽ tự lật ngang khi cần chỉ sang trái. |
| Dung lượng | Nén mỗi ảnh xuống **dưới khoảng 250 KB** bằng TinyPNG hoặc Squoosh. |
| Màu | sRGB. Nhân vật sẽ đặt trên **nền đen kính**, nên cần **viền sáng (rim light) màu aqua/trắng** để không bị chìm vào nền. |
| Chữ | **Không có chữ hay số** trong hình. |

## 2. Mô tả nhân vật

### Kit, chú cáo (vai trò: người hướng dẫn, giải thích)
- **Ngoại hình:** cáo đỏ trẻ, dáng thon. Lông màu cam hổ phách, ngực, mõm và chóp đuôi màu kem. Bốn chân mang "tất" đen, chóp tai đen. Đuôi to và bông.
- **Mắt:** to, màu xanh ngọc lục bảo, có điểm sáng bóng.
- **Phụ kiện:** kính tròn gọng mảnh, mắt kính trong suốt ánh aqua. Quàng một chiếc khăn mỏng bán trong suốt màu xanh aqua, trông như làm bằng kính.
- **Tính cách:** thông minh, điềm tĩnh, thân thiện, kiểu "người thầy trẻ". Biểu cảm nhẹ nhàng, nụ cười tự tin.

### Mochi, chú chó (vai trò: cổ vũ, chúc mừng, động viên)
- **Ngoại hình:** cún con lông xù, mũm mĩm, màu **trắng kem** (lai Samoyed/Pomeranian). Chóp tai hơi xám nhạt, má phúng phính, đuôi cuộn bông.
- **Mắt:** tròn đen láy, long lanh. Hay lè chiếc lưỡi hồng nhỏ.
- **Phụ kiện:** khăn bandana màu **xanh lá chanh (lime) bóng như kính**.
- **Tính cách:** năng động, nhiệt tình, dễ thương, hay nhảy cẫng lên vui mừng.

> Hai nhân vật cố tình khác màu nhau (cam và trắng kem) để dễ phân biệt trên nền đen.

### Phong cách chung
3D cartoon bóng bẩy theo phong cách **Frutiger Aero** (thời Windows Vista/7): bề mặt mịn, ánh sáng mềm, có highlight bóng như kính, viền sáng aqua. Trẻ trung, thân thiện, giống hoạt hình 3D nhưng đơn giản hơn. Không dùng nét đen kiểu truyện tranh.

## 3. Bảng asset

| # | Đường dẫn / tên file | Kích thước | Mô tả |
|---|---|---|---|
| 1 | `mascot/mascot-fox-idle.png` | 1024×1024 | Kit đứng thả lỏng, mỉm cười nhẹ, hai tay buông tự nhiên |
| 2 | `mascot/mascot-fox-talking.png` | 1024×1024 | Kit đang nói, miệng hé, một tay hơi đưa lên |
| 3 | `mascot/mascot-fox-waving.png` | 1024×1024 | Kit vẫy tay chào, cười tươi |
| 4 | `mascot/mascot-fox-pointing.png` | 1024×1024 | Kit chỉ tay sang phải người xem, mắt nhìn theo hướng chỉ |
| 5 | `mascot/mascot-fox-explaining.png` | 1024×1024 | Kit cầm một chiếc máy tính bảng bằng kính phát sáng aqua (màn hình trống, không chữ), tay kia giơ lên như đang giảng bài |
| 6 | `mascot/mascot-fox-thinking.png` | 1024×1024 | Kit đặt tay lên cằm, mắt nhìn lên, vẻ suy nghĩ |
| 7 | `mascot/mascot-fox-happy.png` | 1024×1024 | Kit cười rạng rỡ, mắt híp lại |
| 8 | `mascot/mascot-fox-celebrating.png` | 1024×1024 | Kit nhảy lên, hai tay giơ cao, xung quanh có vài bong bóng kính lấp lánh |
| 9 | `mascot/mascot-fox-encouraging.png` | 1024×1024 | Kit giơ ngón cái hoặc nắm tay cổ vũ, nụ cười ấm áp |
| 10 | `mascot/mascot-fox-surprised.png` | 1024×1024 | Kit tròn mắt, tai dựng, miệng chữ "o" (dùng khi báo lỗi) |
| 11–20 | `mascot/mascot-dog-<pose>.png` | 1024×1024 | Mochi với **10 tư thế tương tự**: `idle, talking, waving, pointing, explaining, thinking, happy, celebrating, encouraging, surprised`. Riêng *explaining* thì Mochi cầm một tấm bảng kính trống, *celebrating* thì nhảy lên vẫy đuôi giữa confetti bóng bẩy. |
| 21 | `brand/logo-mark.png` | 512×512 | Biểu tượng app: quả cầu kính bóng màu đen ánh aqua, bên trong có bóng chữ "speech bubble" hoặc chiếc lá aqua, không chữ |
| 22 | `brand/logo-wordmark.png` | 1200×300 | Logo kèm chữ "Vocab Burglary" theo phong cách kính bóng, nền trong suốt. Có thể tự gõ chữ bằng Canva nếu AI vẽ chữ sai. |
| 23 | `brand/favicon.png` | 512×512 | Phiên bản đơn giản của logo-mark, rõ nét ở kích thước nhỏ |
| 24 | `brand/og-image.png` | 1200×630 | Ảnh chia sẻ mạng xã hội: nền đen kính và aurora aqua, có logo và hai mascot |
| 25 | `backgrounds/bg-aurora-dark.webp` (hoặc `.png`) | 2560×1440 | Hình nền: đen sâu, dải cực quang mềm màu aqua/xanh ngọc/xanh lá, vài đốm bokeh và bong bóng kính mờ. **Tối và ít chi tiết** để chữ trên đó dễ đọc. Không chữ. |
| 26 | `../data/courses/en-vi-b1-work-life/cover.webp` | 1280×720 | Ảnh bìa course mẫu: khung cảnh văn phòng hiện đại về đêm theo phong cách kính Aero, tông đen–aqua, có thể có Kit và Mochi. Không chữ. |

> Mỗi course mới cần **một ảnh bìa 1280×720** riêng; Course Builder sẽ tự cắt và nén ảnh này.

## 4. Gợi ý quy trình vẽ bằng AI

1. **Tạo "character sheet" trước:** một ảnh chỉ có nhân vật ở tư thế *idle*, nhìn từ 3/4 chính diện, trên nền trắng. Chọn bản ưng ý nhất để làm **ảnh tham chiếu**.
2. **Tạo từng tư thế:** đưa ảnh tham chiếu vào công cụ (tính năng image reference / edit) kèm câu lệnh đổi tư thế. Làm vậy giúp các tư thế giữ được cùng khuôn mặt, màu và phụ kiện.
3. **Tách nền và căn khung:** tách nền, đặt nhân vật vào khung 1024×1024 sao cho chân cách đáy khoảng 4 % và chiều cao như nhau giữa các tư thế. Có thể dùng một file Canva khung 1024×1024 làm mẫu chung.

**Câu lệnh mẫu cho Kit (tiếng Anh, dùng tốt cho hầu hết công cụ AI):**
```
Full-body 3D cartoon mascot of a young slender red fox named Kit, amber-orange fur with cream chest, muzzle and tail tip,
black paws and ear tips, big glossy emerald eyes, thin round glasses with aqua-tinted lenses, translucent aqua glass-like scarf.
Smart, calm, friendly teacher personality. Frutiger Aero style, glossy smooth surfaces, soft studio lighting, aqua rim light.
Three-quarter front view, centered, standing, plain white background, no text. Pose: <POSE>.
```

**Câu lệnh mẫu cho Mochi:**
```
Full-body 3D cartoon mascot of a chubby fluffy cream-white puppy named Mochi (Samoyed/Pomeranian mix), light grey ear tips,
round shiny black eyes, small pink tongue, curled fluffy tail, glossy lime-green glass-like bandana.
Energetic, cheerful, cute personality. Frutiger Aero style, glossy smooth surfaces, soft studio lighting, aqua rim light.
Three-quarter front view, centered, plain white background, no text. Pose: <POSE>.
```
Thay `<POSE>` bằng mô tả tư thế trong cột "Mô tả" ở bảng trên (dịch sang tiếng Anh).
