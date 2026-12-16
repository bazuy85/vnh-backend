// Website công khai của Việc Nhà Hàng (phục vụ thẩm định cổng thanh toán).
// Dùng: require('./site')(app) trước khi app.listen.
const BRAND = 'Việc Nhà Hàng';
const OWNER = 'BANH MI PEPPA';
const ADDRESS = 'TM110 tầng 1 Toà Amber Riverside, số 15 ngõ 622 Minh Khai, Vĩnh Tuy, Hà Nội';
const EMAIL = 'viecnhahanghn@gmail.com';
const PHONE = '0936311319';
const OA_URL = 'https://oa.zalo.me/3688200245331976232';
const UPDATED = '16/12/2026';

const PRODUCTS = [
  {
    id: 'tin-dang',
    name: 'Gói đăng tin tuyển dụng',
    price: '50.000đ',
    unit: '/ 1 tin đăng',
    img: '/assets/tin-dang.svg',
    desc: 'Đăng 1 tin tuyển dụng nhân viên quán ăn, nhà hàng, quán cà phê. Tin được hiển thị và gợi ý đến ứng viên phù hợp trong 14 ngày kể từ khi kích hoạt.',
    items: ['Thời hạn hiển thị: 14 ngày', 'Gợi ý ứng viên theo vị trí, khu vực, khoảng cách', 'Thanh toán một lần, thu của chủ quán'],
  },
  {
    id: 'mo-lien-lac',
    name: 'Mở liên lạc với ứng viên',
    price: '10.000đ',
    unit: '/ 1 lần mở',
    img: '/assets/mo-lien-lac.svg',
    desc: 'Mỗi lần mở liên lạc, chủ quán nhận thông tin liên hệ của 1 ứng viên phù hợp để trao đổi và hẹn phỏng vấn trực tiếp.',
    items: ['Tính phí theo từng lần mở', 'Chỉ trả phí khi chủ quán chọn mở liên lạc', 'Thanh toán thu của chủ quán'],
  },
];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#222;line-height:1.6;background:#faf8f5}
a{color:#c2410c}header{background:#fff;border-bottom:1px solid #eee}
.wrap{max-width:980px;margin:0 auto;padding:0 20px}
nav{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;padding:14px 0}
nav .brand{font-weight:700;font-size:20px;color:#c2410c;text-decoration:none;margin-right:auto}
nav a{text-decoration:none;color:#333}nav a:hover{color:#c2410c}
.hero{padding:48px 0 24px}.hero h1{font-size:34px;margin:0 0 12px}.hero p{font-size:18px;max-width:720px}
.btn{display:inline-block;background:#c2410c;color:#fff;padding:11px 22px;border-radius:8px;text-decoration:none;font-weight:600}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px;margin:24px 0}
.card{background:#fff;border:1px solid #eee;border-radius:12px;overflow:hidden}
.card img{width:100%;height:180px;object-fit:cover;display:block;background:#fff3e8}
.card .b{padding:18px}.card h3{margin:0 0 6px}.price{font-size:26px;font-weight:700;color:#c2410c}.price small{font-size:14px;color:#666;font-weight:400}
.card ul{padding-left:18px;margin:10px 0 0}
section{padding:12px 0 24px}h2{margin-top:28px}
footer{background:#2b2118;color:#eadfd2;margin-top:40px;padding:28px 0;font-size:14px}footer a{color:#ffd8b5}
footer .cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}
.doc{background:#fff;border:1px solid #eee;border-radius:12px;padding:8px 24px 24px;margin:24px 0}
.steps{counter-reset:s;list-style:none;padding:0}.steps li{counter-increment:s;background:#fff;border:1px solid #eee;border-radius:10px;padding:12px 16px 12px 52px;margin:10px 0;position:relative}
.steps li:before{content:counter(s);position:absolute;left:14px;top:10px;width:26px;height:26px;border-radius:50%;background:#c2410c;color:#fff;text-align:center;line-height:26px;font-weight:700}
.demo{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:18px 0}
@media(max-width:720px){.demo{grid-template-columns:1fr}}
.dcol{background:#fff;border:1px solid #eee;border-radius:12px;padding:18px}
.dcol h3{margin:0 0 4px}.dcol .tag{display:inline-block;font-size:12px;font-weight:700;color:#fff;background:#c2410c;border-radius:20px;padding:2px 10px;margin-bottom:8px}
.dcol.cand .tag{background:#0f766e}
.dstep{display:flex;gap:10px;margin:12px 0}.dn{flex:0 0 26px;height:26px;border-radius:50%;background:#fff3e8;color:#c2410c;font-weight:700;text-align:center;line-height:26px;font-size:14px}
.cand .dn{background:#e6f6f4;color:#0f766e}
.dstep b{display:block}.dstep small{color:#666}
.chat{background:#f4f1ec;border-radius:10px;padding:10px;margin-top:6px;font-size:14px}
.bub{background:#fff;border-radius:10px;padding:7px 11px;margin:5px 40px 5px 0}
.bub.me{background:#ffe9d6;margin:5px 0 5px 40px;text-align:right}
.cand .bub.me{background:#d5f0ec}
.note{font-size:13px;color:#666}
`;

function layout(title, body, desc) {
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | ${BRAND}</title><meta name="description" content="${esc(desc || 'Việc Nhà Hàng - kết nối chủ quán ăn với ứng viên làm việc trong ngành nhà hàng, quán ăn tại Hà Nội.')}">
<style>${CSS}</style></head><body>
<header><div class="wrap"><nav><a class="brand" href="/">${BRAND}</a>
<a href="/">Trang chủ</a><a href="/bang-gia">Bảng giá</a><a href="/lien-he">Liên hệ</a><a href="/dieu-khoan">Điều khoản</a><a href="/chinh-sach-bao-mat">Bảo mật</a><a href="/chinh-sach-hoan-tien">Hoàn tiền</a></nav></div></header>
<main class="wrap">${body}</main>
<footer><div class="wrap"><div class="cols">
<div><strong>${BRAND}</strong><br>Nền tảng kết nối chủ quán ăn và ứng viên trên Zalo.<br>Chịu trách nhiệm bởi ${OWNER}</div>
<div><strong>Chăm sóc khách hàng</strong><br>Địa chỉ: ${ADDRESS}<br>Email: <a href="mailto:${EMAIL}">${EMAIL}</a><br>Điện thoại: <a href="tel:${PHONE}">${PHONE}</a></div>
<div><strong>Chính sách</strong><br><a href="/dieu-khoan">Điều khoản sử dụng</a><br><a href="/chinh-sach-bao-mat">Chính sách bảo mật</a><br><a href="/chinh-sach-hoan-tien">Chính sách hoàn tiền</a></div>
</div></div></footer></body></html>`;
}

function productCards() {
  return `<div class="cards">${PRODUCTS.map(p => `
<article class="card" id="${p.id}"><img src="${p.img}" alt="${esc(p.name)}">
<div class="b"><h3>${esc(p.name)}</h3><div class="price">${p.price} <small>${esc(p.unit)}</small></div>
<p>${esc(p.desc)}</p><ul>${p.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div></article>`).join('')}</div>`;
}

const PAGES = {
  '/': () => layout('Trang chủ', `
<section class="hero"><h1>Tìm nhân viên quán ăn nhanh, đúng người</h1>
<p>${BRAND} giúp chủ quán ăn, nhà hàng, quán cà phê tại Hà Nội đăng tin tuyển dụng và gặp ứng viên phù hợp về vị trí, khu vực và khoảng cách, ngay trên Zalo.</p>
<p><a class="btn" href="${OA_URL}">Chat với ${BRAND} trên Zalo</a> &nbsp; <a href="/bang-gia">Xem bảng giá</a></p></section>
<section><h2>Cách hoạt động</h2><ol class="steps">
<li><strong>Chủ quán</strong> nhắn Zalo cho ${BRAND}, đăng tin tuyển dụng (vị trí, mức lương, địa chỉ quán).</li>
<li><strong>Ứng viên</strong> đăng ký hồ sơ qua Zalo. Hệ thống gợi ý ứng viên phù hợp với quán.</li>
<li><strong>Chủ quán</strong> chọn mở liên lạc với ứng viên và hẹn phỏng vấn trực tiếp.</li>
</ol></section>
<section><h2>Demo: dịch vụ hoạt động thế nào</h2>
<p class="note">Minh hoạ luồng sử dụng thực tế trên Zalo của chủ quán (trái) và ứng viên (phải). Hai bên chạy song song trên cùng một nền tảng.</p>
<div class="demo">
<div class="dcol"><span class="tag">CHỦ QUÁN</span><h3>Tìm nhân viên cho quán</h3>
<div class="dstep"><div class="dn">1</div><div><b>Nhắn Zalo cho ${BRAND}</b><small>Không cần cài app, mở Zalo là dùng.</small>
<div class="chat"><div class="bub me">Mình muốn tuyển phục vụ</div><div class="bub">Chào bạn! Cho mình biết vị trí, mức lương và địa chỉ quán nhé.</div></div></div></div>
<div class="dstep"><div class="dn">2</div><div><b>Đăng tin tuyển dụng: 50.000đ / tin</b><small>Tin hiển thị 14 ngày. Hệ thống gửi xác nhận đăng tin.</small></div></div>
<div class="dstep"><div class="dn">3</div><div><b>Nhận gợi ý ứng viên phù hợp</b><small>Xếp theo độ phù hợp (%) và khoảng cách (km) đến quán.</small>
<div class="chat"><div class="bub">Ứng viên mới: Nguyễn Văn A, phù hợp 92%, cách quán 1,5 km.</div></div></div></div>
<div class="dstep"><div class="dn">4</div><div><b>Mở liên lạc: 10.000đ / lần</b><small>Chỉ trả phí khi bạn chọn mở liên lạc với ứng viên.</small></div></div>
<div class="dstep"><div class="dn">5</div><div><b>Hẹn phỏng vấn trực tiếp</b><small>Hai bên nhận tin xác nhận lịch phỏng vấn.</small></div></div>
</div>
<div class="dcol cand"><span class="tag">ỨNG VIÊN</span><h3>Tìm việc gần nhà</h3>
<div class="dstep"><div class="dn">1</div><div><b>Nhắn Zalo cho ${BRAND}</b><small>Miễn phí cho ứng viên.</small>
<div class="chat"><div class="bub me">Mình cần tìm việc phục vụ quán ăn</div><div class="bub">Chào bạn! Bạn muốn làm vị trí nào, ở khu vực nào?</div></div></div></div>
<div class="dstep"><div class="dn">2</div><div><b>Đăng ký hồ sơ</b><small>Vị trí, khu vực, thời gian làm việc. Nhận tin xác nhận đã tiếp nhận hồ sơ.</small></div></div>
<div class="dstep"><div class="dn">3</div><div><b>Được giới thiệu đến quán phù hợp</b><small>Quán gần nhà, đúng vị trí bạn tìm.</small>
<div class="chat"><div class="bub">Bạn được giới thiệu đến quán Bò tơ quán Mộc, vị trí phục vụ.</div></div></div></div>
<div class="dstep"><div class="dn">4</div><div><b>Phỏng vấn tại quán</b><small>Nhận nhắc lịch: địa chỉ và giờ gặp.</small></div></div>
<div class="dstep"><div class="dn">5</div><div><b>Cập nhật kết quả</b><small>Sau 3 ngày và 7 ngày, xác nhận đã liên hệ hoặc nhận việc chưa.</small></div></div>
</div>
</div>
<p class="note">Tên quán, tên ứng viên và số liệu trong demo chỉ là ví dụ minh hoạ.</p></section>
<section><h2>Dịch vụ và giá</h2>${productCards()}<p>Tất cả giá tính bằng Việt Nam đồng (VNĐ). Xem chi tiết tại <a href="/bang-gia">Bảng giá</a>.</p></section>`),

  '/bang-gia': () => layout('Bảng giá dịch vụ', `
<section class="hero"><h1>Bảng giá dịch vụ</h1><p>Giá niêm yết bằng Việt Nam đồng (VNĐ), áp dụng cho chủ quán. Ứng viên tìm việc không phải trả phí.</p></section>
${productCards()}
<p>Thanh toán trực tuyến qua cổng thanh toán. Việc hoàn tiền tuân theo <a href="/chinh-sach-hoan-tien">Chính sách hoàn tiền</a>. Cần hỗ trợ, vui lòng xem <a href="/lien-he">Liên hệ</a>.</p>`),

  '/lien-he': () => layout('Liên hệ', `
<section class="hero"><h1>Liên hệ chăm sóc khách hàng</h1></section>
<div class="doc"><p><strong>Chịu trách nhiệm bởi:</strong> ${OWNER}</p>
<p><strong>Địa chỉ:</strong> ${ADDRESS}</p>
<p><strong>Email:</strong> <a href="mailto:${EMAIL}">${EMAIL}</a></p>
<p><strong>Điện thoại:</strong> <a href="tel:${PHONE}">${PHONE}</a></p>
<p><strong>Zalo OA:</strong> <a href="${OA_URL}">${OA_URL}</a></p>
<p>Chúng tôi phản hồi trong vòng 24 giờ làm việc.</p></div>`),

  '/dieu-khoan': () => layout('Điều khoản sử dụng', `
<div class="doc"><h1>Điều khoản sử dụng</h1><p>Cập nhật: ${UPDATED}</p>
<h2>1. Đơn vị cung cấp</h2><p>Dịch vụ ${BRAND} do ${OWNER} chịu trách nhiệm, địa chỉ: ${ADDRESS}.</p>
<h2>2. Dịch vụ</h2><p>${BRAND} là nền tảng trên Zalo giúp chủ quán đăng tin tuyển dụng và kết nối với ứng viên. ${BRAND} không phải bên tuyển dụng và không bảo đảm kết quả tuyển dụng hay việc làm cụ thể.</p>
<h2>3. Phí dịch vụ</h2><p>Gói đăng tin tuyển dụng: 50.000đ cho 1 tin đăng, hiển thị trong 14 ngày. Mở liên lạc với ứng viên: 10.000đ cho mỗi lần mở. Phí thu của chủ quán, tính bằng VNĐ. Ứng viên sử dụng miễn phí.</p>
<h2>4. Trách nhiệm của người dùng</h2><p>Người dùng cung cấp thông tin trung thực, chính xác; không đăng nội dung vi phạm pháp luật, lừa đảo hoặc thu phí trái phép từ ứng viên. ${BRAND} có quyền gỡ tin và khoá tài khoản vi phạm.</p>
<h2>5. Thanh toán</h2><p>Thanh toán qua cổng thanh toán trực tuyến. Giao dịch được xác nhận sau khi cổng thanh toán báo thành công.</p>
<h2>6. Giải quyết khiếu nại</h2><p>Liên hệ ${EMAIL} hoặc ${PHONE}. Tranh chấp được ưu tiên giải quyết thông qua thương lượng theo pháp luật Việt Nam.</p></div>`),

  '/chinh-sach-bao-mat': () => layout('Chính sách bảo mật', `
<div class="doc"><h1>Chính sách bảo mật</h1><p>Cập nhật: ${UPDATED}</p>
<h2>Thông tin thu thập</h2><p>Tên, số điện thoại, mã người dùng Zalo, thông tin hồ sơ ứng viên (vị trí, khu vực) và thông tin tin tuyển dụng của quán.</p>
<h2>Mục đích sử dụng</h2><p>Gợi ý ứng viên phù hợp, gửi thông báo qua Zalo, xử lý thanh toán và chăm sóc khách hàng.</p>
<h2>Chia sẻ thông tin</h2><p>Thông tin liên hệ của ứng viên chỉ được chia sẻ cho chủ quán khi chủ quán chọn mở liên lạc. Chúng tôi không bán dữ liệu cho bên thứ ba. Dữ liệu có thể được chia sẻ với đơn vị xử lý thanh toán và theo yêu cầu của cơ quan có thẩm quyền.</p>
<h2>Bảo mật và quyền của bạn</h2><p>Dữ liệu được lưu trên hạ tầng có kiểm soát truy cập. Bạn có thể yêu cầu xem, sửa hoặc xoá dữ liệu bằng cách liên hệ ${EMAIL}.</p>
<p>Đơn vị chịu trách nhiệm: ${OWNER}, ${ADDRESS}.</p></div>`),

  '/chinh-sach-hoan-tien': () => layout('Chính sách hoàn tiền', `
<div class="doc"><h1>Chính sách hoàn tiền</h1><p>Cập nhật: ${UPDATED}</p>
<h2>Trường hợp được hoàn tiền</h2><ul><li>Thanh toán bị trừ tiền nhưng tin đăng không được kích hoạt.</li><li>Thanh toán trùng cho cùng một dịch vụ.</li><li>Mở liên lạc nhưng không nhận được thông tin liên hệ của ứng viên.</li></ul>
<h2>Trường hợp không hoàn tiền</h2><p>Tin đăng đã được kích hoạt và hiển thị bình thường; thông tin liên hệ đã được cung cấp đầy đủ; ứng viên không nhận việc hoặc quán không tuyển được người.</p>
<h2>Cách yêu cầu</h2><p>Gửi email ${EMAIL} hoặc gọi ${PHONE} kèm mã giao dịch trong vòng 7 ngày kể từ ngày thanh toán. Chúng tôi phản hồi trong 3 ngày làm việc và hoàn tiền về phương thức thanh toán ban đầu trong 7 đến 14 ngày làm việc sau khi duyệt.</p></div>`),
};

const SVG = {
  'tin-dang': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360"><rect width="600" height="360" fill="#fff3e8"/><rect x="170" y="50" width="260" height="260" rx="16" fill="#fff" stroke="#c2410c" stroke-width="4"/><rect x="200" y="85" width="140" height="16" rx="8" fill="#c2410c"/><rect x="200" y="120" width="200" height="10" rx="5" fill="#e5d5c5"/><rect x="200" y="145" width="180" height="10" rx="5" fill="#e5d5c5"/><rect x="200" y="170" width="200" height="10" rx="5" fill="#e5d5c5"/><rect x="200" y="215" width="110" height="34" rx="17" fill="#c2410c"/><circle cx="400" cy="270" r="34" fill="#f59e0b"/><text x="400" y="278" font-size="22" font-weight="700" text-anchor="middle" fill="#fff" font-family="Arial">14</text><text x="300" y="338" font-size="20" text-anchor="middle" fill="#7c4a22" font-family="Arial">Tin tuyển dụng - 14 ngày</text></svg>`,
  'mo-lien-lac': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360"><rect width="600" height="360" fill="#fff3e8"/><circle cx="220" cy="140" r="52" fill="#c2410c"/><circle cx="220" cy="125" r="18" fill="#fff"/><path d="M186 170a34 28 0 0 1 68 0z" fill="#fff"/><rect x="310" y="105" width="190" height="90" rx="14" fill="#fff" stroke="#c2410c" stroke-width="4"/><rect x="332" y="128" width="110" height="12" rx="6" fill="#e5d5c5"/><rect x="332" y="153" width="140" height="12" rx="6" fill="#e5d5c5"/><path d="M270 150h30m-10-10 10 10-10 10" stroke="#f59e0b" stroke-width="6" fill="none" stroke-linecap="round"/><text x="300" y="300" font-size="20" text-anchor="middle" fill="#7c4a22" font-family="Arial">Mở liên lạc với ứng viên</text></svg>`,
};

module.exports = function mountSite(app) {
  Object.keys(PAGES).forEach(path => {
    app.get(path, (req, res) => res.type('html').send(PAGES[path]()));
  });
  Object.keys(SVG).forEach(k => {
    app.get(`/assets/${k}.svg`, (req, res) => res.type('image/svg+xml').send(SVG[k]));
  });
};
