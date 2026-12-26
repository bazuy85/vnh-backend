// ============================================================
// Xin đồng ý điều khoản + xử lý dữ liệu cá nhân (Luật BVDLCN 91/2025)
// - Hỏi trước khi thu bất kỳ thông tin nào; không mặc định là đồng ý.
// - Người dùng cũ chưa đồng ý: hỏi một lần ở lần nhắn tiếp theo.
// ============================================================
const { sendText, sendButtons } = require('../services/zalo');

const VERSION = '2026-12-26';
const SITE = 'https://viecnhahang.vn';

const TEXT = {
  candidate:
    `🔒 Trước khi tạo hồ sơ, bạn đọc giúp mình mấy điều sau nhé:\n\n` +
    `• Việc Nhà Hàng chỉ nhận ứng viên từ 18 tuổi trở lên.\n` +
    `• Mình sẽ hỏi: vị trí muốn làm, khu vực, vị trí nhà (nếu bạn gửi), ca làm, lương mong muốn, kinh nghiệm, giới tính, năm sinh, số điện thoại và câu trả lời phỏng vấn.\n` +
    `• Mục đích: tìm quán phù hợp và gửi thông báo việc làm cho bạn qua Zalo.\n` +
    `• Quán chỉ thấy bản tóm tắt ẩn danh. Tên đầy đủ và số điện thoại chỉ mở cho quán khi bạn đã đồng ý ứng tuyển và quán chọn liên hệ.\n` +
    `• Vị trí nhà chỉ được lưu gần đúng (sai số khoảng 1 km). Câu trả lời phỏng vấn được AI tóm tắt và chấm sơ bộ; quán là người quyết định.\n` +
    `• Dữ liệu lưu trên máy chủ thuê ở nước ngoài (Supabase, Railway, Anthropic) có kiểm soát truy cập. Mình không bán dữ liệu.\n` +
    `• Bạn gõ "xoá dữ liệu" bất cứ lúc nào để xoá hồ sơ.\n\n` +
    `Chi tiết: ${SITE}/chinh-sach-bao-mat và ${SITE}/dieu-khoan`,
  shop:
    `🔒 Trước khi bắt đầu, anh/chị đọc giúp em điều khoản ngắn nhé:\n\n` +
    `• Việc Nhà Hàng là nền tảng kết nối, không phải bên tuyển dụng và không bảo đảm quán tuyển được người.\n` +
    `• Thông tin quán và tin tuyển phải đúng thực tế; không đăng yêu cầu về ngoại hình, dân tộc, tôn giáo (ưu tiên nam/nữ chọn ở câu hỏi riêng); không thu phí của ứng viên.\n` +
    `• Thông tin ứng viên sau khi mở chỉ được dùng để liên hệ tuyển dụng, không chia sẻ, bán lại hay dùng để quảng cáo.\n` +
    `• Phí: 50.000đ mỗi vị trí đăng tin, 20.000đ mỗi lần mở liên lạc, thanh toán qua ZaloPay. Hoàn tiền theo chính sách trên website.\n` +
    `• Em lưu tên quán, địa chỉ, người phụ trách và số điện thoại để vận hành dịch vụ. Anh/chị gõ "xoá dữ liệu" để xoá thông tin liên hệ.\n\n` +
    `Chi tiết: ${SITE}/dieu-khoan, ${SITE}/quy-che-dang-tin, ${SITE}/chinh-sach-bao-mat`,
};

function ask(zaloId, kind) {
  return sendText(zaloId, TEXT[kind]).then(() =>
    sendButtons(zaloId, kind === 'shop' ? 'Anh/chị đồng ý với điều khoản trên chứ?' : 'Bạn đồng ý với các điều trên chứ?', [
      { title: '✅ Tôi đồng ý', payload: 'consent:yes' },
      { title: 'Không đồng ý', payload: 'consent:no' },
    ]));
}

// true = đồng ý, false = từ chối, null = chưa trả lời rõ
function parse(text) {
  const t = String(text || '').trim().toLowerCase();
  if (t === 'consent:yes' || /^(tôi )?đồng ý$|^(toi )?dong y$|^ok$|^có$|^co$/.test(t)) return true;
  if (t === 'consent:no' || /không đồng ý|khong dong y/.test(t)) return false;
  return null;
}

const stamp = () => ({ consent_at: new Date().toISOString(), consent_version: VERSION });

const DECLINED = {
  candidate: 'Không sao bạn nhé. Khi cần tìm việc, bạn nhắn "tìm việc" để bắt đầu lại.',
  shop: 'Dạ không sao ạ. Khi cần tuyển người, anh/chị nhắn "tuyển dụng" để bắt đầu lại nhé.',
};

module.exports = { VERSION, ask, parse, stamp, DECLINED };
