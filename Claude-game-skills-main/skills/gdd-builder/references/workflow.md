# GDD Production Workflow — Playbook tái dùng

> Quy trình đã dùng để dựng GDD **Mutant Animal**, chắt lọc để áp cho **game bất kỳ**.
> Dùng được 2 cách: (a) người làm theo checklist; (b) đưa cho AI/agent để tái lập quy trình.

---

## 0. Triết lý (3 dòng cốt lõi)

1. **Dual output** — 1 bản **HTML** cho người đọc + **JSON/`.md`** cho AI/engine, tất cả sinh từ **một nguồn data duy nhất**.
2. **Data-driven** — `data/*.json` là **source of truth**; mọi view (HTML, md) do **1 build script** render ra → sửa 1 chỗ, regenerate tất cả.
3. **Toàn vẹn ép bằng script** — balance & tính hợp lệ kiểm bằng **audit/normalize script** chạy như **build gate**, không tin chỉnh tay.

---

## Pipeline tổng

```
[Research game ref]
      │
      ▼
[Docs khái niệm 00–13]  ──(người đọc khung thiết kế)
      │
      ▼
[Sinh JSON data] ◄── parallel sub-agents (mỗi agent 1 domain, theo spec chung)
      │
      ▼
[normalize_*.py]  → chuẩn hóa số theo công thức (balance pass) + report
      │
      ▼
[audit_*.py]      → GATE: fail nếu vi phạm rule (vd currency thiếu source/sink)
      │
      ▼
[build_*.py]      → render JSON → *.html (người) + docs/*.md (AI)
      │
      ▼
[Verify]          → HTML well-formed, link resolve, đếm số, audit pass
```

---

## Cấu trúc thư mục chuẩn

```
<Game>/
├── GDD.html                 # tổng quan cho người (sidebar nav, self-contained)
├── <domain>.html            # các trang data lớn (bodyparts/campaign/economy/...)
├── data/*.json              # SOURCE OF TRUTH (cho engine/AI)
├── docs/                    # bản .md cho AI
│   ├── README.md            # index + bản đồ phụ thuộc hệ thống
│   ├── 00..NN-*.md          # docs khái niệm (viết tay) + docs data (auto-gen)
├── build_gdd_pages.py       # render data → HTML + md
├── normalize_balance.py     # chuẩn hóa số (balance pass) + report
└── audit_economy.py         # gate kiểm rule (vd source/sink)
```

---

## Các phase

### Phase 0 — Research reference (luôn làm đầu tiên)
- **Việc:** WebFetch store page (Google Play + App Store + mirror), playlist/wiki → rút **tên thật, dev, genre, hệ thống đã ship, currency, tính năng**.
- **Output:** danh sách "hệ thống kế thừa từ game gốc" + USP.
- **Nguyên tắc:** không bịa — bám hệ thống có thật rồi mở rộng theo brief.

### Phase 1 — Docs khái niệm (skeleton)
- **Việc:** chia GDD thành **các pillar** (overview, core loop, từng hệ thống, economy, monetization, UI/UX, art, data schema). Mỗi pillar 1 file `.md` có **bảng, công thức, callout "rule cho dev/AI"**.
- **Output:** `docs/00..13` + `docs/README.md` (index + sơ đồ phụ thuộc).
- **Nguyên tắc:** **tách khái niệm khỏi data** — doc data-schema (mục cuối) là nơi đặt mọi công thức/đường cong/convention; doc khác trỏ về.

### Phase 2 — HTML cho người
- **Việc:** dựng `GDD.html` **self-contained** (inline CSS), sidebar nav, **toàn bộ nội dung inline** (đừng bắt người click sang .md).
- **Nguyên tắc:** người đọc muốn đọc **tại chỗ**; .md/JSON để cho AI.

### Phase 3 — Sinh data số lượng lớn (parallel agents)
- **Việc:** với content lớn (hàng trăm item), **fan-out sub-agents song song**, mỗi agent sinh 1 file JSON theo **spec chung nghiêm ngặt** (schema + số lượng + ngân sách + convention ID), **tự validate trước khi ghi**, trả về tóm tắt (không in JSON).
- **Output:** `data/*.json`.
- **Nguyên tắc:** agent chỉ làm **content (JSON)**; **trình bày (CSS/HTML) do build script lo** → đồng bộ & không lệch format.

### Phase 4 — Derived systems (đọc data → sinh hệ phái sinh)
- **Việc:** các hệ tham chiếu data gốc (vd "recipe dùng ID có thật", "set-skill gom theo tag có thật"): agent **ĐỌC** `data/` rồi sinh, **verify mọi ID tồn tại**.
- **Nguyên tắc:** derived content phải **reference + validate** với canonical data (0 ID sai).

### Phase 5 — Balance pass (deterministic)
- **Việc:** `audit` phát hiện lệch (stat vượt budget, power curve gãy/non-monotonic) → `normalize_*.py` **chỉnh số theo công thức** (giữ tỉ lệ/bản sắc), xuất **balance report**.
- **Nguyên tắc:** cân bằng bằng **script tất định**, không sửa tay 400 item; luôn để lại report before/after.

### Phase 6 — Audit gate (rule bất biến)
- **Việc:** viết audit script cho **bất biến nghiệp vụ** (vd *mọi currency phải có ≥1 source VÀ ≥1 sink*), **cross-check model vs data thật**, **exit≠0 khi lỗi**.
- **Nguyên tắc:** rule quan trọng = **gate tự động**, vi phạm = lỗi build (không phụ thuộc trí nhớ).

---

## Patterns tái dùng (copy là chạy)

### A. Spec template cho generation-agent
```
Bạn sinh dữ liệu cho game "[GAME]". Nhiệm vụ: sinh [ENTITY] cho [SCOPE].
ĐỌC để khớp quy ước: [docs/03..., docs/13...].
=== SCHEMA === [liệt kê field + 1 ví dụ item đầy đủ]
=== RÀNG BUỘC === số lượng CHÍNH XÁC; phân bổ theo [slot/tier]; ngân sách [budget/rarity];
                  element/tier mix; convention ID "[pattern]".
=== OUTPUT === Ghi JSON HỢP LỆ (không comment) vào ĐÚNG path data/[file].json: {cấu trúc}.
Tự kiểm tra [đúng count / id duy nhất / JSON parse được] TRƯỚC khi ghi.
Trả về CHỈ tóm tắt ngắn (count + phân bổ + vài ví dụ). KHÔNG in toàn bộ JSON.
```
> Chạy **nhiều agent trong 1 message** để song song. Dùng model rẻ hơn (sonnet) cho sinh data hàng loạt.

### B. Build script (1 file, nhiều renderer)
- Giữ **1 CSS dùng chung** + hàm `page(title,nav,body)` → mọi trang đồng bộ theme.
- Mỗi domain 1 hàm `build_X()`: load JSON → render **HTML (bảng + filter JS)** + **md** từ cùng data.
- HTML data lớn: thêm **filter bar tương tác** (class/rarity/search) qua data-attr + JS ẩn/hiện.
- **Escape HTML** mọi field text; **map ID→tên** khi hiển thị (đừng để lộ id thô).

### C. Audit/Normalize gate
- **Audit:** load model → assert mỗi entity thỏa rule → cross-check với data thật → in PASS/FAIL + bảng → `sys.exit(0/1)`. Test cả chiều fail (cố tình phá 1 record để chắc nó bắt).
- **Normalize:** scale/clamp về công thức chuẩn, **giữ tỉ lệ** (bản sắc), fix rounding cho khớp target, xuất report before/after.

---

## Nguyên tắc xuyên suốt (rule vàng)

1. **Research trước, thiết kế sau** — bám hệ thống game thật.
2. **JSON là source of truth** — không nhét data vào HTML/md thủ công; luôn regenerate từ build script.
3. **1 nguồn → nhiều view** — người (HTML) + AI (JSON/md) sinh cùng chỗ, không lệch.
4. **Số liệu data-driven** — đặt trong config, không hardcode; mọi công thức ở doc data-schema.
5. **Agent làm content, script làm trình bày** — tách bạch để đồng bộ.
6. **Mọi random seeded & deterministic** — re-roll/replay/preview nhất quán.
7. **Rule quan trọng = audit gate** — vi phạm là lỗi build.
8. **Verify mọi lần** — HTML well-formed (parser đếm thẻ hở), link resolve, đếm số đúng, audit pass.
9. **Số là first-pass** — nói thẳng cần playtest/telemetry; toàn vẹn cấu trúc ≠ cân bằng giá trị.
10. **Lặp theo feedback format** — hỏi/điều chỉnh cách trình bày khi khối lượng lớn (gộp 1 file vs tách trang).

---

## Quy trình bắt đầu GDD MỚI (checklist nhanh)

- [ ] WebFetch store/wiki của game ref → rút hệ thống thật + USP.
- [ ] Chốt **pillars** + lập `docs/00..NN` (viết tay) + `docs/README.md` index.
- [ ] Dựng `GDD.html` self-contained (sidebar + nội dung inline).
- [ ] Hỏi quy mô data (vd "N item mỗi loại?") + cách trình bày (1 file vs tách trang).
- [ ] Fan-out agents sinh `data/*.json` theo spec chung → mỗi agent self-validate.
- [ ] (Nếu có) agents derived đọc data → sinh hệ phái sinh, verify ID.
- [ ] `normalize_*.py` chuẩn hóa số + report.
- [ ] `audit_*.py` cho mọi rule bất biến → chạy như gate.
- [ ] `build_*.py` render → HTML + md; nối trang vào `GDD.html` (sidebar + card + callout).
- [ ] Verify: well-formed, link, count, audit PASS. Cập nhật `docs/README.md`.

---

## Gotchas đã gặp (đọc để khỏi vấp lại)

- **Agent diễn giải "budget" khác nhau** → sinh xong **luôn normalize** lại theo công thức (đừng tin số raw từ nhiều agent).
- **Power curve dễ vỡ** khi agent tự tính `r^index` toàn cục → dựng lại curve tất định (đơn điệu, anchor theo mốc chương/boss).
- **Render lộ ID** thay vì tên → build phải map `id→name` (vd enemy trong stage, set của artifact).
- **Currency 1 phía** (chỉ reward hoặc chỉ cost) là lỗi kinh điển → audit source+sink bắt ngay; bổ sung phía thiếu.
- **Biến đè module** trong script (vd đặt biến tên `sys`) → lỗi `sys.exit`. Đặt tên biến cẩn thận.
- **HTML file:// + fetch JSON** bị CORS → hoặc server-side render data vào HTML (như đây), hoặc nhúng JSON inline.
- **`grep -c` đếm dòng** sai khi cả bảng nằm 1 dòng → đếm bằng số lần xuất hiện (`grep -o ... | wc -l`).

---

## Ví dụ thực (Mutant Animal) — quy mô tham chiếu
9 trang HTML · 13 JSON · 25 docs md · 3 script. 396 bodypart (6 class×66) + 100 artifact + 24 signature + 23 set-skill + campaign 10 chương/100 stage + 19 currency (audit source/sink PASS) + 12 event liveops. Xem `GDD.html`.
