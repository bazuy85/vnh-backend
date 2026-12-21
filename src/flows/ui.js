// ============================================================
// Hỏi lựa chọn trên Zalo
// - Chọn 1, tối đa 5 option: gửi nút bấm (payload = "<prefix>:<key>")
// - Nhiều option hoặc chọn nhiều: gửi danh sách đánh số, người dùng gõ số
//   ("1, 3") hoặc tên option. Câu tuỳ chọn cho gõ "bỏ qua".
// ============================================================
const { sendText, sendButtons } = require('../services/zalo');
const { normalize } = require('./catalog');

async function ask(zaloId, prompt, options, { prefix = 'opt', multi = false, max = 0, optional = false, hint = '' } = {}) {
  if (!multi && options.length <= 5) {
    return sendButtons(zaloId, prompt, options.map(o => ({ title: o.label, payload: `${prefix}:${o.key}` })));
  }
  const lines = options.map((o, i) => `${i + 1}. ${o.label}`).join('\n');
  let how = multi
    ? `Gõ số các mục bạn chọn, cách nhau dấu phẩy (ví dụ: 1, 3)${max ? `, tối đa ${max} mục` : ''}.`
    : 'Gõ số mục bạn chọn.';
  if (optional) how += ' Gõ "bỏ qua" nếu không có.';
  if (hint) how += '\n' + hint;
  return sendText(zaloId, `${prompt}\n\n${lines}\n\n${how}`);
}

// Trả về mảng key đã chọn, [] nếu "bỏ qua", null nếu không hiểu
function parse(text, options, { prefix = 'opt', multi = false, max = 0, optional = false } = {}) {
  const raw = String(text || '').trim();
  if (raw.startsWith(prefix + ':')) {
    const key = raw.slice(prefix.length + 1);
    return options.some(o => o.key === key) ? [key] : null;
  }
  const t = normalize(raw);
  if (optional && (t === 'bo qua' || t === 'khong' || t === 'skip')) return [];

  const picked = [];
  // Số thứ tự
  const nums = t.match(/\d+/g);
  if (nums && /^[\d\s,;.va-]+$/.test(t.replace(/va/g, ''))) {
    for (const n of nums) {
      const o = options[parseInt(n, 10) - 1];
      if (o && !picked.includes(o.key)) picked.push(o.key);
    }
  }
  // Tên option
  if (!picked.length) {
    const parts = multi ? t.split(/[,;\n]|\bva\b/).map(s => s.trim()).filter(Boolean) : [t];
    for (const p of parts) {
      const o = options.find(o => normalize(o.label) === p)
        || options.find(o => normalize(o.label).includes(p) && p.length >= 3)
        || options.find(o => p.includes(normalize(o.label).split(' /')[0]) && normalize(o.label).length >= 3);
      if (o && !picked.includes(o.key)) picked.push(o.key);
    }
  }
  if (!picked.length) return null;
  if (!multi) return picked.slice(0, 1);
  return max ? picked.slice(0, max) : picked;
}

module.exports = { ask, parse };
