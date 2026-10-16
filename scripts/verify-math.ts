import ExcelJS from "exceljs";
import path from "path";

async function verifyMath() {
  const filePath = path.resolve("./anh man hinh/BK-PS-HCM-T8.26.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const ws = workbook.getWorksheet("Doanh thu");
  if (!ws) return;

  console.log("=== VERIFYING FORMULAS ON REAL SHOPEE DATA ===");

  let matched = 0;
  let totalOrderRows = 0;

  for (let r = 4; r <= Math.min(100, ws.rowCount); r++) {
    const row = ws.getRow(r);
    const type = row.getCell(2).value;
    if (type !== "Order") continue;
    totalOrderRows++;

    const orderId = row.getCell(3).value;
    const netPayout = Number(row.getCell(13).value) || 0;
    const productPrice = Number(row.getCell(14).value) || 0;
    const refundAmount = Number(row.getCell(15).value) || 0;
    const sellerDiscount = Number(row.getCell(23).value) || 0; // Mã ưu đãi do Người Bán chịu
    const fixedFee = Number(row.getCell(27).value) || 0; // Phí cố định
    const serviceFee = Number(row.getCell(28).value) || 0; // Phí Dịch Vụ
    const txFee = Number(row.getCell(29).value) || 0; // Phí xử lý giao dịch
    const affiliate = Number(row.getCell(30).value) || 0; // Phí hoa hồng
    const piShip = Number(row.getCell(31).value) || 0; // Phí dịch vụ PiShip
    const vat = Number(row.getCell(33).value) || 0; // Thuế GTGT
    const tncn = Number(row.getCell(34).value) || 0; // Thuế TNCN
    const buyerPaid = Number(row.getCell(39).value) || 0; // Amount Paid By Buyer
    const sellerShipping = Number(row.getCell(44).value) || 0;

    // Shopee net payout formula:
    // Payout = productPrice + refundAmount + sellerDiscount + fixedFee + serviceFee + txFee + affiliate + piShip + vat + tncn + sellerShipping
    // (Note that in Shopee settlement excel, fees and deductions are negative numbers!)
    const sumOfItems = productPrice + refundAmount + sellerDiscount + fixedFee + serviceFee + txFee + affiliate + piShip + vat + tncn + sellerShipping;

    if (totalOrderRows <= 5) {
      console.log(`\nOrder: ${orderId}`);
      console.log(`  BuyerPaid (GMV): ${buyerPaid}`);
      console.log(`  ProductPrice: ${productPrice}`);
      console.log(`  SellerDiscount: ${sellerDiscount}`);
      console.log(`  Refund: ${refundAmount}`);
      console.log(`  FixedFee: ${fixedFee} (Ratio: ${productPrice ? (-fixedFee / (productPrice + sellerDiscount)).toFixed(4) : 0})`);
      console.log(`  TxFee: ${txFee} (Ratio: ${productPrice ? (-txFee / (productPrice + sellerDiscount)).toFixed(4) : 0})`);
      console.log(`  ServiceFee: ${serviceFee}`);
      console.log(`  Affiliate: ${affiliate}`);
      console.log(`  PiShip: ${piShip}`);
      console.log(`  VAT: ${vat}, TNCN: ${tncn}`);
      console.log(`  NetPayout in file: ${netPayout}`);
      console.log(`  Sum of components: ${sumOfItems} (Diff: ${netPayout - sumOfItems})`);
    }
  }
}

verifyMath().catch(console.error);
