import ExcelJS from "exceljs";
import path from "path";

async function inspect() {
  const filePath = path.resolve("./anh man hinh/BK-PS-HCM-T8.26.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  console.log("=== WORKBOOK SHEETS ===");
  workbook.worksheets.forEach((ws, idx) => {
    console.log(`Sheet [${idx}] "${ws.name}": ${ws.rowCount} rows, ${ws.columnCount} cols`);
  });

  // For each sheet, let's look at the first 3 rows
  for (const ws of workbook.worksheets) {
    console.log(`\n========================================`);
    console.log(`SHEET: "${ws.name}" (Rows: ${ws.rowCount}, Cols: ${ws.columnCount})`);
    console.log(`========================================`);
    for (let r = 1; r <= Math.min(5, ws.rowCount); r++) {
      const row = ws.getRow(r);
      const cells: any[] = [];
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        cells.push({ col: colNumber, val: typeof cell.value === "object" ? JSON.stringify(cell.value) : cell.value });
      });
      if (cells.length > 0) {
        console.log(`Row ${r} (${cells.length} cells):`, JSON.stringify(cells.slice(0, 20)));
      }
    }
  }
}

inspect().catch(console.error);
