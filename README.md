# Stillwater — Cozy Deck-Building Fishing

Prototype game câu cá **cozy** kết hợp **deck-building**, làm cho mobile (portrait, chơi một tay).
Người chơi xây bộ bài trang bị, ra hồ đọc khu vực để đoán cá ở đâu, giật cá, bán cá, nâng deck.

> **Trạng thái:** prototype chơi được. Vòng lặp chính (câu → bán → nâng deck) đã đủ.
> Việc kế tiếp là **playtest** — chưa ai chơi thử để biết nhịp câu có vui không.

---

## Chạy thử

Mở thẳng `cozy_fishing_v17.html` bằng trình duyệt. Không cần build, không cần cài gì.

```
# hoặc chạy qua server tĩnh nếu trình duyệt chặn file://
npx serve .
```

Hai cổng kiểm tra, chạy sau mỗi lần đụng vào số cân bằng:

```
node check_sync.js       # bản dựng có lệch khỏi fishing_config.json không
node audit_economy.js    # mọi tiền tệ có nguồn thu + nguồn tiêu vô hạn không
```

---

## Cấu trúc

| Đường dẫn | Là gì |
|---|---|
| `cozy_fishing_v17.html` | **Prototype chơi được** — Three.js + WebAudio, một file duy nhất |
| `stillwater-core/` | Core headless C# cho Unity — logic thuần, không đồ hoạ |
| `stillwater-core/Assets/StreamingAssets/fishing_config.json` | **Nguồn chuẩn cho mọi hằng số** |
| `check_sync.js` | Đối chiếu HTML với config, bắt lệch số |
| `audit_economy.js` | Cổng kiểm kinh tế — nguồn thu/tiêu, chuỗi tiến trình |

Hai bản dựng **không dùng chung code** — bản HTML tự cài lại công thức bằng JavaScript.
Bản HTML hiện đi trước; xem `stillwater-core/Assets/Stillwater/README.md`.

---

## Tài liệu thiết kế

Đây là dự án mà **tài liệu chính là sản phẩm** — số liệu cân bằng phải có trước khi vẽ.

| File | Chịu trách nhiệm về |
|---|---|
| [`gdd_cozy_fishing.md`](gdd_cozy_fishing.md) | Tầm nhìn, core loop, vùng câu, kinh tế tổng, scope MVP |
| [`spec_fishing_onetap.md`](spec_fishing_onetap.md) | **Nguồn số chuẩn** cho nhịp câu: công thức, hằng số, state machine |
| [`deckbuilding_detail.md`](deckbuilding_detail.md) | Chỉ số, danh sách thẻ, giá, nâng cấp, tiền tệ |
| [`decor_system.md`](decor_system.md) | Trang trí, pet, sink cosmetic |

---

## Quy tắc khi sửa

1. **Không hard-code số** ngoài `fishing_config.json`.
2. **Sửa code thì cập nhật tài liệu ngay** — tài liệu lệch khỏi bản dựng thì mất luôn
   khả năng cân bằng bằng toán.
3. **Kiểm chứng số bằng mô phỏng** trước khi ghi vào tài liệu, đừng nhẩm.
4. Chạy `node check_sync.js` sau mỗi lần đụng vào số cân bằng.

Ba quy tắc đầu không phải lý thuyết — đã có hai bug lọt qua vì bỏ chúng:
`ARC_K` lệch khỏi công thức ghi trong chính comment của nó (cửa sổ giật thật chỉ còn
20-35% giá trị thiết kế), và chế độ Relaxed cho 0.6-14% thay vì 80-97% như spec cam kết.
Cả hai chỉ lộ ra khi đối chiếu code với tài liệu.

---

## Cơ chế cốt lõi

**Một chạm, deck quyết định cửa sổ.** Cá cắn → hiện vòng tròn có mũi tên quét và cung
xanh → bấm khi mũi tên trùng cung. Bề rộng cung tỉ lệ với chỉ số **Catch Rate** của deck:

| Deck | Cá hồi | Cá trăng (cuối game) |
|---|---|---|
| Khởi đầu | 0.47 s | — |
| Giữa game | 0.54 s | — |
| Max | 0.69 s | 0.29 s |
| Max + Golden Hour | 0.82 s | 0.34 s |

Deck kém phải bấm chuẩn; deck xịn bấm thoải mái cũng trúng. Nhờ vậy vừa giữ cảm giác
"tôi câu được con này", vừa không làm deck-building mất giá trị — đo được: deck quyết
định **×5.3** so với **×1.1** của kỹ năng người chơi (`spec_fishing_onetap.md` §3.3b).

**Bốn trục quyết định bảng cá**, nhân với nhau nên chuyên hoá cộng dồn:

| Trục | Chọn bằng | Trả lời |
|---|---|---|
| Vùng câu | lái thuyền | săn **ở đâu** |
| Mồi | ô Mồi | săn **con gì** |
| Bùa | ô Bùa | luật riêng của thẻ |
| Thời tiết | đổi mỗi ngày, không chọn được | luật của hôm nay |

Đúng mồi + đúng vùng đưa cá trê từ 17% lên **64%**.

**Vùng câu hiện thường trực.** Vào vùng nào thì ô góc trên trái nói luôn tên vùng và **từng loài câu được ở đó kèm phần trăm thật** (loài ngoài tầm dây thì mờ đi). Phần trăm gọi lại đúng hàm trọng số của vòng roll, nên không có đường nào để số hiện ra lệch với số thật; hệ số nhân của vùng nằm trong `fishing_config.json` và có cổng kiểm trong `check_sync.js`. Chi tiết: `gdd_cozy_fishing.md` §4.2.

**Ba thao tác, ba quyết định (siết ở v0.6.2).** Review vòng lặp bằng mô phỏng phát hiện hai trong ba thao tác đang không chứa quyết định nào: giữ ngón suốt là thắng ở **cả 8** tổ hợp deck × loài của pha kéo, và vòng cam 3.5 giây cho tới 2.18 cơ hội nên canh chuẩn trúng **99.3–100%** ở mọi deck. Đã đổi bảng `pull_power` sang cột mạnh (nay 8/9 tổ hợp bắt buộc phải nhả dây) và rút vòng cam còn 1.8 giây với luật "cạn vòng = một lần hụt" (nay Catch Rate mua thêm 6.3–8.0 điểm phần trăm, và bấm loạn luôn thua canh nhịp). Cùng lúc: `Precision Reel` được thêm +2 Line Strength — thiếu nó thì mua reel Legendary làm người chơi **mất quyền bắt cá trăng**, và ngủ nay đòi 3 con cá nên thời tiết với giá chợ không còn reroll miễn phí. Số đo ở `gdd_cozy_fishing.md` §4.3–4.4.


**Không trừng phạt:** giật hụt không mất mồi, không mất tiền, không mất tiến trình.
Kéo cá to không có đứt dây — cá chỉ quẫy làm tụt tiến độ.

**Ba kênh phản hồi:** hình ảnh + âm thanh (lệch cao độ mỗi lần phát) + rung.
Game định vị chơi một tay, lúc nằm — nghe và cảm là bấm được, không cần nhìn.

---

## Giấy phép

Chưa chọn. Mặc định: giữ toàn quyền, không cấp phép sử dụng lại.
