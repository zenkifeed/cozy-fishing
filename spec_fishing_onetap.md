# Fishing Core — Cơ chế "One-Tap, Deck quyết định cửa sổ" (Stillwater)

| | |
|---|---|
| **Tài liệu** | Spec chi tiết nhịp câu: State machine · Công thức · Config · Kế hoạch sim |
| **Phiên bản** | v0.5 (draft) |
| **Thuộc** | GDD Cozy Deck-Building Fishing — trả lời Open Question §11.2 của GDD |
| **Trạng thái** | Số liệu là **giá trị khởi điểm để calibrate**, chưa qua playtest |
| **Bản dựng đối chiếu** | `cozy_fishing_v17.html` — tài liệu này mô tả đúng những gì bản đó đang chạy |

> Tài liệu này chốt hướng thiết kế cho nhịp câu: **không phải minigame timing thuần, cũng không phải auto hoàn toàn**. Người chơi bấm **một lần** vào đúng lúc, nhưng **độ khó của cú bấm đó do deck quyết định**. Deck kém → cửa sổ hẹp, phải bấm chuẩn. Deck xịn → cửa sổ rộng, bấm thoải mái cũng trúng.

> **Cập nhật v0.4 — cách trình bày cửa sổ giật đã đổi.** Từ bản v17, cửa sổ giật không còn là "một khoảnh khắc bất ngờ cần phản xạ" mà là **vòng tròn có mũi tên quét và cung xanh** (§3.2b). Công thức tính `W` **không đổi một chữ số nào** — nó vẫn là nguồn chuẩn, chỉ khác ở chỗ `W` giây đó giờ được hiện thành bề rộng một cung tròn để người chơi *nhìn thấy trước* thay vì đoán. Hệ quả với model kỹ năng và chế độ Relaxed được ghi ở §3.3 và §3.6.

---

## 1. Nguyên tắc thiết kế (design pillars)

Bốn ràng buộc mà mọi con số dưới đây phải phục vụ. Nếu một thay đổi trong tương lai phá vỡ một trong bốn điều này, cân nhắc lại:

| # | Nguyên tắc | Hệ quả cụ thể |
|---|---|---|
| 1 | **Deck phải là biến quyết định chính** | Chênh lệch tỷ lệ bắt do deck (deck đầu → deck max) phải **≥** chênh lệch do kỹ năng (người vụng → người giỏi). Nếu không, hệ deck-building/economy mất lý do tồn tại. |
| 2 | **Không trừng phạt** | Giật hụt không mất mồi, không mất tiền, không mất tiến trình. Chỉ mất **thời gian** — và thời gian chỉ là tài nguyên trong Tournament. |
| 3 | **Một ngón, không cần phản xạ đỉnh cao** | Một thao tác duy nhất, vùng bấm là toàn màn hình. Không kéo, không vuốt, không quay reel. |
| 4 | **Mô phỏng được** | Kỹ năng người chơi phải nén vào **đúng 2 tham số** (μ_r, σ_r) để chạy Monte Carlo. Không có cơ chế nào phụ thuộc kỹ năng mà không model được. |

---

## 2. Vòng đời một lượt câu (State Machine)

```
   [IDLE]
      │ người chơi bấm "Thả câu"
      ▼
   [CAST] ──── animation thả cần (~0.8s, bỏ qua được)
      │
      ▼
   [WAITING] ── chờ cá cắn. Thời lượng T_wait (§3.1)
      │         → dùng được thẻ consumable ở đây
      │
      ▼
   [TELL] ───── 0.6s: hiện dấu hiệu cá tới (bóng cá + cỡ + độ hiếm)
      │         → chỗ CUỐI CÙNG dùng được consumable
      │
      ▼
   [STRIKE WINDOW] ── vòng tròn mở trong BAR_TIME giây (§3.2b).
      │                Mũi tên quét đi quét lại; cung xanh rộng theo W.
      │
      ├── bấm khi mũi tên TRONG cung ─► [HOOKED]
      ├── bấm khi mũi tên NGOÀI cung ─► thanh cam −MISCLICK_COST, vòng tròn chạy tiếp
      └── thanh cam cạn ──────────────► một lần hụt → quay lại [TELL]
                                        (đủ MAX_ATTEMPTS_FREE lần hụt → [ESCAPED])
      ▼
   [HOOKED]
      │
      ├── cá weight_class 1 (nhỏ) ──────────► [LANDED] ngay
      └── cá weight_class ≥ 2 (to) ─────────► [LANDING] (§3.4, giữ–nhả)
                                                   │
                                    ┌──────────────┴──────────────┐
                                    ▼                             ▼
                                [LANDED]                      [ESCAPED]
                                    │
                                    ▼
                          nhận cá → fish log → bán/trưng bày
```

**Ghi chú scope:** trạng thái `LANDING` **không thuộc MVP bước 1** theo kế hoạch ban đầu. Trên thực tế bản `cozy_fishing_v17.html` **đã làm xong LANDING** (giai đoạn E ở §7) — xem §7 để biết trạng thái thật của từng giai đoạn.

**`MAX_ATTEMPTS` và `RETRY_SHRINK` đổi ý nghĩa từ v0.4.** Vòng tròn ở §3.2b cho người chơi nhiều cơ hội bấm trong cùng một lượt (mũi tên quét qua cung 2-3 lần trong `BAR_TIME`), nên "số lần thử" không còn là vòng lặp quay lại `STRIKE WINDOW` nữa:

| Hằng số | Ý nghĩa cũ (v0.3) | Ý nghĩa hiện tại (v0.4) |
|---|---|---|
| `MAX_ATTEMPTS_FREE` | Số lần được mở lại cửa sổ giật | Số lần **giật non** (bấm lúc `WAITING`/`TELL`) trước khi cá bỏ đi |
| `RETRY_SHRINK` | Co cửa sổ sau mỗi lần hụt | Co cung xanh sau mỗi lần **giật non** |
| `MISCLICK_COST` | *(chưa có)* | Phần thanh cam mất khi bấm trượt trong vòng tròn |

Đổi này khiến hình phạt cho việc bấm trượt **nhẹ đi và liền mạch hơn** (mất một phần thời gian thay vì mất trọn một lượt thử), đúng tinh thần §1.2. Nhưng nó cũng có nghĩa: **`MAX_ATTEMPTS_TOURNAMENT` hiện chưa có tác dụng gì** vì chưa có tournament, và khi làm tournament phải chốt lại xem "khó hơn" nên thể hiện bằng thanh cam ngắn hơn hay `MISCLICK_COST` cao hơn — xem §9.

**Đổi lại lần nữa ở v0.6.2 — "3 lần thử" quay về đúng nghĩa gốc.** Cách đọc v0.4 ở trên dựa trên một giả định: vòng tròn cho nhiều cơ hội trong cùng một `BAR_TIME` nên không cần mở lại cửa sổ. Đo lại thì giả định đó đúng tới mức phá hỏng chính công thức: với `BAR_TIME = 3.5s`, mũi tên quét vào cung xanh **trung bình 2.18 lần**, và chỉ **0.15–0.65%** số vòng là không có cơ hội nào — nên người chơi canh chuẩn trúng **99.3–100% ở mọi deck × mọi loài**, tức `W` (thứ mà Catch Rate mua) gần như không quyết định gì.

Nay `BAR_TIME = 1.8s` (khoảng một cơ hội mỗi vòng) và **cạn vòng cam = một lần hụt**, không mất cá ngay:

| Hằng số | Ý nghĩa hiện tại (v0.6.2) |
|---|---|
| `MAX_ATTEMPTS_FREE` | Số lần hụt trước khi cá bỏ đi. Ba đường vào đều tính: giật non lúc `WAITING`/`TELL`, bấm trượt tới cạn vòng cam, hoặc để vòng cam chạy hết |
| `RETRY_SHRINK` | Co cung xanh sau mỗi lần hụt — nay chạy thật, vì cửa sổ có mở lại |
| `MISCLICK_COST` | Phần thanh cam mất khi bấm trượt. Bốn cú trượt là cạn một vòng |

Cả ba đường hụt đi qua cùng một hàm `registerMiss()` trong bản dựng, nên không còn đường nào lách được bộ đếm.


---

## 3. Công thức (headless, không phụ thuộc render)

Tất cả công thức dưới đây phải chạy được **không cần đồ hoạ**, nhận input là bảng chỉ số deck + config cá, xuất ra kết quả — để mô phỏng được. Mọi hằng số nằm trong config, không hard-code.

### 3.1 Thời gian chờ cá cắn — Lure Power & Speed

```
T_wait = clamp( T_BASE / ((1 + LurePower × K_LURE) × (1 + Speed/100)),
                T_WAIT_MIN, T_WAIT_MAX )
```

| Hằng số | Giá trị khởi điểm | Ghi chú |
|---|---|---|
| `T_BASE` | 8.0 s | Thời gian chờ trần trụi, không trang bị |
| `K_LURE` | 0.05 | Mỗi điểm Lure Power giảm ~5% mẫu số |
| `T_WAIT_MIN` | 2.5 s | Sàn — dưới mức này mất cảm giác "chờ", hết chất cozy |
| `T_WAIT_MAX` | 12.0 s | Trần — trên mức này người chơi bỏ máy xuống |

Giá trị thực tế ở bốn mốc deck. **Bốn mốc này dùng chung một bộ thẻ với §3.2** — trước đây §3.1 và §3.2 mô tả hai bộ deck khác nhau dưới cùng cái tên "deck max", nay đã thống nhất theo đúng bốn preset trong `cozy_fishing_v17.html`:

| Mốc | Thẻ đóng góp | Lure Power | Speed | T_wait |
|---|---|---|---|---|
| Khởi đầu | Breadcrumbs + Manual Reel | 2 | 5% | 6.9 s |
| Giữa game | Shrimp + Fiberglass + Spinning | 5 | 17% | 5.5 s |
| Cận max | Glow Lure + Barbed + Carbon + Baitcasting | 10 | 30% | 4.1 s |
| Max | Mystic Roe + Heritage + Precision | 12 | 38% | 3.6 s |

> **Thêm nhiễu ngẫu nhiên:** `T_wait_actual = T_wait × uniform(0.85, 1.15)`. Chờ đều tăm tắp thì máy móc; chờ hơi lệch mới có cảm giác tự nhiên và giữ được sự hồi hộp.

### 3.2 Cửa sổ giật — Catch Rate (công thức cốt lõi)

Đây là chỗ **Catch Rate đổi ý nghĩa** so với `deckbuilding_detail.md` — xem §6 (xung đột cần sửa).

```
CR_deck  = min( CR_BASE + Σ(Catch Rate từ deck), CR_CAP_DECK )
CR_total = min( CR_deck + Σ(Catch Rate từ consumable đang bật), CR_CAP_TOTAL )

W_raw = W_MIN + (W_MAX − W_MIN) × (CR_total / CR_CAP_DECK)

W = clamp( W_raw × fish.window_mult × weather.window_mult × (RETRY_SHRINK ^ số_lần_đã_hụt),
           W_HARD_MIN, W_HARD_MAX )
```

> **`weather.window_mult` thêm ở v0.5** — thời tiết của ngày (`gdd_cozy_fishing.md` §4.1) nhân thẳng vào cùng chỗ với `fish.window_mult`. Sương mù 0.88 · đêm trăng 0.90 · ba kiểu còn lại 1.00. **Mọi bảng số trong tài liệu này tính ở trời quang**; ngày sương mù hẹp hơn 12%.

| Hằng số | Giá trị khởi điểm | Lý do |
|---|---|---|
| `CR_BASE` | 45 | Nhân vật biết câu cơ bản — người chơi mới không bị bỏ rơi |
| `CR_CAP_DECK` | 95 | Trần cho phần **deck** đóng góp. Không bao giờ chắc chắn 100% |
| `CR_CAP_TOTAL` | 115 | Trần kể cả **consumable**. Xem ghi chú "trần đôi" dưới bảng |
| `W_MIN` | 0.15 s | Cửa sổ ở CR = 0 (không đạt được, chỉ là điểm neo công thức) |
| `W_MAX` | 0.70 s | Cửa sổ ở CR = 95 — rộng nhưng vẫn phải bấm có ý thức |
| `RETRY_SHRINK` | 0.85 | Mỗi lần hụt, cá cảnh giác hơn → cửa sổ co lại 15% |
| `W_HARD_MIN` | 0.12 s | Sàn tuyệt đối — dưới mức này là bất công |
| `W_HARD_MAX` | 1.00 s | Trần tuyệt đối — trên mức này thành bấm bừa cũng trúng |

> **Vì sao cần trần đôi:** deck mạnh nhất khả thi chỉ đạt **CR 93** (Heritage +18, Golden Hook +20, Titanium +5, Precision +5, trên nền 45). Nếu dùng chung một trần 95, thẻ Golden Hour (+25) ở deck max chỉ còn tác dụng +2 điểm — thành thẻ chết đúng lúc người chơi có đủ tiền mua nó. Tách trần deck (95) khỏi trần tổng (115) giữ cho consumable còn ý nghĩa xuyên suốt vòng đời game, mà vẫn chặn được việc deck tự nó đạt mức chắc ăn.

**`fish.window_mult` — độ khó theo loài cá:**

| Loài | window_mult | Diễn giải |
|---|---|---|
| Cá hồi (trout) | 1.00 | Cắn hiền, dễ giật |
| Cá trê (catfish) | 0.85 | Cắn nhấp nhả |
| Cá tầm (sturgeon) | 0.70 | Cắn nhanh, khó bắt nhịp |
| Cá thần (boss_fish) | 0.55 | Cắn chớp nhoáng |
| **Cá trăng (moonfish)** | **0.42** | Chạm mồi rồi buông ngay — loài cuối game |

**Bảng cửa sổ thực tế (lần thử đầu tiên, chưa hụt):**

| Deck | CR_deck | cá hồi | cá trê | cá tầm | cá thần | cá trăng |
|---|---|---|---|---|---|---|
| Khởi đầu (Wooden Rod + Rusty Hook) | 55 | 0.47 s | 0.40 s | 0.33 s | 0.26 s | — |
| Giữa game (Fiberglass + Sharp Steel + Fluoro) | 68 | 0.54 s | 0.46 s | 0.38 s | 0.30 s | — |
| Cận max (Carbon + Barbed + Fluoro) | 78 | 0.60 s | 0.51 s | 0.42 s | 0.33 s | **0.25 s** |
| Max (Heritage + Golden Hook + Titanium + Precision) | 93 | 0.69 s | 0.59 s | 0.48 s | 0.38 s | **0.29 s** |
| Max + Golden Hour | 115 | 0.82 s | 0.69 s | 0.57 s | 0.45 s | **0.34 s** |

Cá trăng để trống ở hai mốc đầu vì `line_req` 28 chặn — chưa kéo được thì cửa sổ giật không có ý nghĩa gì.

**Cá trăng thêm ở v0.5 để vá một chỗ hỏng đo được.** Ở deck max, khoảng cách giữa người chơi vụng và người chơi giỏi khi bắt cá hồi chỉ còn **5.4 điểm phần trăm** (người giỏi đạt 100%) — bấm kiểu gì cũng trúng. Mà cá hồi chiếm trọng số nền lớn nhất, nên phần lớn thời gian cuối game là bấm vô nghĩa. Đây đúng là thứ mà bất biến *"vỏ kỹ năng không được sụp"* cấm.

| Deck | Cá tầm: chênh lệch vụng ↔ giỏi | Cá hồi |
|---|---|---|
| Khởi đầu | 36.6 điểm | 24.3 điểm |
| Max + Golden Hour | 16.8 điểm | **5.4 điểm** ⚠️ |

Với `window_mult` 0.42, cá trăng giữ cửa sổ **0.29 s ở deck max** — hẹp hơn cả cá hồi ở deck khởi đầu (0.47 s). Cuối game vẫn còn thứ đáng bấm chuẩn.

### 3.2b Trình bày cửa sổ giật — vòng tròn mũi tên (đổi ở v0.4)

`W` ở §3.2 là **số giây người chơi có để bấm**. Bản v17 không mở cửa sổ đó ra như một khoảnh khắc bất chợt nữa, mà **vẽ nó thành một cung tròn**:

```
Vòng tròn giật gồm 3 lớp:
  · mũi tên   — quét qua lại hết vòng trong ARROW_SWEEP giây
  · cung xanh — bề rộng tỉ lệ với W, tự quay chậm một chiều trong GREEN_SPIN giây
  · thanh cam — tổng thời gian còn lại của lượt (BAR_TIME giây)

Bấm khi mũi tên nằm trong cung xanh → HOOKED
Bấm khi ở ngoài                    → mất MISCLICK_COST của thanh cam, cá vẫn còn
Thanh cam cạn                      → cá tuột
```

**Quy đổi `W` → bề rộng cung (bắt buộc giữ đúng):**

```
ARC_K = 1 / ARROW_SWEEP
arc   = clamp( W × ARC_K, ZONE_MIN, ZONE_MAX )
```

Đạo hàm: mũi tên đi trọn vòng trong `ARROW_SWEEP` giây ⇒ tốc độ `1/ARROW_SWEEP` vòng/giây. Muốn nó nằm trong cung đúng `W` giây thì bề rộng phải là `W/ARROW_SWEEP`. Nói cách khác **`ARC_K` không phải hằng số tự do — nó bị `ARROW_SWEEP` quyết định.** Đổi `ARROW_SWEEP` thì phải đổi `ARC_K` theo, nếu không cửa sổ thật sẽ lệch khỏi mọi con số trong tài liệu này.

> **Bẫy đã từng mắc:** bản v17 đầu tiên đặt `ARC_K = 0.16` trong khi `ARROW_SWEEP = 1.6` (đúng ra phải là `0.625`). Thời gian mũi tên thật sự nằm trong cung chỉ còn **20-35% của `W`** — hẹp hơn cả sàn `W_HARD_MIN`, và độ chênh cung giữa deck đầu với deck max bị nén từ 0.075 xuống còn 0.110 (gần như xoá sạch tác dụng của deck lên cửa sổ). Đã sửa.

`ZONE_MIN` / `ZONE_MAX` là bản quy đổi của `W_HARD_MIN` / `W_HARD_MAX` sang bề rộng cung, nên chúng **không bao giờ được phép chủ động cắt** giá trị hợp lệ — chỉ chặn số vô lý. Ở toàn bộ bảng deck × loài hiện tại, không ô nào chạm hai chốt này.

**Vì cung xanh cũng quay**, tốc độ tương đối giữa mũi tên và cung thay đổi theo chiều quét, nên thời gian thật trong cung dao động quanh `W`:

| | Hệ số so với `W` |
|---|---|
| Mũi tên quét ngược chiều cung | 0.79 × W |
| Mũi tên quét cùng chiều cung | 1.36 × W |

Biên độ ±35% này là **cố ý** — nó khiến mỗi lượt hơi khác nhau, giữ được sự hồi hộp mà một cung đứng yên không có. Nhưng cần nhớ khi calibrate: `W` là **giá trị trung bình**, không phải giá trị chính xác từng lượt.

**Số cơ hội mỗi vòng cam mới là thứ quyết định, không phải bề rộng cung (đo ở v0.6.2).** `ARC_K` chỉ bảo đảm mũi tên nằm trong cung đúng `W` giây **mỗi lần quét qua**. Bao nhiêu lần quét thì `BAR_TIME` quyết định — và nhân lên thì `W` bị nuốt mất:

| `BAR_TIME` | Số lần mũi tên vào cung | % vòng không có cơ hội nào | Canh chuẩn trúng |
|---|---|---|---|
| 3.5s (tới v0.6.1) | 2.18 | 0.15–0.65% | 99.3–100% |
| 1.8s (từ v0.6.2) | ~1.1 | — | 90.5–99.7% |

Với 3.5s, một người biết luật "đợi mũi tên vào xanh rồi bấm" gần như không bao giờ trượt, ở **mọi** deck và **mọi** loài — nghĩa là Catch Rate, chỉ số đắt nhất game, không mua được gì cho họ. Với 1.8s thì một vòng cam là một cơ hội thật, và `W` quay lại làm đúng việc của nó.

Tỷ lệ bắt được cả lượt (tối đa 3 vòng, cung co `RETRY_SHRINK` mỗi lần hụt), người chơi phản xạ trung bình `μ=0.28 σ=0.22`:

| Loài | Deck khởi đầu | Deck Max | Catch Rate mua thêm |
|---|---|---|---|
| Cá hồi | 92.0% | 98.4% | +6.3 điểm |
| Cá trê | 88.1% | 96.1% | +8.0 điểm |
| Cá tầm | 86.0% (deck giữa game) | 92.7% | +6.8 điểm |
| Cá trăng | — (ngoài tầm dây) | 74.6% | — |

Và bấm loạn **luôn thua** canh nhịp ở mọi tổ hợp deck × loài bắt được (ví dụ cá hồi deck khởi đầu: 81.2% so với 92.0%) — trước v0.6.2, ở những cửa sổ hẹp nhất thì bấm loạn còn nhỉnh hơn.


### 3.3 Model kỹ năng người chơi (chỉ dùng cho mô phỏng)

Đây là **phần cho phép cân bằng bằng toán** — cam kết ở §1.4. Trong game thật không có công thức này, chỉ có input thật của người chơi. Trong sim, ta thay người chơi bằng phân phối thời gian phản ứng.

```
reaction = max( R_FLOOR, Normal(μ_r, σ_r) )
hit      = (reaction ≤ W)

⇒ p_hit ≈ Φ( (W − μ_r) / σ_r )        [vì R_FLOOR ≤ W trong mọi trường hợp hợp lệ]
```

| Tham số | Ý nghĩa | Giá trị khởi điểm |
|---|---|---|
| `μ_r` | Thời gian phản ứng trung bình (thấy tín hiệu → ngón chạm màn hình) | 0.28 s |
| `σ_r` | Độ ổn định — **đây là biến "kỹ năng"** | xem bảng dưới |
| `R_FLOOR` | Phản xạ sinh học tối thiểu | 0.15 s |

| Hạng người chơi | σ_r | μ_r | Ghi chú |
|---|---|---|---|
| Vụng / lớn tuổi | 0.35 | 0.34 | Phải phục vụ được nhóm này |
| Trung bình | 0.22 | 0.28 | **Mốc chuẩn để cân bằng** |
| Giỏi | 0.14 | 0.24 | |
| Chơi lơ đãng (nằm, vừa xem TV) | 0.40 | 0.45 | Tình huống cozy điển hình — kiểm tra riêng |

**Xác suất bắt được cá sau toàn bộ lượt thử** (người chơi trung bình, `MAX_ATTEMPTS = 3`):

| Deck | trout | catfish | sturgeon | boss |
|---|---|---|---|---|
| Khởi đầu (CR 55) | 98% | 94% | 88% | 78%* |
| Giữa game (CR 68) | 99% | 98% | 93% | 84%* |
| Cận max (CR 78) | ~100% | 99% | 96% | 88% |
| Max (CR 93) | ~100% | ~100% | 98% | 93% |

\* Cá boss ở deck yếu bị chặn bởi **gate Line Strength** (§3.4) trước khi tới bước này — con số chỉ mang tính tham chiếu.

> **Cảnh báo hiệu lực của model này sau v0.4.** Phân phối `Normal(μ_r, σ_r)` mô tả **thời gian phản xạ**: thấy tín hiệu bất chợt → chạm màn hình. Vòng tròn ở §3.2b lại là bài toán **đón trước** — người chơi nhìn mũi tên tiến vào cung và canh, chứ không bị bất ngờ. Người ta giỏi đón trước hơn phản xạ khá nhiều, nên bảng trên nhiều khả năng **thấp hơn thực tế**.
>
> Hai con số `μ_r`, `σ_r` vì vậy **cần đo lại bằng playtest thật** (giai đoạn D ở §7) rồi mới dùng để chốt cân bằng. Cho tới lúc đó, coi bảng này là **cận dưới** chứ không phải dự báo. Cam kết §1.4 "mô phỏng được" vẫn giữ: cơ chế vẫn nén được vào hai tham số, chỉ là hai tham số đó phải được hiệu chỉnh lại cho tác vụ đón trước.

### 3.3b Kiểm chứng nguyên tắc §1.1 — deck có lấn át kỹ năng không?

Đây là câu hỏi sống còn của cả thiết kế, nên phải đo bằng số chứ không phỏng đoán. **Và phải đo bằng đúng thước đo.**

**Đo sai cách (chỉ nhìn một cú giật):**

| Nguồn chênh lệch | Tỷ lệ trúng sturgeon, 1 lần thử | Biên độ |
|---|---|---|
| **Deck** (CR 55 → 93, cùng σ_r = 0.22) | 59% → 82% | +23 điểm |
| **Kỹ năng** (σ_r 0.35 → 0.14, cùng CR 68) | 55% → 84% | +29 điểm |

Nhìn thế này thì deck và kỹ năng **ngang nhau** — và không có cách tinh chỉnh `W_MIN`/`W_MAX` nào đảo ngược được, vì cả hai đều tác động lên cùng một phép so sánh `reaction ≤ W`. Nới cửa sổ thì có lợi cho cả người deck xịn lẫn người tay nhanh.

**Đo đúng cách (giá trị cá thu được mỗi phút, cả phiên chơi):**

Thước đo thật của người chơi không phải "trúng bao nhiêu %" mà là **thu được bao nhiêu giá trị trong thời gian bỏ ra**. Thước đo này gộp cả bốn chỉ số, và **ba trong bốn cái đó kỹ năng không đụng vào được:**

| Chỉ số | Ảnh hưởng gì | Kỹ năng bù được không? |
|---|---|---|
| Lure Power | Bao nhiêu lượt câu trong một phút | **Không** |
| Luck | Cá đến là loại rẻ hay đắt | **Không** |
| Line Strength | Loài nào bắt được **hay không bắt được** | **Không** |
| Catch Rate | Độ rộng cửa sổ giật | Có |

Kết quả mô phỏng (Coin/phút, mô hình bảng cá 4 loài):

| | Deck khởi đầu | Deck giữa game | Deck max |
|---|---|---|---|
| Người vụng (σ 0.35) | 118 | 285 | 634 |
| Trung bình (σ 0.22) | 126 | 302 | 667 |
| Người giỏi (σ 0.14) | 130 | 313 | 684 |

| Nguồn chênh lệch | Biên độ |
|---|---|
| **Deck** (khởi đầu → max, cùng người chơi trung bình) | **×5.3** |
| **Kỹ năng** (vụng → giỏi, cùng deck giữa game) | ×1.1 |

**Đạt yêu cầu §1.1 một cách thoải mái.** Deck quyết định gấp hơn năm lần kỹ năng. Người tay chậm nhất với deck max vẫn ăn đứt người tay nhanh nhất với deck khởi đầu (634 so với 130) — đúng điều một game deck-building cần.

> **Rút ra cho việc calibrate:** đừng dùng tỷ lệ trúng làm chỉ số theo dõi. Nếu về sau thấy deck mất ảnh hưởng, đòn bẩy mạnh nhất **không phải** `W_MIN`/`W_MAX` mà là ba thứ kia: giãn khoảng cách Lure Power giữa các tier bait, tăng ảnh hưởng Luck lên bảng cá, hoặc siết `line_req`. Cửa sổ giật chỉ là gia vị; sức nặng thật của deck nằm ở tần suất, chất lượng và quyền tiếp cận.

### 3.4 Kéo cá lớn — Line Strength (giai đoạn LANDING)

Chỉ kích hoạt với cá `weight_class ≥ 2`. Thao tác: **giữ ngón để kéo, nhả để nghỉ** — vẫn là một ngón.

**Gate cứng (áp dụng ở mọi phiên bản, kể cả MVP bước 1):**

```
nếu LineStrength < fish.line_req:
    cá vẫn cắn, vẫn giật được, nhưng khi vào LANDING:
    → dây căng tức thì → cá thoát
    → hiện thông báo: "Dây quá yếu cho con này — cần Line Strength ≥ X"
```

Đây chính là "gate để câu cá to" mà `deckbuilding_detail.md` đã đặt cho Line Strength. Quan trọng: **thông báo phải nói rõ thiếu bao nhiêu** — biến thất bại thành thông tin dẫn hướng nâng cấp, không phải bức tường vô nghĩa.

| Loài | weight_class | `line_req` | Deck tối thiểu để qua |
|---|---|---|---|
| Cá phổ thông (trout) | 1 | 0 | Không cần |
| Cá trung bình (catfish) | 2 | 5 | Wooden Rod (+2) + Nylon (+3) |
| Cá hiếm (sturgeon) | 3 | 12 | Fiberglass (+4) + Braided (+6) + Reel (+2) |
| Boss fish | 4 | 20 | Heritage Bamboo (+10) + Titanium Weave (+16) |

**Cơ chế giữ–nhả (giai đoạn 2, sau MVP):**

```
mỗi tick (dt):
  nếu đang giữ:
     progress += REEL_BASE × (1 + Speed/100) × dt
     tension  += max(0, fish.pull_power − LineStrength × K_LINE) × dt
  nếu nhả:
     tension  −= TENSION_RECOVER × dt
     progress không đổi

  nếu tension ≥ 100:
     → "cá quẫy": progress −= 25, tension = 50, thrash_count += 1
     → KHÔNG đứt dây (nguyên tắc không trừng phạt)
  nếu thrash_count ≥ MAX_THRASH: cá thoát
  nếu progress ≥ 100: LANDED
```

| Hằng số | Giá trị khởi điểm |
|---|---|
| `REEL_BASE` | 22 progress/s |
| `K_LINE` | 1.5 |
| `TENSION_RECOVER` | 35 /s |
| `MAX_THRASH` | 3 |
| `fish.pull_power` | catfish 62 · sturgeon 80 · boss 95 · moonfish 110 |

**Bảng `pull_power` đổi ở v0.6.2 — trước đó pha kéo không chứa quyết định nào.** Với bảng cũ (catfish 28 · sturgeon 42 · boss 60 · moonfish 72), mô phỏng lại chính `tickLand()` cho kết quả: **giữ ngón suốt là thắng ở cả 8 tổ hợp deck × loài bắt được**. Tiến độ luôn chạm 100 trước khi thanh căng chạm 100 — có tổ hợp còn không bao giờ căng nổi (deck Cận max kéo cá trê: xong ở 3.5s, thanh căng cần 100s). Nghĩa là `TENSION_RECOVER`, `MAX_THRASH`, `THRASH_PROGRESS_LOSS`, cú quẫy và cả thao tác nhả dây **chưa bao giờ được người chơi chạm tới**: giai đoạn LANDING là 3.3–4.3 giây giữ nút.

Bảng mới lấy đúng cột `pull2` vốn đã nằm sẵn trong dữ liệu:

| Loài | `pull_power` (dùng) | `pull_power_soft` (bảng cũ) |
|---|---|---|
| Cá trê | 62 | 28 |
| Cá tầm | 80 | 42 |
| Cá thần | 95 | 60 |
| Cá trăng | 110 | 72 |

Đo lại sau khi đổi: **8/9 tổ hợp bắt buộc phải nhả dây** (ngoại lệ duy nhất là deck Max kéo cá trê — deck cuối game nên tầm thường hoá con cá đầu game). Thời lượng pha kéo 3.3–8.8 giây, và chơi đúng nhịp **nhanh hơn 0.7–1.9 giây** so với nhả bừa:

| deck / loài | nhả đúng nhịp (95/80) | nhả bừa (60/10) |
|---|---|---|
| Khởi đầu / Cá trê | 8.8s | 10.3s |
| Giữa game / Cá tầm | 8.1s | 9.9s |
| Max / Cá thần | 6.0s | 7.3s |
| Max / Cá trăng | 7.4s | 9.3s |

Thưởng cho tay nghề ở đây là **tốc độ, không phải sống sót** — đúng nguyên tắc không trừng phạt ở dưới. Bảng cũ vẫn giữ trong config dưới tên `pull_power_soft` và bật lại được bằng tuỳ chọn "Pha kéo nhẹ" trong bản HTML.


> **Vì sao không cho đứt dây:** đứt dây là fail-state cứng, mất cá đã cắn — cảm giác mất mát mạnh nhất trong game câu cá. Cozy không cần cảm giác đó. "Cá quẫy tụt tiến độ" tạo đủ căng thẳng mà vẫn cho người chơi cảm giác kiểm soát.

### 3.5 Consumable — nơi thẻ tức thời có ý nghĩa

Đây là lý do quan trọng để **không** chọn hướng auto thuần: có khoảnh khắc quyết định thì thẻ tức thời mới đáng tồn tại.

| Cửa sổ dùng | Trạng thái `WAITING` và `TELL` | Không dùng được trong `STRIKE WINDOW` (tránh bấm nhầm thành giật) |
|---|---|---|

**Ánh xạ thẻ hiện có sang cơ chế mới:**

| Thẻ (từ deckbuilding_detail) | Hiệu ứng cũ | Hoạt động thế nào trong one-tap |
|---|---|---|
| Chum Bucket | +5 Lure Power, 20s | Rút ngắn `T_wait` các lượt trong 20s |
| Lucky Charm Toss | +8 Luck, 15s | Tăng tỷ lệ ra cá hiếm ở lượt tới (không đụng cửa sổ) |
| Golden Hour | +25 điểm Catch Rate, 10s | **Cộng thẳng vào `CR_total`**, vượt được trần deck tới 115 → cửa sổ nở rộng rõ rệt ở mọi mốc deck (sturgeon: 0.33→0.43s ở deck đầu, 0.48→0.57s ở deck max) |
| Master's Focus | Chắc chắn giữ được 1 lần | **Auto-hit**: cửa sổ tiếp theo tự trúng, không cần bấm |
| Legend Bait | Cá tiếp theo Epic+ | Ép kết quả roll loài cá ở `WAITING` |
| Net of Plenty | Bắt 2 cá cùng lúc | Một `STRIKE WINDOW` trúng → nhận 2 cá |
| Sonar Ping | Hiện cá hiếm 10s | Hiện trước loài cá sẽ tới ở `TELL` → biết có nên dùng buff không |

> **Điểm hay:** Sonar Ping + Golden Hour thành combo có chiều sâu thật — soi trước thấy sturgeon → bung Golden Hour → cửa sổ nở từ 0.38s lên 0.48s (deck giữa game). Đây là quyết định chiến thuật, không phải bấm bừa.

### 3.6 Chế độ Relaxed (accessibility — quan trọng với tệp cozy)

Bật/tắt trong Settings, đổi được giữa chừng, **không giấu nội dung, không phạt phần thưởng**.

```
Relaxed ON → vòng tròn vẫn hiện (để người chơi vẫn thấy chuyện gì đang xảy ra),
             nhưng game tự bấm hộ.

             Mỗi lần mũi tên quét VÀO cung xanh = một cơ hội:
                 hit = random() < Φ((W − μ_REF) / σ_REF)
             Trúng  → tự giật ngay lập tức (mũi tên chắc chắn còn trong cung)
             Trượt  → bỏ qua lượt quét đó, KHÔNG tự bấm bừa

             với μ_REF = 0.28, σ_REF = 0.22 (người chơi trung bình)
```

Nghĩa là chế độ Relaxed cho kết quả **đúng bằng kỳ vọng của một người chơi trung bình** — không thiệt, không lợi. Dùng chung một công thức, một engine, chỉ khác chỗ lấy input từ ngón tay hay từ RNG.

**Vì sao trượt thì không được tự bấm:** bấm trượt ăn `MISCLICK_COST` của thanh cam. Nếu Relaxed tự bấm cả khi roll trượt, chế độ dành cho người chơi cozy sẽ thành chế độ **tự phá thanh thời gian của chính mình**. Người thật khi không chắc thì đơn giản là *không bấm* — Relaxed phải bắt chước đúng chỗ đó.

**Đối chiếu kết quả sau khi sửa** (mô phỏng 40 000 lượt trên đúng vòng lặp của bản v17):

| Deck | Loài | Relaxed đo được | Bảng §3.3 (người trung bình) |
|---|---|---|---|
| Khởi đầu | trout | 97.1% | 98% |
| Khởi đầu | sturgeon | 84.4% | 88% |
| Giữa game | trout | 99.1% | 99% |
| Giữa game | sturgeon | 91.0% | 93% |
| Max | sturgeon | 97.6% | 98% |

Lệch dưới 4 điểm và **luôn lệch về phía thấp** — Relaxed không bao giờ có lợi hơn tự chơi, đúng cam kết.

> **Bẫy đã từng mắc:** bản v17 đầu tiên roll ra một thời gian phản xạ `r` rồi hẹn giờ bấm sau `r` giây. Nhưng `r` (trung bình 0.28s) thường **lớn hơn thời gian mũi tên còn nằm trong cung**, nên tới lúc bấm thì mũi tên đã đi khỏi → tự bấm trượt → tự trừ thanh cam. Kết quả: trout deck khởi đầu chỉ đạt **14.3%** thay vì 80%, sturgeon còn **0.6%**. Chế độ sinh ra để giúp người chơi lại đang phạt họ nặng nhất. Đã sửa.

Ba cái lợi cùng lúc:
1. Phục vụ người chơi cozy thuần / khuyết tật vận động / chơi một tay lúc nằm.
2. Là **cờ `AUTO_RESOLVE`** đã bàn ở khâu prototype — so sánh hai hướng thiết kế mà không phải code hai lần.
3. Là công cụ chạy sim: bật Relaxed + tua nhanh = chạy được hàng nghìn lượt câu để cân bằng economy.

---

## 4. Config (data-driven, source of truth)

Mọi con số nằm ở đây. Logic đọc từ file này, tuyệt đối không hard-code trong code gameplay.

```json
{
  "fishing_core": {
    "T_BASE": 8.0,
    "K_LURE": 0.05,
    "T_WAIT_MIN": 2.5,
    "T_WAIT_MAX": 12.0,
    "WAIT_JITTER": [0.85, 1.15],
    "TELL_DURATION": 0.6,

    "CR_BASE": 45,
    "CR_CAP_DECK": 95,
    "CR_CAP_TOTAL": 115,
    "W_MIN": 0.15,
    "W_MAX": 0.70,
    "W_HARD_MIN": 0.12,
    "W_HARD_MAX": 1.00,

    "MAX_ATTEMPTS_FREE": 3,
    "MAX_ATTEMPTS_TOURNAMENT": 2,
    "RETRY_SHRINK": 0.85,
    "EARLY_TAP_COUNTS_AS_MISS": true,

    "ARROW_SWEEP": 1.6,
    "GREEN_SPIN": 6.0,
    "BAR_TIME": 3.5,
    "MISCLICK_COST": 0.25,
    "ARC_K": 0.625,
    "ZONE_MIN": 0.075,
    "ZONE_MAX": 0.625,

    "REEL_BASE": 22,
    "K_LINE": 1.5,
    "TENSION_RECOVER": 35,
    "MAX_THRASH": 3,

    "RELAXED_MU_REF": 0.28,
    "RELAXED_SIGMA_REF": 0.22
  },

  "fish": [
    { "id": "trout",     "window_mult": 1.00, "weight_class": 1, "line_req": 0,  "pull_power": 0  },
    { "id": "catfish",   "window_mult": 0.85, "weight_class": 2, "line_req": 5,  "pull_power": 28 },
    { "id": "sturgeon",  "window_mult": 0.70, "weight_class": 3, "line_req": 12, "pull_power": 42 },
    { "id": "boss_fish", "window_mult": 0.55, "weight_class": 4, "line_req": 20, "pull_power": 60 },
    { "id": "moonfish",  "window_mult": 0.42, "weight_class": 4, "line_req": 28, "pull_power": 72 }
  ],

  "consumables": [ /* 4 thẻ — xem deckbuilding_detail.md §4.7 */ ],
  "weather":     [ /* 5 kiểu — xem gdd_cozy_fishing.md §4.1   */ ],

  "sim_skill_profiles": {
    "clumsy":   { "mu_r": 0.34, "sigma_r": 0.35 },
    "average":  { "mu_r": 0.28, "sigma_r": 0.22 },
    "skilled":  { "mu_r": 0.24, "sigma_r": 0.14 },
    "distracted": { "mu_r": 0.45, "sigma_r": 0.40 }
  }
}
```

**Ba nhóm hằng số mới ở v0.4** (`ARROW_SWEEP` … `ZONE_MAX`) phục vụ vòng tròn ở §3.2b. Ba trong số đó **không được đặt tuỳ ý**:

| Hằng số | Ràng buộc |
|---|---|
| `ARC_K` | phải luôn bằng `1 / ARROW_SWEEP` |
| `ZONE_MIN` | phải luôn bằng `W_HARD_MIN × ARC_K` |
| `ZONE_MAX` | phải luôn bằng `W_HARD_MAX × ARC_K` |

Trong code nên **viết chúng dưới dạng biểu thức** (`1/1.6`, `0.12/1.6`, `1.00/1.6`) thay vì số thập phân đã tính sẵn, để không ai sửa `ARROW_SWEEP` mà quên sửa ba cái kia — đây đúng là cách bug `ARC_K = 0.16` lọt vào.

### 4.1 Kiểm tra đồng bộ tự động

```
node check_sync.js
```

`cozy_fishing_v17.html` **tự cài lại công thức bằng JavaScript**, không dùng chung code với `stillwater-core/`. Hai bên lệch nhau là chuyện đã xảy ra thật và chỉ lộ ra khi đối chiếu, nên việc đối chiếu được biến thành một lệnh chạy được thay vì rà bằng mắt. Script kiểm:

| Nhóm | Kiểm gì |
|---|---|
| Hằng số | Toàn bộ `fishing_core` phải khớp khối `CFG` trong HTML |
| Ràng buộc | `ARC_K = 1/ARROW_SWEEP` · `ZONE_MIN/MAX` = `W_HARD_MIN/MAX × ARC_K` · `CR_CAP_TOTAL > CR_CAP_DECK` |
| Bảng cá | 7 trường mỗi loài |
| Vùng câu | Toạ độ · bán kính · toàn bộ hệ số nhân theo loài (mới ở v0.6.1) |
| Thẻ tức thời | Giá · **loại tiền** · thời lượng · chỉ số cộng · số thẻ tặng |
| Thời tiết | Trọng số · 4 hệ số nhân · `moon_boost` |

### 4.2 Cổng kiểm kinh tế

```
node audit_economy.js
```

Ba bất biến, vi phạm là exit ≠ 0:

1. **Mọi tiền tệ có ≥1 nguồn thu và ≥1 nguồn tiêu.**
2. **Nguồn thu vô hạn phải đi kèm nguồn tiêu vô hạn.** Đây là biến thể tinh vi hơn của (1) và là chỗ v0.4 trượt: Trophy và Scrap đều *có* nguồn tiêu, nhưng tiêu hết 212 / 588 rồi thì thu vẫn chảy vào mãi — cuối game hai tiền tệ đó thành vô nghĩa. Vá bằng cách gán mỗi tiền tệ một thẻ tức thời mua được vô hạn.
3. **Chuỗi tiến trình không có phụ thuộc vòng tròn.** Gate sau Legendary **không** phải lỗi; lỗi là khi thẻ Legendary lại đòi chính con cá mà nó gate. Script mô phỏng hai chặng (chỉ-Coin → mua Legendary bằng Trophy kiếm được ở chặng 1) và kiểm mọi loài đều tới được.

Script đọc được cả biểu thức (`ARC_K:1/1.6`) chứ không chỉ số thập phân — vì viết dạng biểu thức là **cố ý**, nó giữ ràng buộc khỏi bị gõ lệch.

> **`fishing_config.json` là nguồn chuẩn.** HTML lệch thì sửa HTML, không sửa ngược lại. Chạy script này sau mỗi lần đụng vào số cân bằng, trước khi cập nhật tài liệu.

**Khác biệt Free vs Tournament:** trên giấy là `MAX_ATTEMPTS` (3 vs 2). Nhưng sau khi `MAX_ATTEMPTS` đổi nghĩa thành "số lần giật non" (§2), dòng này **không còn đủ để tạo khác biệt cảm nhận được** trong tournament — cần chốt lại bằng `BAR_TIME` hoặc `MISCLICK_COST` khi làm chế độ đó (§9.7).

---

## 5. Feedback & UX (phần quyết định "đã tay")

Công thức đúng mà feedback dở thì cơ chế vẫn hỏng. Đây là phần cần iterate nhiều nhất.

**Tín hiệu cá cắn (`TELL` → `STRIKE`):** phải đọc được bằng **cả ba giác quan**, vì cozy hay chơi trong điều kiện không nhìn chăm chú:
- **Âm thanh** — tiếng "tõm" + phao chìm. Đây là **tín hiệu chính**, phải đủ rõ để nghe mà bấm được kể cả không nhìn màn hình.
- **Haptic** — một rung ngắn đúng thời điểm cửa sổ mở. ✅ **Đã làm ở v0.5** (trước đó không có dòng code nào, dù yêu cầu này có từ v0.3).
- **Hình ảnh** — phao giật xuống + gợn nước lan.

> **Đánh đổi đã chấp nhận ở v0.4.** Bản v0.3 viết ở đây: *"Tránh dùng thanh tiến trình / vòng tròn co lại: nó biến cozy thành game nhịp điệu."* Vòng tròn ở §3.2b **đi ngược lời cảnh báo đó** — đây là lựa chọn có ý thức, không phải sơ suất, nên ghi lại cho rõ:
>
> | Được | Mất |
> |---|---|
> | Người chơi **thấy** deck mua cho mình cái gì (cung xanh rộng ra trước mắt) — giải quyết đúng nỗi lo ở cuối §5 rằng deck-building sẽ "vô hình" | Nhịp câu nghiêng về **canh nhịp** thay vì **phản xạ tự nhiên** |
> | Bấm trượt mất một phần thời gian thay vì mất trọn lượt thử → hình phạt mềm hơn | Có một vật thể UI luôn chuyển động trên màn hình, khó "chơi mà không nhìn" |
> | Đo đạc và dạy người chơi đều dễ hơn | Xa tinh thần "câu cá thư giãn" hơn bản one-tap thuần |
>
> **Đây là thứ cần playtest trả lời, không phải tài liệu.** Giai đoạn D ở §7 phải kiểm chứng cụ thể: người chơi cozy thấy vòng tròn này **dễ chịu** hay **bị căng thẳng**? Nếu là vế sau, đường lui đã có sẵn — công thức `W` không đổi, nên quay lại one-tap thuần chỉ là đổi lớp hiển thị, không phải làm lại cân bằng.

**Phản hồi khi trúng:** rung mạnh hơn, dây căng, âm thanh thoả mãn. Mức độ hoành tráng **tỉ lệ với độ hiếm của cá**, không tỉ lệ với độ khó cú bấm.

**Phản hồi khi hụt:** nước xao nhẹ, cá lượn lờ chưa đi. Thông điệp phải là *"nó vẫn còn đó"* chứ không phải *"bạn thất bại"*. Không hiện chữ "MISS", không hiện dấu X đỏ.

**Hiện chỉ số trực quan:** ở màn chuẩn bị, hiển thị cửa sổ giật thành **thanh thời gian trực quan** (vd "0.47s — Hẹp" / "0.69s — Rất rộng") thay vì chỉ ghi "+15 Catch Rate". Người chơi phải **thấy được** deck đang mua cho mình cái gì, nếu không thì mọi công sức làm hệ deck-building đều vô hình.

**Hiện tỉ lệ ra cá của vùng đang đứng (v0.6.1).** Cùng một lý lẽ, áp cho trục "săn ở đâu": ô vùng câu liệt kê thường trực từng loài với **phần trăm thật**, chip ×N của vùng, và làm mờ loài mà dây hiện tại chưa kéo nổi. Con số đó lấy từ `zoneOdds()` — gọi lại đúng `fishWeights()` của vòng roll — nên nó không thể lệch với tỉ lệ thật, kể cả khi mồi, bùa, thời tiết hay thẻ tức thời đang đổi bảng cá. Chi tiết và bảng số ở `gdd_cozy_fishing.md` §4.2.

> **Ranh giới của "hiện rõ":** hiện **kết quả** của quyết định (vùng này cho ra bảng cá nào), không hiện **công thức** (trọng số nền, số mũ Luck). Người chơi cần biết lái sang đám sen thì cá tầm gấp ba, không cần biết `w × (1 + Luck × luck_weight)`. Hiện công thức mới là biến game cozy thành bảng tính.

### 5.1 Ba kênh phản hồi — trạng thái thật

Thiếu một kênh là đủ để một hành động đúng logic vẫn "thấy flat".

| Kênh | Trạng thái | Ghi chú |
|---|---|---|
| Hình ảnh | ✅ | Vòng tròn, phao, gợn nước, thẻ nhận cá |
| Âm thanh | ✅ | Synth WebAudio, **lệch cao độ ±3% mỗi lần phát** |
| Haptic | ✅ **mới ở v0.5** | `navigator.vibrate`, tắt bật trong màn Chuẩn bị |

**Mẫu rung theo khoảnh khắc** — độ mạnh tỉ lệ với độ quan trọng, không phải cái gì cũng rung như nhau:

| Khoảnh khắc | Mẫu (ms) | Vì sao |
|---|---|---|
| Cá cắn (cửa sổ mở) | `28` | Một nhịp gọn, đúng lúc cần bấm |
| Dính cá | `18-40-26` | Hai nhịp — cảm giác "mắc rồi" |
| Bắt được | `22-50-22-50-44` | Ba nhịp tăng dần, khoảnh khắc thoả mãn nhất |
| Bấm trượt | `14` | Rất nhẹ — hụt không phải là thất bại (§1.2) |
| Cá quẫy | `40-30-40` | Giật cục, báo nguy |
| Sổng mất | `60` | Một nhịp dài, trầm |

> **Vì sao haptic quan trọng nhất với game này:** GDD định vị chơi **một tay, lúc nằm, không nhìn chăm chú**. Trong điều kiện đó, nghe tiếng và thấy rung là bấm được — không cần nhìn màn hình. Kênh hình ảnh mới là kênh dễ mất nhất.

> **`prefers-reduced-motion`: làm nhẹ, KHÔNG tắt.** Rung giảm còn 50%. Người bật tuỳ chọn đó muốn bớt **chuyển động**, không phải bớt **thông tin** — tắt sạch phản hồi là hiểu sai ý họ.

> **Lệch cao độ ±3%:** cozy là thể loại người chơi nghe cùng một âm hàng trăm lần một phiên. Phát y hệt nhau thì tai chai rất nhanh và âm thanh chuyển từ "dễ chịu" sang "khó chịu" — đúng thứ giết chất cozy. ±3% đủ để tai không nhận ra là ngẫu nhiên, nhưng đủ để không thấy lặp.

---

## 6. Xung đột với tài liệu hiện có — **ĐÃ SỬA XONG**

Cơ chế này thay đổi ngữ nghĩa một số thứ đã viết. Toàn bộ đã được đồng bộ sang các tài liệu liên quan:

| # | Tài liệu | Chỗ đã sửa | Kết quả |
|---|---|---|---|
| 1 | `deckbuilding_detail.md` §1 | Catch Rate = "xác suất giữ được cá khi đã cắn câu" | → "**độ rộng cửa sổ giật**". Thêm cảnh báo cho dev: đừng cài như phép roll ngẫu nhiên. |
| 2 | `deckbuilding_detail.md` §1 | Catch Rate xếp nhóm "%" | → chuyển sang nhóm **điểm**. Thêm `CR_BASE = 45`, trần deck **95 điểm** / trần tổng **115 điểm**. Nhóm % giờ chỉ còn Speed. |
| 3 | `deckbuilding_detail.md` §4.1–4.5 | Mọi giá trị Catch Rate ghi "+5%", "+10%"… | → bỏ dấu %, thành điểm. Cột đổi thành "Catch Rate (điểm)". |
| 4 | `deckbuilding_detail.md` §4.7 | Master's Focus "chắc chắn giữ được (100%)" | → "cửa sổ giật tiếp theo **tự động trúng**" |
| 5 | `deckbuilding_detail.md` §4.7 | Golden Hour "+50% Catch Rate" | → **+25 điểm**, vượt trần deck tới 115 (xem ghi chú cân bằng dưới) |
| 6 | `deckbuilding_detail.md` §4.7 | Lucky Charm Toss "+30% Luck" | → **+8 Luck cộng thẳng** (Luck là chỉ số điểm, % không hoạt động ở giá trị thấp) |
| 7 | `deckbuilding_detail.md` §6 | Danh sách kiểm tra cân bằng | → thêm mục 5: đo bằng Coin/phút, không đo bằng tỷ lệ trúng |
| 8 | `gdd_cozy_fishing.md` §3 | "Lưỡi (Hook): tỷ lệ bắt được"; chỉ liệt kê 3 chỉ số | → sửa tên; liệt kê đủ **5 chỉ số** khớp với `deckbuilding_detail.md` |
| 9 | `gdd_cozy_fishing.md` §4 | "cá cắn → kéo (dùng reel/thẻ)" | → tách rõ **giật** (one-tap) và **kéo** (chỉ cá to); thêm mô tả Relaxed mode |
| 10 | `gdd_cozy_fishing.md` §9 | Bước 1 Scope MVP | → ghi rõ làm headless trước, cá to dùng gate cứng |
| 11 | `gdd_cozy_fishing.md` §11.2 | Open question về nhịp câu | → đánh dấu **đã chốt**, trỏ sang tài liệu này |
| 12 | `decor_system.md` §9.1 | "pet mèo +2% Luck" | → **+2 Luck** (điểm, không phải %) |

**Cập nhật v0.3:** `CR_BASE` nâng từ 40 lên **45** (nâng sàn cho người chơi lơ đãng từ 81% lên 84%), và tách trần đôi `CR_CAP_DECK = 95` / `CR_CAP_TOTAL = 115`. Mọi bảng số ở §3.2, §3.3, §3.3b và §4 đã tính lại theo hai thay đổi này; `deckbuilding_detail.md` §1 và `gdd_cozy_fishing.md` §4 đã đồng bộ.

**Cập nhật v0.4 — đồng bộ tài liệu với bản dựng `cozy_fishing_v17.html`.** Lần này chiều đồng bộ **ngược lại**: bản dựng đã đi trước, tài liệu chạy theo để mô tả đúng thực tế.

| # | Chỗ sửa | Nội dung |
|---|---|---|
| 1 | §2 state machine | `STRIKE WINDOW` đổi từ "cửa sổ W giây, hụt thì mở lại" sang vòng tròn `BAR_TIME` giây, bấm trượt trừ thanh cam |
| 2 | §2 | `MAX_ATTEMPTS`/`RETRY_SHRINK` đổi nghĩa → chỉ còn áp dụng cho **giật non** |
| 3 | §3.1 | Bảng `T_wait` viết lại theo **đúng bốn preset deck của §3.2** (trước đây §3.1 và §3.2 mô tả hai bộ deck khác nhau dưới cùng tên "deck max") |
| 4 | §3.2b *(mới)* | Quy đổi `W` → bề rộng cung, ràng buộc `ARC_K = 1/ARROW_SWEEP`, biên độ ±35% do cung tự quay |
| 5 | §3.3 | Thêm cảnh báo: model `Normal(μ_r, σ_r)` là model **phản xạ**, còn vòng tròn là tác vụ **đón trước** → bảng xác suất hiện là cận dưới |
| 6 | §3.6 | Relaxed viết lại: roll `Φ` mỗi lần mũi tên vào cung, trượt thì **không bấm** (bản cũ tự bấm trượt và tự phạt mình) |
| 7 | §4 | Thêm 7 hằng số vòng tròn + bảng ràng buộc "ba hằng số không được đặt tuỳ ý" |
| 8 | §5 | Ghi lại **bảng đánh đổi** của việc dùng vòng tròn, thay cho câu cấm "tránh vòng tròn co lại" ở v0.3 |
| 9 | §7 | Bảng lộ trình đổi cột "ước lượng" → **trạng thái thật**; ghi hai công tắc thử nghiệm `oversizeNoBite`/`strongPull` |
| 10 | §10 *(mới)* | Liệt kê những gì spec mô tả mà bản dựng **chưa có** — quan trọng nhất: chưa có consumable nào nên trần đôi đang là code chết |

**Hai bug đã phát hiện và sửa trong đợt này** (cả hai đều là số trong code lệch khỏi ý định trong tài liệu, không phải lỗi thiết kế):

- **`ARC_K = 0.16` đáng lẽ phải là `0.625`.** Cửa sổ thật chỉ còn 20-35% của `W` — hẹp hơn cả sàn `W_HARD_MIN`, và gần như xoá sạch ảnh hưởng của deck lên cửa sổ. Chi tiết ở §3.2b.
- **Relaxed tự bấm trượt.** Trout deck khởi đầu đạt 14.3% thay vì 80%; sturgeon còn 0.6%. Chi tiết ở §3.6.

**Cập nhật v0.5 — vá bốn lỗ hổng do audit tìm ra.** Đợt này bắt đầu bằng việc soi bản dựng bằng ba bộ thước đo (audit kinh tế, bất biến chiều sâu, ba kênh phản hồi), rồi sửa đúng những chỗ trượt.

| # | Chỗ trượt | Bằng chứng | Đã làm |
|---|---|---|---|
| 1 | **Mồi không thu hút loài cá** | 0/4 loại mồi có cơ chế, dù `deckbuilding_detail.md` §4.4 gọi đây là "điểm chiến thuật cốt lõi" và GDD §3 gọi là "chiều sâu ẩn khiến game không nhàm" | Thêm `attract`; cá trê đi từ 17% lên 64% khi đúng mồi + đúng vùng |
| 2 | **24/24 thẻ là chỉ số phẳng** | 0 thẻ móc vào cơ chế — vi phạm bất biến "không cộng sức mạnh phẳng" | Hai thẻ Bùa lấy lại hiệu ứng riêng (`hook`), bốn loại mồi thành lựa chọn |
| 3 | **Trophy và Scrap chết ở cuối game** | Thu vô hạn, tiêu chỉ 212 / 588 rồi hết | Mỗi tiền tệ được gán một thẻ tức thời mua vô hạn (§4.2) |
| 4 | **Thiếu hẳn kênh haptic** | 0 dòng `vibrate` dù §5 yêu cầu từ v0.3 | §5.1 — 6 mẫu rung, tôn trọng `prefers-reduced-motion` |
| 5 | **Vỏ kỹ năng sụp ở deck max** | Cá hồi chỉ còn cách 5.4 điểm giữa người vụng và người giỏi | Thêm **cá trăng** `window_mult` 0.42 (§3.2) |
| 6 | **Mỗi ngày chơi giống hệt nhau** | Không có lớp biến thiên nào | **Thời tiết theo ngày** — 5 kiểu, `gdd_cozy_fishing.md` §4.1 |

Ngoài ra: âm thanh nay **lệch cao độ ±3% mỗi lần phát** (trước đó phát y hệt nhau, chai tai rất nhanh với thể loại nghe hàng trăm lần một phiên).

**Hai thay đổi số cần lưu ý** (không phải sửa chính tả, mà là quyết định cân bằng phát sinh khi đổi hệ đơn vị):

- **Golden Hour: +50% → +25 điểm.** Nếu giữ nguyên con số 50 sang hệ điểm, thẻ Epic này sẽ đẩy gần như mọi deck chạm thẳng trần 95 → mạnh ngang cả bộ deck Legendary trong 10 giây. Con số 25 là đề xuất, cần sim xác nhận.
- **Lucky Charm Toss: +30% → +8 Luck.** Luck đầu game chỉ khoảng 2 điểm, +30% cho ra +0.6 — vô dụng đúng lúc người chơi cần nhất. Cộng thẳng cho đường cong đúng hơn: mạnh sớm, nhạt dần.

## 7. Lộ trình triển khai (khớp với Scope MVP §9 của GDD)

| Giai đoạn | Làm gì | Trạng thái |
|---|---|---|
| **A — Core headless** | State machine + §3.1 + §3.2 + §3.3, chạy bằng console, không đồ hoạ. Có seed để tái lập. | ✅ Xong — `stillwater-core/` (C#, headless) |
| **B — Sim & calibrate** | Chạy Monte Carlo với 4 skill profile × 4 mốc deck × 4 loài cá. Chốt `W_MIN`/`W_MAX`. | ⚠️ Đã chạy trên mô hình 4 loài; **chưa chạy lại** sau khi đổi sang vòng tròn §3.2b |
| **C — Render tối thiểu** | Phao + nước + âm thanh + haptic. Cá to dùng **gate cứng** (§3.4). | ✅ Xong — `cozy_fishing_v17.html` (Three.js + WebAudio) |
| **D — Playtest feel** | Chơi thật 30+ lượt. Đây là chỗ số liệu sim gặp thực tế. Calibrate lại `μ_r`, `σ_r` bằng số đo thật. | ⬜ **Chưa làm — đây là việc kế tiếp** |
| **E — LANDING** | Cơ chế giữ–nhả cho cá to. Chỉ làm sau khi C-D thấy vui. | ✅ Xong (làm sớm hơn kế hoạch) |
| **F — Relaxed mode** | Thực ra gần như miễn phí nếu A làm đúng — chỉ là một nhánh if. | ✅ Xong (§3.6) |

> **Cảnh báo thứ tự — đã bị vi phạm một phần.** Kế hoạch nói đừng làm E trước D. Thực tế E đã xong trước khi D chạy. Chưa gây hại, nhưng **đừng làm thêm giai đoạn nào nữa trước khi playtest D**: hiện có hai thay đổi lớn (vòng tròn §3.2b và pha kéo §3.4) chưa hề được kiểm chứng bằng tay người thật, mà cả hai đều thuộc loại "chỉ chơi mới biết đúng sai".

**Hai công tắc thử nghiệm có sẵn trong bản v17** (bật trong màn Chuẩn bị) — dựng ra để so sánh khi playtest, chưa chốt cái nào:

| Công tắc | Bật lên thì | Câu hỏi cần trả lời |
|---|---|---|
| `oversizeNoBite` | Cá vượt `line_req` **không xuất hiện** thay vì cắn rồi sổng | Thấy con cá to mà không kéo nổi là *động lực nâng cấp* hay *bực mình vô ích*? |
| `strongPull` | Dùng `pull_power` bộ mới (`pull2`: catfish 62 · sturgeon 80 · boss 95) thay bộ v0.3 (28/42/60) | Pha kéo hiện có quá dễ không? Bộ nào cho cảm giác "vật nhau với con cá" đúng hơn? |

---

## 8. Kế hoạch mô phỏng (chốt số trước khi làm art)

Chạy trên core headless ở giai đoạn A. Bốn câu hỏi cần trả lời bằng số:

1. **Deck có lấn át kỹ năng không?** — Ma trận 4 skill profile × 4 mốc deck, đo bằng **Coin/phút** (không phải tỷ lệ trúng — xem §3.3b). Yêu cầu: biên độ trục deck ≥ 3× biên độ trục kỹ năng. Ước tính hiện tại đạt ×5.3 so với ×1.1, nhưng cần chạy lại với bảng cá đầy đủ thay vì mô hình 4 loài.
2. **Người chơi vụng nhất có chơi được không?** — profile `distracted` + deck khởi đầu, bắt trout, 3 lần thử. Với `CR_BASE = 45` đạt **84%** (trước đó 81% ở mức 40) — đã có biên an toàn trên sàn 80%. Nếu playtest vẫn thấy thấp, đòn bẩy tiếp theo vẫn là `CR_BASE` chứ không phải `W_MAX`, vì `CR_BASE` chỉ nâng đáy mà không làm phẳng đường cong deck.
5. **Golden Hour ở trần 115 có phá cân bằng không?** — thẻ Epic 10s đẩy cửa sổ trout lên 0.82s (gần như chắc trúng). Kiểm tra xem có làm mờ giá trị của deck Legendary không.
3. **Số cá mỗi phút** theo mốc deck — đầu vào cho toàn bộ mô phỏng economy (thu nhập Coin/giờ ở `deckbuilding_detail.md` §5 phụ thuộc trực tiếp con số này).
4. **Gate Line Strength có chặn đúng nhịp không?** — với đường tiến trình deck dự kiến, người chơi mất bao lâu để mở được catfish → sturgeon → boss? Quá nhanh thì mất cảm giác chinh phục, quá chậm thì nản.

---

## 9. Open Questions (cần chốt)

1. ~~**Cửa sổ có nên hiển thị trực quan trong lúc câu không?**~~ — **ĐÃ CHỐT ở v0.4: hiện, dưới dạng vòng tròn §3.2b.** Câu hỏi còn lại đã chuyển thành mục 8 dưới đây (playtest xem lựa chọn này có đúng không).
2. **`MAX_ATTEMPTS` khác nhau giữa Free và Tournament có gây khó chịu không?** — nay càng đáng xét lại, vì `MAX_ATTEMPTS` đã đổi nghĩa thành "số lần giật non" (§2) nên chênh 3 vs 2 gần như không cảm nhận được. Xem thêm mục 7.
3. **Cá quẫy làm tụt progress 25% — có phải là "trừng phạt trá hình" không?** Có phá nguyên tắc §1.2 không, hay đây là mức căng thẳng lành mạnh?
4. **Chế độ Relaxed có nên hiện ở FTUE** (để người chơi cozy biết mà bật ngay) hay giấu trong Settings (tránh làm người chơi mặc định nghĩ game khó)?
5. **Có cần "cá dễ" ở hồ đầu tiên với `window_mult` > 1.0** làm bậc tập không (vd 1.3, cửa sổ 0.52s ngay từ deck khởi đầu)?
6. **Combo Sonar Ping + Golden Hour có quá mạnh không** khi cả hai đều rẻ ở tier Rare/Epic — cần kiểm tra ở sim economy. *(Golden Hour đã làm — §10.1; Sonar Ping thì chưa, nên combo vẫn chưa thử được.)*
7. **Tournament thể hiện "khó hơn" bằng gì?** — `MAX_ATTEMPTS` không còn đủ sức. Ba ứng viên: thanh cam ngắn hơn (`BAR_TIME`), bấm trượt đau hơn (`MISCLICK_COST`), hay chỉ đơn giản là đồng hồ đếm giờ toàn ván mà không đụng gì tới nhịp câu.
8. **Vòng tròn có làm mất chất cozy không?** — câu hỏi lớn nhất của v0.4 (xem bảng đánh đổi ở §5). Phải trả lời bằng playtest D, không phải bằng lập luận. Đường lui đã chuẩn bị sẵn: `W` không đổi nên bỏ vòng tròn chỉ là đổi lớp hiển thị.
9. **`μ_r`/`σ_r` thật của tác vụ đón trước là bao nhiêu?** — bảng §3.3 đang dùng số của tác vụ phản xạ, gần như chắc chắn thấp hơn thực tế. Cần đo trong playtest D rồi chạy lại toàn bộ §8.
10. **Golden Hour giá 90 🪙 có đúng không?** — con số tự đặt, chưa qua sim (§10.1). Quá rẻ thì người chơi bung mỗi lượt và cửa sổ giật mất ý nghĩa; quá đắt thì thành thẻ chết. Chỉ số cần theo dõi: **tỷ lệ lượt câu có bật thẻ** — nếu vượt ~30% là đang quá rẻ.
11. **Thẻ tức thời có nên giới hạn số mang theo mỗi lượt không?** — `deckbuilding_detail.md` §2 nói "mang theo 3-5 thẻ consumable mỗi lượt", nhưng bản dựng hiện cho mua và mang **không giới hạn**. Có trần sẽ tạo thêm quyết định ở màn Chuẩn bị; không trần thì đơn giản hơn và ít ma sát hơn.
12. **Master's Focus có phá cảm giác câu không?** Nó bỏ qua hoàn toàn vòng tròn giật — tức bỏ qua đúng cơ chế mà cả tài liệu này phục vụ. Giá 3 🏆 nên hiếm, nhưng playtest phải trả lời: "được bỏ qua thử thách" là phần thưởng đã tay, hay là hụt hẫng vì mất đi khoảnh khắc hay nhất?
13. **Năm kiểu thời tiết có đủ để mỗi ngày thấy khác nhau không** — hay 34% ngày Trời quang (không đổi gì) là quá nhiều? Đòn bẩy dễ nhất là hạ trọng số của Trời quang, nhưng cần cẩn thận: luôn có luật lạ cũng mệt như không bao giờ có.
14. **Thời tiết có nên báo trước không?** Hiện người chơi chỉ biết khi ngủ dậy. Cho xem trước thời tiết ngày mai sẽ tạo quyết định "hôm nay ngủ hay câu tiếp", nhưng cũng dễ thành tối ưu hoá lịch — ngược tinh thần cozy.

---

## 10. Những gì tài liệu này mô tả mà bản dựng chưa có

Ghi lại để không ai đọc spec rồi tưởng đã có sẵn:

| Mục | Trạng thái trong `cozy_fishing_v17.html` |
|---|---|
| §3.5 — 4 thẻ ở `deckbuilding_detail.md` §4.7 | ✅ **Đã làm cả bốn** (Chum Bucket · Lucky Charm Toss · Golden Hour · Master's Focus) |
| §3.5 — 3 thẻ Rare Item ở §4.8 | ❌ Chưa làm (Sonar Ping · Net of Plenty · Legend Bait) |
| `CR_CAP_TOTAL = 115` và cơ chế **trần đôi** | ✅ Đã chạy thật qua Golden Hour |
| §3.3 cột "Max + Golden Hour" (CR 115) | ✅ Chơi được |
| `MAX_ATTEMPTS_TOURNAMENT` | ❌ Chưa dùng (chưa có tournament) |
| `R_FLOOR` | ⚠️ Còn trong config để khớp với `fishing_config.json`, nhưng sau khi sửa §3.6 thì không còn code nào đọc tới |

**Master's Focus phá luật của chính §3.2b** — nó bỏ qua hoàn toàn vòng tròn giật, tức bỏ qua đúng cơ chế cốt lõi của tài liệu này. Cài đặt: kiểm tra `buff.autoHit` **trước** mọi tính toán `W`, vì không có cú bấm nào để canh cả. Đây là ngoại lệ có ý thức (tài liệu §4.7 đã thiết kế như vậy) nhưng cần playtest xem "được bỏ qua thử thách" là phần thưởng đã tay hay là hụt hẫng — xem §9.12.

### 10.1 Golden Hour — thẻ tức thời đầu tiên

Làm trước tiên vì nó là **thẻ duy nhất chạm tới trần đôi**: chỉ cần một thẻ này là kiểm chứng được cả mảng thiết kế `CR_CAP_TOTAL` vốn treo từ v0.3.

| | |
|---|---|
| Hiệu ứng | +25 Catch Rate trong 10 giây |
| Cửa sổ dùng | `WAITING` và `TELL` — chặn cứng ở `STRIKE WINDOW`, `LAND`, `IDLE`, `CAST` |
| Giá | 90 🪙 ở Cửa hàng · tặng sẵn 1 thẻ lúc mới chơi |
| `W` chốt khi nào | Tại `openWindow()`, **giữ nguyên tới hết lượt** kể cả buff hết giữa chừng |

**Kết quả đo — trần đôi có đáng tồn tại không:**

| Deck | CR deck | CR có thẻ | Thẻ cộng được bao nhiêu | Nếu **chung** một trần 95 |
|---|---|---|---|---|
| Khởi đầu | 55 | 80 | +25 điểm | +25 điểm (chưa khác) |
| Giữa game | 68 | 93 | +25 điểm | +25 điểm (chưa khác) |
| Cận max | 78 | 103 | +25 điểm | **+17 điểm** |
| Max | 93 | **115** | +22 điểm | **+2 điểm** |

Cột cuối là bằng chứng cho lập luận ở §3.2: **không có trần đôi, Golden Hour teo lại còn +2 điểm đúng lúc người chơi đủ tiền mua nó** — thành thẻ chết. Với trần đôi, thẻ giữ được +22 điểm ở deck max.

**Đường cong giá trị theo deck** (độ nở của cửa sổ giật, đúng với mọi loài cá):

| Deck | Khởi đầu | Giữa game | Cận max | Max |
|---|---|---|---|---|
| Cửa sổ nở thêm | **+31%** | +27% | +24% | **+19%** |

Mạnh sớm, nhạt dần nhưng **không bao giờ vô dụng** — đúng đường cong mong muốn cho một thẻ Epic dùng một lần.

> **Giá 90 🪙 không lấy từ tài liệu.** Bảng §5.3 của `deckbuilding_detail.md` là giá cho **thẻ trang bị vĩnh viễn**; áp mức Epic 800-1500 🪙 lên một thẻ dùng một lần thì không ai mua. 90 🪙 được chọn theo giá trị con cá mà thẻ cứu được: đắt hơn cá hồi (15) và cá trê (40) nhiều, xấp xỉ dưới cá tầm (115), rẻ hơn hẳn cá thần (400). Nhờ vậy câu hỏi *"con này có đáng một Golden Hour không?"* có câu trả lời khác nhau tuỳ loài — đó chính là quyết định mà thẻ tức thời sinh ra để tạo. **Cần sim economy xác nhận.**

> **Tặng 1 thẻ lúc mới chơi** không phải để người chơi mạnh hơn, mà để họ *biết thẻ tức thời tồn tại*. Bắt đầu với 0 Coin nghĩa là phải câu ~6 con cá mới đủ mua thử — nhiều người sẽ không bao giờ mở tới mục đó trong cửa hàng.
