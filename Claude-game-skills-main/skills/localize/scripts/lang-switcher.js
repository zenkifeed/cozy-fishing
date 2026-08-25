// lang-switcher.js — WIDGET ĐỔI NGÔN NGỮ cho màn Settings (switch TAY).
//
// Trả về một <select> liệt kê mọi ngôn ngữ hỗ trợ bằng CHÍNH tên bản ngữ (native) — người chơi
// luôn nhận ra ngôn ngữ của mình kể cả khi UI đang ở ngôn ngữ khác. Đổi → I18n.set() (lưu bền) →
// dịch lại DOM tĩnh + gọi onChange (cho code re-render canvas/khung động).
//
// Tự đồng bộ ngược: nếu ngôn ngữ đổi ở nơi khác (vd nút cờ), <select> cập nhật theo.
//
// Dùng:
//   import { LangSwitcher } from './lang-switcher.js';
//   settingsEl.appendChild(LangSwitcher({ onChange: () => rerenderGame() }));

import { I18n } from './i18n.js';

export function LangSwitcher({ onChange, className = 'lang-switcher', applyDom = true } = {}) {
  const sel = document.createElement('select');
  sel.className = className;
  sel.setAttribute('aria-label', I18n.t('settings.language'));

  for (const l of I18n.list()) {
    const o = document.createElement('option');
    o.value = l.code;
    // hiện tên bản ngữ; kèm tên tiếng Anh nếu khác (giúp nhận diện chéo)
    o.textContent = l.native === l.name ? l.native : `${l.native} (${l.name})`;
    if (l.code === I18n.locale) o.selected = true;
    sel.appendChild(o);
  }

  sel.addEventListener('change', async () => {
    await I18n.set(sel.value);                 // lưu bền lựa chọn
    if (applyDom) I18n.applyDom(document);      // dịch lại markup tĩnh
    if (onChange) onChange(sel.value);          // hook re-render phần động (canvas, list…)
  });

  // đồng bộ nếu ngôn ngữ đổi ở nơi khác
  const off = I18n.onChange(() => { if (sel.value !== I18n.locale) sel.value = I18n.locale; });
  sel.addEventListener('remove', off);          // dọn listener khi gỡ (nếu bạn phát event này)

  return sel;
}

// Biến thể lưới-nút (cờ/tên) thay cho dropdown — tiện cho màn hình lớn. Trả về <div> chứa các nút.
export function LangGrid({ onChange, className = 'lang-grid', applyDom = true } = {}) {
  const wrap = document.createElement('div');
  wrap.className = className;

  const sync = () => wrap.querySelectorAll('button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.code === I18n.locale));
  });

  for (const l of I18n.list()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.code = l.code;
    b.textContent = l.native;
    b.addEventListener('click', async () => {
      await I18n.set(l.code);
      if (applyDom) I18n.applyDom(document);
      sync();
      if (onChange) onChange(l.code);
    });
    wrap.appendChild(b);
  }
  I18n.onChange(sync);
  sync();
  return wrap;
}
