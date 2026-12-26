// ============================================================
// Văn bản pháp lý của Việc Nhà Hàng (bản nháp 26/12/2026 — cần luật sư rà soát)
// Căn cứ: Luật BVDLCN 91/2025 + NĐ 356/2025, Luật Việc làm 2025, Luật TMĐT 122/2025,
// Luật Bảo vệ quyền lợi người tiêu dùng 2023, Bộ luật Lao động 2019, Luật Trí tuệ nhân tạo 134/2025.
// Mỗi hàm trả về phần thân HTML; site.js bọc layout.
// ============================================================
const VERSION = '26/12/2026';

function terms(o) {
  return `<div class="doc"><h1>Điều khoản sử dụng</h1><p>Phiên bản: ${VERSION}</p>
<h2>1. Đơn vị cung cấp dịch vụ</h2>
<p>Dịch vụ ${o.BRAND} (website viecnhahang.vn và Zalo Official Account "${o.BRAND}") do ${o.OWNER}${o.TAX_ID ? `, mã số thuế ${o.TAX_ID}` : ''} cung cấp và chịu trách nhiệm. Địa chỉ: ${o.ADDRESS}. Email: ${o.EMAIL}. Điện thoại: ${o.PHONE}.</p>
<h2>2. Dịch vụ và vai trò của ${o.BRAND}</h2>
<p>${o.BRAND} là nền tảng trực tuyến giúp chủ quán ăn, nhà hàng, quán cà phê tại Hà Nội ("Chủ quán") đăng tin tuyển dụng và kết nối với người tìm việc ("Ứng viên"). ${o.BRAND}:</p>
<ul><li>không phải người sử dụng lao động, không phải một bên của hợp đồng lao động giữa Chủ quán và Ứng viên;</li>
<li>không bảo đảm Chủ quán tuyển được người, hay Ứng viên được nhận việc hoặc làm việc lâu dài;</li>
<li>không thu bất kỳ khoản phí nào của Ứng viên.</li></ul>
<h2>3. Tài khoản và sự đồng ý</h2>
<p>Người dùng sử dụng dịch vụ qua tài khoản Zalo của mình. Trước khi khai thông tin, người dùng đọc và bấm "Tôi đồng ý" với Điều khoản này, <a href="/quy-che-dang-tin">Quy chế đăng tin</a> (với Chủ quán) và <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a>. Người dùng phải đủ 15 tuổi trở lên; Ứng viên dưới 18 tuổi chỉ được giới thiệu việc phù hợp với quy định về lao động chưa thành niên.</p>
<h2>4. Phí dịch vụ và thanh toán</h2>
<ul><li>Đăng tin tuyển dụng: 50.000đ cho mỗi vị trí trong tin, hiển thị và gợi ý ứng viên trong 14 ngày.</li>
<li>Mở liên lạc với ứng viên: 20.000đ cho mỗi lần mở, nhận tên đầy đủ và số điện thoại của 1 ứng viên đã đồng ý ứng tuyển.</li></ul>
<p>Giá niêm yết bằng VNĐ, đã bao gồm thuế (nếu có). Thanh toán qua cổng ZaloPay vào tài khoản của ${o.OWNER}. Giao dịch được xác nhận khi cổng thanh toán báo thành công. ${o.BRAND} không giữ hộ tiền giữa Chủ quán và Ứng viên (tiền cọc, tiền lương…). Hoàn tiền theo <a href="/chinh-sach-hoan-tien">Chính sách hoàn tiền</a>.</p>
<h2>5. Nghĩa vụ của Chủ quán</h2>
<ul><li>Cung cấp thông tin quán và tin tuyển dụng đúng sự thật (địa chỉ, mức lương, ca làm, quyền lợi) và tuân thủ <a href="/quy-che-dang-tin">Quy chế đăng tin</a>.</li>
<li>Không đặt yêu cầu phân biệt đối xử về giới tính, tuổi, ngoại hình, dân tộc, tôn giáo…; không tuyển người dưới 15 tuổi; không giao việc bị cấm với lao động chưa thành niên.</li>
<li>Không thu phí, tiền cọc, tiền đồng phục hay bất kỳ khoản tiền nào của Ứng viên để được nhận việc.</li>
<li>Chỉ dùng thông tin Ứng viên đã mở để liên hệ tuyển dụng cho chính quán mình; không chia sẻ, bán lại, đăng công khai hoặc dùng để quảng cáo; xoá thông tin khi không còn nhu cầu tuyển dụng.</li>
<li>Tự chịu trách nhiệm về việc tuyển dụng, ký hợp đồng, trả lương, bảo hiểm và các nghĩa vụ của người sử dụng lao động theo pháp luật.</li></ul>
<h2>6. Nghĩa vụ của Ứng viên</h2>
<ul><li>Khai đúng thông tin của mình (năm sinh, kinh nghiệm, số điện thoại…) và trả lời phỏng vấn trung thực.</li>
<li>Đến đúng hẹn hoặc báo huỷ trước khi đã nhận lời hẹn với quán.</li>
<li>Không chuyển tiền cho bất kỳ ai để được nhận việc; báo cho ${o.BRAND} bằng cách gõ "báo cáo" trên Zalo khi thấy dấu hiệu lừa đảo.</li></ul>
<h2>7. Điểm uy tín</h2>
<p>Mỗi Chủ quán và Ứng viên có điểm uy tín khởi đầu 100. Điểm bị trừ khi có phản ánh được xác minh về thông tin sai sự thật, không đến hẹn, hoặc vi phạm Điều khoản; được cộng khi tuyển dụng thành công. Tài khoản dưới 50 điểm có thể bị hạn chế đăng tin, mở hồ sơ hoặc nhận lời mời. Người dùng có thể khiếu nại việc trừ điểm qua email ${o.EMAIL}.</p>
<h2>8. Trí tuệ nhân tạo</h2>
<p>${o.BRAND} dùng trí tuệ nhân tạo (AI) để tóm tắt và chấm điểm sơ bộ câu trả lời phỏng vấn của Ứng viên. Kết quả AI chỉ mang tính tham khảo, được ghi nhãn rõ khi gửi Chủ quán; Chủ quán là người quyết định. AI không được dùng giới tính, tuổi, ngoại hình hay quê quán để chấm điểm.</p>
<h2>9. Quyền của ${o.BRAND}</h2>
<p>${o.BRAND} có quyền từ chối đăng, tạm dừng hoặc gỡ tin tuyển dụng; tạm khoá hoặc chấm dứt tài khoản vi phạm Điều khoản hoặc pháp luật. Phí của tin đăng vi phạm không được hoàn. ${o.BRAND} phối hợp với cơ quan nhà nước có thẩm quyền khi được yêu cầu.</p>
<h2>10. Giới hạn trách nhiệm</h2>
<p>${o.BRAND} không chịu trách nhiệm về tranh chấp lao động, tiền lương, tai nạn, thiệt hại hay hành vi của Chủ quán và Ứng viên phát sinh sau khi kết nối. Trong phạm vi pháp luật cho phép, tổng trách nhiệm của ${o.BRAND} với mỗi người dùng không vượt quá số phí người dùng đã trả cho giao dịch liên quan. Giới hạn này không áp dụng với thiệt hại do lỗi của chính ${o.BRAND} theo Luật Bảo vệ quyền lợi người tiêu dùng.</p>
<h2>11. Giải quyết khiếu nại và tranh chấp</h2>
<p>Khiếu nại gửi qua email ${o.EMAIL}, điện thoại ${o.PHONE} hoặc Zalo OA. ${o.BRAND} phản hồi trong 3 ngày làm việc. Tranh chấp được giải quyết bằng thương lượng; nếu không thành, một bên có thể đưa ra Toà án nhân dân có thẩm quyền tại Hà Nội theo pháp luật Việt Nam.</p>
<h2>12. Thay đổi Điều khoản</h2>
<p>Khi thay đổi nội dung quan trọng, ${o.BRAND} thông báo qua Zalo OA và cập nhật trên trang này ít nhất 7 ngày trước khi áp dụng. Tiếp tục sử dụng dịch vụ sau thời điểm áp dụng nghĩa là người dùng đồng ý với bản mới.</p></div>`;
}

function postingRules(o) {
  return `<div class="doc"><h1>Quy chế đăng tin tuyển dụng</h1><p>Phiên bản: ${VERSION}</p>
<p>Quy chế này áp dụng cho mọi tin tuyển dụng đăng qua ${o.BRAND}. Tin vi phạm sẽ bị từ chối hoặc gỡ, phí đăng tin không được hoàn.</p>
<h2>1. Tin được đăng</h2>
<ul><li>Vị trí làm việc trong nhà hàng, quán ăn, quán cà phê, tiệm bánh tại Hà Nội: phục vụ, order, bán hàng, thu ngân, pha chế, bếp, phụ bếp, rửa bát, tạp vụ, quản lý ca…</li>
<li>Thông tin bắt buộc đúng sự thật: tên quán, địa chỉ làm việc, mức lương hoặc khoảng lương, hình thức, ca làm, ngày nghỉ, quyền lợi.</li></ul>
<h2>2. Nội dung bị cấm</h2>
<ul><li>Yêu cầu hoặc ưu tiên về giới tính, độ tuổi, ngoại hình, chiều cao, cân nặng, dân tộc, tôn giáo, tình trạng hôn nhân, khuyết tật (trừ trường hợp pháp luật cho phép).</li>
<li>Thu phí, tiền cọc, tiền đồng phục, tiền đào tạo của ứng viên dưới bất kỳ hình thức nào.</li>
<li>Việc ngoài ngành F&amp;B hoặc có dấu hiệu trá hình: massage, karaoke, tiếp viên, bán hàng đa cấp, "việc nhẹ lương cao", tuyển cộng tác viên nạp tiền…</li>
<li>Tuyển người dưới 15 tuổi; giao cho người dưới 18 tuổi làm ca đêm hoặc làm tại quán bar, vũ trường, karaoke và các công việc bị cấm với lao động chưa thành niên.</li>
<li>Thông tin sai lệch về mức lương, địa điểm, chế độ, hoặc mạo danh quán khác.</li></ul>
<h2>3. Kiểm duyệt và xử lý</h2>
<ul><li>Hệ thống tự chặn các cụm từ phân biệt đối xử và việc ngoài ngành khi soạn tin.</li>
<li>Ứng viên có thể gõ "báo cáo" để phản ánh tin. Tin bị từ 2 ứng viên trở lên báo cáo sẽ tạm dừng gợi ý để ${o.BRAND} kiểm tra trong 24 giờ làm việc.</li>
<li>Vi phạm được xác minh: gỡ tin, trừ điểm uy tín, khoá tài khoản với vi phạm nghiêm trọng hoặc lặp lại; cung cấp thông tin cho cơ quan chức năng khi có dấu hiệu lừa đảo.</li></ul>
<h2>4. Xác thực Chủ quán</h2>
<p>Chủ quán khai tên quán, địa chỉ từng cơ sở, người phụ trách tuyển dụng và số điện thoại. ${o.BRAND} có thể gọi điện hoặc yêu cầu giấy tờ để xác minh trước khi kích hoạt tin.</p></div>`;
}

function privacy(o) {
  return `<div class="doc"><h1>Chính sách bảo mật và xử lý dữ liệu cá nhân</h1><p>Phiên bản: ${VERSION}</p>
<p>Chính sách này giải thích cách ${o.OWNER} ("chúng tôi"), đơn vị vận hành ${o.BRAND}, xử lý dữ liệu cá nhân theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP.</p>
<h2>1. Bên kiểm soát và xử lý dữ liệu</h2>
<p>${o.OWNER}${o.TAX_ID ? `, mã số thuế ${o.TAX_ID}` : ''}, địa chỉ ${o.ADDRESS}. Liên hệ về dữ liệu cá nhân: ${o.EMAIL}, ${o.PHONE}.</p>
<h2>2. Dữ liệu chúng tôi thu thập</h2>
<ul><li><strong>Ứng viên:</strong> tên hiển thị và mã người dùng Zalo; vị trí muốn làm, hình thức, khu vực, phường; vị trí nhà nếu bạn chủ động gửi (chỉ lưu gần đúng, sai số khoảng 1 km); ca làm, lương mong muốn, kinh nghiệm, giới tính, năm sinh, ngày có thể đi làm; số điện thoại; câu trả lời phỏng vấn và kết quả chấm sơ bộ; điểm uy tín; lịch sử được giới thiệu việc.</li>
<li><strong>Chủ quán:</strong> tên hiển thị và mã người dùng Zalo; tên quán, loại hình, địa chỉ các cơ sở; tên và số điện thoại người phụ trách; nội dung tin tuyển dụng; lịch sử thanh toán; điểm uy tín.</li>
<li>Chúng tôi không yêu cầu số CCCD, ảnh chân dung hay dữ liệu sức khoẻ.</li></ul>
<h2>3. Mục đích xử lý</h2>
<ul><li>Ghép Ứng viên với tin tuyển dụng phù hợp (vị trí, khu vực, khoảng cách, ca, lương, kinh nghiệm).</li>
<li>Gửi lời mời, thông báo kết quả qua Zalo OA hoặc tin ZNS đến số điện thoại đã khai.</li>
<li>Phỏng vấn sơ bộ và tóm tắt bằng AI để Chủ quán tham khảo.</li>
<li>Xử lý thanh toán, hoàn tiền, xuất hoá đơn, chăm sóc khách hàng, giải quyết khiếu nại.</li>
<li>Bảo đảm an toàn: điểm uy tín, chống lừa đảo, xử lý báo cáo vi phạm.</li></ul>
<p>Chúng tôi không dùng dữ liệu để quảng cáo cho bên thứ ba và không mua bán dữ liệu cá nhân.</p>
<h2>4. Cơ sở xử lý</h2>
<p>Sự đồng ý của bạn, thể hiện bằng việc bấm "Tôi đồng ý" trên Zalo trước khi khai thông tin (không có lựa chọn mặc định), và việc thực hiện hợp đồng dịch vụ với Chủ quán.</p>
<h2>5. Chia sẻ dữ liệu</h2>
<ul><li><strong>Với Chủ quán:</strong> chỉ bản tóm tắt ẩn danh (chữ cái đầu của tên, khu vực, kinh nghiệm, kết quả phỏng vấn). Tên đầy đủ và số điện thoại chỉ được mở khi Ứng viên đã đồng ý ứng tuyển và Chủ quán trả phí mở liên lạc.</li>
<li><strong>Với đơn vị cung cấp hạ tầng</strong> (xử lý dữ liệu thay chúng tôi): Zalo/VNG (gửi tin nhắn, ZNS), ZaloPay (thanh toán), Supabase (cơ sở dữ liệu), Railway (máy chủ), Anthropic (AI chấm phỏng vấn, chỉ nhận câu hỏi và câu trả lời, không nhận tên hay số điện thoại), Goong (tra toạ độ địa chỉ quán).</li>
<li><strong>Với cơ quan nhà nước</strong> có thẩm quyền khi pháp luật yêu cầu.</li></ul>
<h2>6. Chuyển dữ liệu ra nước ngoài</h2>
<p>Máy chủ và cơ sở dữ liệu của chúng tôi được thuê từ nhà cung cấp có trung tâm dữ liệu ở nước ngoài (Supabase, Railway, Anthropic). Dữ liệu được mã hoá khi truyền, chỉ người được giao nhiệm vụ mới truy cập được. Khi bấm đồng ý, bạn đồng ý với việc chuyển dữ liệu này để vận hành dịch vụ.</p>
<h2>7. Thời gian lưu trữ</h2>
<ul><li>Hồ sơ Ứng viên và Chủ quán: đến khi bạn yêu cầu xoá, hoặc tối đa 12 tháng kể từ lần tương tác cuối, sau đó được xoá hoặc ẩn danh.</li>
<li>Câu trả lời phỏng vấn: xoá cùng hồ sơ.</li>
<li>Chứng từ thanh toán, hoá đơn: lưu theo thời hạn của pháp luật kế toán, thuế (không chứa dữ liệu hồ sơ Ứng viên).</li></ul>
<h2>8. Quyền của bạn</h2>
<p>Bạn có quyền được biết, xem, sửa, rút lại sự đồng ý, yêu cầu xoá, hạn chế xử lý dữ liệu và khiếu nại. Cách thực hiện:</p>
<ul><li>Gõ <strong>"sửa hồ sơ"</strong> trên Zalo OA để sửa thông tin.</li>
<li>Gõ <strong>"xoá dữ liệu"</strong> để xoá hồ sơ và dừng mọi thông báo.</li>
<li>Gửi email ${o.EMAIL} cho các yêu cầu khác. Chúng tôi xử lý trong tối đa 30 ngày.</li></ul>
<p>Rút lại sự đồng ý không ảnh hưởng đến việc xử lý đã thực hiện trước đó.</p>
<h2>9. Bảo mật và sự cố</h2>
<p>Chúng tôi áp dụng kiểm soát truy cập theo vai trò, mã hoá đường truyền, khoá bí mật lưu riêng trong môi trường máy chủ, và chỉ thu dữ liệu cần thiết. Khi xảy ra sự cố lộ lọt dữ liệu, chúng tôi thông báo cho cơ quan chuyên trách bảo vệ dữ liệu cá nhân (Bộ Công an) trong 72 giờ kể từ khi phát hiện và thông báo cho người bị ảnh hưởng.</p>
<h2>10. Trẻ em</h2>
<p>Dịch vụ không dành cho người dưới 15 tuổi. Nếu phát hiện đã thu dữ liệu của người dưới 15 tuổi, chúng tôi xoá ngay.</p></div>`;
}

function refund(o) {
  return `<div class="doc"><h1>Chính sách hoàn tiền</h1><p>Phiên bản: ${VERSION}</p>
<h2>1. Trường hợp được hoàn 100% phí</h2>
<ul><li>Đã bị trừ tiền nhưng tin đăng không được kích hoạt, hoặc thông tin ứng viên không được mở.</li>
<li>Thanh toán trùng cho cùng một dịch vụ.</li>
<li>Số điện thoại của ứng viên đã mở bị sai, hoặc không liên lạc được sau ít nhất 3 lần gọi trong 48 giờ (Chủ quán báo trong 48 giờ kể từ khi mở).</li>
<li>${o.BRAND} tự gỡ tin vì lỗi của hệ thống, không phải do tin vi phạm.</li></ul>
<h2>2. Trường hợp không hoàn phí</h2>
<ul><li>Tin đã kích hoạt và đã gửi tới ứng viên, kể cả khi quán không tuyển được người.</li>
<li>Thông tin ứng viên đã mở đầy đủ và liên lạc được, kể cả khi ứng viên không nhận việc hoặc không đến phỏng vấn (trường hợp này ứng viên bị trừ điểm uy tín).</li>
<li>Tin bị gỡ vì vi phạm <a href="/quy-che-dang-tin">Quy chế đăng tin</a> hoặc Điều khoản sử dụng.</li></ul>
<h2>3. Cách yêu cầu</h2>
<p>Nhắn Zalo OA, gửi email ${o.EMAIL} hoặc gọi ${o.PHONE}, kèm mã giao dịch, trong vòng 7 ngày kể từ ngày thanh toán (riêng trường hợp số điện thoại sai: trong 48 giờ kể từ khi mở). Chúng tôi phản hồi trong 3 ngày làm việc và hoàn tiền về phương thức thanh toán ban đầu trong 7 đến 14 ngày làm việc sau khi duyệt.</p></div>`;
}

module.exports = { VERSION, terms, postingRules, privacy, refund };
