import ExcelJS from "exceljs";
import path from "path";

async function printAllHeaders() {
  const filePath = path.resolve("./anh man hinh/Order.shipping.20260820_20260919.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const worksheet = workbook.worksheets[0];
  const row1 = worksheet.getRow(1);
  const list: string[] = [];
  row1.eachCell((cell, col) => {
    list.push(`Col ${col}: ${cell.value?.toString().trim()}`);
  });
  console.log(list.join("\n"));
}

printAllHeaders().catch(console.error);
