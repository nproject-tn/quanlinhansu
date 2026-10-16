import {
  generateDynamicSku,
  getUniqueItemCode,
  getClassificationOptionCode,
  getColorCode,
  getSizeCode,
} from "../src/lib/sku-engine";

function runTests() {
  console.log("🚀 Testing Dynamic SKU Engine & Capacity Expansion...\n");

  // 1. Test 0 tiers (Single product)
  const sku0 = generateDynamicSku("A", "D", "01", []);
  console.log(`[0 Tiers] SKU: ${sku0} (Length: ${sku0.length})`);
  if (sku0 !== "AD01" || sku0.length !== 4) throw new Error("0 Tiers test failed");

  // 2. Test 1 tier (e.g. Color)
  const c1 = getClassificationOptionCode("Màu sắc", "Đen", 0);
  const sku1 = generateDynamicSku("A", "D", "01", [c1]);
  console.log(`[1 Tier]  SKU: ${sku1} (Length: ${sku1.length})`);
  if (sku1.length !== 6) throw new Error("1 Tier test failed");

  // 3. Test 2 tiers (e.g. Color + Size)
  const c2 = getClassificationOptionCode("Size", "M", 1);
  const sku2 = generateDynamicSku("A", "D", "01", [c1, c2]);
  console.log(`[2 Tiers] SKU: ${sku2} (Length: ${sku2.length})`);
  if (sku2.length !== 8) throw new Error("2 Tiers test failed");

  // 4. Test 3 tiers (e.g. Color + Size + Material)
  const c3 = getClassificationOptionCode("Chất liệu", "Cotton", 0);
  const sku3 = generateDynamicSku("A", "D", "01", [c1, c2, c3]);
  console.log(`[3 Tiers] SKU: ${sku3} (Length: ${sku3.length})`);
  if (sku3.length !== 10) throw new Error("3 Tiers test failed");

  // 5. Test Alphanumeric Capacity (Simulate store having > 99 products in category 'AD')
  console.log("\n📦 Testing Alphanumeric Capacity when > 99 products exist...");
  const existingSkus: string[] = [];
  // Fill 01 to 99
  for (let i = 1; i <= 99; i++) {
    existingSkus.push(`AD${String(i).padStart(2, "0")}0101`);
  }

  const nextCode1 = getUniqueItemCode(existingSkus, "A", "D");
  console.log(`Next item code after 99 items: "${nextCode1}"`);
  if (!nextCode1 || nextCode1.length !== 2) throw new Error("Alphanumeric test failed: length != 2");
  if (nextCode1 === "01") throw new Error("Alphanumeric test failed: collided with 01");

  existingSkus.push(`AD${nextCode1}0101`);
  const nextCode2 = getUniqueItemCode(existingSkus, "A", "D");
  console.log(`Next item code after that: "${nextCode2}"`);
  if (nextCode2 === nextCode1) throw new Error("Alphanumeric test failed: repeated code");

  const expandedSku = generateDynamicSku("A", "D", nextCode1, [c1, c2, c3]);
  console.log(`Expanded 10-char SKU with alphanumeric model: "${expandedSku}" (Length: ${expandedSku.length})`);
  if (expandedSku.length !== 10) throw new Error("Expanded SKU length failed");

  console.log("\n✅ ALL TESTS PASSED SUCCESSFULLY!");
}

runTests();
