# Decor & Homestead System — Thiết kế chi tiết (Stillwater)

| | |
|---|---|
| **Tài liệu** | Hệ thống Trang trí: Nhà · Nội thất · Pet · Economy sink |
| **Phiên bản** | v0.3 (draft) |
| **Thuộc** | GDD Cozy Deck-Building Fishing — bổ sung cho Deck-Building & Economy |
| **Trạng thái** | Số liệu là đề xuất khởi điểm, cần chỉnh qua playtest |

---

## 1. Vì sao cần hệ thống Decor (vai trò thiết kế)

Trong game cozy, không phải ai cũng chơi để "mạnh hơn". Nhiều người chơi cozy có động lực chính là **thể hiện bản thân, chăm sóc không gian, sưu tầm** — chứ không phải tối ưu power. Hệ Decor phục vụ đúng nhóm này.

Về mặt economy, Decor tạo ra một **"sink" tiền tệ song song** với nâng cấp deck:

```
        ┌─ Deck upgrade (power) → cho người thích tiến trình/thử thách
Tiền ───┤
        └─ Decor/Homestead (cosmetic) → cho người thích thư giãn/sưu tầm
```

**Lợi ích kép:**
- Người chơi **luôn có thứ để tiêu tiền vào**, kể cả khi deck đã max → giữ chân lâu dài (giải quyết vấn đề "hết mục tiêu" ở late-game).
- Tách bạch rõ **power (deck) vs cosmetic (decor)** — cosmetic **không ảnh hưởng sức mạnh** (không pay-to-win), đúng tinh thần cozy.

---

## 2. Cấu trúc không gian (Homestead)

Người chơi sở hữu một **căn nhà bên hồ (lakeside cabin)** làm không gian cá nhân để trang trí.

| Khu vực | Nội dung trang trí |
|---|---|
| **Ngoại thất nhà (Exterior)** | Kiểu nhà, mái, cửa, sơn tường, sân vườn |
| **Nội thất (Interior)** | Bàn ghế, tủ, thảm, đèn, tranh treo tường, kệ trưng bày |
| **Bến câu riêng (Private Dock)** | Trang trí bến, ghế câu, ô dù, đèn lồng |
| **Sân vườn (Yard)** | Cây cối, hoa, hàng rào, tiểu cảnh, hồ cá mini |
| **Pet** | Thú cưng đi lại quanh nhà (chó, mèo, vịt...) |

---

## 3. Các loại vật phẩm Decor (Categories)

### 3.1 Kiến trúc (Structure) — thay đổi khung nhà
| Loại | Ví dụ | Ghi chú |
|---|---|---|
| Nhà (House shell) | Cabin gỗ, nhà đá, nhà sàn ven hồ | Mua 1 lần, đổi tổng thể diện mạo |
| Cửa (Door) | Cửa gỗ, cửa vòm, cửa kính | Cosmetic |
| Mái (Roof) | Mái ngói, mái tranh, mái xanh rêu | Cosmetic |

### 3.2 Nội thất (Furniture)
| Loại | Ví dụ |
|---|---|
| Bàn ghế | Bàn ăn, ghế bập bênh, sofa |
| Lưu trữ/trưng bày | Tủ, kệ sách, **kệ trưng bày cá** (xem mục 5) |
| Ánh sáng | Đèn dầu, đèn treo, nến |
| Trang trí tường/sàn | Tranh, thảm, giấy dán tường |

### 3.3 Ngoại cảnh (Outdoor)
| Loại | Ví dụ |
|---|---|
| Thực vật | Cây, bụi hoa, chậu cảnh |
| Cấu trúc sân | Hàng rào, lối đi, xích đu, ghế băng |
| Tiểu cảnh | Hồ cá mini, đài phun nước, cối xay nước |

### 3.4 Pet (Thú cưng)
| Loại | Ví dụ | Đặc điểm |
|---|---|---|
| Pet cơ bản | Chó, mèo, vịt | Đi lại quanh nhà, tạo sức sống |
| Pet hiếm | Cáo, cú, cá koi (trong hồ mini) | Sưu tầm, hiệu ứng dễ thương |

> **Lưu ý về Pet:** giữ pet **thuần cosmetic** cho MVP (chỉ đi lại, tạo không khí). KHÔNG gắn pet với buff câu cá — nếu pet cho buff, nó trở thành "power" và phá vỡ ranh giới cosmetic/power. (Có thể cân nhắc buff **rất nhẹ mang tính vui** ở bản sau — xem Open Question.)

---

## 4. Độ hiếm & Bộ sưu tập theo chủ đề (Themes)

Decor không chia theo "sức mạnh" mà theo **chủ đề (theme)** và **độ hiếm thẩm mỹ**:

| Độ hiếm | Ý nghĩa | Nguồn |
|---|---|---|
| Thường | Vật phẩm cơ bản, luôn có ở shop | Coin |
| Đặc biệt (Seasonal) | Theo mùa/sự kiện, có thời hạn | Coin/Trophy, event |
| Hiếm (Prestige) | Phần thưởng thành tựu | Trophy, fish log milestone |

**Bộ sưu tập theo chủ đề (Theme Sets):** vd "Rustic Cabin", "Zen Garden", "Nautical", "Autumn". Sưu tầm đủ 1 set → mở khóa phần thưởng thẩm mỹ đặc biệt (vd hiệu ứng ánh sáng riêng cho căn nhà). Đây là **meta-goal sưu tầm** rất hợp cozy — người chơi có mục tiêu dài hạn mà không cần cạnh tranh.

---

## 5. Kết nối Decor với gameplay câu cá (điểm hay nhất)

Decor không nên tách rời hoàn toàn khỏi câu cá — nên có **cầu nối nhẹ** tạo cảm giác "thành quả câu cá được trưng bày":

**Kệ trưng bày cá (Fish Display / Trophy Wall):**
- Người chơi câu được cá hiếm → có thể **trưng bày trong nhà** (dạng tranh cá, cá nhồi, hoặc bể cá).
- Vừa là decor, vừa là **cách khoe thành tựu sưu tầm** — kết nối trực tiếp với fish log.
- Cá càng hiếm/càng to → vật trưng bày càng ấn tượng → động lực câu cá hiếm tăng lên (không vì power mà vì "để trưng").

**Hồ cá mini trong sân:** thả cá đã câu vào hồ cảnh riêng — cá bơi lội, tạo không gian sống động. Một dạng "chăm sóc" nhẹ nhàng đặc trưng cozy.

Đây là **vòng lặp cảm xúc phụ** ngoài power: *câu cá đẹp → trưng bày → ngắm nhìn thành quả → muốn câu con đẹp hơn nữa*.

---

## 6. Economy — tích hợp Decor vào cấu trúc tiền tệ

Dùng lại **2 tiền tệ** đã lập (Coin + Trophy), thêm quy tắc cho Decor:

| Loại Decor | Tiền dùng |
|---|---|
| Nội thất/ngoại cảnh thường | 🪙 Coin |
| Nhà (structure) nâng cấp lớn | 🪙 Coin (số lượng lớn) |
| Pet cơ bản | 🪙 Coin |
| Decor Seasonal/Prestige | 🏆 Trophy |
| Pet hiếm | 🏆 Trophy |

### 6.1 Bảng giá đề xuất (khởi điểm)

| Vật phẩm | Giá |
|---|---|
| Nội thất nhỏ (ghế, đèn, chậu cây) | 50-200 🪙 |
| Nội thất lớn (sofa, tủ, kệ trưng bày) | 300-800 🪙 |
| Đổi kiểu nhà (house shell) | 2000-5000 🪙 |
| Pet cơ bản | 500-1500 🪙 |
| Decor Seasonal | 800 🪙 hoặc 5-15 🏆 |
| Decor/Pet Prestige | 20-50 🏆 |

**Tám món đã làm trong `cozy_fishing_v17.html`:**

| Món | Giá | Nhóm | Khớp khoảng? |
|---|---|---|---|
| Chậu cây 🪴 | 150 🪙 | Nội thất nhỏ | ✅ |
| Ghế bập bênh 🪑 | 180 🪙 | Nội thất nhỏ | ✅ |
| Đèn dầu 🪔 | 220 🪙 | Nội thất nhỏ | ⚠️ vượt 20 🪙 |
| Thảm dệt 🟫 | 340 🪙 | Nội thất lớn | ✅ |
| Kệ trưng bày cá 🐟 | 620 🪙 | Nội thất lớn | ✅ |
| Ghế sofa 🛋️ | 700 🪙 | Nội thất lớn | ✅ |
| Vịt 🦆 | 900 🪙 | Pet cơ bản | ✅ |
| Mèo 🐈 | 1200 🪙 | Pet cơ bản | ✅ |

Chỉ đèn dầu lệch nhẹ khỏi khoảng thiết kế — không đáng sửa, nhưng nếu muốn chặt chẽ thì hạ xuống 200 🪙.

**Chưa có:** đổi kiểu nhà, decor Seasonal, decor/pet Prestige — cả ba đều cần thứ chưa tồn tại (nhiều house shell, hệ sự kiện, hoặc Trophy dư dả).

### 6.2 Vì sao Decor là "sink" quan trọng cho sức khỏe economy

Không có sink cosmetic, người chơi sẽ **tích Coin vô hạn** sau khi max deck → tiền mất giá trị → mất động lực câu cá. Decor hút lượng Coin dư thừa này, giữ **tiền luôn có giá trị** xuyên suốt vòng đời game.

```
Coin thu vào (câu cá)
   ├─→ Deck upgrade (sink 1 — power, có trần khi max)
   └─→ Decor (sink 2 — cosmetic, GẦN NHƯ VÔ HẠN nội dung)
```

Decor là sink **không có trần** (luôn có thể ra thêm nội dung mới qua update) → giải quyết bài toán "late-game hết chỗ tiêu tiền" tốt hơn deck (vốn có trần khi đã max).

---

## 7. Monetization (nếu thương mại hóa)

Decor là **mảnh ghép monetization lý tưởng cho cozy** — vì bán cosmetic không phá vỡ cân bằng gameplay:

- **DLC gói theme:** bán bộ decor theo chủ đề (Nautical Pack, Zen Garden Pack...) — đúng mô hình DLC nội dung mà khán giả cozy ưa chuộng.
- **Cosmetic premium:** pet đặc biệt, nhà giới hạn — bán trực tiếp, không ảnh hưởng power.
- **Tránh:** không khóa decor cơ bản sau paywall (gây ức chế), không loot box decor ngẫu nhiên (phá cảm giác cozy). Bán trực tiếp, thấy gì mua nấy.

---

## 8. Scope MVP cho Decor

Decor **không phải ưu tiên số 1** — làm sau khi core câu cá + deck đã vui. Thứ tự đề xuất:

1. **1 căn nhà + ~10 món nội thất cơ bản** đặt được (drag & drop). Đủ để test cảm giác "trang trí". — ⚠️ **Làm một nửa:** đã có nhà + 8 món, nhưng **chưa đặt được**. Món mua xong tự xếp thành hàng, người chơi không di chuyển hay xoay được gì.
2. **Kệ trưng bày cá** — cầu nối với fish log (điểm khác biệt đáng làm sớm). — ⚠️ **Mới có cái vỏ:** đã bán được kệ 620 🪙 nhưng nó **chưa nối với sổ cá**, mua về chỉ là một biểu tượng 🐟 đứng cạnh các món khác.
3. **1-2 pet cơ bản** đi lại quanh nhà. — ⚠️ Đã có mèo và vịt, nhưng **đứng yên**, chưa đi lại.
4. **Mở rộng:** thêm theme set, seasonal, pet hiếm, sân vườn, hồ cá mini. — ⬜ Chưa làm.

> **Cả ba bước đầu đều đang dừng ở mức "mua được nhưng chưa sống".** Đây đúng là điều cảnh báo ngay dưới đây nói tới: hiện có 8 món mà thao tác chưa có gì. Theo đúng lời cảnh báo đó, **việc kế tiếp của hệ decor không phải thêm món thứ 9**, mà là làm cho 8 món hiện có đặt được và pet đi lại được. Riêng kệ trưng bày cá thì nối vào fish log — vì đó là thứ khiến decor gắn với việc câu cá chứ không chỉ là chỗ tiêu tiền.

> Cảnh báo scope: hệ decor **rất dễ phình to** về khối lượng art asset (mỗi món là 1 asset). Với nguồn lực nhỏ, bắt đầu ít món nhưng **đặt/xoay/di chuyển mượt** quan trọng hơn nhiều món mà thao tác cùi.

---

## 9. Open Questions (cần chốt)

1. **Pet có buff gì không?** — thuần cosmetic (khuyến nghị cho MVP), hay buff nhẹ mang tính vui (vd pet mèo **+2 Luck** — lưu ý Luck tính bằng **điểm**, không phải %)? Nếu có buff, cần cân nhắc kỹ vì phá ranh giới cosmetic/power.
2. **Đặt decor tự do (free placement) hay theo ô (grid slot)?** — free placement linh hoạt hơn nhưng khó code/khó mượt hơn trên mobile; grid dễ làm hơn.
3. **Có cho người khác xem nhà mình không** (social/visit)? — tăng động lực trang trí ("để khoe") nhưng cần tính năng online, tăng scope đáng kể. Có thể để bản sau.
4. **Fish Display giới hạn số cá trưng bày** không, hay trưng được tất cả? Ảnh hưởng cảm giác sưu tầm.
5. **Có gộp Decor vào cùng "Trophy" hay tạo tiền tệ thứ 3** riêng cho cosmetic (vd "Decor Token")? — thêm tiền thứ 3 cho phép cân bằng riêng nhưng làm economy phức tạp hơn.
