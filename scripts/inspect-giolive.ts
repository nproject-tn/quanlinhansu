import ExcelJS from "exceljs";
import path from "path";

async function inspectShopeeGioLive() {
  const filePath = path.resolve("./anh man hinh/shopehcm_giolive.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  console.log("Sheets:", workbook.worksheets.map(w => w.name));

  const ws = workbook.worksheets[0];
  console.log(`Sheet "${ws.name}": rows=${ws.rowCount}, cols=${ws.columnCount}`);

  for (let r = 1; r <= Math.min(5, ws.rowCount); r++) {
    const row = ws.getRow(r);
    const vals: any[] = [];
    row.eachCell({ includeEmpty: true }, (c, col) => {
      vals.push(`[c${col}]: ${JSON.stringify(c.value)}`);
    });
    console.log(`Row ${r}:`, vals.join(" | "));
  }

  // Let's print all rows summary
  const rows: any[] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const dateVal = row.getCell(1).value;
    const storeVal = row.getCell(2).value;
    const empVal = row.getCell(5).value;
    const shiftVal = row.getCell(7).value;
    const durationVal = row.getCell(10).value;
    if (dateVal || empVal || shiftVal) {
      let dateStr = "";
      if (dateVal instanceof Date) {
        dateStr = dateVal.toISOString().slice(0, 10);
      } else if (typeof dateVal === "string") {
        dateStr = dateVal.slice(0, 10);
      } else if (typeof dateVal === "object" && dateVal !== null && "result" in (dateVal as any)) {
        dateStr = String((dateVal as any).result);
      } else {
        dateStr = String(dateVal);
      }

      rows.push({
        rowNum: r,
        date: dateStr,
        store: storeVal,
        employee: empVal,
        shift: shiftVal,
        duration: durationVal,
      });
    }
  }

  console.log(`\nTotal parsed rows: ${rows.length}`);

  // Extract distinct dates
  const dates = Array.from(new Set(rows.map(r => r.date))).sort();
  console.log("\nDistinct Dates:", dates);

  // Extract distinct shifts
  const shifts = Array.from(new Set(rows.map(r => String(r.shift)))).sort();
  console.log("\nDistinct Shifts:", shifts);

  // Extract distinct employees
  const employees = Array.from(new Set(rows.map(r => String(r.employee)))).sort();
  console.log("\nDistinct Employees:", employees);

  // Group by date to see shifts on each date
  console.log("\n--- Shifts by Date ---");
  for (const d of dates) {
    const onDate = rows.filter(r => r.date === d);
    const shiftSummary = onDate.map(r => `${r.shift} [${r.employee}] (${r.duration}h)`).join(" | ");
    console.log(`${d} (${onDate.length} ca): ${shiftSummary}`);
  }
}

inspectShopeeGioLive().catch(console.error);
