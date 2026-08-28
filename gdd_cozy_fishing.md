# GDD — Cozy Deck-Building Fishing (Working Title: "Stillwater")

| | |
|---|---|
| **Tài liệu** | Game Design Document — bản prototype/MVP |
| **Phiên bản** | v0.5 (draft) |
| **Thể loại** | Cozy · Deck-building · Fishing · Casual |
| **Nền tảng đề xuất** | Mobile (portrait), một tay |
| **Tham chiếu** | The Derby At Stillwater Creek (bản gốc PC); Dredge, Dave The Diver (tham khảo tông) |
| **Đối tượng làm** | Prototype cho 1 người / nhóm nhỏ, dựng bằng Unity + Claude Code |
| **Tài liệu con** | `spec_fishing_onetap.md` (nhịp câu) · `deckbuilding_detail.md` · `decor_system.md` |
| **Bản dựng** | `cozy_fishing_v17.html` — prototype chơi được (Three.js). `stillwater-core/` — core headless C# cho Unity |

> **Ghi chú nguồn:** Bản gốc "The Derby At Stillwater Creek" là game PC. GDD này **thích nghi lại cho mobile + nguồn lực nhỏ**, không sao chép nguyên bản — giữ ý tưởng cốt lõi (cozy + deck-building + câu cá), điều chỉnh scope cho khả thi.

---

## 1. Tầm nhìn (Vision)

Một game câu cá **thư giãn** nơi người chơi xây "bộ bài" trang bị (cần, dây, lưỡi, mồi, thẻ đặc biệt), ra hồ câu cá, và tham gia giải Stillwater Cup — hoặc chỉ câu cho vui. Tinh thần cốt lõi: **low-stakes, không áp lực, câu vì yêu thích**, đúng chất cozy đang được thị trường ưa chuộng.

**Hai chế độ chơi song song** (đây là điểm hay nhất của game gốc, nên giữ):
- **Tournament (giải đấu):** có tính giờ, có đối thủ, có giải thưởng — cho người thích thử thách nhẹ.
- **Free Fishing (câu tự do):** không giờ, không áp lực, câu thư giãn rồi bán cá — cho người chỉ muốn chill.

Việc có cả 2 chế độ giúp game vừa giữ được tệp cozy thuần (chỉ chơi free) vừa có lớp "mục tiêu" cho người thích tiến trình (tournament) — mà không ép ai vào cạnh tranh.

---

## 2. Core Loop

```
Chuẩn bị (build deck + trang bị thuyền)
        ↓
Ra hồ → Đọc khu vực (cá ở đâu?) → Chọn trang bị đúng lúc → Câu
        ↓
Nhận cá (thường + hiếm) → Bán ở bến / hoàn thành vòng giải
        ↓
Kiếm tiền + thẻ trang bị mới → Nâng cấp deck
        ↓
        ⟲ quay lại chuẩn bị, hồ khó hơn / giải cao hơn
```

**Vòng lặp cảm xúc:** hồi hộp nhẹ khi chờ cá cắn câu → thỏa mãn khi kéo được cá hiếm → hài lòng khi deck mạnh dần lên. Không có "thua đau" — kể cả tournament thua vẫn được giữ cá đã câu.

---

## 3. Hệ thống Deck-Building (lõi chiến thuật)

Đây là phần bạn có lợi thế nhất (kinh nghiệm deck-building từ Project A).

**Thẻ trang bị (Equipment Cards)** — mỗi thẻ buff/debuff một chỉ số câu:
- **Cần câu (Rod):** chỉ số nền.
- **Dây (Line):** ảnh hưởng độ bền / cá lớn.
- **Lưỡi (Hook):** Catch Rate — độ rộng cửa sổ giật.
- **Mồi (Bait):** thu hút loại cá cụ thể.
- **Reel:** tốc độ kéo.
- **Thẻ đặc biệt (instant-effect):** dùng 1 lần trong lượt (vd "tăng may mắn 10s").
- **Thẻ vật phẩm hiếm (rare item):** hiệu ứng mạnh, khó kiếm.

**Chỉ số chính mà deck tác động — 5 chỉ số** (định nghĩa đầy đủ ở `deckbuilding_detail.md` §1):
Catch Rate · Luck · Speed · Lure Power · Line Strength.

**Nguồn thẻ:** mua ở shop (bằng tiền bán cá) hoặc rơi ra khi câu được cá. Càng chơi càng mở rộng "hộp đồ nghề".

**Chiến thuật cốt lõi:** mỗi loại cá có **khu vực yêu thích + lưỡi/mồi ưa thích** riêng. Người chơi phải build deck và chọn trang bị đúng lúc theo loại cá muốn săn. Đây là "chiều sâu ẩn" khiến game không nhàm dù nhịp chậm.

> **Lưu ý scope cho MVP:** bản prototype đầu tiên chỉ cần **1 loại mỗi category** (1 rod, 2-3 hook, 2-3 bait) + 3-4 loại cá. Không cần cả "hộp đồ nghề khổng lồ" như bản full ngay từ đầu.

---

## 4. Hệ thống Câu cá (Fishing)

**Đọc khu vực (Read the area):** khi ra hồ, người chơi quan sát để đoán cá ẩn ở đâu — bụi lau, gỗ chìm, vùng nông, vùng sâu, đám sen. Mỗi loại cá có "vùng tụ" riêng.

**Bảng vùng tụ — số liệu thật đang chạy trong `cozy_fishing_v17.html`:**

Người chơi lái thuyền tới một vùng; đứng trong vùng nào thì trọng số ra cá của vùng đó được nhân lên. Vùng không nhân gì cho loài nào thì loài đó vẫn ra theo trọng số nền.

| Vùng | Nhìn ra sao trong game | cá hồi | cá trê | cá tầm | cá thần | cá trăng |
|---|---|---|---|---|---|---|
| Mặt hồ trống | không có gì đặc biệt | — | — | — | — | — |
| Bụi lau | đám cỏ lau mọc dày | **×2.6** | — | — | — | — |
| Gỗ chìm | thân cây đổ nằm dưới nước | ×1.7 | ×2.0 | — | — | — |
| Vùng nông | cỏ thấp, nước cạn | — | **×2.4** | — | — | — |
| Đám sen | lá sen tròn nổi mặt nước | — | — | **×3.4** | **×2.6** | **×3.0** |

Trọng số nền của năm loài là 60 · 25 · 12 · 3 · 2, và Luck cộng thêm vào ba loài hiếm (`+0.06` cho cá tầm và cá thần, `+0.08` cho cá trăng). Nghĩa là **đám sen là nơi duy nhất săn được cá hiếm một cách có chủ đích** — đây chính là chỗ "đọc khu vực" biến thành quyết định thật, chứ không phải trang trí.

**Vùng là một trong bốn trục quyết định bảng cá**, cả bốn nhân với nhau:

| Trục | Người chơi điều khiển bằng | Trả lời câu hỏi |
|---|---|---|
| **Vùng** | lái thuyền | săn **ở đâu** |
| **Mồi** | ô Mồi trong deck | săn **con gì** (`deckbuilding_detail.md` §4.4) |
| **Bùa** | ô Bùa trong deck | luật riêng của thẻ (§4.6) |
| **Thời tiết** | không điều khiển được — đổi mỗi ngày | §4.1 dưới đây |

Ba trục đầu do người chơi chọn nên **chuyên hoá cộng dồn**: đúng mồi + đúng vùng đưa cá trê từ 17% lên 64%.

> **Nguyên tắc khi thêm vùng/loài mới:** mỗi loài nên có **đúng một vùng là tốt nhất** cho nó, và ít nhất một vùng chia sẻ với loài khác (như Gỗ chìm ở trên). Nếu mọi loài đều có vùng riêng biệt hoàn toàn thì việc chọn vùng thành thao tác máy móc; nếu vùng nào cũng ra được mọi loài thì việc chọn vùng thành vô nghĩa.

### 4.1 Thời tiết theo ngày

Mỗi ngày trong game có một kiểu thời tiết, roll khi người chơi ngủ ở nhà. Đây là **lớp biến thiên của game**: cùng một vòng lặp câu cá, nhưng luật đổi mỗi ngày nên không ngày nào giống ngày nào.

| Thời tiết | Tần suất | Cửa sổ giật | Thời gian chờ | Cá hiếm | Giá bán |
|---|---|---|---|---|---|
| ☀️ Trời quang | 34% | — | — | — | — |
| 🌫️ Sương mù | 22% | **−12%** | — | **+75%** | — |
| 🪷 Lặng gió | 20% | — | **+25%** | — | **+30%** |
| 🌦️ Mưa phùn | 18% | — | **−28%** | **−45%** | **−15%** |
| 🌕 Đêm trăng | 6% | **−10%** | +10% | +30% | +15% |

🌕 Đêm trăng còn nhân riêng cá trăng **×4** — đây là ngày để săn loài khó nhất (3.5% → 13.6% ở đám sen).

**Không kiểu nào thuần buff.** Mỗi kiểu vừa cho vừa lấy: sương mù cho nhiều cá hiếm nhưng bóp cửa sổ giật; mưa phùn cho cá cắn dồn dập nhưng toàn cá thường và bán rẻ. Đây là ràng buộc bắt buộc — nếu một kiểu chỉ toàn có lợi thì nó là power-creep chứ không phải chiều sâu, và người chơi sẽ chỉ chờ đúng ngày đó mới chơi.

**Ngày 1 luôn là Trời quang** — không quăng luật lạ vào mặt người chơi mới ngay lượt đầu.

> **Vì sao thời tiết chứ không phải thêm thao tác:** cách rẻ nhất để tạo biến thiên là đổi **luật của phiên chơi**, không phải thêm nút cho người chơi học. Người chơi vẫn làm đúng ba việc cũ (lái thuyền, chọn deck, bấm giật) — chỉ bối cảnh đổi. Thêm thao tác thì nâng sàn cho người mới và phình engine; thêm biến số thì không.
>
> Hạ tầng đã có sẵn từ trước (hệ thống ngày + giá chợ dao động) nên chi phí gần bằng không.

**Thời tiết phải hiện rõ trên màn hình** — một luật đang đổi nhịp chơi mà người chơi không thấy thì họ chỉ cảm giác hôm nay "lạ lạ" chứ không rút ra được gì; như vậy nó thành nhiễu, không thành chiều sâu.

**Nhịp câu — đã chốt: cơ chế one-tap, deck quyết định cửa sổ** (spec đầy đủ ở `spec_fishing_onetap.md`):

```
thả câu → chờ → cá cắn (dấu hiệu) → GIẬT (bấm 1 lần trong cửa sổ)
                                        ↓
                        cá nhỏ → bắt được ngay
                        cá to  → KÉO (giữ–nhả, dùng Line Strength)
```

Điểm cốt lõi: người chơi bấm một lần, nhưng **độ rộng cửa sổ giật do chỉ số Catch Rate của deck quyết định** (0.47s với deck khởi đầu → 0.69s với deck max). Deck kém phải bấm chuẩn; deck xịn bấm thoải mái cũng trúng. Nhờ vậy vừa giữ được cảm giác "tôi câu được con này", vừa không làm deck-building mất giá trị.

Trong tournament có tính giờ; free mode thì không.

**Chế độ Relaxed:** bật trong Settings để game tự giật hộ (kết quả bằng đúng kỳ vọng của người chơi trung bình, không thiệt không lợi) — phục vụ người chơi cozy thuần hoặc chơi một tay lúc nằm.

**Nguyên tắc cozy:** không có "game over" khi tuột cá — giật hụt được thử lại 3 lần, hụt hết cũng không mất mồi, không mất tiền, chỉ mất thời gian. Kéo cá to cũng không có "đứt dây" — cá chỉ quẫy làm tụt tiến độ. Không trừng phạt, đúng tinh thần low-consequence.

---

### 4.2 Bảng vùng câu luôn hiện trên HUD (v0.6.1)

Vào một vùng thì ô góc trên trái **luôn** nói hai điều: **đang ở vùng nào**, và **ở đây câu được con gì, tỉ lệ bao nhiêu**. Không giấu sau nút bấm, không chỉ chớp lên lúc vừa vào vùng.

| Ô hiển thị | Nội dung |
|---|---|
| Tên vùng | "Đám sen" — cùng tên với bảng ở đầu §4 |
| Dòng gợi ý | "Nơi duy nhất cá tầm, cá thần và cá trăng hay nổi" (ẩn trên màn thấp) |
| Mỗi loài một dòng | chấm màu loài · tên · thanh tỉ lệ · **% thật** · chip **×N** nếu vùng có nhân loài đó |
| Loài ngoài tầm dây | dòng mờ đi, % màu cảnh báo, kèm chú thích "cắn cũng sổng" |

**Vì sao phải hiện thường trực.** GDD gọi "đọc khu vực" là một trong bốn trục quyết định, nhưng ba trục kia đều **đọc được**: mồi và bùa nằm trên thẻ trong tay, thời tiết có ô riêng với chip hệ số. Riêng trục vùng, trước v0.6.1 chỉ có một dòng chữ nói bóng gió ("Cá hồi rất thích nấp ở đây") — người chơi không có cách nào biết lái sang đám sen thì cá tầm đi từ 9.6% lên 25.1%. Một trục quyết định mà không đọc được kết quả thì nó không phải quyết định, nó là mê tín.

**Bảng cá thật theo vùng** (deck khởi đầu, trời quang — đo bằng `zoneOdds()`, chính hàm trọng số của vòng roll):

| Vùng | cá hồi | cá trê | cá tầm | cá thần | cá trăng |
|---|---|---|---|---|---|
| Mặt hồ trống | 68.5% | 17.8% | 9.6% | 2.4% | 1.7% |
| Bụi lau | **85.0%** | 8.5% | 4.6% | 1.1% | 0.8% |
| Gỗ chìm | 70.2% | 21.5% | 5.8% | 1.4% | 1.0% |
| Vùng nông | 54.8% | **34.3%** | 7.7% | 1.9% | 1.3% |
| Đám sen | 52.6% | 13.7% | **25.1%** | **4.8%** | **3.8%** |

> **Số trên HUD lấy từ chính hàm roll, không phải bảng chép tay.** Ô này gọi `zoneOdds()` → `fishWeights()` — đúng hàm mà `rollFish()` dùng. Nhờ vậy mọi thứ đụng tới tỉ lệ (mồi hút loài, hook bùa, thời tiết trong ngày, Luck từ thẻ tức thời, tuỳ chọn "cá quá cỡ không cắn") đều tự động phản ánh, và **không tồn tại đường nào** để số hiện ra lệch với số thật. Chép bảng phần trăm sang UI là cách chắc chắn sẽ lệch sau vài lần chỉnh cân bằng.

> **Hệ số vùng đã vào `fishing_config.json`.** Trước v0.6.1 bảng nhân của vùng chỉ nằm trong HTML và trong tài liệu này. Nay nó là mục `zones` của config và có cổng kiểm trong `check_sync.js` — vì từ lúc bảng hiện lên HUD, lệch số không còn là lệch cân bằng nội bộ nữa mà là **nói dối người chơi**.

**Loài ngoài tầm dây vẫn được liệt kê** (mờ đi), không ẩn đi. Ẩn thì người chơi mới — deck khởi đầu không kéo nổi bốn trên năm loài — sẽ thấy đám sen chẳng khác gì bụi lau, và mất luôn lý do để nâng Line Strength. Nhìn thấy "cá tầm 25.1% nhưng dây yếu" chính là câu quảng cáo cho ô Dây trong Shop.

**Chỗ khác cùng nói một dữ liệu:** nút **Vùng câu** trên HUD liệt kê cả hồ (vùng nào nhân loài nào ×bao nhiêu) để xem mà không phải lái tới từng chỗ; vào vùng mới thì ô nháy viền một cái và log ghi một dòng.

---

### 4.3 Ba chỗ có quyết định — và ba lần chúng suýt biến mất (v0.6.2)

Bản review vòng lặp ở v0.6.2 mô phỏng lại chính code của bản dựng và tìm ra là **hai trong ba thao tác của người chơi đang không chứa quyết định nào**. Cả hai đều không phải lỗi lập trình — cơ chế chạy đúng như viết, chỉ là các con số làm nó vô hiệu.

**Pha kéo cá.** Giữ ngón suốt là thắng ở cả 8 tổ hợp deck × loài bắt được. Thanh căng, cú quẫy, thao tác nhả dây: chưa ai từng chạm tới. Đã đổi bảng `pull_power` sang cột đề xuất mạnh hơn (`spec_fishing_onetap.md` §3.4) — nay **8/9 tổ hợp bắt buộc phải nhả dây**, và chơi đúng nhịp nhanh hơn 0.7–1.9 giây.

**Vòng giật.** Vòng cam 3.5 giây cho mũi tên quét vào cung xanh trung bình 2.18 lần, nên ai biết đợi thì trúng 99.3–100% ở mọi deck × mọi loài — Catch Rate, chỉ số đắt nhất game, không mua được gì. Đã rút vòng cam còn 1.8 giây và cho **cạn vòng cam = một lần hụt** thay vì mất cá ngay (§3.2b). Nay Catch Rate mua thêm 6.3–8.0 điểm phần trăm, và bấm loạn luôn thua canh nhịp.

**Ngưỡng dây của cá trăng.** `line_req 28` được đặt để "bắt buộc phải có Legendary", nhưng deck toàn Legendary Lv1 chỉ đạt **LS 26** — thiếu đúng 2 điểm. Tệ hơn: `Precision Reel` (Legendary, 33🏆) không có Line Strength trong khi `Baitcasting Reel` (Epic) có +2, nên **mua cái reel xịn nhất làm người chơi mất quyền bắt loài cuối game**. Mô phỏng tiến trình bắt được cá trăng ở giờ thứ 0.92 rồi mất lại ở giờ 1.49 đúng vì mua reel. Đã cho Precision Reel +2 Line Strength: deck Max nay LS 28, bắt đủ cả năm loài.

> **Bài học chung của ba chỗ:** cả ba đều là cơ chế viết đúng nhưng bị con số làm vô hiệu, và **không cái nào lộ ra khi chơi thử** — chơi thấy vẫn "ổn", chỉ là ổn vì không có gì để làm sai. Chúng chỉ lộ khi mô phỏng đặt câu hỏi "chiến thuật ngu nhất có thắng không?". Đây là câu hỏi nên hỏi mỗi lần thêm cơ chế mới.

### 4.4 Nhịp ngày — ngủ phải đổi bằng một buổi câu (v0.6.2)

`newDay()` reroll **cả thời tiết lẫn giá chợ**, mà nút "Ngủ tới sáng mai" trước v0.6.2 không tốn gì và không chặn gì. Hệ quả: hai hệ thống dựng ra để làm **ràng buộc phải thích nghi** lại chạy như máy quay số — bấm vài chục lần là ra Đêm trăng (trọng số 6%, `moonBoost` ×4), hoặc ra đúng hệ số giá 1.35× cho loài đang đầy giỏ.

Nay `CFG.DAY_MIN_CATCH = 3`: phải bắt ít nhất 3 con trong ngày mới ngủ được. Đo ra:

| Deck | Thời gian câu cho mỗi lần ngủ | Săn được Đêm trăng (6%) tốn |
|---|---|---|
| Khởi đầu | ≈ 69s | ≈ 19 phút |
| Giữa game | ≈ 56s | ≈ 16 phút |
| Max | ≈ 44s | ≈ 12 phút |

Ba con cá không cản người chơi bình thường — một ngày chơi bắt trên hai chục con — nhưng biến việc farm thời tiết từ "mười giây bấm nút" thành "hơn mười phút câu thật". Đúng tinh thần §6: không chặn chơi, chỉ **đòi chơi**.


---

## 5. Cấu trúc tiến trình (Progression)

**Giải Stillwater Cup:** giải đấu thường niên qua **10 vòng, 10+ địa điểm (hồ)**, tổng giải thưởng lớn (trong game gốc là ~100 nghìn tiền thưởng). Mỗi hồ mở dần theo tiến trình.

**Đường tiến trình mềm (không ép):**
- Thắng vòng giải → mở hồ mới + tiền thưởng → mua thẻ tốt hơn → đủ sức săn cá hiếm hơn ở hồ khó hơn.
- Người không thích đua vẫn chơi free fishing ở các hồ đã mở, bán cá, sưu tầm.

**Yếu tố sưu tầm (collectathon):** sổ tay cá (fish log) — ghi lại từng loài đã câu được. Đây là **meta-goal cozy** rất hợp: người chơi quay lại để "câu đủ bộ" mà không cần cạnh tranh với ai.

---

## 6. Kinh tế trong game (Economy)

Đơn giản, một chiều, không gacha (đúng tinh thần cozy):
- **Thu:** bán cá ở bến (cá hiếm bán cao hơn) + tiền thưởng giải.
- **Chi:** mua thẻ trang bị mới ở shop, nâng cấp thẻ, mua decor.

**Không nên có ở bản cozy này:** không ép chi, không FOMO, không energy/stamina chặn chơi, không loot box ngẫu nhiên kiểu gacha. Đây là điểm mình lưu ý riêng cho bạn — vì nó **ngược với tư duy monetization ở BD**, nhưng đúng với thể loại cozy.

### 6.1 Giỏ cá — ngoại lệ duy nhất của luật "không chặn chơi"

Bản dựng hiện tại có **giỏ cá sức chứa 24 con**; đầy giỏ thì không thả câu được nữa, phải về bến bán. Nhìn qua thì đây đúng là thứ vừa bị cấm ở trên, nên cần phân định rõ:

| | Energy gate (thứ bị cấm) | Giỏ cá (thứ được giữ) |
|---|---|---|
| Mở khoá lại bằng | **Chờ thời gian thực** hoặc trả tiền | Một thao tác trong game, làm ngay được |
| Người chơi mất gì | Phiên chơi bị cắt ngang, phải quay lại sau | Không mất gì — bán cá là bước họ muốn làm sẵn rồi |
| Mục đích thiết kế | Kéo dài retention, tạo áp lực chi | Tạo **nhịp ra hồ ↔ về bến**, để bến làng có lý do tồn tại |

Điểm mấu chốt: giỏ đầy **không bao giờ bắt người chơi chờ**. Nó chỉ nói "đã đến lúc về nhà" — một nhịp nghỉ tự nhiên của chính hoạt động câu cá, giống như giỏ đầy ngoài đời. Nếu bỏ hẳn, cả bến làng (shop, chợ, nhà) sẽ thành nơi người chơi không có lý do ghé.

> **Ranh giới cần giữ:** ngày nào giỏ cá đi kèm "chờ 30 phút để giỏ tự rỗng" hoặc "trả 50🪙 để mở rộng giỏ ngay", nó đã thành energy gate và phải bỏ. Sức chứa có thể bán bằng Coin như một nâng cấp **vĩnh viễn**, nhưng không bao giờ bán theo lượt.

---

## 7. Nghệ thuật & Âm thanh (Art & Audio Direction)

- **Art:** 3D stylized hoặc 2.5D, màu sắc ấm, tông thư giãn (nước trong, ánh nắng dịu, bến cá bình yên). Bản gốc dùng 3D cute.
- **Âm thanh:** tiếng nước, tiếng chim, nhạc nền nhẹ nhàng lặp êm — âm thanh là **linh hồn của cozy**, đầu tư kỹ dù art có thể đơn giản.
- **UI:** tối giản, portrait, thao tác một tay, ít popup — đúng nguyên tắc "giảm ma sát vào gameplay" của mobile 2026.

> **Scope art cho MVP:** dùng asset đơn giản/mua sẵn để test gameplay trước. Cozy có thể thành công với art tối giản nếu **cảm giác (feel) và âm thanh** tốt.

---

## 8. Monetization (nếu định thương mại hóa)

Vì đây là cozy, mô hình khác hẳn hybrid-casual:
- **Ưu tiên: Premium (bán đứt)** hoặc **free + DLC nội dung** (thêm hồ, thêm loài cá, thêm cosmetic thuyền/cần) — khán giả cozy/indie chuộng bản mở rộng có ý nghĩa hơn vật phẩm tiêu hao.
- **Cosmetic DLC:** skin thuyền, skin cần câu, trang trí bến — bán cosmetic thuần, không ảnh hưởng gameplay (không pay-to-win, đúng tinh thần cozy).
- **Tránh:** ads xen ngang (phá cảm giác thư giãn), gacha, energy gate.

---

## 9. Scope MVP (thứ tự làm cho prototype)

Ưu tiên từ trên xuống — làm được tới đâu chơi được tới đó:

| # | Bước | Trạng thái |
|---|---|---|
| 1 | **Core câu cá 1 hồ:** thả câu → chờ → cá cắn → giật → nhận cá. Làm headless trước rồi mới gắn hình. | ✅ Xong (cả `stillwater-core/` lẫn bản HTML) |
| 2 | **3-4 loại cá** với vùng tụ khác nhau | ✅ Xong — 5 loài, 5 vùng, 5 kiểu thời tiết (§4) |
| 3 | **Deck cơ bản:** thẻ trang bị tác động chỉ số | ✅ Xong — 24 thẻ trang bị + 4 thẻ tức thời, 6 ô, 3 cấp nâng |
| 4 | **Shop + bán cá:** vòng kinh tế tối thiểu | ✅ Xong — kèm chợ giá dao động theo ngày |
| 5 | **Fish log:** sổ sưu tầm | ✅ Xong — và là nguồn Trophy duy nhất hiện nay |
| 6 | **Tournament mode:** tính giờ + 1 giải đơn giản | ⬜ Chưa làm |
| 7 | **Mở rộng:** thêm hồ, cá, thẻ, polish art/audio | ⬜ Chưa làm |

**Nguyên tắc:** làm xong bước 1-4 là đã có một game chơi được (playable loop). Đừng làm bước 6-7 trước khi 1-4 thấy "vui".

**Bước 1-5 đã xong ⇒ việc kế tiếp không phải bước 6, mà là PLAYTEST.** Đây đúng là chỗ nguyên tắc trên nhắc tới: đã có playable loop nhưng **chưa ai chơi thử để biết nó có vui không**. Cụ thể cần trả lời `spec_fishing_onetap.md` §9.8 (vòng tròn giật có hợp cozy không) và §9.9 (đo lại `μ_r`/`σ_r` thật). Làm tournament trước khi biết nhịp câu có vui là đúng cái bẫy đoạn này cảnh báo.

### 9.1 Những thứ đã làm ngoài kế hoạch ban đầu

Bản dựng đã đi xa hơn danh sách trên ở vài chỗ. Ghi lại để tài liệu không tụt hậu:

| Hệ thống | Mô tả | Thuộc về |
|---|---|---|
| **Pha kéo cá lớn (LANDING)** | Giữ–nhả để cuốn dây, cá quẫy tụt tiến độ | `spec_fishing_onetap.md` §3.4 — kế hoạch xếp sau MVP, thực tế làm sớm |
| **Bến làng** | 4 khu: bản đồ · cửa hàng · chợ cá · nhà | Mới — GDD cũ chỉ nói "bán ở bến" |
| **Ngày & giá chợ** | Giá mỗi loài dao động 0.72–1.50 mỗi ngày, một loài "được giá" ×1.35. Ngủ ở nhà để sang ngày mới | Mới |
| **Thuyền lái được** | Cần điều khiển để tới đúng vùng tụ (§4) | Ngầm định trong "đọc khu vực", nay là thao tác thật |
| **Trang trí nhà** | 8 món decor thuần cosmetic | `decor_system.md` §8 bước 1-3 |
| **Cân nặng cá** | Mỗi con có kg ngẫu nhiên trong khoảng của loài | Mới — hiện chỉ để hiển thị, **chưa ảnh hưởng giá bán** |
| **Thời tiết theo ngày** | 5 kiểu, đổi luật mỗi ngày | Mới ở v0.5 — §4.1 |
| **Cá trăng** | Loài thứ 5, cửa sổ hẹp nhất, gate sau Legendary | Mới ở v0.5 — vá chỗ "vỏ kỹ năng sụp ở deck max" |
| **Thẻ tức thời** | 4 thẻ, mỗi thẻ một loại tiền | `deckbuilding_detail.md` §4.7 |
| **Rung (haptic)** | Kênh phản hồi thứ ba, tắt bật được | `spec_fishing_onetap.md` §5 đã yêu cầu từ v0.3 |

> **Món "cân nặng cá" đang lửng lơ:** đã hiện số kg cho người chơi xem nhưng con 0.4kg và con 1.4kg bán giá y hệt nhau. Hoặc cho kg ảnh hưởng giá (và mở ra "câu được con to nhất" — rất hợp cozy), hoặc bỏ hiển thị đi. Để nguyên là hứa với người chơi một thứ rồi không thực hiện.

---

## 10. Rủi ro & Lưu ý cho người ít nguồn lực

| Rủi ro | Ghi chú |
|---|---|
| Content-heavy | Cozy cần nhiều nội dung (nhiều hồ, nhiều cá) để đủ "đầy". Bắt đầu nhỏ, mở rộng dần qua update. |
| Feel khó làm đúng | "Cảm giác câu cá" (chờ, giật, kéo) phải đã tay — cần iterate nhiều lần, đây là phần khó nhất về game feel. |
| Tệp người chơi mới | Cozy có ~70% khán giả nữ, khác tệp TD-merge — cần nghiên cứu thị hiếu, không áp tư duy cũ. |
| Monetization khác | Premium/DLC cần đủ content trước khi bán, khó "ra bản nhỏ kiếm tiền dần" như hybrid-casual. |
| Tận dụng thế mạnh | Deck-building là chỗ bạn có kinh nghiệm (Project A) — đây là đòn bẩy, tập trung làm phần này chắc. |

---

## 11. Câu hỏi mở (cần chốt trước khi làm sâu)

1. Prototype này bạn làm để **học/luyện tay** (không cần thương mại) hay **định ship thật**? — quyết định mức đầu tư art/content.
2. ~~Nhịp câu: timing minigame hay tự động theo chỉ số deck?~~ — **ĐÃ CHỐT:** cơ chế lai "one-tap, deck quyết định cửa sổ", kèm chế độ Relaxed cho người muốn chơi tự động. Xem `spec_fishing_onetap.md`. Các câu hỏi còn mở của cơ chế này nằm ở §9 của tài liệu đó.
3. ~~Có giữ cả 2 chế độ (tournament + free) ngay từ MVP, hay làm free mode trước cho đơn giản?~~ — **ĐÃ CHỐT trên thực tế: free mode trước.** Bản v17 chỉ có free fishing. Câu hỏi còn mở đã chuyển thành mục 4.
4. **Tournament nên khác free ở chỗ nào?** Ban đầu định phân biệt bằng `MAX_ATTEMPTS` (3 vs 2), nhưng hằng số đó đã đổi nghĩa sau khi làm vòng tròn giật nên không còn đủ sức — chi tiết và các phương án ở `spec_fishing_onetap.md` §9.7.
5. **Cân nặng cá có ảnh hưởng giá bán không?** Hiện đã hiện kg cho người chơi xem nhưng không dùng vào việc gì (§9.1).
6. **Hai tiền tệ có đúng cho bản không tournament không?** Trophy đang chỉ đến từ mốc sổ cá vì chưa có giải đấu — xem `deckbuilding_detail.md` §5.1.
