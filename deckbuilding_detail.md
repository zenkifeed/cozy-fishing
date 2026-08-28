# Deck-Building System — Thiết kế chi tiết (Stillwater)

| | |
|---|---|
| **Tài liệu** | Chi tiết hệ thống Deck-Building: Chỉ số · Thẻ · List thẻ · Economy nâng cấp |
| **Phiên bản** | v0.5 (draft) |
| **Thuộc** | GDD Cozy Deck-Building Fishing |
| **Liên quan** | `spec_fishing_onetap.md` — cơ chế câu one-tap (nguồn định nghĩa Catch Rate) |
| **Trạng thái** | Số liệu là **đề xuất khởi điểm** — cần chỉnh qua playtest/simulation |

> Toàn bộ con số dưới đây là **giá trị khởi điểm để cân bằng**, không phải số cố định. Sau khi có prototype, nên chạy mô phỏng (Monte Carlo) để tinh chỉnh — giống cách bạn đã làm với Project A.

---

## 1. Các chỉ số cốt lõi (Core Stats)

Toàn bộ deck tác động lên **5 chỉ số**. Giữ đúng 5 chỉ số cho MVP — đủ chiều sâu mà không rối (đúng triết lý sub-stat ~5-7 loại bạn từng lập ở Project A).

| # | Chỉ số | Ý nghĩa | Đơn vị | Ảnh hưởng gameplay |
|---|---|---|---|---|
| 1 | **Catch Rate** (Độ nhạy giật) | **Độ rộng cửa sổ giật** khi cá cắn — càng cao càng dễ bấm trúng | điểm | Chỉ số nền tảng — quyết định giật trượt hay không |
| 2 | **Luck** (May mắn) | Tăng tỷ lệ gặp cá **hiếm** | điểm (point) | Quyết định chất lượng cá, không phải số lượng |
| 3 | **Speed** (Tốc độ) | Rút ngắn thời gian chờ + tốc độ kéo | % | Quan trọng trong tournament (tính giờ) |
| 4 | **Lure Power** (Sức hút mồi) | Tăng tần suất cá cắn câu | điểm | Ảnh hưởng "mật độ" cá tới, khác Luck (chất lượng) |
| 5 | **Line Strength** (Độ bền dây) | Cho phép bắt cá **lớn/nặng** không đứt dây | điểm | Gate để câu cá to (sturgeon, boss fish) |

**Phân biệt quan trọng cần ghi rõ cho dev (tránh nhầm như các skill trước):**
- **Luck** = chất lượng (cá hiếm hơn), **Lure Power** = số lượng (nhiều cá cắn hơn). Hai cái độc lập, không thay thế nhau.
- **Catch Rate** áp dụng sau khi cá đã cắn; **Lure Power** áp dụng trước (thu hút cá cắn). Thứ tự: Lure Power → cá cắn → Catch Rate → giật trúng → (cá to) Line Strength → giữ được cá.
- **Catch Rate KHÔNG phải xác suất.** Nó quy đổi thành **số giây của cửa sổ giật** theo công thức ở `spec_fishing_onetap.md` §3.2. Người chơi vẫn phải bấm; deck chỉ quyết định cửa sổ rộng hay hẹp. Dev đừng cài Catch Rate như một phép roll ngẫu nhiên.

**Cơ chế cộng chỉ số (chốt để tránh mơ hồ):**
- Chỉ số dạng **% (chỉ có Speed):** cộng dồn theo điểm phần trăm (additive). Vd 2 thẻ +10% → +20%.
- Chỉ số dạng **điểm (Catch Rate, Luck, Lure Power, Line Strength):** cộng dồn số nguyên.
- **Catch Rate có điểm nền:** người chơi luôn bắt đầu với **CR_BASE = 45 điểm** kể cả không trang bị gì. Deck cộng thêm lên trên. Điều này giữ cho người chơi mới không bị bỏ rơi (kiểm chứng: người chơi lơ đãng nhất, deck khởi đầu, vẫn bắt được 84% cá thường).
- **Trần đôi:**
  - `CR_CAP_DECK = 95` — trần cho phần deck. Deck mạnh nhất khả thi đạt **93 điểm** (Heritage 18 + Golden Hook 20 + Titanium 5 + Precision 5, trên nền 45), tức gần chạm trần nhưng không chạm.
  - `CR_CAP_TOTAL = 115` — trần kể cả thẻ consumable. Nhờ vậy Golden Hour vẫn có tác dụng ở deck max, thay vì thành thẻ chết.
- Không bao giờ chạm mức "chắc chắn trúng": vẫn có thể giật hụt, giữ được yếu tố hồi hộp.

**Bảng tham chiếu — CR và cửa sổ giật theo mốc deck** (cá thường; số đầy đủ ở `spec_fishing_onetap.md` §3.2):

| Mốc deck | Catch Rate cộng thêm | CR_deck | Cửa sổ giật |
|---|---|---|---|
| Khởi đầu (Wooden Rod + Rusty Hook) | +10 | 55 | 0.47 s |
| Giữa game (Fiberglass + Sharp Steel + Fluorocarbon) | +23 | 68 | 0.54 s |
| Cận max (Carbon Pro + Barbed + Fluorocarbon) | +33 | 78 | 0.60 s |
| Max (Heritage + Golden Hook + Titanium + Precision) | +48 | 93 | 0.69 s |

---

## 2. Phân loại thẻ trang bị (Card Categories)

Có **2 nhóm lớn**: thẻ trang bị thường trực (equip vào slot) và thẻ hiệu ứng tức thời (dùng 1 lần trong lượt).

### Nhóm A — Thẻ Trang bị thường trực (Equipment — chiếm slot deck)

| Category | Slot | Chỉ số chính tác động |
|---|---|---|
| **Rod (Cần)** | 1 | Chỉ số nền tất cả — mỗi rod là 1 "base build" |
| **Line (Dây)** | 1 | Line Strength |
| **Hook (Lưỡi)** | 1 | Catch Rate |
| **Bait (Mồi)** | 1 | Lure Power (+ thu hút loại cá cụ thể) |
| **Reel** | 1 | Speed |
| **Charm (Bùa/phụ kiện)** | 1-2 | Luck (+ hiệu ứng đặc biệt) |

→ Tổng slot thường trực: **6-7 slot**. Đây là "deck" cố định người chơi mang ra hồ.

### Nhóm B — Thẻ Hiệu ứng tức thời (Consumable — dùng trong lượt câu)

| Category | Cách dùng | Ví dụ hiệu ứng |
|---|---|---|
| **Special Card** | Bấm dùng 1 lần trong lượt | +8 Luck trong 15s |
| **Rare Item Card** | Hiếm, hiệu ứng mạnh | "Đảm bảo cá cắn tiếp theo là hiếm" |

→ Người chơi mang theo **3-5 thẻ consumable** mỗi lượt, dùng hết phải mua/kiếm lại.

> ⚠️ **Bản dựng hiện chưa có trần này** — mua bao nhiêu mang bấy nhiêu. Xem `spec_fishing_onetap.md` §9.11: có trần thì màn Chuẩn bị có thêm quyết định, không trần thì ít ma sát hơn. Chưa chốt.

---

## 3. Độ hiếm thẻ (Rarity Tiers)

Dùng lại ngôn ngữ rarity quen thuộc, đặt tên theo tông cozy câu cá:

| Tier | Tên đề xuất | Màu | % power so với thẻ cùng loại | Nguồn |
|---|---|---|---|---|
| Common | Đồng (Bronze) | Nâu | 100% (baseline) | Shop cơ bản, câu cá thường |
| Rare | Bạc (Silver) | Xám bạc | ~150% | Shop cao cấp, thắng vòng giải |
| Epic | Vàng (Gold) | Vàng | ~220% | Cá hiếm rơi ra, giải lớn |
| Legendary | Ngọc (Jade) | Xanh ngọc | ~300% | Boss fish, thành tựu sưu tầm |

---

## 4. List thẻ trang bị (MVP — bản khởi điểm)

Đây là danh sách đủ để dựng prototype. Con số là điểm khởi điểm.

### 4.1 Rod (Cần) — base build

| Tên thẻ | Tier | Catch Rate (điểm) | Line Str | Speed | Ghi chú |
|---|---|---|---|---|---|
| Old Wooden Rod | Common | +5 | +2 | +0% | Cần khởi đầu, tặng miễn phí |
| Fiberglass Rod | Rare | +10 | +4 | +5% | Cân bằng |
| Carbon Pro Rod | Epic | +15 | +6 | +10% | Thiên tốc độ |
| Heritage Bamboo Rod | Legendary | +18 | +10 | +8% | Chuyên cá lớn |

### 4.2 Line (Dây) — Line Strength

| Tên thẻ | Tier | Line Str | Phụ |
|---|---|---|---|
| Basic Nylon Line | Common | +3 | — |
| Braided Line | Rare | +6 | — |
| Fluorocarbon Line | Epic | +10 | +3 Catch Rate |
| Titanium Weave Line | Legendary | +16 | +5 Catch Rate |

### 4.3 Hook (Lưỡi) — Catch Rate

| Tên thẻ | Tier | Catch Rate (điểm) | Phụ |
|---|---|---|---|
| Rusty Hook | Common | +5 | — |
| Sharp Steel Hook | Rare | +10 | — |
| Barbed Hook | Epic | +15 | +2 Lure Power |
| Golden Hook | Legendary | +20 | +3 Luck |

### 4.4 Bait (Mồi) — Lure Power + thu hút loại cá

| Tên thẻ | Tier | Lure Power | Thu hút đặc biệt (`attract`) |
|---|---|---|---|
| Breadcrumbs | Common | +2 | cá hồi ×1.6 |
| Shrimp Bait | Rare | +5 | cá trê ×2.4 |
| Glow Lure | Epic | +8 | cá tầm ×2.6 |
| Mystic Roe | Legendary | +12 | cá tầm ×1.5 · cá thần ×2.2 · cá trăng ×2.8 |

> **Lưu ý:** Lure Power vừa quyết định **loại cá** (qua bait) vừa rút ngắn **thời gian chờ cá cắn** (`spec_fishing_onetap.md` §3.1) — nên đây là chỉ số ảnh hưởng mạnh nhất tới thu nhập mỗi phút.

> **Cơ chế "thu hút loại cá":** đây là điểm chiến thuật cốt lõi. Bait quyết định loại cá nào dễ cắn — người chơi đổi bait theo cá muốn săn. Cần ghi rõ cho dev: bait chỉ **tăng tỷ lệ xuất hiện** loại cá đó, không đảm bảo 100%.

**Đã cài ở v0.5.** Trước đó cơ chế này **không tồn tại trong code** — cả bốn loại mồi chỉ cộng `LurePower`, Shrimp Bait ghi "thu hút cá trê" nhưng cá trê ra với xác suất y hệt Breadcrumbs. Nghĩa là suốt v0.3–v0.4, câu trả lời của chính tài liệu cho câu hỏi *"vì sao game này không chán"* đang không được cài đặt, và ô Mồi chỉ là một con số to hơn chứ không phải một lựa chọn.

**Hai trục nhân nhau — đây là chỗ chiến thuật thật sự nằm:**

```
Mồi   quyết định SĂN CON GÌ
Vùng  quyết định SĂN Ở ĐÂU     (gdd_cozy_fishing.md §4)
```

Bảng cá thực tế (deck Luck 5, trời quang, đo bằng mô phỏng):

| Cấu hình | cá hồi | cá trê | cá tầm | cá thần | cá trăng |
|---|---|---|---|---|---|
| Breadcrumbs · mặt hồ trống | **67.0%** | 17.4% | 10.9% | 2.7% | 2.0% |
| Shrimp · vùng nông | 26.5% | **63.6%** | 6.9% | 1.7% | 1.2% |
| Glow Lure · đám sen | 24.9% | 10.4% | **57.1%** | 4.2% | 3.5% |
| Mystic Roe · đám sen · Totem | 28.5% | 11.9% | 37.8% | **10.6%** | **11.2%** |

Cá trê đi từ 17% lên 64% khi chọn đúng cả mồi lẫn vùng. **Chuyên hoá cộng dồn** — đó là lý do hai trục phải tách rời chứ không gộp làm một.

> **Vá ở v0.6.1 — deck mẫu không có `attract`/`hook`.** Bốn deck mẫu (`DECK_DEFS`: Khởi đầu · Giữa game · Cận max · Max) chép sang phần **chỉ số** của thẻ nhưng không chép `attract` (§4.4) và `hook` (§4.6). Hậu quả: chọn một deck mẫu ở màn Chuẩn bị thì mồi mất hiệu ứng hút loài và bùa mất luật riêng — bảng cá ra y hệt nhau dù đổi mồi, đúng cái lỗi mà v0.5 đã vá cho deck thật. Không ai thấy vì chưa có chỗ nào hiện tỉ lệ ra cá; **ô vùng câu ở `gdd_cozy_fishing.md` §4.2 hiện nó ra ngay**.
>
> Nay `sumDeck()` nối thẻ mẫu với `CARD_POOL` **theo tên thẻ**, nên hiệu ứng chỉ có một nguồn duy nhất. Đo lại deck mẫu "Giữa game" (Shrimp Bait) ở Vùng nông: cá trê **42.2% → 63.6%** — khớp đúng bảng ngay trên đây, thứ mà trước bản vá không cách nào dựng lại được bằng deck mẫu.

### 4.5 Reel — Speed

| Tên thẻ | Tier | Speed | Phụ |
|---|---|---|---|
| Manual Reel | Common | +5% | — |
| Spinning Reel | Rare | +12% | — |
| Baitcasting Reel | Epic | +20% | +2 Line Str |
| Precision Reel | Legendary | +30% | +5 Catch Rate, +2 Line Str |

> **Precision Reel được thêm +2 Line Strength ở v0.6.2 — trước đó nó là một cái bẫy.** `Baitcasting Reel` (Epic) cho +2 Line Str, `Precision Reel` (Legendary, 33🏆) thì không. Mà deck toàn Legendary chỉ có Cần (+10) và Dây (+16) mang Line Strength, tổng **26** — trong khi cá trăng cần **28**. Nên đường đi thật là: lắp Legendary Cần + Dây mà **giữ lại reel Epic** thì đủ 28 và bắt được cá trăng; mua nốt reel Legendary thì tụt về 26 và **mất quyền bắt loài cuối game**. Mô phỏng tiến trình dựng lại đúng chuỗi đó: bắt được cá trăng ở giờ 0.92, mất lại ở giờ 1.49 vì mua reel.
>
> Nâng bậc mà yếu đi là thứ người chơi không có cách nào lường trước, và nó phá đúng chỗ đau nhất — món cuối cùng, đắt nhất, mua bằng tiền tệ không farm được. Nay Precision Reel mang +2 Line Str như bậc dưới, deck Max đạt LS 28 và bắt đủ cả năm loài.
>
> **Kèm theo là một cổng kiểm mới.** `DECK_DEFS` (bốn deck mẫu ở màn Chuẩn bị) gõ lại chỉ số của từng thẻ, nên khi `CARD_POOL` đổi thì bản chép tay đó nói dối — đúng cùng một họ lỗi mà v0.6.1 đã vá cho `attract`/`hook`. Nay `sumDeck()` dựng deck **hoàn toàn từ `CARD_POOL` theo tên thẻ**, và `check_sync.js` có mục "Deck mẫu vs kho thẻ" đối chiếu từng chỉ số. Cổng này bắt được lỗi ngay lần chạy đầu.


### 4.6 Charm (Bùa) — Luck

| Tên thẻ | Tier | Luck | Hiệu ứng đặc biệt | `hook` |
|---|---|---|---|---|
| Lucky Pebble | Common | +2 | — | — |
| Rabbit's Foot | Rare | +5 | — | — |
| Four-Leaf Clover | Epic | +9 | +5% tỷ lệ cá hiếm ở đám sen | `lilyRare` |
| Spirit Fish Totem | Legendary | +15 | Cá Huyền thoại ra được ở mọi vùng | `bossAnywhere` |

**Hai hiệu ứng riêng đã cài ở v0.5.** Trước đó cả hai thẻ chỉ có phần Luck phẳng; cột "Hiệu ứng đặc biệt" là lời hứa suông trong tài liệu. Nay chúng là `hook` — hàm thuần nhận `(trọng số, loài, vùng)` trả về trọng số mới, nên test được và không đụng tới state.

Đo được ở đám sen (deck Luck 5):

| | cá tầm | cá thần |
|---|---|---|
| Rabbit's Foot | 54.13% | — |
| Four-Leaf Clover | 55.14% | — |
| Spirit Fish Totem **ở bụi lau** (ngoài đám sen) | — | 1.14% → **2.88%** |

> **Four-Leaf Clover đang yếu.** "+5%" đúng nguyên văn tài liệu nhưng chỉ dịch ra **+1 điểm phần trăm** trên bảng cá — người chơi gần như không cảm nhận được, trong khi thẻ này giá 1050 🪙. Giữ nguyên con số để trung thành với tài liệu, nhưng đây là ứng viên số một cần chỉnh sau playtest (xem §7.10).

> **Spirit Fish Totem đọc lại cho bản một hồ.** Tài liệu viết "xuất hiện ở mọi **hồ**" nhưng game hiện chỉ có một hồ, nên hiệu ứng được diễn giải thành "ở mọi **vùng**": cá Huyền thoại giữ nguyên cơ hội kể cả khi thuyền không đậu ở đám sen. Khi có nhiều hồ thì phải xem lại — lúc đó nghĩa gốc mới dùng được.

### 4.7 Special Cards (consumable tức thời)

| Tên thẻ | Tier | Hiệu ứng | Thời lượng | Giá | Trạng thái |
|---|---|---|---|---|---|
| Chum Bucket | Common | +5 Lure Power (rút ngắn thời gian chờ) | 20s | **14 🔩** | ✅ đã làm |
| Lucky Charm Toss | Rare | +8 Luck (cộng thẳng) | 15s | **34 🔩** | ✅ đã làm |
| Golden Hour | Epic | +25 điểm Catch Rate (cửa sổ giật nở rộng) | 10s | **90 🪙** | ✅ đã làm |
| Master's Focus | Legendary | Cửa sổ giật tiếp theo **tự động trúng**, không cần bấm | 1 lần cắn | **3 🏆** | ✅ đã làm |

**Cả bốn thẻ đã làm xong ở v0.5.** Chi tiết Golden Hour ở `spec_fishing_onetap.md` §10.1.

**Mỗi thẻ mua bằng một loại tiền khác nhau — đây là chủ ý, không phải ngẫu nhiên.** Audit kinh tế (`audit_economy.js`) phát hiện Trophy và Scrap có **nguồn thu vô hạn nhưng nguồn tiêu hữu hạn**: mua đủ 6 thẻ Legendary (212 🏆) rồi thì mọi mốc sổ cá về sau vô nghĩa; nâng hết deck lên Lv3 (588 🔩) rồi thì scrap rơi ra thành rác. Với cozy — thể loại sống bằng người chơi lâu dài — đây đúng là nhóm sẽ chạm trần đầu tiên.

Gán mỗi thẻ tức thời cho một loại tiền là cách rẻ nhất để **mọi tiền tệ đều có một thứ mua mãi mãi**:

| Tiền | Nguồn tiêu hữu hạn | Nguồn tiêu **vô hạn** |
|---|---|---|
| Coin 🪙 | thẻ Rare/Epic · nâng cấp · decor | Golden Hour |
| Trophy 🏆 | 6 thẻ Legendary (212) | Master's Focus |
| Scrap 🔩 | nâng cấp thẻ (588) | Chum Bucket · Lucky Charm Toss |

Ba điểm đáng nhớ khi thêm thẻ mới:

- **Giá thẻ tức thời không dùng bảng §5.3.** Bảng đó cho thẻ trang bị vĩnh viễn. Thẻ dùng một lần phải định giá theo **giá trị con cá nó cứu được**: Golden Hour 90 🪙 nằm giữa cá trê (40) và cá tầm (115), nên "có đáng bung không" là câu hỏi thật, khác nhau tuỳ loài.
- **Một thẻ ghi đè sạch thẻ trước, không cộng dồn.** `game.buff` giữ đủ bốn ô (`cr`/`lure`/`luck`/`autoHit`) nhưng mỗi thẻ chỉ điền một ô, và dùng thẻ mới xoá hết ô cũ. Cố ý: cho cộng dồn thì combo hai thẻ sẽ vượt tầm kiểm soát ngay khi có thẻ thứ năm.
- **Tặng 1 thẻ lúc mới chơi.** Người chơi bắt đầu với 0 Coin; nếu không tặng thì phải câu ~6 con cá mới mua nổi thẻ đầu tiên, và phần lớn sẽ không bao giờ biết mục này tồn tại.
- **Phải cho người chơi THẤY thẻ làm được gì.** Cả cửa hàng lẫn màn Chuẩn bị đều hiện thẳng "cửa sổ 0.47s → 0.61s" thay vì chỉ ghi "+25 Catch Rate" — đúng yêu cầu ở `spec_fishing_onetap.md` §5.

> **Chú ý về Lucky Charm Toss:** đã đổi từ "+30% Luck" sang **+8 Luck cộng thẳng**. Lý do: Luck là chỉ số **điểm**, mà đầu game người chơi chỉ có ~2 Luck → +30% chỉ được +0.6, gần như vô dụng đúng lúc cần nhất. Cộng thẳng thì thẻ hữu ích ngay từ đầu và yếu dần về sau — đúng đường cong của một thẻ tier Rare.

> **Chú ý về Golden Hour:** đã hạ từ "+50%" xuống **+25 điểm** khi chuyển sang hệ điểm, và được phép **vượt trần deck** lên tới `CR_CAP_TOTAL = 115`. Cụ thể với sturgeon: cửa sổ giật 0.33→0.43s ở deck khởi đầu, 0.48→0.57s ở deck max. Nếu không cho vượt trần, thẻ này chỉ còn +2 điểm ở deck max — thành thẻ chết đúng lúc người chơi đủ tiền mua nó.

> **Thời điểm dùng consumable:** chỉ dùng được trong lúc **chờ** và lúc **hiện dấu hiệu cá tới**, KHÔNG dùng được trong cửa sổ giật (tránh bấm nhầm thành giật). Xem `spec_fishing_onetap.md` §3.5.

### 4.8 Rare Item Cards (consumable hiếm, mạnh)

| Tên thẻ | Tier | Hiệu ứng |
|---|---|---|
| Sonar Ping | Rare | Hiện vị trí cá hiếm trong hồ 10s |
| Net of Plenty | Epic | Lượt câu tiếp theo bắt 2 cá cùng lúc |
| Legend Bait | Legendary | Đảm bảo cá cắn tiếp theo là tier Epic trở lên |

---

## 5. Economy — Cấu trúc kinh tế & nâng cấp

### 5.1 Tiền tệ (Currencies)

Giữ đơn giản — **2 loại tiền**, không gacha, không tiền nạp phức tạp (đúng tinh thần cozy):

| Tiền | Ký hiệu | Nguồn thu | Dùng để |
|---|---|---|---|
| **Coin (Xu)** | 🪙 | Bán cá, thắng vòng giải nhỏ | Mua thẻ Common/Rare/Epic, nâng cấp thẻ, mua decor, **Golden Hour** |
| **Trophy Token (Cúp)** | 🏆 | Thắng vòng giải lớn, hoàn thành fish log | Mở khóa thẻ **Legendary**, hồ mới, **Master's Focus** |
| **Tackle Scrap** | 🔩 | Tách thẻ cũ khi mua bậc trên, rơi ra khi câu cá | Nâng cấp thẻ, **chế Chum Bucket / Lucky Charm Toss** |

> **Mỗi tiền tệ phải có ít nhất một nguồn tiêu VÔ HẠN** — xem §4.7. Đây là bất biến được `audit_economy.js` canh, vi phạm là build đỏ.

**Vì sao 2 tiền:** tách "thu nhập hằng ngày" (Coin — dễ kiếm, cho tiến trình đều) khỏi "phần thưởng thành tựu" (Trophy — hiếm, gate nội dung cao cấp). Tránh việc người chơi farm Coin vô hạn rồi mua hết đồ xịn ngay — Trophy làm cổng kiểm soát nhịp tiến trình.

**Nguồn Trophy trong bản chưa có tournament.** Tài liệu ghi hai nguồn: thắng giải lớn *và* hoàn thành fish log. Bản `cozy_fishing_v17.html` chưa có giải nên **chỉ chạy nguồn thứ hai**:

| Mốc sổ cá | cá hồi | cá trê | cá tầm | cá thần | cá trăng |
|---|---|---|---|---|---|
| Lần đầu bắt được loài này | 3 🏆 | 6 🏆 | 12 🏆 | 25 🏆 | 40 🏆 |
| Mỗi 10 con cùng loài sau đó | 1 🏆 | 2 🏆 | 4 🏆 | 8 🏆 | 12 🏆 |

Bốn loài đầu cho **46 🏆** — vừa đủ mua một thẻ Legendary (32-40 🏆). Sau đó phải câu đều mới tích thêm được. Đây là **giải pháp tạm cho prototype**, không phải thiết kế cuối: khi có tournament, Trophy nên chủ yếu đến từ giải, còn fish log chỉ là nguồn phụ (nếu không, người chơi bị ép farm cá lặp lại — trái tinh thần cozy).

**Chuỗi tiến trình đã kiểm bằng script** (`audit_economy.js` mục 3). Ràng buộc thật **không phải** "mọi thứ phải mở được không cần Legendary" — mà là **không được có phụ thuộc vòng tròn**: một thẻ Legendary không được đòi chính con cá mà nó gate.

```
Chặng 1 — chỉ Coin, nâng Lv3        → Line 25 → cá hồi · cá trê · cá tầm · cá thần
          Trophy kiếm được ở chặng này: 46 🏆
Chặng 2 — mua Titanium Weave (36 🏆) → Line 33 → mở thêm cá trăng
```

Cá trăng (`line_req` 28) **cố ý nằm ngoài tầm deck toàn Epic** — đó là lý do thẻ Legendary tồn tại. Nhưng nó không khoá chết, vì cá thần (`line_req` 20) vẫn bắt được bằng Epic để kiếm đủ Trophy. **Mỗi khi đổi số phải chạy lại audit này** — chỉ cần nâng `line_req` của cá thần lên quá 25 là chuỗi đứt ngay.

### 5.2 Nguồn thu Coin (bán cá)

| Loại cá | Giá nền (Coin) | Khoảng thiết kế |
|---|---|---|
| Cá hồi (trout) | 15 | 10-20 |
| Cá trê (catfish) | 40 | 30-50 |
| Cá tầm (sturgeon) | 115 | 80-150 |
| Cá thần (boss fish) | 400 | 300-500 |

> Giá bán tăng theo độ hiếm — tạo động lực săn cá hiếm (cần deck tốt hơn), khép vòng lặp "deck tốt → cá hiếm → nhiều tiền → deck tốt hơn".

**Giá chợ dao động theo ngày (mới ở bản v17).** Giá thực bán = giá nền × hệ số ngày:

```
mỗi loài:  hệ số = uniform(0.72, 1.50)
một loài ngẫu nhiên mỗi ngày được "được giá": hệ số × 1.35
```

Nghĩa là trout có thể bán 11 🪙 vào ngày ế và 30 🪙 vào ngày được giá — **vượt ra ngoài khoảng thiết kế 10-20 ở trên**, có chủ ý. Mục đích: cho người chơi một quyết định nhẹ ("bán ngay hay giữ chờ giá?") mà không ép buộc gì. Ai không quan tâm cứ bán hết mỗi lần về bến, thiệt trung bình chỉ vài phần trăm.

> **Ranh giới cozy cần giữ:** dao động giá **không được kèm thông báo hối thúc** ("giá cao hôm nay, bán ngay kẻo lỡ!"). Nó là phần thưởng cho người để ý, không phải hình phạt cho người không để ý — đúng tinh thần đã đặt ở `decor_system.md`. Hiện chợ chỉ hiện mũi tên ▲▼ khi người chơi tự ghé vào, không có popup nào.

### 5.3 Chi phí mua thẻ (Shop)

| Tier thẻ | Giá (Coin) | Giá (Trophy) |
|---|---|---|
| Common | 50-100 🪙 | — |
| Rare | 200-400 🪙 | — |
| Epic | 800-1500 🪙 | 5-10 🏆 |
| Legendary | — | 20-40 🏆 |

Common/Rare mua bằng Coin (dễ tiếp cận), Epic mua bằng Coin cao HOẶC Trophy (cho người tiến nhanh), Legendary **chỉ** mua bằng Trophy (gate thành tựu, không farm Coin được).

**Giá thật đang chạy trong `cozy_fishing_v17.html`:**

| Ô | Rare 🪙 | Epic 🪙 | Legendary 🏆 |
|---|---|---|---|
| Cần | Fiberglass 340 | Carbon Pro 1300 | Heritage Bamboo 40 |
| Dây | Braided 280 | Fluorocarbon 1100 | Titanium Weave 36 |
| Lưỡi | Sharp Steel 260 | Barbed 1000 | Golden Hook 34 |
| Mồi | Shrimp 240 | Glow Lure 950 | Mystic Roe 32 |
| Reel | Spinning 250 | Baitcasting 980 | Precision 33 |
| Bùa | Rabbit's Foot 270 | Four-Leaf Clover 1050 | Spirit Fish Totem 37 |

Hai ghi chú về cách đọc bảng này:
- **Thẻ Common giá 0** vì chúng là bộ tặng lúc mới chơi — người chơi luôn đã sở hữu, không bao giờ phải mua. Khoảng 50-100 🪙 ở bảng trên chỉ có ý nghĩa khi nào làm tính năng mua lại thẻ đã bán.
- **Epic chưa bán bằng Trophy.** Tài liệu cho phép "Coin cao HOẶC Trophy", bản dựng mới làm vế Coin. Vế Trophy để dành cho lúc có tournament, khi Trophy dồi dào hơn.

### 5.4 Hệ thống Nâng cấp thẻ (Card Upgrade)

Thay vì chỉ mua thẻ mới, cho phép **nâng cấp thẻ đã có** — tạo chiều sâu tiến trình và lý do giữ thẻ cũ.

**Cơ chế:** mỗi thẻ có **3 cấp (Lv1 → Lv3)**. Nâng cấp bằng Coin + nguyên liệu (mảnh thẻ trùng loại hoặc "Tackle Scrap" từ bán thẻ thừa).

| Cấp | Bonus chỉ số | Common | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| Lv1 → Lv2 | +20% chỉ số gốc của thẻ | 150 🪙 + 3 🔩 | 300 🪙 + 5 🔩 | 600 🪙 + 8 🔩 | 1200 🪙 + 12 🔩 |
| Lv2 → Lv3 | +40% chỉ số gốc (tổng so với Lv1) | 400 🪙 + 8 🔩 | 800 🪙 + 12 🔩 | 1500 🪙 + 20 🔩 | 3000 🪙 + 30 🔩 |

> Cột Common và Epic là số gốc của tài liệu. **Rare và Legendary trước đây bỏ trống**, nay nội suy theo cùng đường cong (xấp xỉ ×2 mỗi bậc tier) để bản dựng có số mà chạy — cần sim xác nhận, xem §7.7.

**Tackle Scrap (nguyên liệu) — hai nguồn:**

| Nguồn | Số lượng |
|---|---|
| Tách thẻ cũ khi mua thẻ bậc trên cùng ô | Common 2 🔩 · Rare 6 🔩 · Epic 15 🔩 |
| Rơi ra khi câu được cá | trout 1 · catfish 2 · sturgeon 5 · cá thần 12 🔩 |

Tài liệu gốc chỉ nói scrap đến từ "bán/tách thẻ trùng lặp". Nhưng bản dựng **không có thẻ trùng lặp** — mua thẻ bậc trên là thay thẳng thẻ cũ, không tích kho. Nên nguồn thứ nhất được diễn giải thành "thẻ bị thay ra thì tách", còn nguồn thứ hai thêm mới, dựa vào câu "thẻ rơi ra khi câu được cá" ở GDD §3.

> **Vì sao cần cả hai nguồn.** Tách thẻ cả game cho **138 🔩** (6 ô × 23, khi đi trọn Common→Rare→Epic→Legendary). Nâng trọn một deck Legendary lên Lv3 tốn **252 🔩**. Thiếu **114 🔩** — và đó là chưa tính người chơi nâng cấp dọc đường chứ không đợi tới deck cuối. Nguồn từ cá lấp đúng khoảng này: theo trọng số nền, mỗi 100 con cá cho khoảng **206 🔩**.
>
> Tỷ lệ này cố ý để scrap **không bao giờ là thứ chặn đường** — nút thắt của tiến trình phải là Coin và Trophy, còn scrap chỉ đảm bảo người chơi không nâng cấp được ngay lập tức mọi thứ vừa mua. Nếu playtest thấy scrap dư quá nhiều, giảm ở **nguồn cá** trước (dễ chỉnh, ảnh hưởng đều), đừng giảm ở tách thẻ (chỉ diễn ra 18 lần cả game nên chỉnh vào đó là chỉnh vào cục, không phải chỉnh vào dòng).

> Lưu ý cân bằng: dùng "tăng lên X%" (giá trị tuyệt đối so với gốc), không cộng dồn mơ hồ — đúng chuẩn viết spec đã thống nhất trước đó.

### 5.5 Vòng lặp economy tổng thể

```
Câu cá → Bán cá (Coin) + đôi khi rơi thẻ/scrap
   ↓
Coin → mua thẻ Common/Rare + nâng cấp thẻ
   ↓
Deck mạnh hơn → câu được cá hiếm hơn → nhiều Coin + thắng giải (Trophy)
   ↓
Trophy → mở thẻ Epic/Legendary + hồ mới
   ↓
Hồ mới có cá giá trị cao hơn → vòng lặp mở rộng
```

**Điểm kiểm soát nhịp (pacing gate):** Trophy là tài nguyên khan hiếm quyết định tốc độ mở nội dung cao cấp — điều chỉnh lượng Trophy rơi ra để kiểm soát người chơi không "phá đảo" quá nhanh, giữ họ chơi lâu mà không cần ép chi.

---

## 6. Cân bằng & mô phỏng (khuyến nghị)

Kế hoạch mô phỏng chi tiết nằm ở `spec_fishing_onetap.md` §8. Riêng phần deck/economy cần kiểm tra:
1. **Thời gian đạt mốc:** F2P mất bao lâu để có deck Epic đầy đủ? (mục tiêu: không quá nhanh gây chán, không quá chậm gây bỏ)
2. **Tỷ trọng nguồn thu:** Coin từ bán cá vs từ giải — cái nào chiếm ưu thế theo thời gian?
3. **Kiểm tra thẻ "chết":** có thẻ nào không ai dùng vì bị thẻ khác strictly-better không? (giống flag Twin Photon > Photon Overcharge ở BD)
4. **Đường cong power:** deck power tăng đều hay nhảy vọt ở tier Epic/Legendary?
5. **Thước đo đúng:** đo sức mạnh deck bằng **Coin/phút cả phiên**, KHÔNG bằng tỷ lệ giật trúng. Lý do đầy đủ ở `spec_fishing_onetap.md` §3.3b — tóm tắt: tỷ lệ trúng bị kỹ năng người chơi làm nhiễu ngang với deck, trong khi Coin/phút cho thấy deck lấn át ×5.3 so với ×1.1 của kỹ năng.

---

## 7. Open Questions (cần chốt)

1. **Số slot deck chính xác** — 6 hay 7 slot (có mở 2 slot Charm không)?
2. **Nâng cấp 3 cấp có đủ chiều sâu**, hay cần 5 cấp như equipment BD?
3. **Tackle Scrap** dùng chung mọi thẻ, hay chia loại (scrap Common ≠ scrap Epic)?
4. **Có cho gộp/craft thẻ** (merge nhiều thẻ thấp thành thẻ cao) không — hay chỉ mua + nâng cấp?
5. **Cá Legendary (boss fish)** có cần điều kiện đặc biệt để câu (deck tối thiểu, thời điểm, hồ riêng) không? — **Đã chốt một phần:** đã có gate cứng Line Strength ≥ 20 (`spec_fishing_onetap.md` §3.4). Còn lại: có cần thêm điều kiện thời điểm/hồ riêng không?
6. **Golden Hour +25 điểm và trần tổng 115** có đúng mức không? Ở deck max, thẻ này đẩy cửa sổ cá thường lên 0.82s — gần như chắc trúng. Cần sim kiểm tra xem có làm mờ giá trị của deck Legendary không. *(Chưa kiểm được — bản v17 chưa làm consumable nào, nên cả cơ chế trần đôi hiện là code chết. Xem `spec_fishing_onetap.md` §10.)*
7. **Giá nâng cấp Rare và Legendary** vừa được nội suy để bản dựng có số mà chạy (§5.4) — cần sim xác nhận, đặc biệt là câu hỏi cũ: nâng cấp có phải lựa chọn sống không, hay ai cũng chỉ dành tiền nhảy bậc?
8. **Trophy chỉ đến từ sổ cá có ổn không?** Giải pháp tạm khi chưa có tournament (§5.1). Rủi ro: người chơi bị đẩy vào farm cá lặp lại để tích Trophy — trái tinh thần cozy. Khi làm tournament phải cân lại tỷ trọng hai nguồn.
9. **Cân nặng cá chưa dùng vào việc gì** — đã hiện kg cho người chơi nhưng không ảnh hưởng giá. Cho kg vào công thức giá sẽ mở ra mục tiêu "câu con to nhất", rất hợp cozy; hoặc bỏ hiển thị. Xem `gdd_cozy_fishing.md` §11.5.
10. **Four-Leaf Clover có quá yếu không?** "+5% cá hiếm ở đám sen" dịch ra chỉ **+1 điểm phần trăm** trên bảng cá thật (54.1% → 55.1%) cho một thẻ Epic giá 1050 🪙. Người chơi gần như không cảm nhận được. Ba hướng: nâng lên +15-20%, đổi thành hiệu ứng khác hẳn (vd "cá hiếm ở đám sen luôn có `window_mult` dễ hơn"), hoặc hạ giá.
11. **Giá bốn thẻ tức thời có cân nhau không?** Chum Bucket 14 🔩 · Lucky Charm Toss 34 🔩 · Golden Hour 90 🪙 · Master's Focus 3 🏆 — bốn loại tiền khác nhau nên **không so trực tiếp được**. Cần sim đo "một giờ chơi mua được bao nhiêu thẻ mỗi loại" để biết cái nào đang rẻ giả tạo.
12. **Master's Focus có phá cảm giác câu không?** Nó bỏ qua hoàn toàn vòng tròn giật — tức bỏ qua đúng cái cơ chế cốt lõi. Đắt (3 🏆) nên hiếm, nhưng cần playtest xem "được bỏ qua thử thách" là phần thưởng đã tay hay là hụt hẫng.
