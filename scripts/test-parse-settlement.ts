import ExcelJS from "exceljs";
import path from "path";

async function testParseSettlement() {
  const filePath = path.resolve("./anh man hinh/BK-PS-HCM-T8.26.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const serviceFeeWs = workbook.getWorksheet("Service Fee Details");
  const serviceFeeMap = new Map<string, { infraFee: number; voucherXtra: number }>();
  if (serviceFeeWs) {
    for (let r = 3; r <= serviceFeeWs.rowCount; r++) {
      const row = serviceFeeWs.getRow(r);
      const orderId = String(row.getCell(2).value || "").trim();
      if (orderId) {
        serviceFeeMap.set(orderId, {
          infraFee: Math.abs(Number(row.getCell(3).value) || 0),
          voucherXtra: Math.abs(Number(row.getCell(4).value) || 0),
        });
      }
    }
  }
  console.log("Loaded service fee details for orders:", serviceFeeMap.size);

  const revWs = workbook.getWorksheet("Doanh thu");
  if (!revWs) {
    console.log("No 'Doanh thu' sheet!");
    return;
  }

  let totalOrders = 0;
  let returnedOrders = 0;
  let totalNetPayout = 0;
  let totalGMV = 0;

  for (let r = 4; r <= revWs.rowCount; r++) {
    const row = revWs.getRow(r);
    const type = String(row.getCell(2).value || "").trim();
    if (type !== "Order") continue;

    totalOrders++;
    const orderId = String(row.getCell(3).value || "").trim();
    const refundId = row.getCell(5).value;
    const hasRefund = refundId && String(refundId).trim() !== "-";
    const netPayout = Number(row.getCell(13).value) || 0;
    const buyerPaid = Number(row.getCell(39).value) || 0;
    const refundAmount = Math.abs(Number(row.getCell(15).value) || 0);

    totalNetPayout += netPayout;
    totalGMV += buyerPaid;

    if (hasRefund || refundAmount > 0) {
      returnedOrders++;
      if (returnedOrders <= 3) {
        console.log(`Return Order: ${orderId}, RefundId: ${refundId}, RefundAmount: ${refundAmount}, NetPayout: ${netPayout}`);
      }
    }
  }

  console.log(`\nSummary of BK-PS-HCM-T8.26.xlsx:`);
  console.log(`Total Orders: ${totalOrders}`);
  console.log(`Returned/Refunded Orders: ${returnedOrders}`);
  console.log(`Total GMV (Buyer Paid): ${totalGMV.toLocaleString()} VND`);
  console.log(`Total Net Payout: ${totalNetPayout.toLocaleString()} VND`);
}

testParseSettlement().catch(console.error);
