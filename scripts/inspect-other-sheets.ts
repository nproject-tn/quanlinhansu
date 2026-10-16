import ExcelJS from "exceljs";
import path from "path";

async function inspectOtherSheets() {
  const filePath = path.resolve("./anh man hinh/BK-PS-HCM-T8.26.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const feeWs = workbook.getWorksheet("Service Fee Details");
  if (feeWs) {
    console.log("=== Service Fee Details ===");
    for (let r = 1; r <= 10; r++) {
      const row = feeWs.getRow(r);
      const vals: any[] = [];
      row.eachCell({ includeEmpty: true }, (c, col) => vals.push({ col, val: c.value }));
      console.log(`Row ${r}:`, JSON.stringify(vals));
    }
  }

  const adjWs = workbook.getWorksheet("Adjustment");
  if (adjWs) {
    console.log("\n=== Adjustment ===");
    for (let r = 1; r <= 10; r++) {
      const row = adjWs.getRow(r);
      const vals: any[] = [];
      row.eachCell({ includeEmpty: true }, (c, col) => vals.push({ col, val: c.value }));
      console.log(`Row ${r}:`, JSON.stringify(vals));
    }
  }

  // Let's inspect some sample normal orders (with positive payout) in "Doanh thu" sheet
  const revWs = workbook.getWorksheet("Doanh thu");
  if (revWs) {
    console.log("\n=== Sample completed normal order with positive payout ===");
    for (let r = 4; r <= 30; r++) {
      const row = revWs.getRow(r);
      const type = row.getCell(2).value;
      const orderCode = row.getCell(3).value;
      const netPayout = row.getCell(13).value;
      const refundId = row.getCell(5).value;
      if (type === "Order" && Number(netPayout) > 0) {
        console.log(`Row ${r} (Order ${orderCode}): NetPayout=${netPayout}, BuyerPaid=${row.getCell(39).value}, ProductPrice=${row.getCell(14).value}, FixedFee=${row.getCell(27).value}, ServiceFee=${row.getCell(28).value}, Tx Fee=${row.getCell(29).value}, Affiliate=${row.getCell(30).value}, PiShip=${row.getCell(31).value}, VAT=${row.getCell(33).value}, TNCN=${row.getCell(34).value}`);
        break;
      }
    }

    // Also look for an order with refundId (Mã yêu cầu hoàn tiền)
    console.log("\n=== Sample order with refundId ===");
    for (let r = 4; r <= revWs.rowCount; r++) {
      const row = revWs.getRow(r);
      const refundId = row.getCell(5).value;
      if (refundId && refundId !== "-") {
        console.log(`Row ${r}: Order=${row.getCell(3).value}, Type=${row.getCell(2).value}, RefundId=${refundId}, NetPayout=${row.getCell(13).value}, RefundAmount=${row.getCell(15).value}, ProductPrice=${row.getCell(14).value}`);
        break;
      }
    }
  }
}

inspectOtherSheets().catch(console.error);
