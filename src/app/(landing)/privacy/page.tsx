import Link from "next/link";
import { Lock, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Chính sách Bảo mật Quyền riêng tư | ApexFlow ERP",
  description: "Chính sách bảo mật thông tin, bảo vệ dữ liệu PII và tiêu chuẩn bảo vệ người tiêu dùng của ApexFlow.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-slate-200">
      {/* Navigation */}
      <nav className="border-b border-slate-200/80 bg-white/90 sticky top-0 z-50 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-6 py-4 flex items-center justify-between">
          <Link href="/home-apexflow" className="flex items-center gap-2">
            <img src="/logo-shape.svg" alt="ApexFlow" className="h-7 w-7 object-contain grayscale" />
            <span className="text-xl font-bold text-slate-900 tracking-tight">ApexFlow</span>
          </Link>
          <Link
            href="/home-apexflow"
            className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Trang chủ</span>
          </Link>
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-6 py-12 md:py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 md:p-12 shadow-sm">
          <div className="flex items-center gap-3 pb-6 border-b border-slate-100">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-900">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">Chính sách Quyền riêng tư & Bảo mật Dữ liệu</h1>
              <p className="text-xs text-slate-500 mt-1">Tuân thủ tiêu chuẩn Shopee Open Platform & TikTok Shop Partner Data Protection</p>
            </div>
          </div>

          <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">1. Cam kết Bảo vệ Quyền riêng tư</h2>
              <p>
                ApexFlow cam kết tôn trọng và bảo vệ tuyệt đối quyền riêng tư cũng như dữ liệu cá nhân của Người bán hàng (Sellers) 
                và Khách hàng cuối (Buyers). Bản chính sách này giải thích cách chúng tôi thu thập, xử lý, lưu trữ và bảo vệ dữ liệu khi bạn kết nối 
                gian hàng thương mại điện tử với nền tảng của chúng tôi.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">2. Dữ liệu Thu thập qua API Sàn TMĐT</h2>
              <p>Khi bạn ủy quyền kết nối Shop từ Shopee Open Platform, TikTok Shop Partner hoặc Lazada, chúng tôi chỉ thu thập các thông tin tối thiểu cần thiết:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-600">
                <li><strong>Thông tin Gian hàng:</strong> Mã định danh Shop (Shop ID), Tên Shop, Mã ủy quyền Access Token / Refresh Token (được mã hóa).</li>
                <li><strong>Dữ liệu Đơn hàng:</strong> Mã đơn hàng sàn (Order ID), Mã vận đơn (Tracking Code), Danh sách mặt hàng (Mã SKU, Tên phân loại, Số lượng, Đơn giá), Trạng thái đơn.</li>
                <li><strong>Thông tin Khách hàng (PII):</strong> Tên người nhận, Số điện thoại và Địa chỉ giao hàng được đồng bộ nhằm phục vụ việc in phiếu xuất kho và bàn giao đơn vị vận chuyển.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">3. Biện pháp Bảo vệ Thông tin Cá nhân Khách hàng (PII Protection)</h2>
              <p>ApexFlow tuân thủ nghiêm ngặt các quy định bảo vệ dữ liệu người tiêu dùng:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-600">
                <li><strong>Mã hóa đường truyền & lưu trữ:</strong> Toàn bộ dữ liệu được truyền tải qua giao thức bảo mật cao cấp SSL/TLS 1.3 và được lưu trữ trên hệ thống máy chủ cơ sở dữ liệu có tường lửa nhiều lớp.</li>
                <li><strong>Phân quyền truy cập nội bộ (Role-based Access Control):</strong> Chỉ nhân sự được phân quyền quản lý đơn hàng của doanh nghiệp mới có thể xem chi tiết thông tin giao hàng.</li>
                <li><strong>Che giấu dữ liệu (Data Masking):</strong> Số điện thoại khách hàng trên các báo cáo phân tích tổng quan được tự động ẩn bớt các chữ số ở giữa nhằm ngăn ngừa rò rỉ dữ liệu.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">4. Lưu trữ và Xóa Dữ liệu (Data Deletion & Retention)</h2>
              <p>
                Chúng tôi không lưu giữ thông tin cá nhân khách hàng lâu hơn mức cần thiết cho mục đích vận hành:
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-600">
                <li>Khi đơn hàng đã hoàn tất giao hàng và đối soát tài chính, thông tin địa chỉ chi tiết sẽ được thu gọn.</li>
                <li>Khi Người bán ngắt kết nối Shop khỏi ApexFlow, toàn bộ Access Token và Refresh Token liên kết với sàn sẽ bị <strong>hủy bỏ ngay lập tức</strong>.</li>
                <li>Người bán hoặc Người mua có quyền gửi yêu cầu xóa vĩnh viễn dữ liệu (Data Deletion Request) bằng cách liên hệ với Quản trị viên hệ thống.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">5. Không Chia sẻ với Bên Thứ ba</h2>
              <p>
                ApexFlow <strong>tuyệt đối không bán, cho thuê, thương mại hóa hoặc chia sẻ</strong> bất kỳ dữ liệu khách hàng hoặc thông tin doanh thu của người bán cho bất kỳ bên thứ ba nào, trừ trường hợp có yêu cầu bắt buộc bằng văn bản từ cơ quan pháp luật có thẩm quyền.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">6. Thông tin Liên hệ Bộ phận Bảo vệ Dữ liệu</h2>
              <p>
                Nếu bạn có bất kỳ câu hỏi nào về chính sách quyền riêng tư hoặc muốn thực hiện quyền xóa dữ liệu cá nhân, vui lòng liên hệ:
              </p>
              <div className="mt-2 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                <p><strong>Bộ phận Bảo mật Dữ liệu ApexFlow (Data Protection Officer)</strong></p>
                <p>Email: <a href="mailto:privacy@apexflow.id.vn" className="text-blue-600 hover:underline">privacy@apexflow.id.vn</a></p>
                <p>Website: <a href="https://apexflow.id.vn" className="text-blue-600 hover:underline">https://apexflow.id.vn</a></p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
