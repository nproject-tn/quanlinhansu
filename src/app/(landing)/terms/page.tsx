import Link from "next/link";
import { Shield, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Điều khoản Dịch vụ | ApexFlow ERP",
  description: "Điều khoản sử dụng và quy định dịch vụ cho nền tảng quản trị chuỗi bán lẻ và kết nối sàn TMĐT ApexFlow.",
};

export default function TermsPage() {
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
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">Điều khoản Dịch vụ (Terms of Service)</h1>
              <p className="text-xs text-slate-500 mt-1">Cập nhật lần cuối: Tháng 09/2026 | Phiên bản 2.0</p>
            </div>
          </div>

          <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">1. Giới thiệu và Phạm vi Áp dụng</h2>
              <p>
                Chào mừng bạn đến với <strong>ApexFlow</strong> (sau đây gọi tắt là "Hệ thống", "Nền tảng", hoặc "Chúng tôi"). 
                ApexFlow là nền tảng SaaS Multi-tenant (Third-party Partner Platform) cung cấp giải pháp vận hành nhân sự, 
                quản lý lịch làm việc, quản lý kho hàng hóa và kết nối đa kênh thương mại điện tử (Shopee, TikTok Shop, Lazada).
              </p>
              <p className="mt-2">
                Bằng việc đăng ký tài khoản, truy cập hoặc sử dụng bất kỳ dịch vụ nào của ApexFlow, bạn (với tư cách là Người dùng, 
                Chủ doanh nghiệp, hoặc Người bán hàng - Merchant) đồng ý tuân thủ toàn bộ các điều khoản và điều kiện được nêu tại đây.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">2. Định vị Nền tảng Đối tác Độc lập (Third-party Partner Platform)</h2>
              <p>
                ApexFlow hoạt động với vai trò là nền tảng phần mềm độc lập bên thứ ba (Third-party ISV). Khi bạn sử dụng chức năng liên kết 
                gian hàng với các sàn thương mại điện tử (Shopee Open Platform, TikTok Shop Partner, Lazada Open Platform):
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-600">
                <li>Bạn chủ động cấp quyền truy cập (OAuth 2.0 Authorization) cho ApexFlow để đồng bộ đơn hàng, tồn kho và trạng thái vận chuyển.</li>
                <li>ApexFlow chỉ sử dụng các quyền được sàn cấp phép nhằm phục vụ trực tiếp nghiệp vụ quản trị bán hàng của bạn.</li>
                <li>Bạn có quyền thu hồi ủy quyền này bất cứ lúc nào thông qua trang quản trị của sàn hoặc trong phần cài đặt của ApexFlow.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">3. Trách nhiệm Bảo mật Tài khoản và Dữ liệu</h2>
              <p>
                Người dùng có trách nhiệm bảo mật thông tin đăng nhập, mã xác thực và mọi hoạt động diễn ra dưới tài khoản của mình. 
                Bạn cam kết không chia sẻ API Key, Access Token hoặc thông tin ủy quyền cho các bên thứ ba không được ủy quyền hợp pháp.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">4. Tuân thủ Chính sách Bảo vệ Dữ liệu Khách hàng (PII)</h2>
              <p>
                Tuân thủ các tiêu chuẩn bảo mật dữ liệu của Shopee Open Platform và TikTok Shop Partner:
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-600">
                <li><strong>Mục đích sử dụng:</strong> Thông tin người mua hàng (tên, số điện thoại, địa chỉ nhận hàng) được đồng bộ từ sàn CHỈ được dùng để in phiếu giao hàng, xử lý đóng gói và theo dõi vận chuyển nội bộ.</li>
                <li><strong>Nghiêm cấm lạm dụng:</strong> Nghiêm cấm mọi hành vi xuất khẩu, rao bán hoặc sử dụng thông tin khách hàng từ sàn cho mục đích tiếp thị ngoài luồng trái phép.</li>
                <li><strong>Hủy dữ liệu:</strong> Dữ liệu đơn hàng có thể được người bán yêu cầu xóa bỏ hoặc tự động làm sạch theo chính sách lưu trữ của sàn.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">5. Quyền Sở hữu Trí tuệ & Miễn trừ Trách nhiệm</h2>
              <p>
                Toàn bộ giao diện, mã nguồn, thuật toán xếp ca AI, hệ thống sinh mã SKU và cơ sở dữ liệu thuộc quyền sở hữu của ApexFlow. 
                ApexFlow cam kết nỗ lực tối đa để duy trì tính liên tục của dịch vụ, tuy nhiên chúng tôi không chịu trách nhiệm đối với các gián đoạn 
                bắt nguồn từ phía máy chủ của sàn TMĐT (Shopee/TikTok bảo trì API, thay đổi chính sách token).
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900 mb-2">6. Liên hệ Hỗ trợ</h2>
              <p>
                Mọi thắc mắc hoặc yêu cầu hỗ trợ về Điều khoản Dịch vụ và Ủy quyền Đối tác, vui lòng liên hệ đội ngũ ApexFlow qua email:{" "}
                <a href="mailto:support@apexflow.id.vn" className="text-blue-600 hover:underline font-medium">support@apexflow.id.vn</a>.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
