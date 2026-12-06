# 📘 APEXFLOW - MASTER SYSTEM SPECIFICATION & BLUEPRINT
> **TÀI LIỆU ĐẶC TẢ TOÀN DIỆN HỆ THỐNG APEXFLOW (SINGLE SOURCE OF TRUTH)**
> *Phiên bản cập nhật mới nhất: 2026*  
> *Lưu ý sống còn: File này chứa 100% logic, kiến trúc, thiết kế, cơ sở dữ liệu và quy tắc nghiệp vụ của toàn bộ dự án. Khi đọc file này, lập trình viên hoặc AI Agent có thể tái tạo lại 100% hệ thống mà không thiếu sót bất kỳ tính năng nào.*

---

## 📑 MỤC LỤC
1. [Triết lý Thiết kế & Ngôn ngữ UI/UX (Design System)](#1-triết-lý-thiết-kế--ngôn-ngữ-uiux-design-system)
2. [Kiến trúc Hạ tầng & Cơ sở Dữ liệu (Infrastructure & Multi-Tenant DB)](#2-kiến-trúc-hạ-tầng--cơ-sở-dữ-liệu-infrastructure--multi-tenant-db)
3. [Cơ sở Dữ liệu Chi tiết: 29 Models Prisma](#3-cơ-sở-dữ-liệu-chi-tiết-29-models-prisma)
4. [Phân hệ 1: Xác thực, Phân quyền & Không gian làm việc (Auth & Workspaces)](#4-phân-hệ-1-xác-thực-phân-quyền--không-gian-làm-việc)
5. [Phân hệ 2: Cửa hàng & Định biên Nhân sự (Stores & Staffing)](#5-phân-hệ-2-cửa-hàng--định-biên-nhân-sự)
6. [Phân hệ 3: Hồ sơ Nhân viên & Theo dõi Giờ làm (Employees & Hours)](#6-phân-hệ-3-hồ-sơ-nhân-viên--theo-dõi-giờ-làm)
7. [Phân hệ 4: Cấu hình Ca & Quy tắc Định biên (Shift Templates & Rules)](#7-phân-hệ-4-cấu-hình-ca--quy-tắc-định-biên)
8. [Phân hệ 5: Lịch Xếp Ca Thông minh & Vận hành Ca (Smart Scheduling Engine)](#8-phân-hệ-5-lịch-xếp-ca-thông-minh--vận-hành-ca)
9. [Phân hệ 6: Hàng hóa, Tồn kho, Định giá Bán & Đơn đặt NSX (Goods, Inventory, Pricing Engine & Factory Orders)](#9-phân-hệ-6-hàng-hóa-tồn-kho--đơn-đặt-nsx)
10. [Phân hệ 7: Cài đặt Doanh nghiệp & Thành viên (Settings & Members)](#10-phân-hệ-7-cài-đặt-doanh-nghiệp--thành-viên)
11. [Phân hệ 8: Đơn hàng & Bán hàng Đa kênh (Multi-Channel Orders, POS & E-commerce Revenue)](#78-phân-hệ-8-đơn-hàng--bán-hàng-đa-kênh-multi-channel-orders-pos--e-commerce-revenue)
12. [Phân hệ 9: Thông báo Cá nhân & Lịch sử Thao tác (Notification Center & Audit Trail)](#79-phân-hệ-thông-báo-cá-nhân--lịch-sử-thao-tác-notification-center--audit-trail)
13. [Phân hệ 10: Quản lý Tài chính, Chi phí & Kê khai Thuế Đa kênh (Corporate Finance, Cost Structure & Tax Compliance)](#710-phân-hệ-10-quản-lý-tài-chính-chi-phí--kê-khai-thuế-đa-kênh-corporate-finance-cost-structure--tax-compliance)
14. [Quy tắc Duy trì & Cập nhật Bản thiết kế này (Maintenance Rules)](#11-quy-tắc-duy-trì--cập-nhật-bản-thiết-kế-này)

---

## 1. TRIẾT LÝ THIẾT KẾ & NGÔN NGỮ UI/UX (DESIGN SYSTEM)

### 1.1. Bảng màu Chủ đạo & Hệ thống Theme Đa chế độ (3 Chế độ: Sáng / Tối / Tự động)
* **Hệ thống Giao diện Toàn diện (Theme System)**:
  * **3 Chế độ lựa chọn**:
    1. **☀️ Sáng (Light Mode)**: Nền trắng - xám thanh lịch (`#F6F7F9` / `#FFFFFF`), tương phản sắc sảo với các ô ca làm việc phân cấp rõ nét (ô ca `#EDF2F7`, ô nhân viên trắng tinh `#FFFFFF` viền `#CBD5E1`).
    2. **🌙 Tối (Dark Mode)**: Tông **Xám Graphite & Charcoal Trung Tính chuẩn Antigravity Theme** (`#1E1E1E` / `#252526` / `#2D2D30` / `#333333` / `#3C3C3C` / `#E0E0E0` / `#9D9D9D`), triệt tiêu 100% ánh xanh lam lạnh và không bị quá tối/đen tuyền, đem lại độ tương phản hoàn hảo, thị giác êm dịu và cảm giác chuyên nghiệp cao cấp.
    3. **💻 Tự động (System/Auto)**: Tự động phát hiện và đồng bộ theo cài đặt hệ điều hành (OS) của người dùng (`prefers-color-scheme: dark`).
  * **Bộ lưu trữ, Khởi tạo & Hiệu ứng mượt mà (Storage, Anti-flicker & Smooth Transitions)**:
    * Lưu lựa chọn trong `localStorage` (key: `apexflow-theme`).
    * Inline script chống chớp nháy (Zero-FOUT) tiêm trực tiếp vào `<head>` của `RootLayout` giúp hiển thị theme chuẩn xác ngay lập tức trước khi React DOM render.
    * Cơ chế chuyển theme đồng bộ mượt mà (Smooth 220ms GPU View Transitions) trên toàn bộ các bề mặt card, layout, viền và đổ bóng mà không bị khựng giật.
    * Tích hợp nút chuyển đổi giao diện đơn icon thông minh (Single-icon Theme Trigger with Floating Popover Picker: Light / Dark / System) đặt cạnh nút chuyển đổi doanh nghiệp ở chân thanh Sidebar và bộ Segmented Control trong trang Cài đặt (`/app/[companyId]/cai-dat`).
* **Bảng màu Chi tiết**:
  * **Light Theme**:
    * Nền canvas: `bg-[#F6F7F9]` / `bg-slate-50`.
    * Thẻ card / Container: `bg-white` hoặc `bg-white/80 backdrop-blur-md`.
    * Thẻ ca làm việc (Outer Shift Card): `bg-[#EDF2F7] border-slate-300/80`.
    * Ô nhân viên gán ca (Inner Employee Slot): `bg-white border-slate-300/90 shadow-xs text-slate-900 font-bold`.
    * Chữ chính: `text-slate-900`. Chữ phụ: `text-slate-500` / `text-slate-600`.
    * Viền mỏng: `border-slate-200` / `border-slate-300`.
  * **Dark Theme (Antigravity Neutral Graphite Style)**:
    * Nền canvas: `bg-[#1E1E1E]` (Warm Neutral Graphite Dark Canvas).
    * Thẻ card / Panels / Sidebar / Modal dialogs: `bg-[#252526]` (Sidebar `bg-[#181818]`) với viền `border-[#333333]`.
    * Sub-cards, Bảng con, Table headers, Slots, Inner controls: `bg-[#252526]` / `bg-[#2D2D30]` với viền `border-[#3C3C3C]`.
    * Ô nhân viên gán ca (Inner Employee Slot): `bg-[#2D2D30] border-[#3C3C3C] hover:bg-[#37373D] text-white font-bold`.
    * Nút bấm chính (Primary Action): Nền trắng tinh `bg-white text-black font-bold hover:bg-neutral-200 shadow-md`.
    * Nút bấm phụ (Secondary / Outline): `bg-[#252526] border-[#3C3C3C] text-[#E0E0E0] hover:bg-[#2D2D30]`.
    * Chữ tiêu đề / Tiêu đề card: `text-white font-bold` (`#FFFFFF`).
    * Chữ nhãn / Table headers: `text-[#E0E0E0]` / `text-[#CCCCCC]`.
    * Chữ phụ / Muted text: `text-[#9D9D9D]` (`#A0A0A0`).
    * Mã SKU / Code / Barcode: `text-indigo-300 font-mono font-bold`.
    * Giá bán: `text-emerald-400 font-mono font-bold`.
    * Giá nhập: `text-neutral-300 font-mono`.
    * Hiệu ứng kính mờ (Liquid Glass Dark): `rgba(37, 37, 38, 0.95)` + `backdrop-blur-xl` + viền `rgba(255, 255, 255, 0.08)`.
* **Điểm nhấn chức năng (Semantic Accents)**:
  * **Indigo (`indigo-600` / dark: `indigo-400` / `dark:text-indigo-300`)**: Điểm nhấn thương hiệu, mã SKU/PO, trạng thái đang xử lý, icon module.
  * **Emerald (`emerald-600` / dark: `emerald-400`)**: Thành công, QC Pass, Đã nhập kho, Đã duyệt ca.
  * **Amber (`amber-600` / dark: `amber-400`)**: Cảnh báo, Đang sản xuất, Chờ duyệt.
  * **Rose (`rose-600` / dark: `rose-400`)**: Nguy hiểm, Quá hạn (Overdue), Lỗi QC (Defect), Trả hàng NSX, Xóa.

### 1.2. Typography & Định dạng
* Font chữ giao diện: **Inter** / Sans-serif chuẩn hệ điều hành.
* Font chữ số liệu, mã code: **Monospace** (`font-mono`) cho SKU, Barcode, Mã Lô, Giờ làm việc, Tiền tệ.
* Tiền tệ & Số lượng:
  * Hiển thị tĩnh: Luôn format phân cách hàng nghìn bằng dấu chấm (ví dụ: `350.000 ₫`, `1.000 cái`).
  * **Nhập liệu trực tiếp (Live Thousand-Separator Input Formatting)**: Tất cả các ô nhập liệu số tiền (VNĐ) và số lượng trên toàn hệ thống (Chi phí cố định, Giá nhập/Giá bán sản phẩm, Đơn đặt NSX, QC kiểm hàng, In tem mã vạch, POS bán hàng, Phí hạ tầng/PiShip...) đều sử dụng `type="text" inputMode="numeric"` kết hợp bộ hàm `formatThousandDots` / `parseThousandDots` / `parseThousandNumber` (`src/lib/utils.ts`). Khi người dùng gõ chữ số đến hàng nghìn (ví dụ gõ `8000` hoặc `8000000`), hệ thống tự động ngắt dấu chấm ngay lập tức (`8.000`, `8.000.000`, `1.000`) giúp dễ nhìn và chống nhầm lẫn số `0`.

### 1.3. Thành phần Giao diện Chuẩn (Core UI Components)
* **Pill Badges**: Bo tròn góc (`rounded-full`), viền mỏng (`border`), chữ nhỏ gọn (`text-[11px] font-semibold`).
* **Modal Dialogs**: Lớp phủ làm mờ nền (`bg-slate-950/60 backdrop-blur-sm`), khung bo tròn `rounded-2xl`, bóng đổ sâu `shadow-2xl`.
* **Toast Thông báo**: Sử dụng `useNotifications` (hỗ trợ `tone: "success" | "error" | "info"`).
* **Hộp thoại Xác nhận**: Sử dụng `useConfirmDialog` (hỗ trợ `title`, `description`, `confirmLabel`, `tone: "destructive"`).
* **Dữ liệu Thời gian thực**: Tích hợp **SWR** (`useSWR`) tự động fetch, cache và mutate tức thì khi thao tác dữ liệu.
* **DatePicker (Bộ chọn Ngày - Tháng - Năm chuẩn)**:
  * Nút tiêu đề gộp Tháng và Năm thành một cụm duy nhất (`Tháng MM, yyyy` kèm icon `ChevronDown`).
  * Khi click vào cụm Tháng - Năm sẽ chuyển mượt mà sang bảng lưới chọn 12 tháng của năm hiện tại; khi click tiếp vào Năm sẽ bung bảng chọn Năm.
  * Khi ở chế độ chọn Tháng / Năm, nút `<` bên trái đóng vai trò là nút **Quay lại (Back)** về màn hình chọn ngày, đồng thời ẩn nút `>` bên phải để giao diện trực quan và cân đối.
* **MonthPicker (Bộ chọn Tháng - Năm chuẩn trên toàn hệ thống)**:
  * Ở màn hình chọn Tháng (cấp 1): Tiêu đề Năm ở giữa (`viewYear ⌄`) là nút bấm tương tác, click vào sẽ bung bảng lưới chọn Năm (cấp 2).
  * Ở màn hình chọn Năm (cấp 2): Nút mũi tên `<` bên trái trở thành nút **Quay lại (Back)** về bảng chọn tháng, đồng thời ẩn nút `>` bên phải để giao diện tinh gọn. Khi người dùng click chọn một năm mới, hệ thống tự động gán năm đó và trở về bảng chọn tháng.
* **DayNoteColorPicker (Bảng chỉnh màu ghi chú)**:
  * Thiết kế theo phong cách Apple HIG hiện đại, hỗ trợ chuẩn xác cả hai chế độ Light Mode (nền trắng `bg-white`, tab `bg-slate-100`, viền `slate-200`, chữ `slate-900`) và Dark Mode (`bg-[#1E1E1E]`, tab `bg-[#2C2C2E]`, viền `#3A3A3C`).
  * Các ô chọn màu tròn (No-color, Saved colors, Thêm màu) được thiết kế kích thước tối ưu `26px` với khoảng đệm thở (`py-2 px-1.5 min-h-[44px]`), đảm bảo vòng ring viền nổi bật (`ring-2 ring-offset-2`) khi chọn màu hiển thị trọn vẹn 100%, không bị cắt lẹm viền.

### 1.4. Bố cục Toàn màn hình & Tối ưu Màn hình lớn (Fluid Full-Width Responsive Canvas)
* **Khung chứa Động (Fluid Main Content Container)**:
  * Loại bỏ hoàn toàn giới hạn chiều rộng cứng (`max-w-7xl` / `max-w-6xl`) ở khung `main` của `DashboardLayout`.
  * Nội dung các phân hệ (Lịch xếp ca, Hàng hoá, Đơn hàng, Nhân sự, Cửa hàng, Cài đặt) luôn trải rộng tối đa (`w-full`) theo độ phân giải màn hình của người dùng (Full HD 1080p, 2K 1440p, 4K Ultrawide).
  * Padding viền cân đối (`p-4 md:p-6`) tạo khoảng thở thẩm mỹ, không để thừa khoảng trống lãng phí ở hai bên bảng dữ liệu.

---

## 2. KIẾN TRÚC HẠ TẦNG & CƠ SỞ DỮ LIỆU (INFRASTRUCTURE & MULTI-TENANT DB)

### 2.1. Máy chủ Triển khai (Oracle Cloud Infrastructure)
* **IP Server**: `140.245.105.160` (Ubuntu VM).
* **Tên miền & SSL**: `https://apexflow.id.vn` qua Nginx Reverse Proxy (Let's Encrypt SSL).
* **Khởi chạy ứng dụng**: Docker Compose / PM2 Node.js container (`nextjs_app`).

### 2.2. Hai Cơ sở Dữ liệu PostgreSQL Tách biệt
1. **Production DB (Cổng 5432)**:
   * DB Name: `quanlinhansu`
   * Mật khẩu: `IdpyutdZI3y1qDHJaTn-gsoaG3l8MAUi`
   * URL: `postgresql://postgres:IdpyutdZI3y1qDHJaTn-gsoaG3l8MAUi@140.245.105.160:5432/quanlinhansu?schema=public`
   * **QUY TẮC SỐNG CÒN**: Dành riêng cho người dùng thực tế trên web. TUYỆT ĐỐI KHÔNG dùng cho dev test local.
2. **Development DB (Cổng 5433)**:
   * DB Name: `quanlinhansu_dev`
   * Mật khẩu: `jTgC48v11MCVqB_KH28MthKhQ2ZCUH_b`
   * URL: `postgresql://postgres:jTgC48v11MCVqB_KH28MthKhQ2ZCUH_b@140.245.105.160:5433/quanlinhansu_dev?schema=public`
   * File `.env` local LUÔN LUÔN trỏ về cổng `5433`.

### 2.3. Quy tắc Multi-Tenant Tuyệt đối (Cô lập dữ liệu Doanh nghiệp)
* Mọi model nghiệp vụ BẮT BUỘC có trường `companyId String`.
* Quan hệ khóa ngoại: `company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)`.
* Index bắt buộc: `@@index([companyId])`.
* Mọi API query / mutation / delete BẮT BUỘC phải lọc và kiểm tra theo `companyId` của phiên đăng nhập.

---

## 3. CƠ SỞ DỮ LIỆU CHI TIẾT: 29 MODELS PRISMA

1. **Company**: Doanh nghiệp/Tổ chức (id, name, slug, logo, plan, maxStores, maxEmployees, maxUsers, status).
2. **User**: Tài khoản người dùng (id, name, email, password, image, role, isSuperAdmin).
3. **CompanyMember**: Quan hệ User - Company (id, companyId, userId, roleId, isOwner, status).
4. **CompanyRole**: Vai trò tùy biến trong công ty (id, companyId, name, description, isSystem, permissions JSON).
5. **CompanyInvitation**: Lời mời tham gia doanh nghiệp (id, companyId, email, roleId, token, expires, status).
6. **Subscription**: Gói cước dịch vụ (id, companyId, plan, status, startDate, endDate, price).
7. **Account**: NextAuth OAuth provider accounts.
8. **Session**: NextAuth session tokens.
9. **VerificationToken**: NextAuth token xác thực email.
10. **Store**: Chi nhánh / Cửa hàng (id, companyId, name, code, address, phone, managerName, status, openingHours JSON, displayOrder).
11. **Employee**: Hồ sơ nhân sự (id, companyId, code, name, email, phone, avatar, position, contractType, baseSalary, hourlyRate, targetHours, status, joinedDate).
12. **EmployeeStore**: Quan hệ Nhân viên - Cửa hàng được phép làm việc & Định mức giờ theo cửa hàng (id, employeeId, storeId, maxHoursPerMonth).
13. **ShiftTemplate**: Ca làm việc mẫu (id, companyId, name, code, startTime, endTime, breakMinutes, durationHours, payMultiplier, color, isNightShift).
14. **StaffingRule**: Quy tắc định biên nhân sự theo doanh thu / theo giờ (id, companyId, storeId, dayOfWeek, shiftTemplateId, minStaff, targetRevenue).
15. **StaffingOverride**: Ngoại lệ định biên ngày lễ/sự kiện (id, companyId, storeId, date, shiftTemplateId, requiredStaff, note).
16. **ShiftAssignment**: Phân công ca làm việc thực tế (id, companyId, storeId, employeeId, shiftTemplateId, date, startTime, endTime, status, actualCheckIn, actualCheckOut, note).
17. **ShiftOvertime**: Bản ghi tăng ca (id, companyId, assignmentId, employeeId, date, overtimeHours, payMultiplier, reason, status).
18. **ShiftFault**: Vi phạm ca làm việc - trễ, về sớm, vắng (id, companyId, assignmentId, employeeId, date, faultType, minutesLate, penaltyAmount, note).
19. **ScheduleDayNote**: Ghi chú ngày trên lịch (id, companyId, storeId, date, title, content, color, icon).
20. **ScheduleApprovalRequest**: Yêu cầu phê duyệt đổi ca / lịch làm việc (id, companyId, requesterId, approverId, type, status, details JSON, note).
21. **ScheduleConfig**: Cấu hình quy tắc xếp ca tự động (id, companyId, maxHoursPerWeek, minRestBetweenShifts, maxConsecutiveDays, rules JSON).
22. **RevenueRecord**: Dữ liệu doanh thu cửa hàng phục vụ tính định biên (id, companyId, storeId, date, revenue).
23. **AttendanceLog**: Lịch sử chấm công máy/GPS (id, companyId, employeeId, storeId, checkTime, type, method, deviceId).
24. **Manufacturer**: Nhà sản xuất / Xưởng may gia công (id, companyId, name, code, address, phone, taxId, country).
25. **Category**: Chủng loại sản phẩm cấp 1 (id, companyId, name, codeLetter, description).
26. **Subcategory**: Chất liệu / Chủng loại cấp 2 (id, companyId, categoryId, name, codeLetter).
27. **Product**: Dòng sản phẩm & Biến thể SKU (id, companyId, name, sku, barcode, brandName, categoryId, subcategoryId, manufacturerId, colorName, sizeName, classificationAttributes JSON, unit, costPrice, sellingPrice, suggestedPrice, costType, costBreakdown JSON, targetMargin, pricingStrategy, channelPrices JSON, stockQuantity, minStock, imageUrl, description, barcodeNeedsReprint).
28. **FactoryOrder**: Đơn đặt hàng sản xuất / Phiếu đặt xưởng PO (id, companyId, code, batchCode, manufacturerId, manufacturerName, productId, productName, sku, colorName, sizeName, orderQuantity, qcPassedQuantity, qcFailedQuantity, costType, costBreakdown JSON, targetMargin, unitCost, shippingCost, otherCost, totalCost, suggestedPrice, orderDate, expectedDate, receivedDate, qcNotes, failReasonNotes, status, batchLabelsPrinted).
29. **FactoryOrderItem**: Chi tiết mặt hàng trong đơn đặt xưởng & Lô hàng (id, companyId, factoryOrderId, productId, sku, productName, colorName, sizeName, orderQuantity, unitCost, suggestedPrice, qcPassedQuantity, qcFailedQuantity, status, note).
30. **Customer**: Khách hàng & CRM (id, companyId, name, phone, email, address, totalOrders, totalSpent).
31. **Order**: Đơn hàng đa kênh (id, companyId, code, orderDate, channel, storeId, employeeId, customerId, customerName, customerPhone, customerAddress, totalAmount, discountAmount, shippingFee, finalAmount, paymentStatus, paymentMethod, orderStatus, externalOrderId, externalTrackingCode, carrier, returnOrderCode, payoutAmount, taxAmount, platformFee, refundAmount, feeDetails JSON, note).
32. **OrderItem**: Chi tiết mặt hàng trong đơn (id, companyId, orderId, productId, sku, productName, unitPrice, costPrice, quantity, discount, totalPrice).
33. **EcommerceConnection**: Cấu hình liên kết sàn TMĐT (id, companyId, platform, shopId, shopName, accessToken, refreshToken, expiresAt, isActive, autoSyncStock, autoSyncOrders).
34. **ChannelFeeConfig**: Cấu hình phí sàn & thuế doanh thu thực thu theo kênh bán (id, companyId, channel, subType, vatRate, personalTaxRate, transactionFeeRate, fixedFeeRate, affiliateFeeRate, voucherExtraFeeRate, piShipFee, infrastructureFee, hasPiShip, isActive).
35. **FixedCostConfig**: Cấu hình chi phí vận hành cố định doanh nghiệp (id, companyId, rentCost, payrollCost, utilitiesCost, warehouseCost, otherCost, estimatedMonthlySales, notes).

---

### 7.1. Phân hệ 1: Xác thực & Quản lý Không gian làm việc (Auth & Multi-tenant Workspaces)
* **Giao diện Đăng nhập Floating Rounded Showcase Split UI (`/dang-nhap`)**:
  * Thiết kế hiện đại chuẩn phong cách Magnific/AI Canvas:
    * **Cột trái (50% Desktop - Floating Dark Showcase Card)**: Khung canvas nền đen sâu lơ lửng được bo góc tinh tế (`rounded-lg lg:rounded-xl`) với viền đệm cách điệu thanh mảnh (`p-1.5 sm:p-2 lg:p-2`), bóng mờ `shadow-md`, chứa hệ thống 3D Feature Cards và thanh điều hướng tab tương tác.
    * **Cột phải (50% Desktop - Clean Minimalist Auth)**: Hỗ trợ hoàn hảo cả 2 chế độ:
      * **Light Mode**: Nền trắng phẳng tối giản (`bg-white`), logo ApexFlow căn giữa, nút và ô nhập sắc nét.
      * **Dark Mode**: Nền xám than cao cấp (`dark:bg-[#18181B]`), thẻ tài khoản `dark:bg-[#202024]`, chữ trắng nổi bật (`dark:text-white`), viền mảnh tinh tế (`dark:border-neutral-800`), đồng bộ liền mạch 100% với cột trái showcase.
  * **Cơ chế Điều hướng Đăng nhập & Chuyển đổi Tài khoản Linh hoạt (Account Switching & Session Continuity)**:
    * Người dùng từ Landing Page (`/home-apexflow`) khi bấm *Đăng nhập* hoặc truy cập `/dang-nhap` sẽ **luôn luôn được hiển thị trang đăng nhập** mà không bị hệ thống tự động cưỡng chế chuyển hướng thẳng vào Workspaces.
    * **Khung Thẻ Tài khoản Đang Đăng nhập (Active Session Card)**:
      * Nếu người dùng đã có phiên đăng nhập trước đó, trang đăng nhập hiển thị thẻ thông tin tài khoản hiện tại (Avatar, Họ tên, Email, huy hiệu *Đang đăng nhập*).
      * Nút bấm *Tiếp tục với tài khoản này* cho phép truy cập nhanh vào Không gian làm việc.
      * Bên dưới cung cấp đầy đủ các phương thức *Tiếp tục với Google* và *Nhập Email khác* để người dùng có thể linh hoạt đăng nhập lại bằng chính email đó hoặc chuyển sang một tài khoản / email khác tùy ý.
* **3 Phương thức Đăng nhập Không Mật khẩu Chuẩn Hiện Đại (100% Passwordless Architecture)**:
  1. **Google ("Tiếp tục với Google" - Khuyên dùng)**:
     * Nút trắng viền mảnh sang trọng, logo Google chuẩn, tích hợp Google One-Tap for Chrome và popup Account Chooser (`prompt: "select_account"`). Hoàn toàn miễn phí 100%.
     * **Cơ chế Google Name Guard (Bảo vệ tên người dùng)**: Nếu tài khoản đã tồn tại trong Database và người dùng đã từng nhập Họ Tên tùy chỉnh trước đó qua Email OTP, hệ thống **bảo toàn 100% tên người dùng tự nhập**, tuyệt đối không để tên tài khoản Google ghi đè lên!
  2. **Đăng nhập bằng Số điện thoại (SĐT OTP - Tạm thời bảo trì)**: Nút trắng viền mảnh có biểu tượng Smartphone. Khi bấm vào sẽ hiển thị thông báo "Phương thức đăng nhập bằng Số điện thoại đang bảo trì. Vui lòng chọn phương án đăng nhập bằng Google hoặc Email."
  3. **Đăng nhập bằng Email OTP (Tích hợp Resend Email Gateway - 100% Passwordless)**:
     * Ô nhập Email tối giản với kiểm tra định dạng regex theo thời gian thực và nút `Continue` chuyển màu thông minh (Xám khi chưa nhập -> Đen khi hợp lệ).
     * **Giao diện 6 ô nhập mã OTP tách rời (`OtpInput`)**:
       * Mỗi ô nhận 1 chữ số, tự động chuyển con trỏ sang ô tiếp theo khi gõ.
       * Hỗ trợ xóa lùi (Backspace) thông minh về ô trước.
       * Tích hợp `autoComplete="one-time-code"` và `inputMode="numeric"`, cho phép hệ điều hành (iOS, macOS, Android) tự động nhận diện và điền mã OTP từ SMS/Email/Clipboard chỉ với 1 chạm.
       * Tự động xác thực và đăng nhập tức thì ngay khi hoàn tất 6 số mà không cần bấm thêm nút.
     * **Quy trình Onboarding Họ & Tên cho Email đăng nhập lần đầu**:
       * Chỉ hiển thị 1 lần duy nhất đối với tài khoản mới đăng nhập qua Email.
       * Cho phép người dùng nhập Họ và Tên chính thức (lưu qua API `/api/users/update-profile`) trước khi chuyển tiếp vào Không gian làm việc.
       * Từ lần đăng nhập thứ 2 trở đi, hệ thống tự động nhận diện và vào thẳng Không gian làm việc ngay sau khi xác thực OTP.
* **Trang chọn Không gian làm việc (`/workspaces`)**:
  * Thiết kế tối giản theo hệ màu Trắng / Đen / Slate chuẩn mực.
  * **Nút Chuyển đổi Giao diện (ThemeToggle)**: Đặt ngay bên trái dòng *"Xin chào, [Tên người dùng]"* trên thanh Header, cho phép người dùng chuyển nhanh giữa Sáng (Light), Tối (Dark), và Theo hệ thống (System).
  * **Hệ màu Chế độ Tối (Dark Mode) chuẩn xác**: Sử dụng nền than ấm dịu mắt (`#141416`), Header kính mờ (`#18181C`), thẻ doanh nghiệp (`#1E1E22`), tiêu đề chữ trắng sắc nét (`text-white`), thông tin phụ trợ rõ ràng (`text-neutral-400`), khắc phục hoàn toàn hiện tượng nhòe/chìm màu.
  * Hiển thị danh sách tất cả các công ty/chuỗi cửa hàng mà tài khoản đang tham gia.
  * Tùy chọn tạo công ty mới hoặc tham gia bằng mã mời (Invite Code).
  * Chuyển đổi nhanh giữa các Workspace mà không cần đăng nhập lại.
* **Trang Giới thiệu Sản phẩm (`/home-apexflow`)**:
  * **Khóa Chế độ Sáng Tuyệt Đối (Pure Light Mode Lock)**: Trang landing page được cấu hình luôn hiển thị ở Light Mode nguyên bản (thanh điều hướng trắng trong suốt mờ ảo, chữ đen sắc nét, hiệu ứng gradient sáng), không bị ảnh hưởng bởi cài đặt dark mode của hệ điều hành hay dark mode trong workspace.
  * Đường dẫn ứng dụng gắn liền với slug: `/app/[companyId]/...` (ví dụ: `/app/tokyolife-hcm/...`).
  * **Quản lý Logo & Phục vụ Tệp tải lên Động (`Dynamic Uploads & Resilient Logo Display`)**:
    * Hỗ trợ tải lên logo doanh nghiệp trực tiếp từ thẻ Workspace hoặc trang Cài đặt. Tự động nén và tối ưu hóa ảnh bằng thư viện `sharp` (chuyển sang WebP chất lượng cao, crop vuông 256x256).
    * Phục vụ tệp tĩnh tải lên tại runtime thông qua route handler động `GET /uploads/[...path]` (đọc trực tiếp từ thư mục `public/uploads`), khắc phục triệt để hạn chế 404 của Next.js standalone mode khi tệp được thêm sau khi build.
    * Gắn volume bền vững `uploads_data:/app/public/uploads` trong Docker để đảm bảo toàn bộ tệp và logo đã tải không bị mất khi container được rebuild hoặc restart.
    * Cơ chế phòng thủ giao diện (`onError Fallback`): Tự động phát hiện lỗi tải ảnh và fallback về avatar chữ cái viết hoa ban đầu, triệt tiêu hoàn toàn biểu tượng ảnh vỡ (broken image icon) trên trình duyệt.
  * **Tính năng Đổi tên Doanh nghiệp (`Rename Workspace`)**:
    * Cho phép Chủ sở hữu (`OWNER`) và Quản trị viên (`ADMIN`) đổi tên doanh nghiệp bất kỳ lúc nào trực tiếp trên thẻ Workspace tại `/workspaces` (icon bút `Pencil` cạnh tên công ty hoặc góc thẻ mở modal Đổi tên) hoặc trong mục Cài đặt (`/app/[companyId]/cai-dat`).
    * Cập nhật tức thời tên hiển thị trên Sidebar, Workspace Switcher và trang chủ, trong khi giữ nguyên mã định danh Workspace ID (slug) để bảo toàn tuyệt đối mọi liên kết và dữ liệu lịch sử trong cơ sở dữ liệu.
* **Thanh điều hướng Sidebar Đa nền tảng & Cấu trúc phân lớp z-index**:
  * **Desktop**: Hỗ trợ mở rộng (`w-64`) và thu gọn linh hoạt (`w-[5.5rem]`), hover flyout submenu cho phân hệ Hàng hoá, ghim dọc cố định (`md:sticky md:z-30`).
  * **Mobile Drawer**: Khi mở trên điện thoại (`isMobileOpen`), Sidebar hiển thị dưới dạng ngăn kéo trượt (Slide-out Drawer `max-md:z-[90]`) với nền kính mờ `backdrop-blur-xl` (`z-[80]`), tự động hiển thị đầy đủ 100% logo thương hiệu, tên mục điều hướng, thông tin tài khoản người dùng, và thanh công cụ Đăng xuất / Đổi giao diện Sáng - Tối / Chuyển doanh nghiệp ở dạng hàng ngang tinh tế.
  * **Chuẩn hóa phân tầng z-index toàn hệ thống**: Chuông thông báo (`z-40`), Sidebar Desktop (`z-30`), Table sticky header/column (`z-10` đến `z-30`), Toàn bộ Modal/Dialog/Sheet backdrop (`z-[100]`), Hộp thoại xác nhận nguy hiểm (`z-[120]`). Khi bất kỳ Modal nào mở ra, toàn bộ Sidebar Desktop và Chuông thông báo đều tự động chìm xuống sau lớp kính mờ làm mờ tối màu chuẩn xác.
* **Phân quyền RBAC & Quản lý Quyền hạn Động (Dynamic Permissions & Role Inheritance)**:
  * Phân quyền theo ma trận: `Module` (`schedule`, `employees`, `stores`, `products`, `shift_config`, `settings`, `revenue`, `logs`) × `Action` (`VIEW`, `EDIT`, `DELETE`, `APPROVE`, `EDIT_FREE`, `VIEW_LIST`, `VIEW_HOURS`, `EDIT_PAST`).
  * **Quyền "Chỉnh sửa lịch sử ca làm" (`EDIT_PAST`)**:
    * Được trang bị độc lập trên 2 phân hệ: **Cấu hình ca** (`shift_config.EDIT_PAST`) và **Lịch xếp ca** (`schedule.EDIT_PAST`).
    * **Chặn sửa quá khứ**: Người dùng chỉ có quyền sửa thông thường (`EDIT`) nhưng không có `EDIT_PAST` sẽ bị khóa read-only tất cả các ngày trước ngày hiện tại (`date < today`). Chỉ được phép thêm/sửa/xoá/gán ca từ ngày hôm nay trở về tương lai (`date >= today`).
    * **Toàn quyền quá khứ**: Chủ sở hữu (`OWNER`), Quản trị viên (`ADMIN`) hoặc tài khoản được cấp quyền `EDIT_PAST` được phép chỉnh sửa lịch sử ca làm và cấu hình ca của các ngày trong quá khứ.
  * **Kế thừa quyền linh hoạt**: Hợp nhất quyền hạn từ vai trò tùy biến (`CompanyRole`) và quyền ghi đè theo từng thành viên (`CompanyMember.permissions`).
  * **Kiểm soát hiển thị Sidebar & Dashboard tuyệt đối**: Mỗi tab điều hướng và các nút liên kết trực tiếp trên trang Tổng quan (`/app/[companyId]`) (bao gồm nút *Xem lịch xếp ca*) được kiểm tra nghiêm ngặt thông qua hàm `hasPermission`. Khi người dùng không có quyền xem lịch ca, nút điều hướng sẽ tự động ẩn và hiển thị thông báo hướng dẫn liên hệ quản trị viên, triệt tiêu hoàn toàn lỗi 404.
  * `requireAuth` helper kiểm tra quyền chặt chẽ trên từng API endpoint, cho phép nhân viên được phân quyền hợp lệ thao tác đầy đủ mà không bị lỗi 403 Forbidden.

---

## 5. PHÂN HỆ 2: CỬA HÀNG & ĐỊNH BIÊN NHÂN SỰ

* **Quản lý Cửa hàng (`/app/[companyId]/cua-hang`)**:
  * Thêm, sửa, xóa, tìm kiếm cửa hàng.
  * Gán Quản lý cửa hàng phụ trách, số điện thoại, địa chỉ, giờ mở/đóng cửa.
  * Kéo thả sắp xếp thứ tự hiển thị (`displayOrder`).
  * **Phân quyền Chi tiết 3 Cấp độ (Granular Store Permissions Enforcement)**:
    * **Chỉ xem (`VIEW`)**: Xem danh sách cửa hàng, logo, địa chỉ, không thể chỉnh sửa hay xóa.
    * **Chỉnh sửa (`EDIT`)**: Đổi tên cửa hàng, sửa địa chỉ, cập nhật logo, kéo thả sắp xếp thứ tự hiển thị.
    * **Xoá cửa hàng (`DELETE`)**: Kiểm soát độc lập bằng nút switch *Xoá cửa hàng*.
      * Khi tắt quyền Xóa: Nút *Xóa* màu đỏ trên từng thẻ cửa hàng sẽ **tự động ẩn hoàn toàn khỏi giao diện người dùng**.
      * API `DELETE /api/stores/[id]` kiểm tra nghiêm ngặt `action: "DELETE"`, lập tức từ chối 403 Forbidden nếu thành viên không có quyền xóa, triệt tiêu mọi khả năng xóa ngoài ý muốn.
* **Quy tắc định biên cửa hàng**:
  * Thiết lập số lượng nhân sự tối thiểu trên từng khung giờ.
  * Định biên theo ngưỡng doanh thu kỳ vọng (Revenue-based staffing).

---

## 6. PHÂN HỆ 3: HỒ SƠ NHÂN VIÊN & THEO DÕI GIỜ LÀM

* **Quản lý Nhân sự (`/app/[companyId]/nhan-vien`)**:
  * Thông tin cơ bản: Mã nhân viên (tự sinh hoặc tùy chỉnh), Họ tên, Email, Điện thoại, Ảnh đại diện, Vị trí công tác.
  * Loại hợp đồng: Full-time (toàn thời gian), Part-time (bán thời gian), Thử việc (Intern/Probation).
  * Cơ chế lương: Lương cơ bản tháng (Base salary) hoặc Lương theo giờ (Hourly rate).
  * Định mức giờ làm mục tiêu (Target hours/tháng) & Số ca tối đa/tháng:
    * **Cơ chế tính toán 2 chiều tự động (Bidirectional Shift-Hour Sync)**: Khi người dùng nhập số giờ tối đa/tháng, hệ thống tự động quy đổi ra số ca dựa trên thời lượng ca trung bình (~2.6h - 3h/ca) và ngược lại.
    * **Giới hạn kiểm thực linh hoạt (Flexible Validation Limits)**: Hỗ trợ số ca tối đa/tháng lên đến **300 ca/tháng** và số giờ tối đa lên đến **720 giờ/tháng** (thay vì giới hạn cũ 62 ca) để đáp ứng trọn vẹn cho các mô hình ca ngắn, ca livestream liên tục 2h - 2.5h/ca nhiều ca trong ngày.
  * Gán cửa hàng & Phân bổ giờ theo từng cửa hàng (`EmployeeStore`):
    * Một nhân viên có thể được phân quyền làm việc tại một hoặc nhiều cửa hàng.
    * **Giao diện Danh sách Cửa hàng Xếp dọc kèm Công tắc (Vertical Store List with Switches)**:
      * Mỗi cửa hàng là một hàng riêng biệt xếp dọc, có công tắc (`Switch`) bên cạnh tên cửa hàng.
      * Bật công tắc để phân công nhân viên làm việc tại cửa hàng đó; tắt công tắc để gỡ phân công.
    * **Quy định số giờ tối đa cho từng cửa hàng (Chế độ Tự động & Tùy chỉnh)**:
      * Khi bật công tắc tại một cửa hàng, bên cạnh hiển thị tính năng quy định số giờ tối đa với 2 chế độ:
        * **Tự động (Auto)**: Hệ thống tự động cân đối và phân bổ số giờ còn lại từ tổng định mức tháng của nhân viên (`maxHoursPerMonth`), đảm bảo không bị trống dữ liệu.
        * **Tùy chỉnh (Custom)**: Cho phép người dùng nhập trực tiếp số giờ cụ thể vào ô nhập liệu.
      * **Cơ chế Tự động Trừ Số giờ Còn lại (Automatic Residual Deduction)**: Ví dụ khi tổng định mức là 140h, nếu người dùng chuyển Cửa hàng 1 sang *Tùy chỉnh* và nhập 80h, ô của Cửa hàng 2 (đang ở chế độ *Tự động*) sẽ tự động lấy `140h - 80h = 60h` để luôn khớp tổng số giờ mà người dùng không cần tính toán hay nhập thủ công.
      * **Kiểm thực Chặt chẽ (Strict Total Hour Constraint Validation)**:
        * Khi người dùng nhập tùy chỉnh ở nhiều cửa hàng khiến **tổng số giờ phân bổ vượt quá số giờ tối đa/tháng của nhân viên**, hệ thống **tuyệt đối không cho phép lưu**.
        * Nút **Lưu / Cập nhật** tự động bị vô hiệu hóa (`disabled`) kèm dòng thông báo cảnh báo lỗi trực quan.
        * Phía Client (`handleSubmit`) và Server API (`src/lib/validations.ts` với `superRefine`) đều từ chối lưu và yêu cầu người dùng phải điều chỉnh lại số giờ cho hợp lệ trước khi lưu.
      * **Thanh đối chiếu tổng giờ trực quan**: Hiển thị tỷ lệ giờ phân bổ (`...h / ...h`) với màu xanh khi khớp 100% hoặc cảnh báo màu đỏ nếu người dùng nhập vượt tổng định mức.
    * **Áp dụng vào Xếp ca tự động (Auto-Scheduling)**: Thuật toán `autoAssignShifts` và `validateAssignment` tự động tuân thủ chặt chẽ định mức giờ theo từng cửa hàng (`STORE_MONTHLY_MAX_HOURS`), loại bỏ ứng viên vượt quá hạn mức giờ của cửa hàng đó khi chạy xếp ca tự động.
    * Hiển thị trực quan trên bảng danh sách nhân viên kèm số giờ phân bổ theo từng cửa hàng: `[Tên CH 1] (80h), [Tên CH 2] (60h)`.
  * **Bộ lọc Đa lựa chọn Thông minh & Cơ chế Lọc Xếp tầng 2 Chiều (Bidirectional Cascading Multi-Select Filters)**:
    * **Lọc Trạng thái (`Select`)**: Phân loại theo "Đang làm việc", "Đã nghỉ việc", hoặc "Tất cả trạng thái". Đóng vai trò **Bộ lọc gốc (Master Filter)** thiết lập tập ứng viên hợp lệ:
      * Khi chọn *Đang làm việc*: Bộ lọc nhân viên chỉ hiển thị nhân sự đang hoạt động; Bộ lọc cửa hàng chỉ hiển thị các cửa hàng mà nhân sự đang làm việc phụ trách.
      * Khi chọn *Đã nghỉ việc*: Bộ lọc nhân viên chỉ hiển thị nhân sự đã nghỉ; Bộ lọc cửa hàng chỉ hiển thị các cửa hàng mà các nhân sự đó từng phụ trách trước khi nghỉ.
      * Khi chuyển đổi trạng thái: Hệ thống tự động thu dọn (auto-prune) các lựa chọn cũ không còn thuộc phạm vi trạng thái mới, tránh tình trạng lưu sót bộ lọc ẩn.
    * **Cơ chế Lọc Chéo Động 2 Chiều (Bidirectional Cross-Filtering)**:
      * **Khi chọn Nhân viên cụ thể trước**: Danh sách trong **Bộ lọc Cửa hàng** tự động thu hẹp để chỉ hiển thị các cửa hàng mà những nhân viên được chọn phụ trách/làm việc.
      * **Khi chọn Cửa hàng cụ thể trước**: Danh sách trong **Bộ lọc Nhân viên** tự động thu hẹp để chỉ hiển thị những nhân viên thuộc các cửa hàng được chọn.
      * **Tự động mở rộng & Đồng bộ**: Khi xoá lựa chọn ở một bên, danh sách tuỳ chọn ở bên còn lại tự động mở rộng trở lại theo phạm vi ứng viên của trạng thái hiện hành mà không cần tải lại trang.
    * Đồng bộ trạng thái bộ lọc vào `sessionStorage` để duy trì khi chuyển đổi giữa các tab chức năng.
  * **Tính năng Thu gọn / Mở rộng Bảng Nhân viên (Collapsible Employee Table)**:
    * Cho phép người dùng bấm nút **Thu gọn bảng** / **Mở rộng bảng** ngay trên thanh tiêu đề Card.
    * Khi thu gọn, bảng dữ liệu nhân sự sẽ ẩn đi giúp tiết kiệm không gian màn hình, trong khi **thanh bộ lọc (Cửa hàng, Nhân viên, Trạng thái)** vẫn giữ nguyên trên đầu để người dùng lọc và đối soát nhanh bảng *Giờ làm thực tế trong tháng* bên dưới mà không cần phải cuộn chuột dài.
    * Hiển thị thanh thông báo trạng thái thu gọn kèm nút kích hoạt nhanh để mở lại bảng khi cần sửa/xem thông tin nhân sự.
* **Báo cáo Giờ làm Hàng tháng (`monthly-hours`)**:
  * **Đồng bộ lọc dữ liệu 2 chiều**: Khi áp dụng bộ lọc theo Cửa hàng hoặc Nhân viên ở bảng danh sách trên, bảng *Giờ làm thực tế trong tháng* bên dưới sẽ tự động cập nhật đồng bộ:
    * **Lọc theo nhân viên**: Chỉ hiển thị đúng các nhân viên được chọn.
    * **Lọc theo cửa hàng**: Chỉ hiển thị nhân viên phụ trách/làm việc tại các cửa hàng đó, đồng thời **toàn bộ số giờ làm chính, giờ làm thêm, số ca thực tế và số lỗi phát sinh chỉ tính toán trên các cửa hàng được lọc**.
  * Tự động tổng hợp số giờ đã làm thực tế trong tháng đối chiếu với chỉ tiêu giờ để phục vụ tính lương.
  * **Nút Xuất Excel Trực tiếp Nằm Cạnh Bộ Lọc Tháng**:
    * Cho phép người dùng xuất nhanh báo cáo công và giờ làm việc ngay tại bảng *Giờ làm thực tế trong tháng* mà không cần phải chuyển sang tab Lịch xếp ca.
    * Tạo file Excel chuyên nghiệp chỉ gồm **2 Sheet trọng tâm**:
      1. **Sheet 1 ("Tổng hợp công & Giờ làm")**: Thống kê chi tiết ca và giờ làm thực tế theo từng cửa hàng và toàn công ty cho các nhân viên đang được lọc (áp dụng thuật toán Timeline Interval Merging chuẩn xác).
      2. **Sheet 2 ("Chi tiết Tăng ca & Vi phạm")**: Liệt kê chi tiết các ca làm thêm giờ, đi trễ, về sớm kèm lý do/ghi chú.
    * Tự động đặt tên file định dạng: `tong_hop_cong_gio_lam_yyyy-MM.xlsx`.

---

## 7. PHÂN HỆ 4: CẤU HÌNH CA & QUY TẮC ĐỊNH BIÊN

* **Cấu hình Ca Đa Thời Kỳ & Phạm Vi Ngày Linh Hoạt (`ShiftConfigPeriod`)**:
  * **Hỗ trợ Nhiều Bảng Cấu Hình Ca Trong Tháng**: Cho phép người dùng thêm nhiều bảng cấu hình ca khác nhau cho 1 hoặc nhiều ngày cụ thể trong tháng (ví dụ: 10 ngày đầu tháng có 5 ca/ngày, 10 ngày tiếp theo cắt giảm còn 3 ca/ngày, 10 ngày cuối tháng tăng lên 6 ca/ngày, hoặc các ngày lễ/sự kiện đặc biệt chỉ có 1 ca riêng).
  * **Thay Đổi Mở Rộng / Thu Hẹp Khoảng Ngày (Date Range Adjustment)**: Người dùng có thể dễ dàng chỉnh sửa thêm hoặc bớt khoảng ngày (`startDate` - `endDate`) của bảng cấu hình đã tạo.
  * **Tên Bảng Cấu Hình & Hậu Tố Khoảng Ngày Khóa Cố Định (Locked Date Range Suffix & Deduplication)**:
    * **Tách biệt Tên cơ sở và Khoảng ngày**: Trong form đặt tên bảng cấu hình ca (ở cả Modal Thêm mới và Modal Chỉnh sửa khoảng ngày), ô nhập liệu được thiết kế dạng composite input group. Người dùng chỉ nhập/sửa phần tên cơ sở (ví dụ: `Đợt 1`, `Đợt 2`, `Cuối tuần`). Khi click vào ô nhập liệu, con trỏ chỉ nằm trong phần tên và người dùng **không thể can thiệp hay chỉnh sửa phần khoảng ngày**.
    * **Hậu tố khoảng ngày tự động cập nhật thời gian thực**: Phần khoảng ngày được hệ thống tự động hiển thị dưới dạng badge cố định (`bg-slate-50`, font-mono) khóa ở bên phải ô nhập `(DD/MM/YYYY - DD/MM/YYYY)` hoặc `(DD/MM/YYYY)` khi chọn 1 ngày. Bất cứ khi nào người dùng điều chỉnh ngày ở các ô chọn ngày bên dưới, badge này tự động đồng bộ ngay lập tức.
    * **Triệt tiêu lặp ngày trên Tab và Tiêu đề**: Tên bảng cấu hình lưu trữ độc lập với khoảng ngày; khi hiển thị trên các nút chọn bảng cấu hình (tab button) và tiêu đề trang, hệ thống tách biệt tên bảng và badge ngày mặc định (`[Tên bảng] [Khoảng ngày của hệ thống] [Số lượng ca]`), hàm `getPeriodBaseName` tự động lọc bỏ các ngoặc đơn ngày lịch sử để đảm bảo khoảng ngày chỉ xuất hiện đúng 1 lần duy nhất, không bị trùng lặp.
  * **Giới Hạn Nghiêm Ngặt Trong 1 Tháng & Trải Nghiệm Lịch Cao Cấp (`DatePicker`)**:
    * **Loại bỏ popup lịch mặc định thô kệch của trình duyệt**: Toàn bộ các ô nhập ngày ("Từ ngày", "Đến ngày") được chuyển sang sử dụng Popover lịch tùy chỉnh cao cấp chuẩn phong cách Apple/Vercel (`DatePicker`). Hỗ trợ hiển thị trực quan thứ trong tuần, đánh dấu ngày hôm nay, làm mờ các ngày ngoài phạm vi, hiệu ứng chuyển tháng mượt mà và hỗ trợ Dark Mode hoàn hảo.
    * **Thanh tiêu đề Tháng & Năm tương tác trực tiếp (`Clickable Month/Year Header`)**:
      * Ở đầu bảng lịch, dòng tháng và năm được phân tách thành 2 nút bấm riêng biệt: `[ Tháng MM ▾ ] , [ YYYY ▾ ]`.
      * Bấm vào Tháng: Mở nhanh bảng lưới 12 tháng (`Tháng 1` - `Tháng 12`) kèm điều hướng năm `< Năm YYYY ▾ >`. Click chọn tháng bất kỳ sẽ lập tức chuyển lịch về tháng đó và quay lại xem ngày.
      * Bấm vào Năm: Mở nhanh bảng lưới 12 năm liên tiếp kèm nút chuyển thập niên `< YYYY - YYYY >`. Click chọn năm sẽ lập tức cập nhật năm tương ứng.
      * Footer tích hợp nút "Quay lại ngày" để thoát chế độ chọn tháng/năm bất kỳ lúc nào.
    * **Phản hồi di chuột tức thì (`Ultra-fast Hover Transition - 50ms`)**: Các ô ngày trên lịch được tinh chỉnh thời gian hiệu ứng chuyển màu nền cực nhanh (`duration-50 ease-out active:scale-95`), giúp vệt di chuột đuổi kịp tốc độ rê chuột nhanh của người dùng mà không có cảm giác trễ hay giật khựng.
    * **Ràng buộc tháng trực tiếp trên ô ngày**:
      * Khi tạo bảng mới: Ô "Từ ngày" và "Đến ngày" bị khóa cứng trong tháng đang xem (`selectedMonth`).
      * Khi ô "Từ ngày" đang ở tháng 11 thì ô "Đến ngày" tuyệt đối **không thể chọn tháng 12** (bị khóa điều hướng và chỉ chọn được từ ngày bắt đầu đến ngày cuối cùng của tháng 11).
    * **Điều hướng linh hoạt khi Sao chép ca (Copy Mode)**:
      * Không cần ô chọn tháng riêng biệt phức tạp; người dùng điều chỉnh trực tiếp từ ô "Từ ngày".
      * Khi bấm nút "Sao chép ca", người dùng có thể bấm nút chuyển tháng hoặc click trực tiếp vào dòng Tháng/Năm trên ô "Từ ngày" để sang tháng kế tiếp (ví dụ tháng 12).
      * Ngay khi người dùng click chọn 1 ngày trong tháng 12, ô "Đến ngày" sẽ **tự động nhảy theo sang tháng 12** (bảo lưu khoảng cách ngày tương ứng) và tự động khóa cứng phạm vi trong tháng 12 (tuyệt đối không chọn xuyên tháng từ tháng 11 sang tháng 12).
      * Tên bảng cấu hình tự động tính toán lại theo thứ tự tuần tự của tháng đích (ví dụ sang tháng 12 chưa có bảng nào thì tự động là "Đợt 1").
      * Sau khi sao chép thành công, hệ thống tự động điều hướng sang tháng mới và mở ngay bảng vừa tạo.
  * **Tự Động Đặt Tên Tuần Tự "Đợt N" Chuẩn Xác (Sequential Auto-Naming)**:
    * Tên bảng mới được tự động tính toán tuần tự dựa trên số lượng bảng hiện có trong tháng mục tiêu (`count + 1`).
    * **Độc lập với tên người dùng đã sửa**: Cho dù bảng đầu tiên người dùng có đổi thành tên tự do nào (ví dụ: `Khai trương`, `FORMAT SHOPEE`), bảng thứ 2 được thêm vào tháng đó vẫn luôn tự động là **"Đợt 2"**. Nếu người dùng sao chép sang tháng kế tiếp đang trống (0 bảng), bảng đó sẽ tự động là **"Đợt 1"**.
  * **Quy Tắc Chống Trùng Ngày Tuyệt Đối (Strict No-Overlap Rule)**: Hệ thống tuyệt đối không cho phép 2 bảng cấu hình ca trong cùng một cửa hàng có khoảng ngày giao thoa / trùng nhau (`startDate <= other.endDate && other.startDate <= endDate`). Backend API (`POST/PUT /api/shift-config-periods`) và Frontend UI đều kiểm tra thời gian thực, hiển thị cảnh báo đỏ chi tiết tên bảng và khoảng ngày bị trùng, vô hiệu hóa nút Lưu khi có xung đột.
  * **Bảo Lưu Dữ Liệu Lịch Sử (Tháng 9/2026 Trở Về Trước)**: Dữ liệu ca và phân công từ tháng 9/2026 trở về trước được bảo toàn 100%, tự động bọc vào bảng cấu hình của tháng để người dùng vẫn có thể tiếp tục xem và chỉnh sửa theo tính năng mới.
  * **Khởi Tạo Trống Hoàn Toàn Từ Tháng 10/2026 Trở Đi**: Bắt đầu từ tháng 10/2026, các tháng mới sẽ hoàn toàn trống nếu người dùng chưa vào thiết lập (không tự sinh bảng mẫu). Khi người dùng vào tháng mới, hệ thống hiển thị màn hình trống thân thiện với nút `Thêm bảng cấu hình ca mới`.
  * **Nhắc Nhở Điều Hướng Trên Lịch Xếp Ca**: Nếu một ngày hoặc khoảng thời gian chưa được cấu hình ca, tab Lịch Xếp Ca (`/lich-xep-ca`) sẽ không sinh ca trống và hiển thị thông báo nổi bật: *"Cửa hàng chưa có cấu hình ca làm việc cho khoảng thời gian này. 👉 Chuyển sang tab Cấu hình ca để thêm ca làm"* kèm nút liên kết trực tiếp.
  * **Thanh Tiến Trình Phủ Kín Tháng (Month Coverage Summary)**: Hiển thị tỷ lệ ngày đã cấu hình ca trong tháng (`X / Y ngày`), đánh dấu xanh khi phủ kín 100% cả tháng và hiển thị nút hành động nhanh `Cấu hình ngày còn thiếu` khi còn ngày trống.
* **Ca làm việc Mẫu (`ShiftTemplate`)**:
  * Khai báo các ca chuẩn: Ca Sáng (08:00 - 16:00), Ca Chiều (14:00 - 22:00), Ca Tối, Ca Gãy... gắn với từng bảng cấu hình ca (`periodId`).
  * Thiết lập: Giờ bắt đầu, Giờ kết thúc, Thời gian nghỉ giữa ca (phút), Tổng giờ công thực tế, Hệ số lương, Mã màu nhận diện.
  * **Quy tắc Khung giờ Ca Làm việc**:
    * **Chặn tạo 2 ca có giờ làm giống hệt nhau hoặc lọt lòng trong nhau trong cùng một bảng cấu hình**: Hệ thống tuyệt đối không cho phép tạo hoặc chỉnh sửa 2 ca làm việc có cùng giờ bắt đầu/kết thúc, hoặc ca này nằm lọt lòng hoàn toàn / bao trọn ca kia trong cùng một bảng cấu hình (ví dụ: Ca 1 từ `08:00 - 11:00` thì Ca 2 KHÔNG THỂ là `09:00 - 11:00`, `08:00 - 10:00`, `08:30 - 10:30` hay `07:00 - 12:00`). Áp dụng nghiêm ngặt ở cả giao diện `shift-config-client.tsx` và API `POST/PUT /api/shift-templates`.
    * **Bảo lưu logic giao nhau giữa các ca (Overlapping Shifts)**: Các ca làm việc vẫn được phép giao thoa/gối đầu nhau 1 tiếng hoặc nhiều tiếng (ví dụ: Ca 1 từ `08:00 - 11:00` và Ca 2 từ `09:00 - 12:00` giao nhau 2 tiếng) để phục vụ nhu cầu bàn giao ca hoặc tăng cường nhân sự giờ cao điểm.
    * **Bộ sinh khung giờ mặc định tuần tự 24/7**: Khi tạo ca làm việc mới, hệ thống tự động sinh các khung giờ kế tiếp nhau chia đều vòng tròn 24 tiếng mà không bị lặp lại khung giờ sáng.
  * **Cơ Chế Bảo Tồn Lịch Sử Cho Lịch Xếp Ca & Làm Sạch Tương Lai (Historical Shift Preservation & Safe Cleanup)**:
    * **Bảo tồn tuyệt đối ca làm việc quá khứ**: Khi xoá một Cửa hàng (`Store`), xoá một Bảng cấu hình ca (`ShiftConfigPeriod`), hoặc xoá một Ca làm việc mẫu (`ShiftTemplate`), toàn bộ các ca làm việc trong quá khứ đã có nhân viên làm việc (`date <= todayDate && employeeId !== null`) **BẮT BUỘC ĐƯỢC BẢO TỒN NGUYÊN VẸN** trên cả **Lịch xếp ca** (`/lich-xep-ca`) và **Bảng tổng hợp giờ làm thực tế của nhân viên** (`/nhan-vien`).
    * **Làm sạch tự động các ca tương lai & slot trống**: Các ca làm việc ở tương lai (`date > todayDate`) hoặc các vị trí ca chưa có nhân viên nhận (`employeeId: null`) thuộc cửa hàng/bảng cấu hình/ca bị xoá sẽ được tự động làm sạch triệt để khỏi hệ thống để không lưu lại ca rác hoặc lỗi ca vô hình trong tương lai.
    * **Tách rời liên kết bảng cấu hình (Decoupling on Period Delete)**: Khi một bảng cấu hình ca bị xoá, các ca mẫu (`ShiftTemplate`) đã có phân công trong quá khứ được hệ thống tự động ngắt liên kết (`periodId = null, isActive = false`). Nhờ đó, việc xoá bảng cấu hình không bị cascade xoá mất ca làm lịch sử hay ca làm việc của nhân viên trong database.
    * **Hiển thị thông minh trên Lịch Xếp Ca (`buildAssignmentSlots`)**:
      * Đối với các ca làm hoặc cửa hàng đã ngừng hoạt động/lịch sử (`isActive: false`): hệ thống chỉ hiển thị đúng các vị trí slot thực tế đã có nhân viên được phân công trên các ngày diễn ra ca đó, hoàn toàn không sinh thêm các ô trống (ghost unfilled slots) hay cảnh báo thiếu người không cần thiết.
      * Cửa hàng đã ngừng hoạt động nhưng có dữ liệu lịch sử trong khoảng thời gian đang xem vẫn hiển thị trên Lịch xếp ca kèm nhãn nhận diện `(Đã ngừng HĐ)`.
      * Ca làm việc đã xoá thuộc về quá khứ hiển thị trên Lịch xếp ca kèm nhãn nhận diện `Lịch sử`.
    * **Cơ chế điều chỉnh/xoá lịch sử thủ công**: Việc xoá hoặc điều chỉnh ca làm trong quá khứ tuyệt đối không được thực hiện gián tiếp thông qua việc xoá cửa hàng hay xoá cấu hình ca. Nếu người dùng muốn sửa đổi hay xoá ca trong quá khứ, bắt buộc phải sang trực tiếp tab **Lịch xếp ca**, thao tác thủ công trên từng ca và phải có quyền chỉnh sửa lịch sử (`EDIT_PAST` hoặc vai trò `ADMIN` / `OWNER`).
    * **Thu hẹp khoảng ngày bảng cấu hình (Period Date Range Shrinking)**: Khi người dùng chỉnh sửa ngày bắt đầu hoặc kết thúc của bảng cấu hình ca khiến các ca đã xếp rơi ra ngoài phạm vi mới (`PUT /api/shift-config-periods/[id]`), hệ thống kiểm tra và cảnh báo số lượng ca bị mồ côi (`orphanedAssignmentsCount`) kèm danh sách ngày cụ thể bị cắt bỏ. Chỉ khi người dùng xác nhận đồng ý (`confirmDeleteAssignments: true`), hệ thống mới dọn dẹp các ca ngoài phạm vi, đồng thời tự động xoá triệt để các bản ghi `ShiftOvertime` và `StaffingOverride` nằm ngoài khoảng ngày mới để tránh phát sinh giờ làm thêm mồ côi.
    * **Đồng bộ tuyệt đối Giờ làm thêm (`ShiftOvertime`) giữa Lịch xếp ca, Bảng Giờ làm thực tế trong tháng và File Excel**:
      * Mọi thao tác xoá nhân viên khỏi ca / thay thế nhân viên / đổi ca (`assignment-service.ts`), xoá lịch xếp ca (`DELETE /api/schedule`), xoá ca mẫu / bảng cấu hình ca ở tương lai, hoặc chuyển nhân viên sang trạng thái đã nghỉ việc (`DELETE /api/employees/[id]`) đều tự động làm sạch các bản ghi `ShiftOvertime` mồ côi không còn gắn với ca phân công thực tế của nhân viên đó.
      * Ở tầng đọc dữ liệu (`GET /api/employees/monthly-hours`, `GET /api/schedule`, và `exportScheduleToExcel`), hệ thống đối chiếu chéo để chỉ cộng giờ làm thêm (`ShiftOvertime`) khi nhân viên thực sự có ca phân công (`ShiftAssignment`) tại đúng `(storeId, shiftTemplateId, date)`, đảm bảo số liệu hiển thị đồng nhất 100% ở mọi nơi.
    * **Kiểm soát quyền sửa quá khứ trên Bảng cấu hình ca**: Khi người dùng không có quyền `EDIT_PAST` (`Chỉnh sửa lịch sử ca làm`) thực hiện chỉnh sửa khoảng ngày chạm vào các ngày trước ngày hiện tại (`< today`) và bấm **"Lưu thay đổi"**, bảng chỉnh sửa khoảng ngày lập tức chuyển đổi thành bảng thông báo lỗi chuyên biệt: *"Lưu không thành công vì bạn không có quyền chỉnh sửa bảng cấu hình ca trong quá khứ."* kèm nút **"Đóng"** duy nhất để người dùng đóng bảng.
* **Quy tắc Định biên & Ngoại lệ**:
  * `StaffingRule`: Số lượng nhân sự tối thiểu của từng ca theo các thứ trong tuần (Thứ 2 -> Chủ Nhật).
  * `StaffingOverride`: Tăng cường định biên cho các dịp khuyến mãi Black Friday, Tết, Khai trương... hỗ trợ áp dụng nhanh cho toàn bộ đợt hoặc từng ngày trong đợt.
  * **Tối ưu hóa Bảng Ma trận Ca Siêu Tinh gọn (High-Density Mobile Optimized Matrix)**:
    * **Rút gọn Cột Cố định từ 3 cột (370px) xuống 2 cột (225px)**:
      * **Cột 1: `Ca` (`w-[60px]`)**: Hiển thị tên ca (Ca 1, Ca 2...), in đậm, cố định góc trái (`sticky left-0`).
      * **Cột 2: `Giờ & Thao tác` (`w-[165px]`)**: Cố định (`sticky left-[60px]`, viền `border-r`), hợp nhất toàn bộ thông tin ca và nút tác vụ:
        * Hàng trên: Khoảng thời gian ca (ví dụ: `08:00-11:00 (3h)`) đi kèm **2 nút icon siêu nhỏ tinh tế** (*Sửa ca* với icon Pencil và *Xóa ca* với icon Trash2 màu đỏ).
        * Hàng dưới: Dropdown chọn *Áp dụng cả tháng* (`h-6.5 text-[11px]`) để nhanh chóng gán định biên cho tất cả các ngày trong tháng.
        * Chế độ chỉnh sửa trực tiếp: Ô nhập giờ bắt đầu - kết thúc thu nhỏ kèm nút icon *Lưu* (Check xanh) và *Hủy* (Xám) gọn gàng.
      * Giúp giải phóng hơn **145px không gian hiển thị**, cho phép màn hình điện thoại (375px - 430px) hiển thị rõ ràng và cuộn mượt mà các cột ngày để chỉnh định biên nhân sự.
    * **Cố định Tiêu đề 2 chiều (Dual-axis Sticky Header)**:
      * Khi cuộn dọc xuống danh sách các ca (Ca 1 -> Ca 6...), toàn bộ hàng tiêu đề ngày trong tháng (1 T7, 2 CN...) và hàng ghi chú/áp dụng định biên ngày được cố định vững chắc ở đỉnh bảng (`sticky top-0`, `sticky top-[52px]`).
      * Khi cuộn ngang, 2 cột thông tin ca bên trái (Ca, Giờ & Thao tác) được cố định độc lập (`sticky left-0`, `left-[60px]`), với màu nền đặc 100% không bị lộ nội dung phía sau.
  * **Hỗ trợ Giao diện Tối (Dark Mode) chuẩn xác**:
    * Các cột cố định bên trái (Ca, Giờ & Thao tác) và hàng tiêu đề/ghi chú ngày sử dụng màu nền đồng bộ (`dark:bg-[#252526]`), viền `dark:border-[#333333]`.
    * Màu đánh dấu ngày (Day Note Colors) hiển thị dưới dạng dải màu dịu nhẹ (`dark:bg-*-950/20 dark:border-*-900/40`), chữ hiển thị rõ nét, tương phản cao, triệt tiêu hiện tượng lóa trắng trên nền tối.
  * **Bộ chọn màu ghi chú ngày phong cách Apple (`DayNoteColorPicker`)**:
    * Nút kích hoạt dạng vòng tròn quang phổ với tâm hiển thị màu hiện tại (hoặc gạch chéo đỏ biểu thị không màu). Khoảng trống giữa vòng màu quang phổ bên ngoài và ô màu chính bên trong được thiết kế **100% trong suốt (Transparent Gap)** bằng CSS Masking, tự động hòa trộn mượt mà với nền giao diện (sáng hoặc tối) thay vì dùng viền đen cố định.
    * Mặc định ghi chú ngày là không có màu (`none` - trong suốt), cho phép thêm ghi chú không kèm màu.
    * Hỗ trợ 2 chế độ chọn: **Dạng Lưới (Grid Palette)** với 120 ô màu và **Dạng Quang Phổ (Spectrum Canvas)** kéo thả mượt mà.
    * **Hiệu ứng rê chuột siêu nhạy (`Ultra-fast Hover Transition - 50ms`)**: Toàn bộ 120 ô màu trong bảng lưới và danh sách màu đã lưu sử dụng hiệu ứng tăng tốc phần cứng (`duration-50 ease-out transform-gpu`), giúp hiệu ứng phóng to hover lập tức bám sát con trỏ chuột khi lướt nhanh mà không có bất kỳ độ trễ nào.
    * Đi kèm tính năng hút màu (**Eyedropper API**), danh sách màu yêu thích đã lưu (**Saved Colors** qua `localStorage`), và ô hiển thị màu đang chọn cỡ lớn.
    * **Cơ chế chống giật lag (Draft State & Nút Lưu)**: Khi kéo thả hoặc click chọn màu, hệ thống lưu tạm vào `draftColor` nội bộ với tốc độ phản hồi tức thì 60fps mà không làm re-render bảng cấu hình ca đồ sộ. Chân popover tích hợp thanh thao tác gồm nút **Hủy** (đóng và hủy thay đổi) và nút **Lưu** (màu xanh dương nổi bật kèm icon Check) - chỉ khi bấm **Lưu**, màu mới được áp dụng và đồng bộ dữ liệu.

---

## 8. PHÂN HỆ 5: LỊCH XẾP CA THÔNG MINH & VẬN HÀNH CA

* **Giao diện Lịch Xếp Ca (`/app/[companyId]/lich-xep-ca`)**:
  * Chế độ xem đa dạng: Xem theo Tuần (Week View), Xem theo Tháng (Month View), Xem theo Ngày (Day View).
    * **Bộ chọn ngày thông minh (`DatePicker` & `MonthPicker`)**:
      * Ở chế độ **Theo tuần**: Ô chọn ngày hiển thị dạng `20-26/07/2026 📅` (hoặc `27/07 - 02/08/2026`). Khi mở bảng lịch popup, toàn bộ 7 ngày trong tuần được chọn (T2 -> CN) sẽ được **tô đen đồng bộ (`bg-slate-900 text-white`)** trực quan.
      * Ở chế độ **Theo ngày**: Ô chọn ngày hiển thị `DD/MM/YYYY 📅`, popup tô đen đúng 1 ngày được chọn.
      * Ở chế độ **Theo tháng**: `MonthPicker` hiển thị `Tháng MM/YYYY 📅`, popup tô đen đúng tháng được chọn.
      * Ghi chú khoảng thời gian bên dưới luôn hiển thị chuẩn Ngày-Tháng-Năm `DD/MM/YYYY → DD/MM/YYYY`.
  * **Bộ lọc Đa Lựa Chọn Thông Minh (Multi-Select Filters)**:
    * **Lọc Cửa hàng (`MultiSelect`)**: Hỗ trợ chọn linh hoạt 1 hoặc nhiều cửa hàng, kèm ô tìm kiếm nhanh, nút Chọn tất cả / Bỏ chọn. Mặc định là Tất cả cửa hàng.
    * **Lọc Nhân viên (`MultiSelect`)**: Hỗ trợ chọn lọc đồng thời 1 hoặc nhiều nhân viên để theo dõi chéo ca làm việc giữa các nhân sự được chọn. Mặc định là Tất cả nhân viên.
    * Đồng bộ trạng thái vào Session Storage và URL Query API `/api/schedule?storeIds=id1,id2`. Tương thích 100% với cả 2 tính năng xuất file Excel và xuất ảnh bảng ngang.
  * **Tối ưu hóa Hiển thị Đa Kích Thước (Responsive 100% Mobile / Tablet / Desktop)**:
    * **Thanh công cụ Toolbar linh hoạt**: Tự động co giãn theo 1 dòng trên màn hình lớn hoặc chia cột gọn gàng trên mobile/tablet, không gây tràn màn hình ngang.
    * **Lịch dạng bảng dọc (Vertical Board)**: Grid cửa hàng tự động chuyển đổi `grid-cols-1` trên Mobile/Tablet và `xl:grid-cols-2` trên Desktop. Đặc biệt, danh sách các ca làm việc trong mỗi cửa hàng hiển thị dạng lưới **2 cột (`grid-cols-2`) ngay cả trên màn hình điện thoại nhỏ**, giúp người dùng theo dõi liền mạch 4 ca trong 1 màn hình mà không cần cuộn dọc quá nhiều.
    * **Thẻ ca làm việc (`CompactSlotGroup` & `CompactAssignedSlotRow`)**:
      * Tối ưu kích thước chữ (`text-[10px] - text-xs`), padding tinh gọn, lược bỏ tên cửa hàng trùng lặp để thẻ ca hiển thị cân xứng hoàn hảo khi chia 2 cột trên điện thoại.
      * Sử dụng cấu trúc `min-w-0 flex-1 overflow-hidden` và `truncate` cho tên nhân viên và ca làm việc.
      * Cụm nút thao tác (Thêm lỗi `+`, Kéo thả `⠿`, Xóa `✕`) được gán `shrink-0`, cố định an toàn 100% bên trong khung thẻ, triệt tiêu hoàn toàn hiện tượng icon bị tràn ra ngoài viền khi co giãn cửa sổ.
    * **Lịch dạng bảng ngang (Horizontal Board)**:
      * Hỗ trợ cuộn ngang mượt mà kèm thanh kéo chuột tùy chỉnh và tính năng Pan bằng phím `R`.
      * **Khử Trùng Ca & Hàng Ảo Giữa Các Kỳ Cấu Hình Ca (Shift Deduplication & Dynamic Shift Stacking)**:
        * Backend API (`/api/schedule`) tự động lọc ca theo khoảng ngày của bảng cấu hình (`period: { startDate <= end, endDate >= start }`) và chỉ tải các ca thuộc kỳ đang xem hoặc có phân công thực tế.
        * **Cơ chế Dồn Ca Động Theo Thứ Tự Trong Ngày (Dynamic Shift Stacking)**:
          * Áp dụng đồng bộ trên Giao diện Bảng ngang (`schedule-calendar.tsx`), bộ xuất Excel (`schedule-excel-exporter.ts`), và bộ xuất Ảnh HD (`schedule-image-exporter.ts`).
          * Mỗi cửa hàng hoạt động độc lập: Xác định số ca tối đa xuất hiện trong 1 ngày (`maxDailyShifts`) cho cửa hàng đó. Bảng chỉ sinh ra đúng `maxDailyShifts` hàng (thay vì tổng hợp toàn bộ các ca của cả tháng).
          * Trên từng ngày, các ca được dồn lên trên theo thứ tự thời gian (`startTime` tăng dần).
          * Cột đầu tiên (Sticky Header):
            * **Trên Web (`schedule-calendar.tsx`)**: Tích hợp cơ chế **Inspector động theo vị trí cuộn chạy ngầm (Scroll-based Dynamic Header)**. Hệ thống tự động đồng bộ hóa trên mọi hình thức tương tác (cuộn bánh xe chuột, lướt trackpad 2 ngón, giữ phím `R` kéo rê chuột (Pan), bấm hoặc kéo thanh trượt cuộn ngang tùy chỉnh ở đáy bảng). Toàn bộ quá trình nhận diện ngày chạy ngầm 100% không hiển thị viền/ô xanh gây phân tâm, thanh tiêu đề ngày luôn giữ nền đục 100% (`bg-slate-50 dark:bg-[#1E1E1E]`) tuyệt đối không bị trong suốt làm lộ nội dung bên dưới khi cuộn dọc. Thuật toán Probe-Point (`stickyRight + 40px`) phát hiện chuẩn xác 100% cột ngày đang hiển thị ngay sau cột cố định (`currentInViewDate`), tiêu đề cột đầu ("Ca làm") tự động nhảy badge ngày `[dd/MM]`, và các hàng ca ở cột cố định của từng cửa hàng sẽ **tự động biến đổi mượt mà theo đúng Tên ca và Khung giờ thực tế của ngày đó** (ví dụ: ngày 01-10/10 hiện `Ca 1 08:00-11:00`, `Ca 2 11:00-14:00`, `Ca 3 14:00-17:00`; khi cuộn sang ngày 11-20/10 tự động biến đổi thành `Ca 1 08:00-11:00`, `Ca 2 12:00-14:00` và `Ca 3 17:00-20:00`).
            * **Trên Excel & Ảnh HD**: Áp dụng dồn ca gọn gàng theo thứ tự trong ngày (`maxDailyShifts`), cột đầu hiển thị tên ca đồng nhất hoặc `Ca thứ i + 1` kèm badge tên ca trong từng ô, đảm bảo tính trực quan và toàn vẹn của tài liệu in ấn/tĩnh.
          * Triệt tiêu hoàn toàn tình trạng các hàng rỗng "Không có ca" kéo dài hàng loạt ngày, bảng xếp ca luôn thu gọn tối đa và thoáng mắt.
  * **Menu Xuất Dữ Liệu Lịch Gộp Thông Minh (Export Popover Menu)**:
    * Nút bấm biểu tượng Download (`Download`) tinh gọn trên thanh Toolbar, khi click sẽ mở popup gồm **2 tùy chọn xuất chuyên nghiệp**:
      1. **Xuất File Excel (.xlsx) Đa Sheet Có Màu Sắc Định Dạng Cao Cấp (`schedule-excel-exporter.ts`)**:
         * **Sheet 1 ("Lịch xếp ca")**: Ma trận trực quan hiển thị từng Cửa hàng, Ca làm, Khung giờ và Ngày trong kỳ. Từng ô ca làm được tô màu phân biệt: Ca đã xếp đủ người (Xanh dương phấn `#EFF6FF` / `#1E3A8A`), Ca trống/chưa đủ người (Vàng nhạt `#FEF3C7` / `#B45309`), hiển thị kèm giờ tăng ca `+Xh OT` và vi phạm.
         * **Sheet 2 ("Tổng hợp công & Giờ làm")**: Thống kê danh sách nhân sự, **chi tiết số ca làm việc (`CA: [TÊN CH]`) và số giờ làm việc (`GIỜ: [TÊN CH]`) ở từng cửa hàng mà mỗi nhân viên phụ trách** (cặp cột động theo từng cửa hàng trong phạm vi lọc/công ty), Tổng số ca làm, Giờ tiêu chuẩn, Giờ tăng ca OT và Tổng số giờ làm việc trong kỳ. Header màu Teal sang trọng (`#0F766E`) kèm dòng Tổng cộng (Total) ở cuối. **Đồng bộ 100% logic tính giờ với bảng "Giờ làm thực tế trong tháng" trên Web**: Sử dụng cùng thuật toán đếm số giờ làm việc thực tế trên dòng thời gian (`calculateTotalMonthlyHours` - Timeline Interval Merging), tự động khử khoảng thời gian giao thoa giữa các ca làm việc (không cộng dồn thô số học thời lượng ca) để số liệu trên Web và File Excel luôn khớp từng giờ.
         * **Sheet 3 ("Chi tiết Tăng ca & Vi phạm")**: Bảng kê chi tiết từng ca có nhân viên làm thêm giờ hoặc vi phạm đi trễ/về sớm kèm lý do.
      2. **Xuất Hình Ảnh PNG Độ Phân Giải Cao (HD 2x) (`schedule-image-exporter.ts`)**:
         * Tự động chụp lại toàn bộ bảng lịch hiện tại (dạng bảng ngang) với chất lượng sắc nét 2x Retina.
         * Gắn kèm Header Watermark thanh lịch: Logo ApexFlow + Tên Workspace/Cửa hàng + Khoảng thời gian + Tình trạng ca đã xếp/trống + Ngày giờ xuất báo cáo.
* **Thuật toán Tự động Xếp Ca (Auto-Scheduler Engine)**:
  * Cân đối tổng giờ làm việc công bằng giữa các nhân viên.
  * Tự động kiểm tra nhân viên có thuộc cửa hàng đó không (`EmployeeStore`).
  * Tránh xung đột ca: Không xếp 2 ca đè giờ nhau hoặc 2 ca liên tiếp thiếu thời gian nghỉ tối thiểu (ví dụ: làm ca đêm hôm trước không được xếp ca sáng sớm hôm sau).
  * Đảm bảo đủ định biên nhân sự của cửa hàng.
* **Vận hành Ca thực tế**:
  * **Điều chỉnh giờ làm: Tăng ca & Giảm trừ giờ (`ShiftOvertime`)**:
    * **Hỗ trợ 2 chiều linh hoạt**:
      * 🟢 **Tăng ca (+)**: Đăng ký làm thêm giờ, hỗ trợ ca ngoài định mức (+0.5h, +1h, +1.5h, +2h, +3h...).
      * 🔴 **Giảm trừ giờ làm (-)**: Trừ bớt giờ làm của nhân viên do đi trễ, về sớm, hoặc nhân viên xin làm ít giờ hơn (ví dụ: ca chuẩn 3 tiếng nhưng xin làm 2 tiếng -> hệ thống ghi nhận -1.0h).
    * **Giao diện Modal Điều chỉnh Thông minh (`OvertimeModal`)**:
      * **Bộ chọn dạng Segmented Control**: 2 tab riêng biệt `[+ Tăng ca]` (xanh lục) và `[- Trừ giờ]` (đỏ rose).
      * **Tự động nhận diện dấu âm**: Nếu người dùng gõ trực tiếp `-1` hoặc `-0.5` vào ô nhập, hệ thống tự động nhận diện và chuyển sang tab "Trừ giờ" mà không bị báo lỗi.
      * **Giao diện Tối giản & Tập trung**: Người dùng nhập trực tiếp số giờ cần điều chỉnh, loại bỏ các nút chọn nhanh để tránh rối mắt; ô nhập số giờ hỗ trợ định dạng số thập phân (bước nhảy `0.25h`), tự động nhận diện dấu âm/dương.
      * **Khung Xem trước Kết quả Tính công Trực quan (Live Preview)**: Hiển thị ngay công thức: `Ca chuẩn: X giờ` → `Điều chỉnh: ±Y giờ` → `Giờ thực tế tính công: Z giờ`.
    * **Hiển thị Trực quan trên Lịch Xếp ca (`ScheduleCalendar`)**:
      * Sử dụng phong cách chữ nghiêng nét mỏng tinh tế (`text-[11px] italic text-slate-500 dark:text-neutral-300`), không chiếm diện tích ô ca và giữ bố cục lịch nhỏ gọn:
        * Giờ tăng ca (+): `Nguyễn Văn A +1.5h` (chữ nghiêng xám slate thanh mảnh).
        * Giờ giảm trừ (-): `Trần Thị B ` kèm `-1h` đỏ rose (`text-rose-600 dark:text-rose-400`, chữ nghiêng nét mỏng) để nhận diện nhanh trường hợp đi trễ / về sớm.
      * Thao tác Quản trị: Rê chuột (`hover`) lên hàng để hiển thị icon sửa (cây bút) và xoá (dấu x) nhanh chóng.
    * **Đồng bộ Bảng Tổng hợp Công & File Excel**:
      * Tự động cộng/trừ đại số vào tổng giờ làm của nhân viên (`totalHours = actualHours + overtimeHours`), đảm bảo số liệu tính lương luôn chính xác 100%.
  * **Ghi nhận Vi phạm (`ShiftFault`)**: Ghi nhận đi trễ, về sớm, vắng mặt, số phút trễ, trừ điểm thi đua / tiền phạt.
  * **Ghi chú ngày (`ScheduleDayNote`)**: Tạo ghi chú nhắc việc trên từng ngày:
    * **Mặc định không có màu**: Ghi chú mới hoặc chưa chọn màu mặc định là "Không màu" (trong suốt), không làm đổi màu nền của cột ngày và ô ca làm việc.
    * **Nút mở chọn màu (Apple style)**: Nút tròn với viền quang phổ cầu vồng 360 độ (`conic-gradient`), viền đen ngăn cách, và lõi tròn hiển thị màu đang chọn (hoặc gạch chéo đỏ nếu không có màu).
    * **Bảng chọn màu chuẩn Apple iOS / macOS**:
      * Header: Công cụ hút màu (Pipette/EyeDropper), tiêu đề "Màu", nút đóng "✕".
      * Hai tab chuyên biệt: **"Lưới"** (Ma trận bảng màu 12 cột x 10 hàng với hàng trên cùng là dải 12 sắc độ Grayscale từ trắng đến đen và 9 hàng sắc độ) và **"Quang phổ"** (Canvas 2D gradient quang phổ tương tác với vòng tròn định vị kéo thả).
      * Bỏ hoàn toàn thanh trượt "Độ mờ".
      * Thanh công cụ chân bảng: Ô vuông xem trước màu lớn ở góc trái, nút chọn nhanh "Không màu", hàng lưu các màu ưa thích kèm nút `+` lưu màu tùy chỉnh vào `localStorage`.
  * **Yêu cầu Phê duyệt (`ScheduleApprovalRequest`)**: Nhân viên gửi yêu cầu đổi ca cho nhau -> Quản lý duyệt -> Lịch tự động hoán đổi.

---

## 9. PHÂN HỆ 6: HÀNG HÓA, TỒN KHO & ĐƠN ĐẶT NSX

Đường dẫn chính: `/app/[companyId]/hang-hoa` gồm **4 Tab Chuyên biệt**:

### 9.1. Tab 1: Nhập hàng (Đơn đặt NSX & Lô hàng sản xuất) - `?tab=import`
* **Mục đích**: Quản lý quy trình từ khi gửi đơn đặt hàng gia công đến xưởng may (NSX), theo dõi tiến độ sản xuất, QC kiểm tra chất lượng tại xưởng, tách lô lỗi và nhập kho chính thức.
* **Thanh công cụ Toolbar**:
  * Ô tìm kiếm: Tìm theo Mã PO, Mã Lô, Tên NSX, Tên sản phẩm.
  * Bộ lọc trạng thái: Đang sản xuất (`IN_PRODUCTION`), Đang QC (`QC_INSPECTION`), Quá hạn giao (`OVERDUE`), Có hàng hư trả NSX (`PARTIAL_RETURN`), Đã nhập kho xong (`COMPLETED`).
  * Nút **`Quản lý NSX`**: Mở popup quản lý danh sách xưởng may/nhà cung ứng.
  * Nút **`+ Tạo đơn đặt NSX`**: Mở popup tạo phiếu đặt xưởng PO với nhiều sản phẩm & biến thể cùng lúc.
* **Quy trình Vòng đời Đơn đặt xưởng & Lô hàng**:
  1. **Khởi tạo đơn (PO Creation) & Tự động Mở In Tem Dán Lô**: Chọn NSX (đã khai báo Quốc gia / Xuất xứ và Mã NSX 3 số), Ngày đặt hàng (OD), Ngày hẹn giao (ED), thêm danh sách sản phẩm & biến thể, nhập số lượng đặt -> Hệ thống tự động sinh Mã PO (`PO-YYYYMMDD-XXX`) và **Mã Lô / Xuất xứ (`batchCode`)** theo chuẩn **`[Mã Quốc Gia ISO]-[Mã NSX]-[Đợt]`** (VD: `CN-893-01`, `VN-412-02`, `JP-015-03`) thông qua `generateOriginBatchCode` trong `sku-engine.ts`, đồng thời hiển thị xem trước trực tiếp Mã Lô ngay trong form tạo đơn. Ngay khi tạo đơn thành công, hệ thống **tự động mở modal xuất tem dán trực tiếp lên từng sản phẩm (`BatchLabelPrintModal`)** theo đúng số lượng đặt của từng biến thể (nếu phát sinh cảnh báo biến động giá nhập, hiển thị thêm nút `In Tem Dán Lô` / `Áp dụng giá mới & In Tem Lô` ngay trên hộp thoại cảnh báo).
  2. **Theo dõi Sản xuất**: Hiển thị Mã Lô/Xuất xứ kèm huy hiệu Quốc gia ISO (`VN`, `CN`, `JP`, `KR`, `TH`, `US`...), Mã PO, tên NSX + Xuất xứ và cảnh báo màu đỏ nếu ngày hiện tại vượt quá ngày hẹn giao (Overdue). Nút **`In tem lô dán SP`** luôn khả dụng cho mọi trạng thái đơn hàng cả ở bảng danh sách lẫn Modal Chi tiết Lô hàng.
  3. **Kiểm tra Chất lượng (QC Flow)**:
     * Nhập số lượng đạt (QC Pass) -> Tự động cộng vào tồn kho sản phẩm.
     * Nhập số lượng lỗi (QC Defect) -> Hệ thống tự động tách dòng thành lô hàng lỗi trả xưởng (`PARTIAL_RETURN` / `REJECTED_RETURN`) kèm lý do lỗi để xử lý công nợ với xưởng.
  4. **Xuất & In Tem Dán Trực Tiếp Lên Sản Phẩm Theo Lô (`BatchLabelPrintModal`) — Kênh In Tem Chính (2 Chế độ)**:
     * **Chế độ 1 — `Tem Mã Lô dán SP (Code 128)`** (mặc định `35×25mm`, tùy chỉnh linh hoạt): Mã vạch Code 128B dạng `[Barcode]-[Mã Lô]` (VD: `28779094-CN-893-01`) để dán trực tiếp lên từng hộp/túi sản phẩm quản lý lô hàng, kèm hiển thị `SKU: CX1185`, NSX + mã Quốc gia ISO, Ngày đặt/Ngày nhập. Quét trực tiếp mã này tại ô tìm kiếm Tab Tồn kho sẽ lọc tức thì đúng biến thể sản phẩm và tra cứu lịch sử lô.
     * **Chế độ 2 — `Tem Bán Lẻ 3 Mã (SKU + EAN-8 + Lô)`** (mặc định `35×50mm` / `35×60mm` / `50×35mm`): In hàng loạt tem dán/treo bán lẻ trực tiếp lên từng sản phẩm trong lô hàng, tích hợp đồng thời **1. SKU 6 ký tự**, **2. Barcode bán lẻ cố định EAN-8 (quét thẳng tại POS)**, và **3. Mã Lô `PO: CN-893-01` + Giá bán + `MADE IN ...`**.
  5. **Kiểm soát Chống Gian Lận & Nhật ký Lịch sử In Tem Nội Bộ (`/api/products/print-logs` & `PrintHistoryModal`)**:
     * Lưu trữ bất biến (không có API xóa/sửa) vào bảng `ActivityLog` (`module: "products"`, `targetType: "LabelPrint"`, `action: "PRINT_LABEL"`).
     * Mọi lượt bấm in ở **Tab Nhập hàng** (`IMPORT_PO`) và in lại dự phòng ở **Tab Tồn kho** (`INVENTORY_REPRINT`) đều ghi nhận chính xác: **Nhân viên bấm in (ID/Tên/Email/Vai trò từ phiên xác thực server)**, **Thời gian chính xác đến từng giây**, **Nguồn & Loại tem**, **Mã Lô/PO**, **Danh sách chi tiết từng SKU + Barcode + Số lượng tem bấm in** và **Lý do in**.
     * **Cảnh báo vượt định mức & Bắt buộc giải trình**:
       * Trên từng dòng đơn đặt NSX ở Tab Nhập hàng hiển thị lũy kế **`Đã in: X/Y (N lần)`**; tự động đánh dấu cảnh báo đỏ (`isExcessivePrint: true`) khi tổng số tem đã in vượt quá số lượng đặt hàng của lô.
       * Khi in bổ sung/in lại ở Tab Nhập hàng (`previousPrintedCount > 0` hoặc vượt SL đặt) hoặc khi in lại dự phòng ở Tab Tồn kho (tem bị rách/hỏng/mờ mã vạch), hệ thống **bắt buộc người dùng chọn hoặc nhập lý do** trước khi in.
       * Nút **`Lịch sử in tem`** đặt tại cả Tab Nhập hàng và Tab Tồn kho mở `PrintHistoryModal` với 4 thẻ KPI (Tổng lượt in, Tổng tem đã in, In lại từ Tồn kho, Cảnh báo vượt định mức), bộ lọc theo nguồn/cảnh báo và tìm kiếm theo nhân viên/SKU/Mã Lô/Lý do.
* **Quản lý Nhà sản xuất (NSX)**:
  * Quản lý danh sách xưởng may / nhà cung ứng: **Mã NSX 3 chữ số** (VD: `893`), **Quốc gia / Xuất xứ (`country`)** kèm chip chọn nhanh (`Việt Nam`, `Trung Quốc`, `Nhật Bản`, `Hàn Quốc`, `Thái Lan`, `Mỹ`) tự động quy đổi mã ISO 2 chữ (`VN`, `CN`, `JP`, `KR`, `TH`, `US` qua `getCountryIsoCode`), Tên xưởng, SĐT, Mã số thuế, Địa chỉ xưởng.
  * Mã NSX & Quốc gia dùng để ghép **Mã Lô/Xuất xứ (`CN-893-01`)** ở mục Nhập hàng & Tồn kho; **hoàn toàn độc lập** với Barcode bán lẻ (sửa NSX hoặc đổi xưởng gia công **không bao giờ** làm đổi Barcode bán lẻ của sản phẩm).
  * Hỗ trợ Thêm, Sửa, Xóa (tự động gỡ liên kết an toàn).

### 9.2. Tab 2: Sản phẩm (Dòng sản phẩm & Biến thể SKU) - `?tab=products`
* **Mục đích**: Khai báo danh mục sản phẩm của thương hiệu, tự động sinh mã SKU chuẩn và tạo biến thể ma trận Màu x Size.
* **Nguyên tắc Thiết kế Khởi tạo Sạch (Clean Slate Rule)**:
  * Không chứa bất kỳ dữ liệu mẫu cố định (hardcoded preset) nào (Thương hiệu, Chủng loại, Chất liệu, Tên, Giá, Màu sắc, Size đều bắt đầu trống).
  * Người dùng bấm `+ Thêm` Thương hiệu / Chủng loại / Chất liệu theo thực tế của doanh nghiệp.
  * Dữ liệu chủng loại / chất liệu / thương hiệu tự động đồng bộ và lưu trữ vào CSDL.
* **Quy tắc tạo sản phẩm**:
  * Không gán Nhà sản xuất ở bước tạo sản phẩm (NSX chỉ được gán khi tạo Đơn đặt xưởng PO ở Tab Nhập hàng).
* **Thuật toán Sinh mã SKU Chuẩn Adidas 6 Ký Tự (Ngẫu nhiên Không Hậu Tố - `sku-engine.ts`)**:
  * **Cấu trúc tinh gọn chuẩn 6 ký tự (`[2 Chữ cái][4 Chữ số]`, VD: `KG2927`, `HT4812`)**:
    * Sử dụng 24 chữ cái in hoa sắc nét (`ABCDEFGHJKLMNPQRSTUVWXYZ`, loại bỏ `I` và `O` để tránh nhầm với `1` và `0`) kết hợp 4 chữ số `0000–9999` $\rightarrow$ **Dung lượng 5.760.000 mã SKU duy nhất**, loại bỏ hoàn toàn giới hạn cũ theo chủng loại/chất liệu.
    * **Tách biệt hoàn toàn (Decoupled)**: Mã SKU chỉ làm định danh sản phẩm/biến thể, **không** nhúng Chủng loại, Chất liệu, Nhà sản xuất hay Xuất xứ vào trong mã.
    * **1 SKU duy nhất cho mỗi Sản phẩm / Nhóm Phân loại 1 — Phân biệt biến thể con bằng Barcode EAN-8 (Chuẩn Adidas 100%)**:
      * Mọi biến thể con thuộc cùng 1 sản phẩm / cùng Nhân vật / cùng Màu sắc (VD: `Cheers to Us` gồm `Unseal` và `Newseal`, hoặc áo màu Đen gồm size `S`, `M`, `L`) **dùng chung đúng 1 mã SKU 6 ký tự duy nhất** (VD: `CX1185`), và **phân biệt tuyệt đối với nhau bằng mã Barcode bán lẻ cố định EAN-8 riêng biệt** (VD: `Unseal` → `28779094`, `Newseal` → `26542768`).
      * Ràng buộc CSDL (`prisma/schema.prisma`): `@@unique([companyId, barcode])` là định danh duy nhất cấp biến thể (gỡ `@@unique([companyId, sku])`, giữ chỉ mục `@@index([companyId, sku])`).
      * Nếu sản phẩm có nhiều lựa chọn ở Nhóm 1 mang tính dòng/màu/nhân vật (VD: `Cheers to Us`, `Make a Wish`) thì mỗi lựa chọn Nhóm 1 có 1 SKU riêng (`CX1185`, `CX1186`); còn nếu chỉ có 1 nhóm biến thể con (`Size`, `Tình trạng`...) thì tất cả dùng chung 1 SKU và khác nhau hoàn toàn ở Barcode.
      * Tự động chuẩn hóa (`GET /api/products`): Mọi cụm 6 ký tự đã tạo trước đó bị tách SKU ở các biến thể con sẽ tự động gộp về đúng 1 mã SKU duy nhất (giữ nguyên Barcode riêng của từng biến thể).
      * Hỗ trợ nút **`Đổi mã`** trong modal thêm mới (không nhấp nháy khi nhập liệu) và đồng bộ 100% `previewSkus` & `previewBarcodes` khi lưu vào `POST /api/products`.
      * **Khớp biến thể chính xác ở POS, Đơn đặt NSX, QC, Tồn kho & Import Excel**: Luôn ưu tiên khớp theo `productId` hoặc `barcode` (fallback theo `sku + colorName + sizeName`), tem dán Lô Code 128 mã hóa `[Barcode]-[Mã Lô]` (VD: `28779094-CN-893-01`) để phân biệt tuyệt đối từng biến thể dù dùng chung 1 mã SKU.
    * **Tương thích ngược & Nút Chuẩn hóa đồng loạt 1 chạm (`POST /api/products/migrate-sku-barcode`)**:
      * Sản phẩm cũ (SKU 8 ký tự như `BR011201`, `SO011302`) vẫn hoạt động bình thường (`formatClusterSkuDisplay` hiển thị `CX1185` cho chuẩn mới và `BR0112xx` cho dữ liệu cũ).
      * Khi phát hiện trong workspace còn bất kỳ dòng sản phẩm nào dùng SKU cũ (không phải 6 ký tự), bị tách nhiều SKU trong cùng 1 cụm, hoặc thiếu/trùng Barcode EAN-8, thanh công cụ Tab Sản phẩm tự động hiển thị nút **`Chuẩn hóa SKU 6 ký tự (N)`** cho quyền `OWNER`/`ADMIN`. Bấm xác nhận gọi `POST /api/products/migrate-sku-barcode` để chuyển đổi đồng loạt toàn bộ trong 1 transaction: mỗi dòng sản phẩm/nhân vật dùng chung đúng **1 SKU 6 ký tự duy nhất**, giữ nguyên các Barcode EAN-8 hợp lệ (cấp mới cho mã thiếu/trùng), tự động đồng bộ `FactoryOrderItem.sku` & `FactoryOrder.sku` liên kết (không làm mất tồn kho), ghi nhận `ActivityLog`, và tự động ẩn nút ngay sau khi hoàn tất.
  * **Cơ chế Phân loại Động & Khởi tạo Sạch tại Modal Thêm Sản phẩm**:
    * **Khởi tạo trống hoàn toàn**: Không nạp bất kỳ nhóm phân loại mẫu hay chip mẫu nào (như Đen, Trắng, S, M, L...). Mỗi khi mở modal thêm sản phẩm mới, danh sách phân loại luôn bắt đầu trống để người dùng tự do nhập theo đặc thù sản phẩm.
    * Cho phép thêm **tối đa 3 nhóm phân loại** (người dùng tự đặt tên nhóm như Màu sắc, Kích thước, Chất liệu, Dung tích, Hương vị...).
    * **Không giới hạn** số lượng phân loại con trong từng nhóm. Nhập đến đâu sinh chip trực tiếp đến đó kèm nút sửa và xóa nhanh.
    * Tự động tính toán ma trận tổ hợp (Cartesian Product) $N_1 \times N_2 \times N_3$ và hiển thị Bảng xem trước biến thể SKU (6 ký tự chuẩn, không hậu tố) kèm Barcode bán lẻ cố định theo thời gian thực.
  * **Mã gom cụm dòng sản phẩm (`itemCode`)**: Các biến thể tạo chung trong cùng dòng sản phẩm dùng chung `itemCode` (bằng SKU đầu tiên của dòng) để gom nhóm theo Nhóm phân loại 1 trên bảng Sản phẩm & Tồn kho, hiển thị ngắn gọn dạng `KG2927` hoặc `KG2927 – KG2928`.
* **Thuật toán Sinh mã Barcode Bán Lẻ Cố Định EAN-8 (`generateFixedRetailBarcode`) & Tem Bán Hàng Chuẩn 3 Mã (`ProductTagPrintModal`)**:
  * **Cấp Barcode bán lẻ cố định ngay khi tạo sản phẩm mới**: Cấu trúc chuẩn nội bộ GS1 đầu `2`: `[2][6 chữ số duy nhất][1 chữ số Checksum EAN-8]` (VD: `20481925`, dung lượng 1.000.000 mã/công ty). Khi thêm mới sản phẩm, từng biến thể được xem trước & lưu khớp 100% mã Barcode qua `previewBarcodes` tại `POST /api/products`. Mỗi biến thể giữ **1 mã Barcode bán lẻ cố định vĩnh viễn** — thay đổi Nhà sản xuất, nguồn cung hay xuất xứ lô nhập **không bao giờ** làm thay đổi Barcode bán lẻ (không sinh thêm ô mã vạch phụ).
  * **Tự động cấp/chuẩn hóa Barcode cho toàn bộ sản phẩm đã tạo trước đó (Auto-Backfill trong `GET /api/products`)**: Khi tải danh sách sản phẩm, backend tự động phát hiện mọi biến thể đang thiếu mã vạch, sai checksum EAN-8, bị trùng lặp, hoặc mang mã tạm cũ đầu `000...` (`!isValidRetailBarcode(barcode)`) và cấp ngay mã Barcode bán lẻ cố định EAN-8 (`2xxxxxxx`) duy nhất trong một giao dịch `prisma.$transaction`, giữ nguyên tuyệt đối mọi mã Barcode hợp lệ đã có.
  * **Phân tách vai trò In Tem rõ ràng theo nghiệp vụ**:
    * **Tab Sản phẩm**: Chỉ hiển thị **Mã SKU** và **Barcode bán lẻ EAN-8** (chỉ đọc) cho từng biến thể — **không** đặt nút in tem ở Tab Sản phẩm vì tem dán sản phẩm cần gắn kèm **Mã Lô sản xuất**.
    * **Tab Nhập hàng**: Là kênh **in tem chính** (gắn kèm Mã Lô khi tạo đơn đặt NSX qua `BatchLabelPrintModal`).
    * **Tab Tồn kho**: Là kênh **in lại tem dự phòng (`In lại tem`)** đặt trên cả dòng sản phẩm cha lẫn từng biến thể con khi tem trên sản phẩm bị rách/hỏng/mờ mã vạch qua `ProductTagPrintModal`:
      * **Chỉ hiển thị những tem có hàng đang sẵn tồn kho (`quantity > 0`)**, tự động ẩn các biến thể đã hết hàng (`tồn = 0`) và chặn in khống khi sản phẩm hết tồn.
      * **Bộ lọc chọn Nhà sản xuất (NSX)**: Lọc tức thì danh sách các mẫu tem/lô hàng sẵn tồn theo từng Nhà sản xuất (kèm mã quốc gia `CN-893`, `VN-412`...), tự động gắn đúng `PO: [Mã Lô]` và `MADE IN ...` trên tem xem trước.
      * Cho phép chọn số lượng in lại riêng cho từng mẫu tem sẵn tồn, cảnh báo khi số lượng bấm in vượt tồn kho sẵn có, **bắt buộc nhập lý do** và ghi log từng lô vào Nhật ký Kiểm soát Nội bộ.
  * **Tem bán hàng chuẩn 3 mã phong cách Adidas (`ProductTagPrintModal` — In lại dự phòng tại Tab Tồn kho)**: Hiển thị đồng thời **3 loại mã** trên tem treo bán lẻ (3.5×6.0cm mặc định, tùy chỉnh linh hoạt):
    1. **Mã SKU** (6 ký tự, không hậu tố, VD: `KG2927`).
    2. **Mã vạch Barcode bán lẻ cố định** (EAN-8 8 số, VD: `20481925`).
    3. **Mã Lô / PO Xuất xứ** (VD: `PO: CN-893-01` — chọn trực tiếp từ danh sách các đơn nhập/lô hàng liên kết với SKU đó hoặc nhập tay; tự động đồng bộ dòng `MADE IN ...` theo Quốc gia của lô hàng được chọn).
* **Cơ chế Thiết lập Giá Khi Tạo/Sửa Sản Phẩm & Định Giá Tự Động Các Kênh Từ Giá Nhập Dự Kiến**:
  * Modal **"Thêm sản phẩm mới" (`showAddModal`)**, **"Sửa dòng sản phẩm" (`editingGroup`)** và **"Sửa biến thể" (`editingVariant`)**:
    * **Chế độ 1: ✍️ Tự nhập giá ngay (`MANUAL`)**:
      * Khi người dùng điền **Giá nhập cơ sở (`costPrice > 0`)** ngay lúc tạo sản phẩm hoặc cập nhật giá nhập sau khi thêm sản phẩm (dù chưa thêm tồn kho hay tạo đơn nhập hàng NSX), hệ thống lập tức tính toán tự động giá bán gợi ý cho các kênh thông qua `computeEstimatedChannelPricing` kết hợp cấu hình trực tiếp từ `FixedCostConfig` (`/api/finance/fixed-costs`) và `ChannelFeeConfig` (`/api/channel-fee-configs`):
        * **🏪 Cửa hàng (POS) & Website**: Cộng chi phí vận hành cố định phân bổ trên mỗi sản phẩm (`unitFixedCost = totalMonthlyFixedCost / expectedMonthlyUnits`) và chia cho mẫu số có tính cả **Thuế POS/Web** (mặc định `1.5%` gồm `1%` VAT + `0.5%` TNCN, người dùng có thể tùy chỉnh ở tab *Thuế & Phí Sàn*) cùng biên lợi nhuận ròng kỳ vọng (`targetMargin`, mặc định `30%`), làm tròn lên 1.000đ:
          $$\text{Giá POS/Web} = \left\lceil \frac{\text{Giá nhập} + \text{Chi phí cố định/cái}}{1 - (\text{Thuế POS/Web} + \text{Lợi nhuận kỳ vọng})} \times \frac{1}{1000} \right\rceil \times 1000$$
          Đảm bảo sau khi trừ chi phí vận hành và đóng thuế hộ kinh doanh, lợi nhuận ròng thực nhận vẫn đạt đúng `30%`!
        * **🛒 Sàn Shopee**: Tự động bù tỷ lệ phí sàn + thanh toán + thuế (`shopeeRate`, mặc định `23.5%`) + phí hạ tầng/PiShip (`5.700đ`) và biên lợi nhuận kỳ vọng.
        * **🎵 TikTok Shop**: Tự động bù tỷ lệ phí sàn + thuế (`tiktokRate`, mặc định `16.5%`) + phí hạ tầng (`3.000đ`) và biên lợi nhuận kỳ vọng.
        * **Tự động cập nhật đồng loạt toàn bộ sản phẩm khi thay đổi Chi phí cố định hoặc Thuế**: Khi người dùng lưu thay đổi tại **Cấu hình Chi phí vận hành cố định** (`POST /api/finance/fixed-costs`) hoặc **Cấu hình Thuế & Phí sàn** (`PUT /api/channel-fee-configs`), hệ thống tự động tính toán lại và cập nhật `suggestedPrice` + `channelPrices` cho toàn bộ sản phẩm hiện có trong CSDL (`costPrice > 0`), đồng thời giao diện danh sách sản phẩm hiển thị ngay mức giá gợi ý mới kèm nút **`✓ Dùng giá này`** nếu chênh lệch với giá đang bán.
      * Hiển thị bảng gợi ý giá trực quan ngay trong modal với các nút 1-click (`Dùng làm giá bán chính`, `Dùng giá Shopee`, `Dùng giá TikTok`), đồng thời tự động lưu `suggestedPrice` và `channelPrices` vào CSDL.
      * **Định giá Riêng cho từng Phân loại / Biến thể trong cùng Sản phẩm (`Per-Classification / Per-Variant Pricing`)**:
        * **Tại Modal Thêm sản phẩm mới (`showAddModal`)**: Trong *Bảng xem trước biến thể SKU*, khi sản phẩm có từ 2 biến thể trở lên, hệ thống cung cấp cột **Giá nhập riêng (VNĐ)** và **Giá bán riêng / Gợi ý** cho từng tổ hợp phân loại (ví dụ: `Unseal: 240.000đ -> 320.000đ`, `Newseal: 280.000đ -> 374.000đ`). Nếu để trống, biến thể tự động kế thừa Giá nhập cơ sở và Giá bán chung. Khi nhập Giá nhập riêng, hệ thống tự động tính ngay Giá bán gợi ý POS/Web và Sàn TMĐT riêng cho phân loại đó và gửi `variantPrices` lên `POST /api/products`.
        * **Tại Modal Sửa cụm SKU (`editingGroup`)**: Hiển thị bảng *Giá nhập & Giá bán riêng theo từng phân loại*, cho phép điều chỉnh giá nhập/giá bán của từng biến thể độc lập (kèm gợi ý giá POS tự động theo từng dòng) mà không làm ghi đè giá của các biến thể khác trong cụm khi lưu qua `PUT /api/products/batch-update` (`variantPricing`).
        * **Tại Modal Sửa biến thể đơn lẻ (`editingVariant`)**: Khi người dùng thay đổi Giá nhập cơ sở của biến thể, nếu Giá bán chính thức đang để trống hoặc đang khớp với mức giá gợi ý cũ, hệ thống tự động cập nhật Giá bán chính thức theo mức giá gợi ý mới tương ứng.
    * **Chế độ 2: 🤖 Tự động tính từ đơn NSX (`AUTO_FROM_PO`)**: Khởi tạo giá vốn và giá bán bằng 0 kèm nhãn trạng thái `Chờ đơn NSX định giá`.
  * **Hiển thị Trạng thái Giá & Khoảng Giá Theo Biến Thể trên Bảng Sản Phẩm**:
    * **Khoảng Giá nhập (`minCost - maxCost`) & Khoảng Giá bán (`minPrice - maxPrice`)**: Khi các phân loại trong cùng một cụm sản phẩm có giá nhập hoặc giá bán khác nhau (ví dụ `Unseal: 240.000 đ`, `Newseal: 280.000 đ`), dòng cụm sản phẩm cha hiển thị chính xác khoảng giá `240.000 - 280.000 đ` và khoảng giá bán / gợi ý `320.000 - 374.000 đ`.
    * **Áp dụng Giá gợi ý thông minh theo từng Biến thể (`handleQuickApplySuggestedPrice`)**: Khi bấm nút **`✓ Dùng giá này`** trên dòng cụm sản phẩm cha, hệ thống tự động áp dụng mức giá bán gợi ý riêng của từng biến thể dựa trên chính giá nhập của biến thể đó (không lấy giá của biến thể đầu tiên đè lên toàn bộ cụm).
    * Nếu sản phẩm chưa nhập giá bán chính thức (`sellingPrice === 0`) nhưng **đã có giá nhập cơ sở (`costPrice > 0`)**, cột Giá bán không còn hiển thị số `0` kèm `Chờ đơn NSX định giá` nữa mà hiển thị huy hiệu `✨ Đã có gợi ý giá từ giá nhập`, kèm chip **`💡 POS/Web: ... đ`** (có nút **`✓ Dùng giá này`** 1-click) và chip **`🛒 Sàn TMĐT: ... đ`**.
    * Chỉ khi cả `costPrice === 0` và `sellingPrice === 0` mới hiển thị nhãn `Chờ đơn NSX định giá`.
  * **Cảnh báo Biến động Giá Khi Nhập Hàng Thực Tế (`poPriceVarianceAlerts`)**:
    * Khi người dùng tạo Phiếu đặt NSX (`POST /api/factory-orders`) và điền giá nhập thực tế, hệ thống tự động đối chiếu đơn giá vốn thực tế (`itemUnitCost`) với giá nhập cơ sở ban đầu (`prod.costPrice`).
    * Nếu chênh lệch lớn ($\ge 5\%$ hoặc $\ge 15.000\text{ ₫}$):
      1. Lưu lịch sử đối chiếu vào `costBreakdown` (`previousEstimatedCost`, `actualImportCost`, `costVarianceAmount`, `costVariancePercent`, `hasCostVarianceAlert: true`).
      2. Hiển thị ngay **Modal Cảnh báo Chênh lệch Giá nhập thực tế** liệt kê chi tiết từng biến thể SKU: Giá nhập cơ sở cũ, Giá nhập thực tế mới, Mức chênh lệch (`+/- %` và `VNĐ`), Giá bán gợi ý mới cho POS/Web và Sàn TMĐT, kèm nút 1-click **`Áp dụng ngay Giá bán POS/Web mới`**.
      3. Trên bảng danh sách ở Tab Sản phẩm, hiển thị huy hiệu cảnh báo màu đỏ bên dưới cột Giá nhập (`⚠️ +X% (Dự kiến: ...đ)`) và làm nổi bật nút cập nhật giá mới cho đến khi người dùng xác nhận áp dụng.
* **Quản lý Dòng sản phẩm & Cụm Phân loại Động (Grouped by Tier 1 Classification Cluster)**:
  * Khi tạo một sản phẩm có nhiều lựa chọn ở Nhóm phân loại 1 (VD: 3 màu Vàng, Trắng, Đen hoặc các Nhân vật khác nhau), hệ thống tự động tách thành **các cụm dòng độc lập** tương ứng.
  * Các biến thể trong cùng một cụm được gom theo `itemCode` + Nhóm phân loại 1, hiển thị mã cụm qua `formatClusterSkuDisplay` (`KG2927 – KG2928` cho chuẩn 6 ký tự mới, hoặc `BR0112xx` cho dữ liệu cũ).
  * **Hiển thị Nhãn Phân Loại Động (`Dynamic Classification Tier Labels`)**:
    * Hệ thống tự động trích xuất tên nhóm phân loại từ `classificationAttributes` của sản phẩm (`tier1Label`, `tier2Label`) thông qua hàm `getProductTierLabels` để hiển thị động thay vì cố định chữ "Màu sắc" và "Size".
    * Ví dụ khi người dùng đặt tên Nhóm 1 là **Nhân vật** và Nhóm 2 là **Tình trạng**:
      * Huy hiệu trên dòng sản phẩm chính hiển thị: `Nhân vật: Boundary (13)` và dòng phụ hiển thị: `2 tình trạng (Unseal, Newseal)`.
      * Khi mở rộng bảng chi tiết biến thể SKU (Accordion) ở cả **Tab Sản phẩm** và **Tab Tồn kho**, tiêu đề cột tự động hiển thị **`NHÂN VẬT`** và **`TÌNH TRẠNG`**.
      * Trong các hộp thoại **Sửa cụm SKU (`editingGroup`)**, **Sửa biến thể (`editingVariant`)**, **Tạo đơn đặt xưởng PO** và **Ô tìm kiếm sản phẩm (`ProductSearchCombobox`)**, toàn bộ nhãn trường nhập liệu và badge đều tự động hiển thị đúng tên nhóm phân loại người dùng đã đặt (chỉ fallback về `"Màu sắc"` / `"Màu"` và `"Size"` đối với sản phẩm cũ không có `classificationAttributes`).
      * Khi cập nhật biến thể hoặc thêm biến thể mới trong cụm (`PUT /api/products/[id]` và `PUT /api/products/batch-update`), hệ thống tự động bảo toàn tên nhóm phân loại trong `classificationAttributes` và tính mã SKU động chuẩn xác.
  * Click vào dòng để mở rộng (Accordion) xem bảng chi tiết từng biến thể với mã SKU chính xác.
  * **Quản lý, Phóng to Xem & Chỉnh sửa / Cắt xén Ảnh Cụm Sản phẩm (`ProductImageCell` & `ProductImageEditorModal`)**:
    * Trên từng dòng cụm sản phẩm ở cả **Tab Sản phẩm** và **Tab Tồn kho**:
      * **Khi đã có ảnh**:
        1. Click vào phần ảnh sẽ mở **Trình xem phóng to (Lightbox Zoom 50%–400%)** cho phép cuộn chuột phóng to, kéo di chuyển ảnh và chuyển nhanh sang chế độ chỉnh sửa.
        2. Khi rê chuột vào ô ảnh, thanh công cụ nổi tối giản theo phong cách ApexFlow (nền tối bán trong suốt có viền mờ) hiển thị **2 biểu tượng**:
           * **Biểu tượng Chỉnh sửa / Cắt xén (`Crop`)**: Mở hộp thoại **Chỉnh sửa hình ảnh sản phẩm (`ProductImageEditorModal`)** hỗ trợ phóng to/thu nhỏ (`50%–300%` bằng nút `+`/`-`, thanh trượt hoặc cuộn chuột), kéo ảnh để căn chỉnh, kéo khung cắt xanh với lưới 1/3 và 8 nút co giãn (tỷ lệ `1:1 Vuông`, `Tự do`, `4:3`, `3:4`), **Xoay 90°**, **Lật ngang**, **Lật dọc**, **Hoàn tác / Làm lại (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, `Ctrl+Y`)**, **Đặt lại**, chọn ảnh khác từ máy, cùng khung **Xem trước trực tiếp** (cả bản lớn lẫn bản thu nhỏ hiển thị trên bảng). Khi đang ở chế độ chỉnh sửa, click khoảng trống bên ngoài không tự tắt bảng (chỉ đóng khi bấm Đóng / Lưu ảnh / X).
           * **Biểu tượng Thùng rác (`Trash2`)**: Xóa ngay ảnh hiện tại của cụm sản phẩm (`PUT /api/products/batch-update` với `imageUrl: null`) để ô ảnh trở về trạng thái trống, giúp người dùng bấm chọn tải ảnh mới trực tiếp.
      * **Khi chưa có ảnh (hoặc vừa bấm xóa)**: Rê chuột hiển thị nút **`Thêm ảnh`**, click để chọn ảnh mới từ thiết bị.
      * **Tối ưu & Lưu trữ bền vững**: Ảnh sản phẩm khi tải lên `POST /api/upload/s3` với `purpose="product"` được tự động giữ nguyên tỷ lệ gốc (tối đa `1024×1024`, `fit: "inside"`, định dạng WebP chất lượng `88%` qua `sharp`) để giữ độ sắc nét khi phóng to và cắt xén, sau đó lưu vào `/uploads/logos/...` (hoặc S3 Object Storage) và cập nhật đồng bộ trường `imageUrl` cho toàn bộ biến thể trong cụm qua `PUT /api/products/batch-update`.
  * **Sửa / Xóa theo Cụm**: Cho phép chỉnh sửa hoặc xóa nhanh toàn bộ các biến thể của riêng cụm đó hoặc xóa toàn bộ dòng sản phẩm.

### 9.3. Tab 3: Tồn kho (Live Inventory & Sổ kho) - `?tab=inventory`
* **Mục đích**: Kiểm soát số lượng hàng tồn kho thực tế của từng mã SKU và theo dõi hàng sắp về từ các đơn xưởng PO.
* **Quy chuẩn hiển thị đồng bộ với Tab Sản phẩm**:
  * **Hình ảnh đại diện sản phẩm**: Hiển thị ảnh sắc nét theo từng cụm sản phẩm ở cột đầu tiên.
  * **Phân cụm theo Nhóm phân loại 1**: Gom nhóm theo `itemCode` + Nhóm phân loại 1 (VD: Màu sắc / Nhân vật).
  * **Mã SKU Cụm**: Hiển thị qua `formatClusterSkuDisplay` (`KG2927` / `KG2927 – KG2928` cho SKU 6 ký tự mới; `BR0112xx` cho SKU cũ).
  * **Bảng chi tiết biến thể con (Accordion)**: Liệt kê chi tiết từng biến thể với SKU 6 ký tự, mã vạch bán lẻ cố định EAN-8, số lượng tồn kho thực tế, số lượng sắp về hàng, trạng thái kho và nút **`Chi tiết Lô`**.
  * **Hộp thoại Chi tiết Lô Hàng & Xuất Xứ (Inventory Lookup Drawer)**: Hiển thị đầy đủ lịch sử các lô hàng nhập vào kho của SKU kèm **Mã Lô/Xuất xứ (`CN-893-01`)**, Mã PO, Nhà sản xuất & Quốc gia xuất xứ, Ngày đặt (OD), Ngày nhập (RC), số lượng và trạng thái từng lô.
* **Cơ chế cập nhật tự động**:
  * Tự động cộng dồn số lượng thực nhận sau khi hoàn tất kiểm tra QC (QC Pass) từ Tab Nhập hàng.
  * Cảnh báo tồn kho dưới mức an toàn (`minStock` $\le 5$ hoặc hết hàng $= 0$).
  * Thanh tìm kiếm quét nhanh mã vạch Barcode EAN-8 hoặc mã SKU để tra cứu tức thì.

### 9.4. Tab 4: Khuyến mãi & Chương trình Ưu đãi (Flash Sale, Combo, Mua kèm Deal Sốc & Quà tặng) - `?tab=promotions`
* **Mục đích**: Quản lý tập trung các chiến dịch khuyến mãi bán hàng, bao gồm 3 loại hình khuyến mãi chủ chốt:
  1. **Chương trình giảm giá (Product Discount / Flash Sale)**: Giảm giá trực tiếp theo % hoặc theo số tiền cố định trên từng sản phẩm hoặc biến thể độc lập.
  2. **Combo khuyến mãi (Bundle Deal)**: Mua kết hợp nhiều sản phẩm trong danh mục combo để hưởng chiết khấu ưu đãi bậc thang theo số lượng (% giảm, số tiền giảm hoặc đồng giá combo cố định).
  3. **Mua kèm deal sốc (Add-on Deal) & Mua để nhận quà (Free Gift)**: Khi khách mua sản phẩm chính sẽ được mở khóa mua kèm sản phẩm phụ với giá sốc hoặc được tặng quà miễn phí (0đ).
* **Kiến trúc CSDL Multi-Tenant (`Promotion` & `PromotionItem`)**:
  * Bảng `Promotion`: `id`, `companyId`, `name`, `type` (`DISCOUNT`, `COMBO`, `ADDON_DEAL`), `subType`, `startDate`, `endDate`, `isActive`, `orderLimit`, `addonLimit`, `tiers` (JSON lưu các bậc ưu đãi combo), `description`.
  * Bảng `PromotionItem`: `id`, `companyId`, `promotionId`, `productId`, `itemType` (`DISCOUNT`, `COMBO_PRODUCT`, `MAIN`, `ADDON`), `originalPrice`, `discountType`, `discountValue`, `specialPrice`, `promoStock`, `purchaseLimit`, `isActive`.
  * Ràng buộc cách ly dữ liệu: `companyId` bắt buộc trên mọi bản ghi, `onDelete: Cascade` và đánh chỉ mục `@@index([companyId])`.
* **Giao diện & Tính năng Chi tiết 3 Phân hệ Khuyến mãi**:
  1. **Chương trình giảm giá (`DiscountCampaignForm`)**:
     * **Thông tin cơ bản**: Tên chương trình, thời gian bắt đầu và kết thúc (datetime-local).
     * **Thiết lập hàng loạt**: Cho phép chọn nhiều sản phẩm cùng lúc để áp dụng nhanh % giảm giá (`%GIẢM`), số lượng khuyến mãi (không giới hạn hoặc nhập số lượng), giới hạn mua tối đa của mỗi khách hàng, hoặc xóa hàng loạt.
     * **Bảng sản phẩm phân nhóm theo Cụm dòng cha (Parent Grouping)**: Gom nhóm các biến thể theo dòng sản phẩm cha (hiển thị ảnh, tên cụm, tổng số biến thể, checkbox chọn cả cụm, nút xóa cụm).
     * **Biến thể SKU con**:
       * Hiển thị Tên biến thể, Mã SKU, nhãn `Bán hết` nếu kho $= 0$.
       * Cột Giá gốc (VNĐ).
       * Cột Giá sau giảm (VNĐ, tự ngắt dấu chấm hàng nghìn `formatThousandDots`): Khi sửa giá sau giảm, hệ thống tự động tính ngược lại % giảm giá: $\text{discountPercent} = \text{round}\left((1 - \frac{\text{Giá sau giảm}}{\text{Giá gốc}}) \times 100\right)$.
       * Cột Giảm giá (`%GIẢM`): Có nhãn `HOẶC` giữa 2 phương thức. Khi sửa % giảm giá, hệ thống tự động tính lại Giá sau giảm: $\text{Giá sau giảm} = \text{round}\left(\text{Giá gốc} \times (1 - \frac{\text{discountPercent}}{100})\right)$.
       * Kho hàng hiện tại.
       * Cột Số lượng sản phẩm khuyến mãi & Cột Giới hạn đặt hàng (Không giới hạn hoặc tùy chọn số).
       * Công tắc Bật/Tắt hoạt động độc lập theo từng biến thể.
  2. **Combo khuyến mãi (`ComboCampaignForm`)**:
     * **Thông tin cơ bản**: Tên Combo (tối đa 25 ký tự, đếm ký tự `0/25`, phụ đề *"Tên của Combo Khuyến Mãi này sẽ không được hiển thị cho người mua"*), thời gian bắt đầu và kết thúc.
     * **3 Hình thức Combo**:
       * **Giảm giá theo %**: Cấu hình các mức ưu đãi bậc thang: Mức 1: "Mua $X$ sản phẩm để được giảm $Y\%$", Mức 2: "Mua $X+1$ sản phẩm để được giảm $Y+N\%$ (kèm hướng dẫn *"Cần giảm nhiều hơn hoặc bằng $Y\%$")*, nút `+ Thêm mức ưu đãi`, nút xóa từng mức.
       * **Giảm giá theo số tiền**: "Mua $X$ sản phẩm để được giảm $Z$ đ" (có ngắt dấu chấm hàng nghìn).
       * **Giảm giá đặc biệt (Đồng giá Combo)**: "Mua $X$ sản phẩm với giá $P$ đ".
     * **Giới hạn đặt hàng**: Số lượng combo tối đa một khách hàng được đặt (mặc định 10).
     * **Bản xem trước Phone Mockup**: Khung điện thoại mô phỏng trực quan nhãn khuyến mãi *Bundle Deal* hiển thị cho khách hàng.
     * **Danh sách Sản phẩm trong Combo**: Nút `+ Thêm sản phẩm`, thanh thao tác hàng loạt (*Bật hàng loạt*, *Tắt hàng loạt*, *Xóa hàng loạt*), bảng sản phẩm hiển thị ảnh, tên, SKU, giá gốc, tồn kho, công tắc Bật/Tắt và nút xóa.
  3. **Mua kèm deal sốc & Mua để nhận quà (`AddonDealForm`)**:
     * **2 Tab lựa chọn loại deal**: `[ Mua Kèm Deal Sốc ]` và `[ Mua Để Nhận Quà ]`.
     * **Thông tin cơ bản**: Tên Deal Sốc (tối đa 50 ký tự), thời gian áp dụng, giới hạn số lượng mua kèm trên mỗi sản phẩm chính (mặc định 1).
     * **Phần 1 - Sản phẩm chính**: Nút `+ Thêm sản phẩm chính`, bảng danh sách sản phẩm chính kích hoạt ưu đãi.
     * **Phần 2 - Sản phẩm mua kèm / Quà tặng**: Nút `+ Thêm sản phẩm mua kèm / quà tặng`. Nếu là deal sốc, cho phép nhập Giá mua kèm ưu đãi (VNĐ); nếu là Quà tặng, cố định mức giá $0$ đ (Miễn phí).
  4. **Trung tâm quản trị Khuyến mãi (`PromotionsManager`)**:
     * Thanh tab phân loại: *Tất cả*, *Chương trình giảm giá*, *Combo khuyến mãi*, *Mua kèm deal sốc*.
     * Bộ lọc trạng thái: *Tất cả*, *Đang diễn ra* (huy hiệu xanh lá), *Sắp diễn ra* (huy hiệu xanh dương), *Tạm dừng* (huy hiệu hổ phách), *Đã kết thúc* (huy hiệu xám).
     * Ô tìm kiếm theo tên chương trình, mã SKU, tên sản phẩm.
     * Nút dropdown `+ Tạo chương trình khuyến mãi` mở trực tiếp form tạo tương ứng.
     * Bảng danh sách với công tắc Bật/Tắt nhanh (`PATCH /api/promotions/[id]`), nút Chỉnh sửa (mở form với đầy đủ dữ liệu cũ), và nút Xóa (`DELETE /api/promotions/[id]`).

### 9.5. Quản lý Bộ sưu tập / Mùa vụ (Product Collections & Seasons)
* **Mục đích**: Phân loại và gom nhóm sản phẩm theo các chiến dịch ra mắt, mùa vụ kinh doanh (ví dụ: "Thu Đông 2026", "Summer Vibes", "Xuân Hè", "Đồ ngủ mặc nhà"...).
* **Quy tắc Mã định danh Thông minh `/[Chữ][Số][Số]` (Smart Collection Code)**:
  * Cấu trúc: Bắt đầu bằng dấu `/`, tiếp theo là 1 chữ cái in hoa ngẫu nhiên (`A-Z`) và 2 chữ số ngẫu nhiên (`00-99`) (ví dụ: `/A01`, `/B42`, `/T26`, `/X99`).
  * Đảm bảo duy nhất không trùng lặp trong doanh nghiệp. Hỗ trợ nút "Đổi mã" (re-roll) sinh ngẫu nhiên mã khác.
  * **Đột phá UX tìm kiếm**: Khi người dùng gõ `/` vào ô tìm kiếm, hệ thống nhận diện ngay là đang tìm kiếm theo Bộ sưu tập/Mùa vụ và hiển thị tất cả sản phẩm thuộc BST mà không trùng lẫn với mã SKU sản phẩm. Khi gõ mã cụ thể (ví dụ `/A01`) hoặc tên BST, hệ thống lọc tức thì chính xác các sản phẩm tương ứng.
* **Độc lập với mã SKU**: Không ghép mã BST vào mã SKU của sản phẩm (giữ nguyên cấu trúc mã SKU 6 ký tự chuẩn Adidas).
* **Phạm vi áp dụng & Tương tác**:
  * **Modal "Thêm sản phẩm mới"**: Chọn BST từ dropdown hoặc bấm `+ Thêm mới BST` để tạo nhanh với mã tự sinh; cho phép Sửa (Pencil) và Xóa (Trash2) BST trực tiếp trong dropdown.
  * **Modal "Chỉnh sửa cụm" & "Chỉnh sửa biến thể"**: Bổ sung trường chọn BST để gán hoặc thay đổi BST cho toàn bộ cụm sản phẩm hoặc từng biến thể.
  * **Bộ lọc Toolbar**: Dropdown lọc theo BST `-- Tất cả bộ sưu tập --` song song với bộ lọc Chủng loại trong Tab Sản phẩm.
  * **Hiển thị Badge**: Hiển thị badge BST đẹp mắt dạng `[/A01] Thu Đông 2026` ngay dưới tên dòng sản phẩm ở cả Tab Sản phẩm và Tab Tồn kho.

### 9.6. Công Cụ Định Giá Bán Tự Động & Bóc Tách Chi Phí Đa Kênh (Smart Product Pricing Engine)
* **Mục đích**: Tự động tính toán mức giá bán niêm yết tối ưu cho từng kênh phân phối (Sàn TMĐT Shopee, TikTok Shop, Lazada vs Ngoại sàn POS Cửa hàng, Website, Facebook, Zalo) dựa trên cấu trúc bóc tách chi phí thực tế và % lợi nhuận mong muốn, đồng thời bảo đảm giá niêm yết ổn định không bị thay đổi liên tục khi giá nhập qua các lô hàng khác nhau có biến động.
* **1. Phân loại Cấu thành Chi phí (Cost Breakdown Structure)**:
  * **Sản phẩm Tự sản xuất / Gia công (`MANUFACTURED`)**:
    * Chi phí nguyên phụ liệu (`rawMaterialCost` - vải chính, vải lót, chỉ may, nút, phụ kiện,...).
    * Tiền công gia công (`manufacturingCost` - công cắt, may, in, thêu, hoàn thiện sản phẩm).
    * Cước vận chuyển về kho (`shippingCost` - vận chuyển nguyên phụ liệu hoặc thành phẩm từ xưởng).
    * Chi phí bao bì, nhãn mác (`packagingCost` - túi zip, hộp carton, thẻ bài/tag, tem phụ).
    * Chi phí phát sinh / hao hụt (`otherCost`).
    * $\Rightarrow$ **Giá vốn cơ sở (Base Cost)** = `rawMaterialCost + manufacturingCost + shippingCost + packagingCost + otherCost`.
  * **Sản phẩm Nhập sẵn / Thương mại (`PURCHASED`)**:
    * Giá nhập hàng gốc từ xưởng / nhà cung cấp (`importPrice`).
    * Cước vận chuyển về kho (`shippingCost`).
    * Chi phí bao bì, tem phụ (`packagingCost`).
    * Chi phí khác (`otherCost`).
    * $\Rightarrow$ **Giá vốn cơ sở (Base Cost)** = `importPrice + shippingCost + packagingCost + otherCost`.
* **2. Cơ chế Ổn Định Giá & Xử lý Biến động Lô Hàng (Multi-Batch Smoothing)**:
  * **Vấn đề thực tế**: Mỗi đợt đặt xưởng hoặc nhập hàng (`FactoryOrder`) có thể có đơn giá khác nhau (do giá nguyên liệu biến động theo mùa, số lượng đặt hàng khác nhau), nhưng giá bán sản phẩm niêm yết cho khách hàng không được phép thay đổi liên tục để giữ uy tín thương hiệu và tuân thủ chính sách sàn.
  * **Giải pháp ApexFlow**:
    * Tự động liên kết và truy vấn lịch sử toàn bộ các lô hàng xưởng (`FactoryOrder` / `FactoryOrderItem`) đã nhập kho của sản phẩm/SKU.
    * Thống kê: Tổng số lượng nhập, tổng chi phí, Đơn giá lô gần nhất, Đơn giá lô cao nhất / thấp nhất.
    * Tự động tính **Giá Vốn Bình Quân Gia Quyền (Weighted Average Cost - WAC)**:
      $$\bar{C} = \frac{\sum (\text{Số lượng nhập}_i \times \text{Đơn giá lô}_i)}{\sum \text{Số lượng nhập}_i}$$
    * **Bộ chọn cơ sở giá vốn (Cost Baseline Strategy Selector)**:
      1. *Định mức cấu thành hiện tại (Current BOM Breakdown)*.
      2. *⭐ Giá vốn bình quân các lô (Weighted Average Batch Cost)* [Khuyên dùng để giữ giá niêm yết ổn định].
      3. *Giá vốn lô gần nhất (Latest Batch Cost)*.
* **3. Quy tắc Vàng: Chi phí sàn theo % luôn nhân với GIÁ BÁN ($P$), KHÔNG nhân với Giá Vốn ($C$)**:
  * Các loại phí sàn (Phí cố định 16%-18%, Phí xử lý giao dịch 5%-6%, Thuế GTGT 1%, Thuế TNCN 0.5%, Voucher Xtra) đều bị sàn TMĐT khấu trừ trực tiếp trên Doanh số bán ra ($P$).
  * **Phương trình cân bằng dòng tiền**:
    $$P = C + F_{\text{fixed}} + (r_{\text{channel}} + r_{\text{ops}}) \times P + r_{\text{profit}} \times P$$
  * **Công thức toán tính Giá bán đề xuất**:
    * **Chế độ 1: % Lợi nhuận trên Giá Bán (Margin $r_{\text{profit}}$)** [Chuẩn tài chính & E-commerce]:
      $$P = \frac{C + F_{\text{fixed}}}{1 - (r_{\text{channel}} + r_{\text{ops}} + r_{\text{profit}})}$$
    * **Chế độ 2: % Lợi nhuận trên Giá Vốn (Markup $m_{\text{profit}}$)** [Buôn sỉ / Bán lẻ truyền thống]:
      $$P = \frac{C \times (1 + m_{\text{profit}}) + F_{\text{fixed}}}{1 - (r_{\text{channel}} + r_{\text{ops}})}$$
* **4. Định giá Đa Kênh (Sàn TMĐT vs Ngoại Sàn)**:
  * **Ngoại sàn (Cửa hàng POS, Website, Zalo, Facebook)**:
    * Phí sàn = `0đ`.
    * Phí giao dịch / thanh toán = `0%` (hoặc phí quẹt thẻ POS nếu có).
    * Thuế = Kê khai riêng theo Thông tư 40/2021/TT-BTC nếu có cấu hình.
    * $\to$ Hệ thống tính ra mức giá bán cạnh tranh nhất để đạt cùng mức % lợi nhuận mong muốn.
  * **Sàn TMĐT (Shopee Thường, Shopee Mall, TikTok Shop, Lazada)**:
    * Tự động lấy cấu hình phí sàn thực tế từ `ChannelFeeConfig` của doanh nghiệp (Shopee Mall: 18% cố định + 6% GD + 1.5% thuế + 2.700đ PiShip + 3.000đ hạ tầng; Shopee Thường: 16% cố định + 6% GD + 1.5% thuế + PiShip + hạ tầng; TikTok Shop: 10% cố định + 5% GD + 1.5% thuế).
    * Tự động bù đắp toàn bộ phí sàn vào giá bán để lợi nhuận thực nhận về ví đạt chuẩn xác 100% mục tiêu.
* **5. Quy tắc Làm tròn Giá bán (Retail Pricing Psychology)**:
  * Hỗ trợ 4 chế độ làm tròn:
    * Làm tròn đến 1.000đ (vd: `250.000đ`).
    * Làm tròn đến 5.000đ (vd: `255.000đ`).
    * Làm tròn đến 10.000đ (vd: `260.000đ`).
    * Giá tâm lý đuôi 9 (Charm Pricing: `199.000đ`, `249.000đ`, `299.000đ`, `349.000đ`...).
* **6. Giao diện & Luồng Định Giá Bán Tự Động Từ Nhập Hàng Đến Bán Hàng**:
  * **Bước 1: Cấu hình Chi phí Vận hành Cố định tại Tab Chi phí (`/app/[companyId]/tai-chinh?tab=chi-phi`)**:
    * Thẻ **"Cấu hình Chi phí Vận hành Cố định & Định biên Phân bổ" (`FixedCostConfigCard`)**:
      * Cho phép nhập các chi phí cố định thực tế hàng tháng:
        * 🏢 Tiền thuê mặt bằng / Cửa hàng (`rentCost`).
        * 👥 Quỹ lương nhân sự cố định (`payrollCost`).
        * ⚡ Tiền điện, nước, internet (`utilitiesCost`).
        * 📦 Tiền thuê kho bãi (`warehouseCost`).
        * 💼 Chi phí cố định khác / Hành chính (`otherCost`).
      * Nhập **Sản lượng bán dự kiến hàng tháng (`estimatedMonthlySales`)** (mặc định 1.000 sản phẩm/tháng).
      * Hệ thống tự động tính ra **Chi phí cố định phân bổ trên từng sản phẩm**:
        $$F_{\text{fixed}} = \frac{\text{Tổng chi phí cố định hàng tháng}}{\text{Sản lượng bán dự kiến hàng tháng}}$$
        *(Ví dụ: 30.000.000đ chi phí / 1.000 sản phẩm = +30.000đ/cái)*.
  * **Bước 2: Bóc tách Chi phí & Định Giá Gợi Ý Tự Động Theo Từng Cụm Dòng Sản Phẩm Khi Đặt Xưởng (Tab Nhập hàng)**:
    * Khi bấm **"+ Tạo đơn đặt xưởng" (`showAddPoModal`)**:
      * **1. Cơ chế Phân cụm Sản phẩm Tự động theo Dòng sản phẩm (`itemCode`)**:
        * Mỗi cụm đại diện cho 1 dòng sản phẩm chính (gom tự động theo `itemCode` + Loại/Chủng loại sản phẩm đã chọn, fallback về 5 ký tự đầu cho mã nhập tay chưa liên kết).
        * Khi người dùng thêm dòng biến thể thuộc sản phẩm khác, hệ thống **tự động tách thành một cụm sản phẩm riêng biệt**.
        * Cho phép thêm nhiều biến thể vào cùng một cụm thông qua nút **`[+ Thêm biến thể SKU]`** hoặc tạo sản phẩm mới thông qua **`[+ Thêm sản phẩm mới vào đơn]`**.
      * **2. Tối ưu Giao diện Bảng Biến Thể & Định Dạng Tone Xám Trung Tính (Neutral Charcoal UI)**:
        * Khi chọn sản phẩm từ danh mục, hệ thống tự động nhận diện Màu sắc và Kích thước, hiển thị dạng badge gọn gàng (`Màu: Vàng`, `Size: L`), loại bỏ hoàn toàn các ô input nhập liệu màu/size rườm rà.
        * **Cột Đơn giá vốn/cái không nhập liệu (Read-only)**: Người dùng chỉ nhập ô **Tổng tiền nhập** cho từng dòng biến thể (hoặc nhập giá gộp nguyên chiếc cả cụm), hệ thống tự động tính toán và hiển thị đơn giá vốn/cái ở dạng văn bản chỉ đọc tinh tế kèm nhãn `Tự chia/cái`.
        * **Chuẩn hóa Tone Màu Xám Trung Tính (Neutral Charcoal Palette)**:
          * Toàn bộ hiệu ứng làm mờ và lớp phủ backdrop modal trên toàn hệ thống chuyển sang `bg-black/75 backdrop-blur-md` loại bỏ hoàn toàn ánh xanh lam (bluish tint) của Tailwind Slate/Indigo.
          * Bảng danh sách, viền, thẻ cụm dùng dải màu xám trung tính (`border-neutral-200 dark:border-neutral-800`, `bg-neutral-100/90 dark:bg-[#202025]`, `bg-[#151518]`).
        * **Ẩn Chữ Ghi Chú Dài & Tích Hợp Icon Dấu Chấm Than Siêu Nhanh (`FastInfoTooltip`)**:
          * Loại bỏ các đoạn văn bản hướng dẫn dài chiếm diện tích tại tiêu đề modal, tiêu đề bảng, ghi chú cột và khu vực bóc tách chi phí.
          * Chuyển toàn bộ ghi chú chức năng thành icon dấu chấm than `(!)` (`AlertCircle`) với con trỏ bàn tay (`cursor-pointer`).
          * **Cơ chế Nổi Tuyệt Đối (React Portal & Viewport Clamping)**: Tooltip được render trực tiếp vào `document.body` qua `createPortal` với tọa độ tính toán động `position: fixed`, hoàn toàn không bị cắt (clip) bởi các thẻ cha có `overflow: hidden` hay `overflow: auto/scroll`.
          * **Tính toán chống tràn màn hình & Tự động lật hướng**: Tính toán vị trí theo thời gian thực: tự động lật hướng lên/xuống nếu sát mép trên/dưới; tự động ép lề trái/phải (`clamping`) khi icon nằm sát cạnh màn hình để hộp thông tin luôn hiển thị 100% trọn vẹn, không bao giờ bị che khuất.
          * **Độ rộng thích ứng & Xuống dòng linh hoạt**: Độ rộng tự co giãn linh hoạt (`w-auto max-w-[min(340px,calc(100vw-32px))] sm:max-w-[400px] whitespace-normal break-words`), câu ngắn giữ nguyên 1 dòng, câu dài tự động xuống hàng êm ái, dễ đọc trên mọi kích thước trình duyệt.
        * **Mở Rộng Không Gian Modal Trên Màn Hình Lớn & Thanh Cuộn Ngang Thông Minh**:
          * Modal tạo đơn NSX và chi tiết lô hàng mở rộng linh hoạt theo màn hình (`w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl 2xl:max-w-7xl`), giúp bảng biến thể hiển thị đầy đủ 100% dữ liệu và nút bấm trên màn hình lớn mà không bị ép hẹp.
          * **Thanh Cuộn Ngang Chuẩn Xác Trên Màn Hình Nhỏ (`table-scrollbar`)**: 
            * Thiết lập `min-w-[780px]` cho bảng để giữ trọn vẹn khoảng cách và nội dung các cột khi cửa sổ trình duyệt bị thu hẹp.
            * Thay thế cơ chế `transparent` cũ bằng thanh cuộn 8px có track và thumb hiển thị rõ ràng (`rgba(161, 161, 170, 0.5)`).
            * Khi người dùng rê chuột vào bảng hoặc hàng sản phẩm (`onMouseEnter`), thanh trượt ngang lập tức phát sáng nổi bật (`table-scrollbar-hovered`), giúp người dùng nhận biết tức thì và thao tác cuộn mượt mà. Kèm theo dòng chỉ báo `(↔ Cuộn ngang để xem đủ cột)` tinh tế trên màn hình nhỏ.
        * **Bảng Biến Thể Căn Chỉnh Dọc Ngang Chuẩn Xác & Đồng Bộ Chiều Cao**:
          * Toàn bộ ô bảng (`th`, `td`) căn giữa trục dọc (`align-middle`), tiêu đề chống tràn chữ (`whitespace-nowrap`), chiều cao các ô nhập liệu và hộp hiển thị đơn giá vốn đồng bộ chính xác 32px (`h-8`).
          * Cột Đơn giá vốn/cái tự động tính (không cho nhập tay, bỏ chữ phụ bên dưới để giữ độ cao hàng đồng đều tuyệt đối).
        * **Ô Tìm Kiếm Sản Phẩm Thông Minh & Gợi Ý Biến Thể Như Google (`ProductSearchCombobox`)**:
          * Thay thế thẻ `<Select>` tĩnh bằng component tìm kiếm thông minh tái sử dụng chuẩn mực (`src/components/products/product-search-combobox.tsx`).
          * **Cơ chế gợi ý thời gian thực như Google**:
            * Khi click vào ô: Dropdown lập tức mở ra danh sách gợi ý phía dưới với độ trễ 0ms.
            * Nhập đến đâu gợi ý đến đó: Tìm kiếm tức thì theo **Tên sản phẩm**, **Màu sắc** hoặc **Mã SKU**, hỗ trợ chuẩn hóa tiếng Việt không dấu (`removeVietnameseTones`) lẫn có dấu.
          * **Gợi ý ngữ cảnh thông minh (Context-Aware Variant Suggestions)**:
            * Khi người dùng đã chọn sản phẩm A ở một ô trong cụm, khi click vào các ô tiếp theo trong cùng cụm, hệ thống tự động ưu tiên đưa toàn bộ các **biến thể còn lại của sản phẩm A** lên đầu bảng gợi ý kèm nhãn `✨ Biến thể cùng sản phẩm (Tên SP)`.
            * Các biến thể đã chọn trong cụm được đánh dấu `Đã thêm` để người dùng không chọn trùng hoặc nhanh chóng chọn nốt các size/màu còn thiếu trong 1 click.
          * **Trải nghiệm hiển thị cao cấp & Không bị che khuất**:
            * Render qua `createPortal(..., document.body)` với tọa độ `position: fixed` và `z-[99999]`, hoàn toàn không bị tràn hay cắt (clip) bởi `overflow-x-auto` của bảng.
            * Tự động lật hướng lên/xuống nếu sát mép màn hình, tự động ép lề tránh tràn biên.
            * Hỗ trợ điều hướng bàn phím đầy đủ (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`), có nút `x` xóa nhanh để tìm sản phẩm khác.
            * **Mẫu dùng chung (Reusable Pattern)**: Được đóng gói độc lập để tái sử dụng trên toàn hệ thống (Bán hàng POS, Tạo đơn xưởng PO, Nhập hàng, Kiểm kho).
        * Trang bị thanh công cụ phân bổ nhanh: *Nhập giá gộp nguyên chiếc cho cả cụm (áp dụng khi NSX báo 1 giá chung cho cả cụm nhiều màu/size)* kèm nút `[Chia đều]`.
      * **3. Bóc tách Chi phí Tùy chỉnh Linh hoạt (Dynamic Custom Costs - Hàng Ngang Đầy Đủ)**:
        * Không chia cứng 2 nút "Hàng nhập sẵn" hay "Tự sản xuất/gia công", mà cung cấp mô hình linh hoạt 100%:
        * Bên dưới mỗi cụm sản phẩm có khu vực **"Bóc tách chi phí & Phí phát sinh"** với nút **`[+ Thêm chi phí]`** và tooltip giải thích cách bóc tách nguyên phụ liệu & gia công.
        * **Mỗi chi phí chiếm trọn vẹn 1 hàng ngang (100% width)**: Ô tên chi phí mở rộng tối đa (`flex-1 min-w-0`) giúp hiển thị và nhập thoải mái các tên chi phí dài (vải chính cotton 100%, tiền công may hoàn thiện, in ấn lụa 2 mặt, cước vận chuyển...), ô số tiền rộng rãi dễ đọc kèm nút xóa gọn gàng.
      * **4. Bộ Tính Toán & Định Giá Bán Gợi Ý Riêng Cho Từng Cụm Mặt Hàng**:
        * $\text{Tổng chi phí cụm} = \sum (\text{Giá nhập các biến thể}) + \sum (\text{Chi phí tùy chỉnh trong cụm})$.
        * $\text{Giá vốn TB / cái} = \frac{\text{Tổng chi phí cụm}}{\text{Tổng số lượng biến thể trong cụm}}$.
        * Tự động cộng chi phí cố định phân bổ $F_{\text{fixed}}$ (mặt bằng, kho bãi, nhân sự) từ Tab Chi phí và tính theo **% Lợi nhuận kỳ vọng / giá vốn** (mặc định **30%**, kèm ghi chú *"Khuyến khích trên 30%"*):
          * **Giá bán gợi ý POS / Web**: $P_{\text{pos}} = \frac{\bar{C} + F_{\text{fixed}}}{1 - \text{Margin}}$ (làm tròn 1.000đ).
          * **Giá bán gợi ý Sàn TMĐT**: $P_{\text{shopee}} = \frac{\bar{C} + F_{\text{fixed}}}{1 - (\text{Phí sàn } 23.5\% + \text{Margin})}$ (bù đắp phí sàn & thuế).
      * Khi bấm **"Tạo đơn NSX & In Tem Lô"**: Hệ thống lưu toàn bộ cấu trúc chi phí các cụm vào `FactoryOrder`, đồng thời **tự động cập nhật `costPrice` và `suggestedPrice` vào bảng `Product`** cho từng biến thể trong CSDL.
  * **Bước 3: Hiển thị Giá Gợi Ý & Quyền Quyết Định Tuyệt Đối Tại Tab Sản Phẩm**:
    * Loại bỏ hoàn toàn nút máy tính giá bán rời rạc trên Toolbar tab Sản phẩm để giữ thanh công cụ tối giản, tinh tế.
    * **Tại Bảng Danh Sách Sản Phẩm (Dòng Cụm Sản phẩm & Dòng Biến thể SKU)**:
      * Cột Giá bán hiển thị giá hiện tại, bên dưới có huy hiệu: `💡 Gợi ý: {suggestedPrice} đ` kèm nút bấm nhanh **`[✓ Dùng giá này]`**.
      * **Nếu người dùng đồng ý**: 1-click nút `[✓ Dùng giá này]` để cập nhật ngay lập tức giá bán cho sản phẩm/biến thể.
      * **Nếu người dùng không đồng ý**: Có toàn quyền tùy chỉnh thủ công, nhập bất kỳ giá bán nào mong muốn trong form Sửa cụm sản phẩm (`editingGroup`) hoặc Sửa biến thể (`editingVariant`).
    * **Tại Form Sửa Sản phẩm & Biến thể**:
      * Bên dưới ô Giá bán hiển thị khung gợi ý nổi bật: `💡 Gợi ý từ đơn NSX: {suggestedPrice} ₫` cùng nút `[Dùng giá này]` để điền nhanh nếu muốn.

---

## 10. PHÂN HỆ 7: CÀI ĐẶT DOANH NGHIỆP, THÀNH VIÊN & GIAO DIỆN

Đường dẫn: `/app/[companyId]/cai-dat`
* **Hồ sơ Doanh nghiệp**:
  * Cập nhật và xóa Logo doanh nghiệp (hover để tải ảnh mới hoặc bấm nút xoá đỏ). Tự động nén ảnh WebP và có cơ chế xử lý lỗi `onError` fallback tránh vỡ ảnh.
  * Đổi tên doanh nghiệp trực tiếp (nút `Pencil` inline chuyển tiêu đề thành ô nhập liệu nhanh với các nút Lưu / Huỷ tiện lợi), xác thực quyền `OWNER` / `ADMIN` qua API `PUT /api/settings/company`.
  * Hiển thị mã định danh Workspace ID (slug) cố định để phục vụ tra cứu và tích hợp.
* **Cài đặt Giao diện (Theme Preferences)**:
  * Lựa chọn trực tiếp 3 chế độ: ☀️ Giao diện sáng, 🌙 Giao diện tối (Neutral Charcoal & True Black), 💻 Tự động theo hệ điều hành (OS).
  * Hiển thị trạng thái đang kích hoạt (`Check` icon) và giải thích tương thích.
* **Quản lý Thành viên & Mời người dùng vào Doanh nghiệp**:
  * Mời thành viên mới qua email với tính năng **chỉ định vai trò trực tiếp khi gửi lời mời** (Lựa chọn giữa **"Không có quyền"** và các **Vai trò tùy chỉnh** do doanh nghiệp tự tạo, loại bỏ hoàn toàn các vai trò mặc định cũ).
  * Tích hợp nút **"+ Tạo vai trò"** trực tiếp trong hộp thoại Mời thành viên, cho phép tạo nhanh vai trò mới kèm ma trận phân quyền chi tiết mà không cần thoát ra ngoài. Khi tạo thành công, hệ thống tự động chọn vai trò mới này.
  * **Huỷ lời mời đang chờ (`Cancel Invitation`)**: Bảng "Lời mời đang chờ" cung cấp nút **[Huỷ lời mời]** cho phép Quản trị viên/Chủ sở hữu thu hồi lời mời bất kỳ lúc nào trước khi người nhận đăng nhập.
  * **Tự rời doanh nghiệp (`Leave Company`)**:
    * Trong bảng Thành viên, dòng của tài khoản đang đăng nhập (chính chủ) luôn trang bị nút **[Thoát]** (`LogOut` icon):
      * **Đối với thành viên thường / quản lý (`role !== "OWNER"`)**: Bấm [Thoát] sẽ mở hộp thoại xác nhận rời doanh nghiệp. Khi xác nhận, API `POST /api/companies/leave` sẽ xoá bản ghi `CompanyMember`, giải phóng `user.companyId` và xoá lời mời tương ứng, sau đó điều hướng về trang `/workspaces`.
      * **Đối với Chủ sở hữu (`role === "OWNER"`)**: Bấm [Thoát] sẽ mở hộp thoại **"Chuyển giao quyền & Thoát"**, yêu cầu chỉ định 1 thành viên tiếp quản quyền Chủ sở hữu. Khi thành viên được chọn chấp thuận lời mời, họ sẽ trở thành Chủ sở hữu mới và Chủ sở hữu cũ sẽ **tự động được rời khỏi doanh nghiệp**.
    * Trên trang Không gian làm việc (`/workspaces`), thẻ các doanh nghiệp được phụ trách cũng trang bị nút **[Thoát / Rời doanh nghiệp]** nhanh.
  * **Xoá thành viên triệt để (`Clean Member Deletion`)**: Khi xoá nhân viên khỏi doanh nghiệp, hệ thống xoá bản ghi `CompanyMember`, đồng thời xóa sạch liên kết `user.companyId` và mọi bản ghi lời mời `CompanyInvitation` tương ứng, đảm bảo doanh nghiệp không còn xuất hiện trong trang Không gian làm việc (`/workspaces`) của nhân viên đó và không bị tự động khôi phục.
  * Khi người được mời đăng nhập vào hệ thống, lời mời hợp lệ sẽ tự động được chấp thuận và kế thừa đầy đủ vai trò `companyRoleId` đã được gán sẵn.
* **Quy tắc Đơn sở hữu (Single Owner Rule) & Chuyển giao quyền Chủ sở hữu (Ownership Transfer Workflow)**:
  * Mỗi doanh nghiệp tại mọi thời điểm chỉ có **DUY NHẤT 1 Chủ sở hữu (`role: "OWNER"`)**.
  * **Bảo vệ Chủ sở hữu**: Người không phải Chủ sở hữu (kể cả khi được phân quyền xem/chỉnh sửa tab Cài đặt) **không thể thấy tùy chọn Chủ sở hữu** trong dropdown, **không thể chỉnh sửa hoặc xóa** tài khoản của Chủ sở hữu.
  * **Luồng chuyển giao quyền Chủ sở hữu an toàn (2-way Confirmation)**:
    * Chỉ Chủ sở hữu hiện tại mới có quyền chọn *"👑 Chuyển giao quyền Chủ sở hữu"* cho một thành viên trong danh sách hoặc qua tính năng "Thoát doanh nghiệp".
    * Khi bấm Lưu / Gửi lời mời, hệ thống tạo bản ghi `OwnershipTransfer` ở trạng thái `PENDING` (chưa chuyển quyền ngay).
    * **Khóa gửi lời mời đồng thời**: Khi đang có 1 lời mời chuyển quyền chờ xác nhận, tùy chọn chuyển giao quyền Chủ sở hữu ở tất cả các tài khoản khác sẽ bị **mờ và vô hiệu hóa (`disabled`)**. Chủ sở hữu chỉ có thể mời người khác sau khi đã bấm **Huỷ lời mời** hiện tại hoặc khi người nhận bấm từ chối.
    * **Đối với người được chuyển giao**:
      * *Trường hợp 1 (Đã có quyền vào Cài đặt)*: Nhận thông báo Banner nổi bật ngay phía trên bảng Danh sách thành viên kèm 2 nút **[Tiếp nhận quyền]** và **[Từ chối]**.
      * *Trường hợp 2 (Chưa có quyền vào Cài đặt)*: Hệ thống **đặc cách hiển thị tab Cài đặt & Phân quyền trên Sidebar** (kèm huy hiệu *Lời mời*). Khi click vào, trang **ẩn toàn bộ thông tin quản trị** và **chỉ hiển thị duy nhất Thẻ tiếp nhận lời mời làm Chủ sở hữu**.
    * Khi người nhận bấm **[Tiếp nhận quyền Chủ sở hữu]**: Thực hiện transaction nguyên tử chuyển người nhận thành `OWNER` (toàn quyền) và **tự động xoá tư cách thành viên của Chủ sở hữu cũ khỏi doanh nghiệp**.
* **Quản lý Vai trò Tùy chỉnh (Roles Management) & Phân quyền Chi tiết (Granular Permissions)**:
  * Doanh nghiệp có thể tạo, chỉnh sửa và phân bổ quyền chi tiết theo từng phân hệ (`schedule`, `store`, `products`, `employees`, `shift_config`, `settings`).
  * **Cơ chế Phân quyền Chi tiết theo từng Thành viên (`Per-Member Granular Permissions`)**:
    * Khi mở bảng phân quyền của một thành viên, hệ thống tải chính xác quyền hạn thực tế hiện tại (nếu thành viên chưa tùy chỉnh, hệ thống tự động kế thừa từ Vai trò được gán).
    * Khi quản trị viên điều chỉnh các switch quyền hạn chi tiết cho từng thành viên, hệ thống lưu trực tiếp cấu hình quyền hạn này vào bản ghi `CompanyMember`.
    * Cấu hình phân quyền chi tiết của thành viên có độ ưu tiên cao nhất, áp dụng ngay lập tức trên cả Giao diện (Sidebar, các trang chức năng, các nút thao tác) và toàn bộ các API Backend thông qua `requireAuth` và `hasPermission`.
* **Quản lý Gói cước (Subscription)**: Hiển thị gói dịch vụ (Free, Pro, Enterprise), giới hạn số lượng cửa hàng, nhân viên, dung lượng lưu trữ.
* **Vùng Nguy hiểm (Danger Zone)**: Giải thể doanh nghiệp (`/api/companies/disband`) - Xóa toàn bộ dữ liệu công ty và quan hệ cascade an toàn.

---

### 7.8. Phân hệ 8: Đơn hàng & Bán hàng Đa kênh (Multi-Channel Orders, POS & E-commerce Revenue)
* **Tổng quan Kiến trúc**:
  * Ghi nhận và đối soát toàn bộ đơn hàng từ mọi kênh bán hàng:
    * **Sàn TMĐT (E-commerce)**: Shopee (Shopee Open Platform), TikTok Shop (TikTok Shop Partner API), Lazada.
    * **Bán lẻ tại quầy (POS In-store)**: Bán trực tiếp tại từng cửa hàng, đứng quầy theo ca trực nhân viên.
    * **Mạng xã hội & Giao hàng (Social & Shipping)**: Facebook, Zalo, Instagram (lên đơn COD, tính phí ship và địa chỉ giao hàng).
    * **Website**: Đơn hàng trực tuyến từ ApexFlow Web.
* **Cơ chế Đồng bộ Tồn kho & Đơn hàng Tự động 2 chiều (Bidirectional Real-Time Sync)**:
  * **Trừ tồn kho tức thì (`Real-time Stock Deduction`)**:
    * Khi lên đơn tại POS hoặc khi đơn từ Sàn TMĐT đổ về, hệ thống tự động trừ trực tiếp số lượng tồn kho `stockQuantity` của từng biến thể SKU sản phẩm trong bảng `Product`.
    * Khi đơn hàng bị huỷ (`CANCELLED`), hệ thống tự động hoàn trả lại số lượng tồn kho và cập nhật lại chỉ số khách hàng trong transaction nguyên tử.
  * **Cơ chế Lấy đơn từ Sàn TMĐT**:
    * **Webhook Push API**: Các sàn TMĐT (Shopee, TikTok Shop) gửi dữ liệu đơn hàng thời gian thực tới webhook endpoint của ApexFlow khi khách đặt hàng. Hệ thống tự động tạo đơn và trừ tồn kho ngay lập tức.
    * **Polling / Quét định kỳ**: Tự động quét API mỗi 10-15 phút để đảm bảo không sót đơn hàng.
  * **Cập nhật Tồn kho ngược lên sàn (Outbound Sync)**:
    * Khi bán hàng tại quầy hoặc khi nhập thêm hàng từ xưởng may (`FactoryOrder`), hệ thống tự động gọi API cập nhật tồn kho của sàn theo mã SKU đã liên kết.
* **Giao diện Tab "Đơn hàng" (`/app/[companyId]/don-hang`)**:
  * **Thanh điều hướng Sidebar**:
    * Hiển thị mục **"Đơn hàng"** (`ShoppingBag` icon).
    * Không đặt tab Bán hàng riêng biệt trên sidebar nhằm giữ sự tinh giản tuyệt đối cho menu.
  * **Nút bấm [🛒 Lên đơn Bán hàng (POS)]**:
    * Nút hành động nổi bật trên thanh công cụ của tab Đơn hàng.
    * Khi click sẽ mở trực tiếp màn hình Bán hàng (POS) ở **tab mới độc lập (`target="_blank" rel="noopener noreferrer"`)** tại địa chỉ `/pos/[companyId]`.
  * **Quản lý Doanh thu Kép (Dual Revenue: Doanh thu Tổng GMV & Doanh thu Tiền về Net Payout)**:
    * **Doanh thu Tổng GMV (Gross Merchandise Value)**: Tổng số tiền người mua thực trả cho đơn hàng (đã bao gồm phí ship người mua trả, sau khi trừ voucher của sàn/shop). Là thước đo quy mô doanh số bán lẻ toàn kênh.
    * **Tách biệt Cơ chế Tính Thuế & Tiền về ở Tab Đơn hàng (`/app/[companyId]/don-hang`)**:
      * **Đơn Bán lẻ tại Quầy (POS), Website Trực tuyến, Mạng xã hội (Facebook, Instagram, Zalo)**:
        * **Doanh thu tiền về = Số tiền khách thanh toán (`finalAmount`)**.
        * **Không trừ thuế (GTGT, TNCN) vào tiền về ví ở tab Đơn hàng**. Nghĩa vụ thuế được tách biệt và theo dõi chuyên biệt tại phân hệ **Tài chính > Thuế**.
        * Hiển thị đầy đủ công thức tài chính: `Tổng tiền sản phẩm - Chiết khấu / ưu đãi giảm giá + Phí ship = Tiền khách thanh toán / Thực thu`.
      * **Đơn Sàn TMĐT (Shopee, TikTok Shop, Lazada...)**:
        * **Doanh thu tiền về KHÔNG PHẢI là số tiền khách thanh toán**, mà là số tiền thực tế chuyển về ví sau khi trừ các khoản phí sàn và thuế (nếu người bán ủy quyền sàn đóng thuế).
        * Căn cứ trực tiếp theo file Excel người dùng đẩy vào:
          * **File Bảng kê Quyết toán Shopee (`BK-PS...xlsx`)**: Cột 13 `Tổng tiền đã thanh toán` ghi nhận chính xác 100% doanh thu tiền về ví người bán thực tế sau mọi khấu trừ của sàn.
          * **File xuất đơn giao hàng ngày (`Order.shipping...xlsx`)**: Tự động tính toán tiền về ví sau khi trừ các khoản phí sàn dựa theo cấu hình kênh (`ChannelFeeConfig`).
        * **Nhận diện Ủy quyền Đóng thuế hay Tự đóng thuế của Đơn sàn**:
          * **Trường hợp 1: Người bán ủy quyền cho sàn đóng thuế thay**: Trong file quyết toán Shopee đẩy lên, tại sheet *Doanh thu*, Cột 33 (*Thuế GTGT*) và Cột 34 (*Thuế TNCN*) có số tiền khấu trừ cụ thể (`vat > 0` hoặc `tncn > 0`). Khi đó, hệ thống ghi nhận sàn đã khấu trừ thuế và trừ khoản thuế này vào doanh thu tiền về ví của người bán.
          * **Trường hợp 2: Người bán tự đóng thuế**: Trong file quyết toán Shopee đẩy lên, tại sheet *Doanh thu*, 2 cột Thuế này đều là `0đ`. Sàn không khấu trừ thuế vào tiền về ví của người bán; người bán nhận toàn bộ tiền về ví (chỉ trừ phí sàn) và tự thực hiện nghĩa vụ thuế sau này tại tab **Tài chính > Thuế**.
    * **Công thức & Thông số Phí Sàn / Thuế Mặc định Chuẩn xác**:
      * **Shopee Mall**:
        * Phí cố định: `18%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Phí xử lý giao dịch: `6%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Thuế GTGT: `1%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Thuế TNCN: `0.5%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Phí Dịch Vụ Hạ tầng: `3.000đ` / đơn (Lấy từ sheet *Service Fee Details* hoặc mặc định)
        * Phí dịch vụ PiShip (nếu tham gia): `2.700đ` / đơn (Nếu không tham gia, tính theo phí vận chuyển thực tế nhà bán chịu)
        * Phí hoa hồng tiếp thị liên kết (Affiliate), Phí Voucher Extra (nếu có phát sinh)
      * **Shopee Thường / Yêu thích / Yêu thích+**:
        * Phí cố định: `16%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Phí xử lý giao dịch: `6%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Thuế GTGT: `1%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Thuế TNCN: `0.5%` / (Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop)
        * Phí Dịch Vụ Hạ tầng: `3.000đ` / đơn
        * Phí dịch vụ PiShip (nếu tham gia): `2.700đ` / đơn
      * **Bán lẻ tại Cửa hàng (POS), Website, Mạng xã hội (Facebook, Instagram, Zalo)**:
        * Thuế GTGT: `1%` / tiền khách thanh toán (ghi nhận báo cáo thuế riêng, không trừ tiền về)
        * Thuế TNCN: `0.5%` / tiền khách thanh toán (ghi nhận báo cáo thuế riêng, không trừ tiền về)
        * Phí sàn = `0đ`
      * **TikTok Shop & Các sàn khác**: Sẵn sàng kiến trúc cơ sở dữ liệu `ChannelFeeConfig` để cấu hình mở rộng.
    * **Chuyển giao Quản lý Cấu hình Phí sàn & Thuế**:
      * Nút và bảng cấu hình thuế & phí sàn (`ChannelFeeConfigModal`) đã được chuyển dời hoàn toàn sang phân hệ **Tài chính > Thuế** (`/app/[companyId]/tai-chinh?tab=thue`).
      * Hỗ trợ switch cấu hình rõ ràng cho Shopee: *"Ủy quyền cho sàn khấu trừ thuế khi thanh toán"* vs *"Nhà bán tự nộp thuế (sàn không trừ thuế)"*.
  * **Báo cáo Doanh thu Thu gọn [Chi tiết doanh thu] (Collapsible KPI & Revenue Analytics)**:
    * Mặc định thu gọn nhằm tiết kiệm không gian hiển thị cho bảng quản lý đơn hàng.
    * Nút bấm **"Chi tiết doanh thu"** hiển thị nhanh tổng thực thu (kèm icon `TrendingUp` và mũi tên đóng/mở).
    * Khi click bung ra:
      * **Bộ 4 Thẻ KPI Tài chính Toàn diện**:
        * **Tổng GMV (Khách thanh toán)**: Quy mô doanh thu gộp toàn kênh.
        * **Doanh thu Tiền về (Thực nhận)**: Dòng tiền thực tế đổ về tài khoản doanh nghiệp.
        * **Phí sàn & Thuế đã trừ**: Tổng chi phí nền tảng và thuế đã bị khấu trừ.
        * **Lợi nhuận gộp (Doanh thu tiền về - Giá vốn hàng bán)** kèm tỷ suất lợi nhuận Gross Margin %.
      * **Thanh tỷ trọng Phân bổ Doanh thu Đa kênh**: Thanh progress phân tầng màu (Shopee, TikTok Shop, POS, Facebook, Website) kèm các thẻ kênh bán để lọc nhanh.
  * **Bộ lọc Đa chiều Thời gian thực**:
    * Bộ lọc thời gian nhanh: Hôm nay, 7 ngày qua, Tháng này, Tháng trước, Toàn thời gian.
    * Lọc theo Kênh bán (`channel`), Cửa hàng (`storeId`), Trạng thái đơn (`orderStatus`), Trạng thái thanh toán (`paymentStatus`).
    * Thanh tìm kiếm nhanh theo Mã đơn, Mã đơn trả hàng (`returnOrderCode`), Đơn vị vận chuyển (`carrier`), Tên khách hàng, SĐT, Mã vận đơn hoặc SKU sản phẩm.
  * **Bảng Quản lý Đơn hàng & Modal Chi tiết Hoá đơn**:
    * Hiển thị song song hai cột tài chính: **GMV (Khách trả)** và **Tiền về (Thực nhận)**.
    * Đơn hàng đã qua đối soát từ Bảng kê Shopee hiển thị huy hiệu tím **"Đã đối soát ví"** (`payoutAmount` chính xác 100%).
    * Đơn phát sinh Trả hàng / Hoàn tiền hiển thị huy hiệu đỏ **"Trả hàng"**, Mã đơn trả hàng (`returnOrderCode`) và số tiền hoàn lại (`refundAmount`).
    * Modal xem chi tiết bóc tách toàn bộ bảng kê tài chính: Giá sản phẩm, Trợ giá shop, Phí cố định, Phí dịch vụ, Phí thanh toán, Phí hạ tầng, PiShip, Thuế GTGT, Thuế TNCN, và Hộp tổng kết Doanh thu tiền về ví.
    * Nút In hoá đơn (`window.print()`).
    * Nút Huỷ đơn hàng & Hoàn tồn kho an toàn có xác nhận.
    * Nút Xuất Excel / CSV báo cáo đơn hàng.
  * **Cơ chế Nhập Đơn hàng từ File Excel (Shopee Native Export & Bảng kê Quyết toán Đa Sheet Shopee)**:
    * **1. Hỗ trợ Tệp Bảng Kê Quyết Toán Shopee Đa Sheet (`BK-PS-HCM-T8.26.xlsx`)**:
      * Tự động nhận diện cấu trúc file 4 sheet: `Doanh thu`, `Service Fee Details`, `Adjustment`, `Bao cáo doanh thu`.
      * Bóc tách bảng phí dịch vụ hạ tầng (Phí hạ tầng 3.000đ, Voucher Xtra) từ sheet `Service Fee Details`.
      * Đối soát chi tiết 53 cột từ sheet `Doanh thu`:
        * Tiền về ví người bán thực tế: Cột 13 (`Tổng tiền đã thanh toán`).
        * Nhận diện Trả hàng / Hoàn tiền: Cột 5 (`Mã yêu cầu hoàn tiền`) và Cột 15 (`Số tiền hoàn lại`).
        * Nhận diện Đơn huỷ: Net Payout <= 0đ và Giá sản phẩm <= 0đ.
        * Các khoản thuế GTGT (Cột 33), TNCN (Cột 34), Phí cố định (Cột 27), Phí Dịch Vụ (Cột 28), Phí xử lý giao dịch (Cột 29), PiShip (Cột 31), Đơn vị vận chuyển (Cột 45/46).
      * **Tự động So sánh và Đối soát với Hệ thống (Intelligent Settlement Reconciliation)**:
        * **Cập nhật đơn bị trả hàng & Mã trả hàng**: Tự động chuyển trạng thái đơn hàng sang `RETURNED` và trạng thái thanh toán sang `REFUNDED`, lưu mã yêu cầu hoàn tiền vào `returnOrderCode`, lưu số tiền hoàn vào `refundAmount`, và **tự động hoàn trả tồn kho sản phẩm về kho hàng** nếu đơn trước đó chưa ở trạng thái hoàn hủy.
        * **Cập nhật đơn huỷ**: Tự động chuyển trạng thái đơn sang `CANCELLED` và thanh toán sang `UNPAID`, tự động hoàn trả tồn kho sản phẩm.
        * **Cập nhật đơn hoàn thành quyết toán**: Chuyển trạng thái sang `DELIVERED` và `PAID`, cập nhật chính xác 100% doanh thu tiền về ví `payoutAmount`, phí sàn và thuế thực tế.
        * **Đơn mới chưa có trong hệ thống**: Khởi tạo bản ghi đơn hàng mới trực tiếp từ file quyết toán, liên kết SKU sản phẩm và ghi nhận đầy đủ các thông số tài chính.
    * **2. Tương thích File Xuất Đơn Giao Hàng Gốc từ Shopee (`Order.shipping.YYYYMMDD_YYYYMMDD.xlsx`)**:
      * Hỗ trợ cấu trúc 62 cột xuất đơn giao hàng ngày của Shopee.
      * Tự động gom nhóm đơn nhiều món (Multi-item Orders) theo `orderId`.
      * Tự động tính toán trước dự kiến Phí sàn, Thuế GTGT/TNCN và Doanh thu tiền về dựa trên cấu hình phí sàn của doanh nghiệp (`ChannelFeeConfig`).
      * Bộ lọc khử trùng lặp và cập nhật tiến trình đơn cũ: Khi người dùng xuất file hàng ngày và tải lên, hệ thống tự động nhận diện đơn đã tồn tại để cập nhật trạng thái (`orderStatus`), mã vận đơn (`trackingCode`), đơn vị vận chuyển (`carrier`), mã đơn trả hàng (`returnOrderCode`).
      * Tự động hoàn trả kho nếu đơn chuyển sang `CANCELLED` hoặc `RETURNED`, và trừ lại kho nếu đơn khôi phục từ trạng thái huỷ.
      * Báo cáo kết quả nhập liệu trực quan với danh sách chi tiết các đơn chuyển đổi trạng thái.
* **Giao diện Màn hình "Bán hàng (POS)" Độc lập (`/pos/[companyId]`) - Fullscreen Dedicated POS**:
  * **Không chứa Sidebar Dashboard**: Màn hình thiết kế chuyên biệt toàn màn hình cho thu ngân / nhân viên bán lẻ đứng quầy.
  * **Thanh Header Độc lập**:
    * Logo thương hiệu ApexFlow POS + Huy hiệu *Thu ngân & Bán hàng*.
    * Đồng hồ thời gian thực và chọn nhanh Chi nhánh / Nhân viên thu ngân đứng ca.
    * Chuyển đổi Theme Sáng/Tối.
    * Nút **[Trang Quản Lý]**: Click để quay lại tab Đơn hàng (`/app/[companyId]/don-hang`).
  * **Cột trái (Danh mục Sản phẩm & Tìm kiếm/Barcode)**:
    * Thanh tìm kiếm tức thì theo Tên, SKU hoặc Quét mã vạch Barcode EAN-8.
    * Thanh chuyển đổi danh mục sản phẩm nhanh.
    * Lưới thẻ sản phẩm hiển thị ảnh, tên, SKU, màu sắc, kích thước, giá bán và huy hiệu cảnh báo tồn kho thời gian thực.
    * Thao tác 1-click để đưa sản phẩm vào giỏ hàng.
  * **Cột phải (Giỏ hàng & Thanh toán Đa kênh)**:
    * Chọn Kênh bán hàng (Tại quầy POS hoặc Lên đơn Mạng xã hội / COD).
    * Nhập thông tin Khách hàng (Tự động cập nhật CRM khách hàng thân thiết).
    * Điều chỉnh số lượng (+ / -) và xoá dòng sản phẩm.
    * Chọn Hình thức thanh toán: Tiền mặt, Chuyển khoản QR, Quẹt thẻ, Thu hộ COD.
    * Máy tính tiền thối thông minh cho Tiền mặt với các nút chọn nhanh mệnh giá (50k, 100k, 200k, 500k, Đủ tiền).
    * Nút bấm lớn **"Thanh toán & Trừ Tồn Kho"**: Tự động lưu đơn, trừ tồn kho tức thì và hiển thị hộp thoại in hoá đơn bán hàng.
* **Ma trận Phân quyền Module `revenue`**:
  * `VIEW`: Xem danh sách đơn hàng và báo cáo doanh thu tài chính.
  * `EDIT`: Nhân viên được phép truy cập giao diện Bán hàng (POS) để lên đơn, sửa thông tin đơn hàng.
  * `DELETE`: Huỷ đơn hàng và hoàn trả lại tồn kho (chỉ Quản trị viên và Chủ sở hữu).

---

### 7.9. Phân hệ Thông báo Cá nhân & Lịch sử Thao tác (Notification Center & Audit Trail)

* **Vị trí & Cơ chế Kích hoạt trên Sidebar**:
  * Icon chiếc chuông thông báo (`Bell`) được tích hợp trực tiếp vào thanh Sidebar, nằm **ngay phía trên icon chuyển đổi giao diện Theme (`ThemeToggle`)** ở cả chế độ Sidebar mở rộng lẫn thu nhỏ (collapsed icon-only mode).
  * **Hiệu ứng Chuông rung lắc & Chấm đỏ (Unread Alert)**:
    * Khi có thông báo chưa đọc (`unreadCount > 0`), icon chiếc chuông sẽ tự động lắc (animation `@keyframes bell-ring`) kèm chấm đỏ thông báo nổi bật.
    * Khi người dùng click vào mở bảng thông báo, chấm đỏ sẽ tự động biến mất (được đánh dấu đã đọc `read: true` qua API `/api/user-notifications/mark-read`).
* **Tab 1: "Thông báo" Cá nhân (User-Scoped Notification Widget)**:
  * **Cách ly dữ liệu cá nhân**: Mỗi người dùng / nhân viên chỉ có thể xem được thông báo của riêng tài khoản mình trong công ty.
  * **Định dạng thời gian xuất hiện (Relative Time Ago)**: Mỗi thông báo hiển thị khoảng thời gian xuất hiện trực quan (vd: *"Vừa xong"*, *"6 phút trước"*, *"2 giờ trước"*, *"Hôm qua"*, *"28/08"*) theo phong cách widget thông báo Dynamic Island / iOS.
  * Phân loại cấp độ thông báo (`success`, `warning`, `error`, `info`) kèm icon màu sắc tương ứng.
  * Nút "Xoá tất cả" để người dùng dọn sạch hộp thư thông báo.
* **Tab 2: "Lịch sử thao tác" Hệ thống (System Audit Trail)**:
  * **Cơ chế Phân quyền 4 Cấp độ (4-Tier Permission Matrix)**:
    * `NONE` (Không có quyền): Ẩn hoàn toàn tab "Lịch sử thao tác" trong Notification Popover và API `/api/activity-logs` trả về `403 Forbidden`. Áp dụng mặc định cho các tài khoản nhân viên thường chưa được cấp quyền.
    * `SELF` (Chỉ xem của chính mình): Chỉ hiển thị và cho phép xem các thao tác do chính tài khoản của nhân viên đó thực hiện (`userId === session.user.id` hoặc `userEmail === session.user.email`).
    * `CUSTOM` (Xem của nhân viên/email cụ thể): Cho phép quản trị viên chỉ định danh sách các tài khoản nhân sự cụ thể (`allowedUserIds`) mà nhân viên này được phép xem lịch sử thao tác.
    * `ALL` (Xem toàn bộ): Cho phép xem toàn bộ lịch sử thao tác của mọi thành viên trong toàn doanh nghiệp. Mặc định áp dụng cho `OWNER` và `ADMIN`.
  * **Tính Bất biến của Lịch sử Thao tác (Immutable Audit Trail)**:
    * Lịch sử thao tác là dữ liệu kiểm toán hệ thống bất biến, **tuyệt đối không thể chỉnh sửa hay xoá bỏ** dưới bất kỳ hình thức nào.
  * **Ghi nhận tự động các hành động có tính ảnh hưởng**:
    * Ghi lại tất cả thao tác tạo mới, chỉnh sửa, xoá, phê duyệt, từ chối, huỷ đơn, nhập xuất dữ liệu (`CREATE`, `UPDATE`, `DELETE`, `CANCEL`, `APPROVE`, `REJECT`, `IMPORT`, `EXPORT`) trên toàn bộ các phân hệ (Nhân sự, Cửa hàng, Cấu hình ca, Lịch xếp ca, Hàng hoá, Đơn hàng, Phân quyền cài đặt).
    * **Phân quyền & Vai trò**: Khi cập nhật vai trò / phân quyền thành viên hoặc vai trò tùy chỉnh, hệ thống tự động bóc tách và tóm tắt chi tiết toàn bộ danh sách các quyền được cấp trên từng phân hệ theo tiếng Việt rõ ràng (vd: *Cửa hàng: Xem & Sửa | Nhân sự: Xem danh sách, Xem giờ làm, Chỉnh sửa | Lịch xếp ca: Toàn quyền xếp ca | Lịch sử thao tác: Xem nhân sự chỉ định*).
    * **Cấu hình ca & Định biên nhân sự**: Khi điều chỉnh số lượng nhân viên trong 1 ca (theo thứ trong tuần hoặc theo ngày cụ thể / sao chép tuần / sao chép ngày), hệ thống tự động ghi nhật ký chi tiết gồm tên ca, khung giờ ca, thứ / ngày áp dụng, tên cửa hàng và định biên nhân sự mới.
    * Bỏ qua các hành động xem hoặc chuyển tab của nhân viên để tối ưu dung lượng và hiệu năng.
  * **Thanh tìm kiếm & Lọc phân hệ tức thì**: Tìm kiếm theo tên nhân viên thực hiện, email, đối tượng tác động hoặc lọc theo từng phân hệ cụ thể kết hợp với phạm vi phân quyền đã cấp.
  * **Hộp thoại Xem chi tiết Thao tác (Audit Detail Modal)**:
    * Thời gian thao tác chính xác (ngày, giờ, phút, giây).
    * Thông tin nhân viên thực hiện: Họ tên, Email, Chức vụ.
    * Phân hệ & Loại đối tượng tác động (Target Module & Type).
    * Khối dữ liệu chi tiết có cấu trúc (Payload / Changes) hiển thị các thẻ quyền hạn (badges) và bảng chi tiết tiếng Việt trực quan, đã được giải mã mã CUID sang tên tiếng Việt thực tế.

---

### 7.10. Phân hệ 10: Quản lý Tài chính, Chi phí & Kê khai Thuế Đa kênh (Corporate Finance, Cost Structure & Tax Compliance)
* **Tổng quan Phân hệ**:
  * Phân hệ chuyên biệt phục vụ giám đốc tài chính (CFO), kế toán trưởng và chủ doanh nghiệp quản trị toàn diện dòng tiền, lợi nhuận thực nhận, bóc tách cấu trúc chi phí hoạt động và quản lý nghĩa vụ thuế thương mại điện tử theo quy định pháp luật Việt Nam (**Thông tư 40/2021/TT-BTC**).
  * **Đường dẫn truy cập**: `/app/[companyId]/tai-chinh`
  * **Thanh điều hướng Sidebar**:
    * Nhóm menu cha **"Tài chính"** (icon `Landmark`).
    * Có 3 menu con trực thuộc (Accordion & Flyout menu). **Cơ chế tương tác**: Khi click vào bất kỳ vị trí nào trên thẻ menu cha (icon, tên, mũi tên hoặc khoảng trống thẻ), hệ thống chỉ thực hiện mở rộng / thu gọn (Accordion toggle) danh sách các tab con mà không tự động chuyển hướng trang. Người dùng chỉ chuyển hướng khi chủ động click vào một trong các tab con:
      1. **Doanh thu** (`/app/[companyId]/tai-chinh?tab=doanh-thu`, icon `TrendingUp`): Phân tích GMV vs Tiền về ví, kênh bán và chi nhánh.
      2. **Chi phí** (`/app/[companyId]/tai-chinh?tab=chi-phi`, icon `Receipt`): Giá vốn hàng bán (COGS), phí sàn TMĐT, chiết khấu shop.
      3. **Thuế** (`/app/[companyId]/tai-chinh?tab=thue`, icon `Percent`): Báo cáo kê khai thuế, đối soát thuế sàn khấu trừ vs thuế tự nộp, tích hợp Cài đặt Phí sàn & Thuế.
* **1. Tab "Doanh thu" (`?tab=doanh-thu`) - Phân tích Dòng tiền Doanh thu Toàn diện**:
  * **Bộ 4 Thẻ KPI Doanh thu**:
    * **Tổng GMV (Khách thanh toán)**: Tổng tiền khách thanh toán sau giảm giá + phí ship.
    * **Doanh thu Tiền về ví (Net Payout)**: Số tiền thực tế đổ về tài khoản/ví người bán sau khi trừ phí sàn và thuế (nếu ủy quyền đóng thuế).
    * **Lợi nhuận gộp ước tính (Gross Profit)**: `Doanh thu tiền về ví - Tổng giá vốn hàng bán (COGS)`.
    * **Tổng số đơn hàng**: Tổng số đơn trong kỳ kèm Giá trị trung bình trên mỗi đơn (AOV - Average Order Value).
  * **Thanh phân bổ tỷ trọng Doanh thu Đa kênh**: Biểu đồ trực quan tỷ lệ % doanh thu đóng góp của từng kênh (Shopee, TikTok Shop, POS tại quầy, Website, Facebook, Zalo).
  * **Bảng xu hướng Doanh thu theo Ngày**: So sánh song song giữa GMV và Doanh thu tiền về ví theo từng ngày.
  * **Báo cáo Doanh thu theo Chi nhánh / Cửa hàng**: Đo lường hiệu quả bán hàng của từng cửa hàng vật lý và kênh trực tuyến.
  * **Xuất báo cáo Doanh thu CSV/Excel**: Hỗ trợ tải dữ liệu phân tích doanh thu nhanh chóng.
* **2. Tab "Chi phí" (`?tab=chi-phi`) - Bóc tách Cơ cấu Chi phí Kinh doanh**:
  * **Bộ 4 Thẻ KPI Chi phí Hoạt động**:
    * **Tổng chi phí hoạt động**: `Giá vốn hàng bán (COGS) + Phí sàn TMĐT + Chiết khấu & voucher shop chịu`. Kèm tỷ lệ % tổng chi phí / GMV.
    * **Giá vốn hàng bán (COGS)**: Tổng chi phí nhập hàng từ kho / xưởng theo số lượng sản phẩm bán ra.
    * **Phí sàn TMĐT (Shopee, TikTok Shop, Lazada...)**: Bóc tách rõ Phí cố định, Phí thanh toán / xử lý giao dịch, Phí dịch vụ hạ tầng & PiShip.
    * **Chiết khấu & Voucher Shop**: Tổng giá trị ưu đãi giảm giá và trợ giá do người bán tài trợ.
  * **Thanh tỷ trọng Cơ cấu Chi phí (Cost Structure Bar)**: Hiển thị trực quan tỷ lệ % giữa Giá vốn hàng bán, Phí sàn TMĐT và Khuyến mãi shop.
  * **Bảng Kê Chi tiết Chi phí Đơn hàng & Phân trang**:
    * Bảng liệt kê chi tiết từng đơn hàng: Mã đơn, Kênh bán, Ngày đặt, Doanh thu GMV, Giá vốn COGS, Phí sàn (Phí cố định, Phí GD, Phí dịch vụ), Chiết khấu shop, Tổng chi phí đơn, Tỷ lệ chi phí (%) và Lợi nhuận gộp đơn.
    * Bộ lọc theo kênh bán hàng và theo loại chi phí phát sinh.
    * Xuất báo cáo Chi phí chi tiết dạng Excel/CSV.
* **3. Tab "Thuế" (`?tab=thue`) - Quản lý Kê khai & Tuân thủ Thuế TMĐT**:
  * **Căn cứ Pháp lý & Chính sách Thuế**:
    * Áp dụng theo **Thông tư 40/2021/TT-BTC** và các quy định quản lý thuế TMĐT hiện hành:
      * **Thuế GTGT**: `1.0%` trên doanh thu tính thuế.
      * **Thuế TNCN**: `0.5%` trên doanh thu tính thuế.
      * **Tổng nghĩa vụ thuế**: `1.5%` trên doanh thu tính thuế.
  * **Bộ 4 Thẻ KPI Quản lý Thuế**:
    * **Tổng nghĩa vụ thuế phát sinh**: Tổng số thuế GTGT (1%) và TNCN (0.5%) phát sinh trên toàn bộ các kênh bán hàng.
    * **Thuế sàn TMĐT đã khấu trừ**: Số thuế mà các sàn TMĐT (Shopee, TikTok Shop) đã tự động trừ vào tiền về ví khi người bán chọn ủy quyền cho sàn đóng thuế thay.
    * **Thuế doanh nghiệp cần tự nộp**: Số thuế người bán cần tự kê khai và nộp vào ngân sách nhà nước (bao gồm toàn bộ thuế của đơn POS tại quầy, Website, MXH và đơn sàn TMĐT mà người bán chọn tự nộp thuế).
    * **Doanh thu tính thuế**: Tổng doanh thu làm cơ sở tính thuế trong kỳ tính thuế.
  * **Tích hợp Hộp thoại Cấu hình Thuế & Phí Sàn (`ChannelFeeConfigModal`)**:
    * Nút bấm **[⚙️ Cài đặt thuế & phí sàn]** đặt trực tiếp tại tab Thuế.
    * Cung cấp nút gạt (*Switch Toggle*) rõ ràng cho từng sàn TMĐT:
      * *"Ủy quyền cho sàn khấu trừ thuế khi thanh toán"*: Bật tính năng khấu trừ thuế vào tiền về ví; hệ thống ghi nhận sàn đã nộp thay.
      * *"Nhà bán tự nộp thuế (sàn không trừ thuế)"*: Tắt khấu trừ thuế khỏi tiền về ví; toàn bộ tiền về ví nguyên vẹn sau phí sàn và chuyển số thuế phát sinh sang mục "Thuế tự nộp".
  * **Bảng Kê khai Thuế Chi tiết từng Đơn hàng (Tax Breakdown Table)**:
    * Mã đơn hàng, Kênh bán, Ngày đặt, Doanh thu tính thuế, Thuế GTGT (1%), Thuế TNCN (0.5%), Tổng thuế, Hình thức nộp (*"Sàn đã khấu trừ"* badge xanh lá / *"Tự nộp"* badge vàng cảnh báo).
    * Bộ lọc theo hình thức nộp thuế (Tất cả, Đã khấu trừ, Tự nộp) và theo kênh bán hàng.
    * Nút **[Xuất báo cáo thuế (Excel)]** tải bảng kê khai chuẩn phục vụ nộp báo cáo thuế định kỳ.

---

## 11. PHÂN HỆ QUẢN TRỊ SUPER ADMIN & CẤU HÌNH TAB TÍNH NĂNG HỆ THỐNG (`/admin`)

* **1. Tài khoản Super Admin Tối cao & Phân quyền Đặc quyền**:
  * **Email Định danh Super Admin**: `thanhnamnguyen16091999@gmail.com`.
  * **Trường dữ liệu**: `isSuperAdmin Boolean @default(false)` trong bảng `User`.
  * **Quyền hạn Tối cao**: Toàn quyền truy cập Dashboard Super Admin, quản lý bật/tắt toàn bộ tính năng và tab hệ thống, xem thông kê tổng quan mọi doanh nghiệp, bypass mọi chế độ bảo trì hoặc ẩn để kiểm thử tính năng mới.

* **2. Nút chuyển trang Quản trị tại Màn hình Không gian làm việc (`/workspaces`)**:
  * **Vị trí**: Đặt ngay bên cạnh Icon chuyển đổi giao diện Sáng/Tối (*ThemeToggle*).
  * **Hiển thị có điều kiện**: Chỉ xuất hiện duy nhất khi người dùng đăng nhập bằng email `thanhnamnguyen16091999@gmail.com` hoặc có `isSuperAdmin === true`. Người dùng thông thường hoàn toàn không thấy nút này.
  * **Thiết kế**: Nút bấm badge màu đen/trắng tối giản, icon khiên bảo mật (`ShieldCheck`), nhãn *"Quản trị Admin"*.

* **3. Kiến trúc Bảo mật Đa tầng Chống Đổi URL (Multi-layer URL Tamper Protection)**:
  * **Tầng 1 (Server Component Layout Guard - `src/app/admin/layout.tsx`)**: Chạy trực tiếp trên Server Node.js trước khi render bất kỳ component nào. Kiểm tra `auth()` và hàm xác thực `isSuperAdmin(session.user)`. Bất kỳ ai không phải Super Admin cố tình gõ `/admin` trên URL trình duyệt sẽ bị `redirect("/workspaces")` ngay lập tức, hoàn toàn không rò rỉ bất kỳ HTML hay dữ liệu nào.
  * **Tầng 2 (NextAuth Session & JWT Guard - `src/lib/auth.config.ts` & `src/lib/auth.ts`)**: Tự động nhận diện và khóa chặt cờ `isSuperAdmin`, kiểm tra quyền hạn ngay trong hàm `authorized()`.
  * **Tầng 3 (API Route Controller Guard - `src/app/api/admin/...`)**: Toàn bộ API endpoint quản trị yêu cầu hàm `requireSuperAdminSession()`. Người dùng thường cố tình gửi request sẽ nhận mã lỗi HTTP `403 Forbidden` (`{"error": "Forbidden: Bạn không có quyền truy cập Super Admin."}`).
  * **Tầng 4 (Client UI & Route Guard - `TabMaintenanceModal` & `TabMaintenancePage`)**: Tự động ẩn hoặc hiển thị màn hình bảo trì khi người dùng thông thường cố tình gõ đường dẫn URL của tab đang bảo trì hoặc bị ẩn.

* **4. Tính năng Bật/Tắt & Làm mờ Tab theo Nội dung (`SystemTabConfig`)**:
  * **Bảng dữ liệu Prisma**: `SystemTabConfig` (Model thứ 32 trong hệ thống) gồm các trường:
    * `tabKey`: Khóa định danh tab (e.g. `dashboard`, `store`, `hang-hoa`, `hang-hoa:import`, `tai-chinh`, `tai-chinh:thue`, `cai-dat`...).
    * `status`: Trạng thái hoạt động (`ACTIVE`, `HIDDEN`, `MAINTENANCE`).
    * `badgeText`: Nhãn hiển thị trên tab (`"Đang cập nhật"`, `"Đang bảo trì"`, `"Coming soon"` hoặc chuỗi tùy biến).
    * `message`: Lời nhắn giải thích chi tiết hiển thị cho người dùng khi click vào tab.
    * `testerEmails`: Mảng email danh sách Tester (`String[]`) được Super Admin cấp quyền trải nghiệm tính năng thử nghiệm trước khi mở đại trà.
  * **3 Trạng thái Vận hành**:
    * 🟢 **Bình thường (`ACTIVE`)**: Hiển thị và truy cập đầy đủ các phân hệ.
    * 🟡 **Làm mờ & Khóa (`MAINTENANCE`)**: Tab trong Sidebar bị làm mờ nhẹ (`opacity-60`), xuất hiện thẻ nhãn sinh động (`[Đang cập nhật]`, `[Đang bảo trì]`, `[Coming soon]`). Khi người dùng thường click vào tab, hệ thống không chuyển trang mà bật hộp thoại thông báo `TabMaintenanceModal`. Nếu gõ trực tiếp URL, trang sẽ chuyển hướng về `/app/${companyId}`. Super Admin và các tài khoản trong danh sách **Tester Emails** có thể truy cập bình thường với huy hiệu `[Tester]` để kiểm thử tính năng mới.
    * 🔴 **Ẩn hoàn toàn (`HIDDEN`)**: Tab biến mất 100% khỏi thanh điều hướng của người dùng và chặn URL trực tiếp. Chỉ tài khoản Super Admin và các tài khoản trong danh sách **Tester Emails** mới nhìn thấy với huy hiệu `[Tester]` / `[Ẩn]` để thử nghiệm.
  * 🛡️ **NGUYÊN TẮC BẢO MẬT & PHÂN QUYỀN TỐI CAO (SUPREME PERMISSION HIERARCHY)**:
    * **Ưu tiên Số 1 (Tuyệt đối)**: **Quyền hạn phân quyền nội bộ của Doanh nghiệp (Workspace Permission)**.
      * Ví dụ: Nếu chủ sở hữu/quản lý doanh nghiệp chưa cấp quyền truy cập "Lịch xếp ca" (`schedule`) cho một nhân viên, thì nhân viên đó **TUYỆT ĐỐI KHÔNG THỂ TRUY CẬP ĐƯỢC** (menu tự động bị ẩn khỏi Sidebar, truy cập URL trực tiếp bị chuyển hướng ra ngoài, gọi API bị chặn HTTP 403 Forbidden).
      * Ngay cả khi tab đó đang ở trạng thái `ACTIVE`, hoặc email của nhân viên đó được thêm vào danh sách `testerEmails`, thì quyền nội bộ doanh nghiệp vẫn chặn đứng mọi truy cập nếu nhân viên chưa được doanh nghiệp cấp phép.
    * **Ưu tiên Số 2**: **Trạng thái Tính năng Hệ thống của Admin (`SystemTabConfig`)**.
      * Admin chỉ đóng vai trò là "công tắc hệ thống" (Bật / Tắt / Làm mờ / Mở cho Tester) cho toàn nền tảng.
      * Chỉ những người dùng đã thỏa mãn **Ưu tiên Số 1** (đã được doanh nghiệp cấp quyền) MỚI tiếp tục được xét qua trạng thái hoạt động ở **Ưu tiên Số 2**.
  * 💾 **Cơ chế Hiển thị Nút Lưu Thông minh theo Trạng thái Thay đổi (Dirty-state Tab Saving UI)**:
    * **Khi không có thay đổi**: Nút *"Lưu cấu hình Tab"* được ẩn hoàn toàn để tránh gây hoang mang cho người dùng; thay vào đó hiển thị thẻ trạng thái tinh tế `[✓ Đã lưu (Không có thay đổi)]`.
    * **Khi phát hiện thay đổi (`isDirty`)**: 
      * Thẻ tab lập tức hiển thị huy hiệu `[Chưa lưu]` kèm viền màu vàng/cam (amber) nổi bật để nhắc nhở người dùng.
      * Nút *"Lưu cấu hình Tab"* hiển thị ở trạng thái active (màu cam amber, hiệu ứng thu hút chú ý) kèm nút *"Hủy thay đổi"* ngay bên dưới để hoàn tác 1 chạm về cấu hình trước đó nếu không muốn lưu.
      * Thanh công cụ trên cùng đồng thời hiển thị nút *"Lưu tất cả ({X} thay đổi)"* giúp Admin lưu hàng loạt nhiều tab cùng một lúc.
      * Sau khi lưu thành công, hiển thị thông báo `[✓ Đã lưu thành công]` trong 2.5 giây rồi tự động chuyển mượt mà về trạng thái `[✓ Đã lưu (Không có thay đổi)]`.

* **5. Phân hệ Quản lý Toàn hệ thống với 2 Chế độ Xem & Điều hướng Đối ứng (Cross-Navigation)**:
  * **Chế độ 1: Theo Doanh nghiệp (`AdminCompanyList`)**:
    * Hiển thị danh sách toàn bộ các doanh nghiệp trên hệ thống (Tên, ID không gian, Chủ sở hữu chính, Quy mô thành viên/cửa hàng, Trạng thái).
    * Hỗ trợ tìm kiếm theo tên doanh nghiệp, ID không gian, tên cửa hàng, hoặc email thành viên.
    * Khi click vào 1 doanh nghiệp (hoặc nhấn nút mở rộng): Tự động mở rộng dòng hiển thị danh sách tất cả các chi nhánh/cửa hàng và toàn bộ thành viên trong doanh nghiệp đó (Avatar, Tên, Email, Ngày tham gia, và Huy hiệu vai trò: `Chủ sở hữu OWNER`, `Quản trị viên ADMIN`, `Điều phối ca SCHEDULER`, `Nhân viên EMPLOYEE`, kèm chức danh `companyRole` nếu có).
    * Cung cấp nút chuyển nhanh *"Xem người dùng này"* để nhảy ngay sang xem hồ sơ người dùng đó trong Chế độ 2.
  * **Chế độ 2: Theo Người dùng / Email (`AdminUserList`)**:
    * Hiển thị danh sách toàn bộ người dùng và email trên hệ thống (Avatar, Tên, Email, Huy hiệu `Super Admin` nếu có, Số lượng doanh nghiệp sở hữu, Số lượng doanh nghiệp tham gia, Ngày đăng ký).
    * Hỗ trợ tìm kiếm theo họ tên, email hoặc tên doanh nghiệp.
    * Khi click vào 1 người dùng / email (hoặc nhấn nút mở rộng): Tự động mở rộng hiển thị User ID (với nút Copy 1 chạm) và danh sách tất cả các doanh nghiệp mà người đó sở hữu (`OWNER`) hoặc quản lý/tham gia (`ADMIN`, `SCHEDULER`, `EMPLOYEE`), trạng thái công ty (Hoạt động / Đã giải tán), quy mô thành viên và cửa hàng.
    * Cung cấp nút chuyển nhanh *"Xem chi tiết doanh nghiệp này"* để nhảy ngay sang xem doanh nghiệp đó trong Chế độ 1.

---

## 12. QUY TẮC DUY TRÌ & CẬP NHẬT BẢN THIẾT KẾ NÀY

1. **Tính chất Bất biến của Tài liệu**:
   * File `PROJECT_SPECIFICATION.md` này là **Kim chỉ nam tối cao (Single Source of Truth)** của dự án ApexFlow.
   * Mọi lập trình viên và AI Agent khi làm việc với dự án BẮT BUỘC phải đọc file này trước tiên để hiểu toàn bộ luồng nghiệp vụ.
2. **Quy tắc Cập nhật Liên tục**:
   * Khi người dùng yêu cầu **thêm tính năng mới** -> Bổ sung mô tả chi tiết vào phân hệ tương ứng trong file này.
   * Khi người dùng yêu cầu **sửa đổi hoặc loại bỏ tính năng** -> Lập tức sửa đổi hoặc xóa bỏ phần ghi chú cũ trong file này.
   * File này luôn luôn phản ánh **100% hiện trạng phiên bản mới nhất** của dự án.
