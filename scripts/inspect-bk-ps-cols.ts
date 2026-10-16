import ExcelJS from "exceljs";
import path from "path";

async function inspectColumns() {
  const filePath = path.resolve("./anh man hinh/BK-PS-HCM-T8.26.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const ws = workbook.getWorksheet("Doanh thu");
  if (!ws) {
    console.log("Sheet 'Doanh thu' not found!");
    return;
  }

  console.log("=== SHEET DOANH THU COLUMNS (Row 3) ===");
  const row2 = ws.getRow(2);
  const row3 = ws.getRow(3);
  const sampleRow4 = ws.getRow(4);

  const columns: any[] = [];
  for (let c = 1; c <= ws.columnCount; c++) {
    const parentHeader = row2.getCell(c).value;
    const colHeader = row3.getCell(c).value;
    const sampleVal = sampleRow4.getCell(c).value;
    if (colHeader) {
      columns.push({
        col: c,
        parent: parentHeader || "",
        header: colHeader,
        sample: sampleVal
      });
    }
  }

  console.log(JSON.stringify(columns, null, 2));

  // Let's also check distinct values of "Đơn hàng / Sản phẩm" (Col 2)
  const types = new Set();
  for (let r = 4; r <= Math.min(200, ws.rowCount); r++) {
    const val = ws.getRow(r).getCell(2).value;
    if (val) types.add(val);
  }
  console.log("\nDistinct types in Col 2 (first 200 rows):", Array.from(types));

  // Let's check sheet "Bao cáo doanh thu"
  const summaryWs = workbook.getWorksheet("Bao cáo doanh thu");
  if (summaryWs) {
    console.log("\n=== SHEET BAO CAO DOANH THU ===");
    for (let r = 1; r <= Math.min(20, summaryWs.rowCount); r++) {
      const row = summaryWs.getRow(r);
      const rowVals: any[] = [];
      row.eachCell({ includeEmpty: false }, (cell, col) => {
        rowVals.push({ col, val: cell.value });
      });
      if (rowVals.length > 0) {
        console.log(`Row ${r}:`, JSON.stringify(rowVals));
      }
    }
  }
}

inspectColumns().catch(console.error);
