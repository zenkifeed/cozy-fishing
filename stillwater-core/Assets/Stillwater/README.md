# Stillwater — Core câu cá (headless) + lớp Unity

## Headless core ≠ MVP

| | Là gì | Kết quả |
|---|---|---|
| **Headless core** | Lớp logic thuần C#, không đồ hoạ. Chỉ là **một phần** của MVP. | Chạy được sim, chưa chơi được |
| **MVP** | Core + hiển thị + shop + fish log (bước 1-4 Scope MVP trong GDD) | Chơi được |

Làm core trước không phải để bỏ qua Unity, mà để **số liệu cân bằng có trước khi vẽ**.
Cùng bộ code đó chạy trong game — không có bản sao công thức nào cả.

## Cấu trúc

```
Assets/
├── StreamingAssets/fishing_config.json   ← MỌI con số nằm ở đây
└── Stillwater/
    ├── Core/      (asmdef: noEngineReferences = true — không import được UnityEngine)
    │   ├── FishingConfig.cs      định nghĩa config
    │   ├── DeckStats.cs          chỉ số deck
    │   ├── Rng.cs                RNG tất định (KHÔNG dùng UnityEngine.Random)
    │   ├── FishingFormulas.cs    công thức spec §3 — hàm thuần, test được
    │   ├── IStrikeInput.cs       người thật / Relaxed / sim — cùng một interface
    │   ├── FishingSession.cs     state machine spec §2
    │   └── SimRunner.cs          Monte Carlo
    ├── Unity/     ConfigLoader + FishingController (MonoBehaviour)
    └── Editor/    menu Stillwater ▸ Sim
```

`noEngineReferences: true` ở Core asmdef là **chốt chặn kiến trúc**: nếu ai đó lỡ viết
`using UnityEngine` trong Core thì Unity báo lỗi biên dịch ngay. Nhờ vậy core không bao giờ
âm thầm dính vào lớp hiển thị.

## Chạy thử

1. Tạo project Unity 2D (Unity 6 hoặc 2022 LTS đều được), copy thư mục `Assets` vào.
2. Menu **Stillwater ▸ Sim ▸ Bảng cửa sổ giật** — đối chiếu với `spec_fishing_onetap.md` §3.2.
   Số phải khớp; lệch nghĩa là config và spec đã rẽ nhánh.
3. Menu **Stillwater ▸ Sim ▸ Ma trận deck × kỹ năng** — kiểm tra deck có lấn át kỹ năng không (§8.1).
4. Gắn `FishingController` lên một GameObject rỗng, bấm Play, click chuột để câu.
   Console in ra từng bước. Đây là "bản chơi được" đầu tiên, chưa có hình.

## Quy tắc khi làm tiếp

- **Không hard-code số** ngoài `fishing_config.json`.
- **Không đặt công thức trong MonoBehaviour.** Core tính, Unity chỉ hiển thị.
- **Không dùng `UnityEngine.Random`** — phá tính tái lập, sim vô nghĩa.
- Thêm cơ chế mới thì thêm vào Core + config trước, hiển thị sau.

## Còn thiếu so với MVP

Bước 2-4 của Scope MVP: bảng cá theo vùng tụ, shop/bán cá, fish log, và toàn bộ phần nhìn.
Giai đoạn LANDING (kéo cá lớn) đã có code nhưng chưa có UI thanh tension.

## Quan hệ với `cozy_fishing_v17.html`

Trong thư mục gốc có một prototype **chạy được, đầy đủ hơn core này**: bản HTML/Three.js
đã có vùng tụ, deck, shop, chợ, sổ cá, decor và cả pha kéo cá lớn. Hai bản **không dùng
chung code** — bản HTML tự cài lại công thức trong JavaScript.

| | `stillwater-core/` | `cozy_fishing_v17.html` |
|---|---|---|
| Vai trò | Nguồn chuẩn cho Unity về sau | Nơi thử nghiệm feel và cân bằng **hiện tại** |
| Chạy được | Chỉ sim + console | Chơi được thật, trên điện thoại |
| Đang đi trước | | ✅ |

**Việc cần làm khi quay lại Unity:** port ngược những gì bản HTML đã chốt sang core này,
đừng viết mới từ đầu. Cụ thể là vòng tròn giật (`spec_fishing_onetap.md` §3.2b), bảng vùng
tụ (`gdd_cozy_fishing.md` §4), và hệ Trophy/Scrap (`deckbuilding_detail.md` §5.1).

Riêng nhóm hằng số vòng tròn trong `fishing_config.json` (`ARROW_SWEEP` … `ZONE_MAX`) và
khối `consumables` đã thêm sẵn nhưng **core headless chưa đọc tới** — chúng thuộc lớp
hiển thị và lớp economy. Công thức `W` ở `FishingFormulas.cs` vẫn đúng nguyên vẹn và vẫn
là nguồn chuẩn cho cả hai bản.

**Kiểm tra hai bản có lệch nhau không:**

```
node check_sync.js          # chạy ở thư mục gốc dự án
```

Đối chiếu từng hằng số, bảng cá và thẻ tức thời giữa `fishing_config.json` và HTML, kèm
các ràng buộc nội tại (`ARC_K = 1/ARROW_SWEEP`…). Chạy sau mỗi lần đụng vào số cân bằng.
Chi tiết ở `spec_fishing_onetap.md` §4.1.
