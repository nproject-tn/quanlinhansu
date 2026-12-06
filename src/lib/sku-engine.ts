/**
 * SKU & EAN-8 Barcode Logic Engine
 */

/**
 * Calculates EAN-8 Modulo 10 Check Digit for a 7-digit numeric string.
 * Algorithmic steps:
 * 1. Sum digits at odd positions (1st, 3rd, 5th, 7th).
 * 2. Multiply result by 3.
 * 3. Sum digits at even positions (2nd, 4th, 6th).
 * 4. Total = Step 2 + Step 3.
 * 5. Remainder = Total % 10.
 * 6. Check Digit = Remainder === 0 ? 0 : 10 - Remainder.
 */
export function calculateEan8Checksum(sevenDigits: string): number {
  const digits = sevenDigits.padStart(7, "0").slice(0, 7).split("").map(Number);
  
  // Odd positions: 1st, 3rd, 5th, 7th (0-indexed: 0, 2, 4, 6)
  const oddSum = digits[0] + digits[2] + digits[4] + digits[6];
  
  // Even positions: 2nd, 4th, 6th (0-indexed: 1, 3, 5)
  const evenSum = digits[1] + digits[3] + digits[5];
  
  const total = oddSum * 3 + evenSum;
  const remainder = total % 10;
  
  return remainder === 0 ? 0 : 10 - remainder;
}

/**
 * Generates an 8-digit EAN-8 Barcode.
 * @param manufacturerCode 3-digit prefix (e.g., "893" for legacy or "200" for internal retail)
 * @param productCode 4-digit product code (e.g., "0012")
 */
export function generateEan8Barcode(manufacturerCode: string, productCode: string): string {
  const mCode = (manufacturerCode || "000").padStart(3, "0").slice(0, 3);
  const pCode = (productCode || "0001").padStart(4, "0").slice(0, 4);
  const sevenDigits = `${mCode}${pCode}`;
  const checkDigit = calculateEan8Checksum(sevenDigits);
  return `${sevenDigits}${checkDigit}`;
}

/**
 * Validates whether a string is a valid 8-digit EAN-8 retail barcode with a valid check digit
 * (and NOT a legacy unassigned "000..." placeholder).
 */
export function isValidRetailBarcode(barcode?: string | null): boolean {
  if (!barcode) return false;
  const clean = barcode.trim();
  if (!/^\d{8}$/.test(clean)) return false;
  if (clean.startsWith("000")) return false;
  return Number(clean[7]) === calculateEan8Checksum(clean.slice(0, 7));
}

/**
 * Generates a fixed, permanent 8-digit internal retail EAN-8 Barcode (GS1 in-store prefix "2").
 * Format: [2][6 unique digits][1 EAN-8 check digit] (e.g., "20481925").
 * Completely decoupled from Manufacturer / Origin so changing suppliers NEVER invalidates retail barcodes!
 * Capacity: 1,000,000 unique retail barcodes per company.
 */
export function generateFixedRetailBarcode(existingBarcodes: Iterable<string> = []): string {
  const used = new Set<string>();
  for (const b of existingBarcodes) {
    if (b) used.add(b.trim());
  }

  // Try random 6-digit body under GS1 internal retail prefix "2"
  for (let attempt = 0; attempt < 5000; attempt++) {
    const body = String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
    const sevenDigits = `2${body}`;
    const candidate = `${sevenDigits}${calculateEan8Checksum(sevenDigits)}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  // Deterministic sequential fallback if random collides
  for (let n = 1; n <= 999999; n++) {
    const sevenDigits = `2${String(n).padStart(6, "0")}`;
    const candidate = `${sevenDigits}${calculateEan8Checksum(sevenDigits)}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  const fallback = `2${String(Date.now() % 1000000).padStart(6, "0")}`;
  return `${fallback}${calculateEan8Checksum(fallback)}`;
}

// 24 crisp uppercase letters (excludes I and O to prevent confusion with 1 and 0)
// Capacity: 24 * 24 * 10,000 = 5,760,000 unique 6-character SKUs!
const ADIDAS_SKU_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Checks whether a SKU string follows the modern 6-character Adidas-style format: [2 Letters][4 Digits] (e.g. "KG2927").
 */
export function isAdidasStyleSku(sku?: string | null): boolean {
  if (!sku) return false;
  return /^[A-Z]{2}\d{4}$/.test(sku.trim().toUpperCase());
}

/**
 * Generates `count` unique 6-character Adidas-style SKUs: [2 Letters][4 Digits] (e.g., "KG2927", "KG2928").
 * - No variant suffix: every variant gets a crisp, clean 6-char SKU.
 * - Independent of Category, Material, Manufacturer, or Origin.
 * - Variants created together share a contiguous random block when possible (e.g., KG2927, KG2928...).
 */
export function generateAdidasSkus(
  count: number,
  existingSkus: Iterable<string> = [],
  preferredPrefix?: string
): string[] {
  const safeCount = Math.max(1, count);
  const used = new Set<string>();
  for (const s of existingSkus) {
    if (s) used.add(s.trim().toUpperCase());
  }

  const pickRandomPrefix = () => {
    const l1 = ADIDAS_SKU_LETTERS.charAt(Math.floor(Math.random() * ADIDAS_SKU_LETTERS.length));
    const l2 = ADIDAS_SKU_LETTERS.charAt(Math.floor(Math.random() * ADIDAS_SKU_LETTERS.length));
    return `${l1}${l2}`;
  };

  const cleanPreferred =
    preferredPrefix && /^[A-Z]{2}$/i.test(preferredPrefix.trim())
      ? preferredPrefix.trim().toUpperCase()
      : null;

  // Try to find a clean contiguous block of `safeCount` numbers under one 2-letter prefix
  for (let attempt = 0; attempt < 250; attempt++) {
    const prefix = attempt === 0 && cleanPreferred ? cleanPreferred : pickRandomPrefix();
    const maxStart = Math.max(1000, 9999 - safeCount);
    const startNum = 1000 + Math.floor(Math.random() * (maxStart - 1000 + 1));

    const candidates: string[] = [];
    let collision = false;
    for (let i = 0; i < safeCount; i++) {
      const code = `${prefix}${String(startNum + i).padStart(4, "0")}`;
      if (used.has(code)) {
        collision = true;
        break;
      }
      candidates.push(code);
    }

    if (!collision) {
      return candidates;
    }
  }

  // Non-contiguous guaranteed-unique fallback
  const results: string[] = [];
  let guard = 0;
  while (results.length < safeCount && guard < safeCount * 500) {
    guard++;
    const prefix = cleanPreferred && guard <= 50 ? cleanPreferred : pickRandomPrefix();
    const num = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    const code = `${prefix}${num}`;
    if (!used.has(code)) {
      used.add(code);
      results.push(code);
    }
  }

  return results;
}

/**
 * Generates a single unique 6-character Adidas-style SKU ([2 Letters][4 Digits]).
 */
export function generateAdidasSku(existingSkus: Iterable<string> = [], preferredPrefix?: string): string {
  return generateAdidasSkus(1, existingSkus, preferredPrefix)[0];
}

/**
 * Detects whether a single classification group represents sub-variants of the SAME product
 * (e.g., Size, Tình trạng: Unseal/Newseal, Phiên bản...) that should SHARE 1 single 6-char SKU
 * and be differentiated by their unique EAN-8 Barcode.
 * Conversely, visual/style groups like Màu sắc, Nhân vật, Mẫu... get 1 unique 6-char SKU per option.
 */
export function isSubVariantGroupName(groupName?: string | null): boolean {
  if (!groupName || !groupName.trim()) return false;
  const norm = groupName
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  const visualKeywords = ["mau", "color", "nhan vat", "character", "kieu", "hinh", "huong", "vi"];
  if (visualKeywords.some((kw) => norm.includes(kw))) return false;

  const subVariantKeywords = [
    "size",
    "kich",
    "co",
    "tinh trang",
    "trang thai",
    "condition",
    "seal",
    "phien ban",
    "version",
    "dung tich",
    "trong luong",
    "khoi luong",
    "loai hop",
    "box",
  ];
  return subVariantKeywords.some((kw) => norm.includes(kw));
}

/**
 * Formats how a product cluster's SKU is displayed on parent rows in Products & Inventory tables.
 * - Modern 6-char Adidas SKUs: displays "CX1185" when all variants in the cluster share 1 SKU (standard!),
 *   or "CX1185 – CX1186" if multiple distinct 6-char SKUs exist in the same group.
 * - Legacy 8+ char SKUs sharing a 6-char prefix: preserves backward-compatible "BR0112xx".
 */
export function formatClusterSkuDisplay(variants: Array<{ sku?: string | null }>, fallbackBaseSku?: string): string {
  const uniqueSkus = Array.from(
    new Set(
      variants
        .map((v) => (v.sku || "").trim().toUpperCase())
        .filter(Boolean)
    )
  );

  if (uniqueSkus.length === 0) {
    return fallbackBaseSku || "";
  }

  if (uniqueSkus.length === 1) {
    return uniqueSkus[0];
  }

  const allAdidas6 = uniqueSkus.every((s) => isAdidasStyleSku(s));
  if (allAdidas6) {
    const sorted = [...uniqueSkus].sort();
    return `${sorted[0]} – ${sorted[sorted.length - 1]}`;
  }

  // Legacy format display
  const prefix6 = uniqueSkus[0].slice(0, 6);
  const allSharePrefix6 = uniqueSkus[0].length >= 8 && uniqueSkus.every((s) => s.startsWith(prefix6));
  if (allSharePrefix6) {
    return `${prefix6}xx`;
  }
  const sorted = [...uniqueSkus].sort();
  return `${sorted[0]} – ${sorted[sorted.length - 1]}`;
}

/**
 * Converts a country name into a 2-letter ISO Country Code for Origin Batch Tracking.
 * Examples: "Việt Nam" -> "VN", "Trung Quốc" -> "CN", "Nhật Bản" -> "JP", "Hàn Quốc" -> "KR", "Thái Lan" -> "TH".
 */
export function getCountryIsoCode(country?: string | null): string {
  if (!country || !country.trim()) return "VN";
  const norm = country
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  if (norm === "vn" || norm.includes("viet nam") || norm.includes("vietnam")) return "VN";
  if (norm === "cn" || norm.includes("trung quoc") || norm.includes("china") || norm.includes("prc")) return "CN";
  if (norm === "jp" || norm.includes("nhat ban") || norm.includes("japan")) return "JP";
  if (norm === "kr" || norm.includes("han quoc") || norm.includes("korea")) return "KR";
  if (norm === "th" || norm.includes("thai lan") || norm.includes("thailand")) return "TH";
  if (norm === "us" || norm === "usa" || norm.includes("hoa ky") || norm.includes("my") || norm.includes("united states")) return "US";
  if (norm === "tw" || norm.includes("dai loan") || norm.includes("taiwan")) return "TW";
  if (norm === "hk" || norm.includes("hong kong") || norm.includes("hongkong")) return "HK";
  if (norm === "de" || norm.includes("duc") || norm.includes("germany")) return "DE";
  if (norm === "uk" || norm === "gb" || norm.includes("vuong quoc anh") || norm === "anh" || norm.includes("england")) return "UK";
  if (norm === "fr" || norm.includes("phap") || norm.includes("france")) return "FR";
  if (norm === "it" || norm === "y" || norm.includes("italy") || norm.includes("italia")) return "IT";
  if (norm === "id" || norm.includes("indonesia")) return "ID";
  if (norm === "my" || norm.includes("malaysia")) return "MY";
  if (norm === "sg" || norm.includes("singapore")) return "SG";
  if (norm === "kh" || norm.includes("campuchia") || norm.includes("cambodia")) return "KH";
  if (norm === "in" || norm.includes("an do") || norm.includes("india")) return "IN";
  if (norm === "bd" || norm.includes("bangladesh")) return "BD";
  if (norm === "au" || norm.includes("uc") || norm.includes("australia")) return "AU";

  const lettersOnly = norm.replace(/[^a-z]/g, "").toUpperCase();
  if (lettersOnly.length >= 2) return lettersOnly.slice(0, 2);
  return "VN";
}

/**
 * Generates an Origin & Manufacturer Batch Code: [CountryISO]-[MfrCode]-[BatchSeq]
 * Example: "CN-893-01", "CN-893-02", "VN-412-01"
 */
export function generateOriginBatchCode(
  country?: string | null,
  manufacturerCode?: string | null,
  existingBatchCodes: Iterable<string> = []
): string {
  const countryCode = getCountryIsoCode(country);
  const mfrCode = (manufacturerCode || "000").replace(/[^A-Z0-9]/gi, "").toUpperCase().padStart(3, "0").slice(-3);
  const prefix = `${countryCode}-${mfrCode}-`;

  let maxSeq = 0;
  for (const raw of existingBatchCodes) {
    if (!raw) continue;
    const clean = raw.trim().toUpperCase();
    if (clean.startsWith(prefix)) {
      const rest = clean.slice(prefix.length).replace(/-F$/i, "");
      const parsed = parseInt(rest, 10);
      if (!isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(2, "0");
  return `${prefix}${nextSeq}`;
}

/**
 * Generates SKU based on category letter (Chủng loại), material letter (Chất vải/Nguyên liệu), 2-digit random item code, 2-digit color code, and 2-digit size code.
 * Structure: [CatLetter (1)][MaterialLetter (1)][ItemCode (2)][ColorCode (2)][SizeCode (2)] = 8 characters
 * Example: VX010605 (V = Áo thun, X = Thun giấy, 01 = Tên SP, 06 = Màu Vàng, 05 = Size XL)
 */
export function generateSku(
  categoryLetter: string,
  subcategoryLetter: string,
  itemCode: string,
  colorCode: string,
  sizeCode: string
): string {
  const cat = (categoryLetter || "A").slice(0, 1).toUpperCase();
  const subcat = (subcategoryLetter || "B").slice(0, 1).toUpperCase();
  let item = (itemCode || "01").padStart(2, "0");
  if (item.length > 2) item = item.slice(-2);
  const color = (colorCode || "00").padStart(2, "0").slice(-2);
  const size = (sizeCode || "00").padStart(2, "0").slice(-2);

  return `${cat}${subcat}${item}${color}${size}`;
}

/**
 * Generates a random uppercase capital letter A-Z.
 */
export function getRandomCapitalLetter(): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return letters.charAt(Math.floor(Math.random() * letters.length));
}

/**
 * Generates single capital letter deterministically or randomly for Category/Material.
 */
export function stringToUniqueLetter(name: string): string {
  if (!name.trim()) return "X";
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 37 + name.charCodeAt(i)) % 26;
  }
  return String.fromCharCode(65 + hash);
}

/**
 * Automatically generates a unique 2-character item code (e.g., "01".."99", then "A0".."ZZ")
 * that guarantees no collision exists for the given category & subcategory prefix.
 * Capacity: Up to 1,296 unique product models per category + subcategory prefix!
 */
export function getUniqueItemCode(existingSkus: string[], catLet: string, subcatLet: string): string {
  const prefix = `${(catLet || "A").slice(0, 1)}${(subcatLet || "B").slice(0, 1)}`.toUpperCase();
  const usedCodes = new Set<string>();

  for (const sku of existingSkus) {
    if (!sku) continue;
    const clean = sku.trim().toUpperCase();
    if (clean.startsWith(prefix) && clean.length >= 4) {
      const codePart = clean.slice(2, 4);
      if (/^[A-Z0-9]{2}$/.test(codePart)) {
        usedCodes.add(codePart);
      }
    }
  }

  // 1. Try numeric range "01" to "99" first for clean numbering
  const unusedNumeric: string[] = [];
  for (let num = 1; num <= 99; num++) {
    const code = String(num).padStart(2, "0");
    if (!usedCodes.has(code)) {
      unusedNumeric.push(code);
    }
  }

  if (unusedNumeric.length > 0) {
    return unusedNumeric[0]; // sequential picking ensures 01, 02, 03...
  }

  // 2. If all 99 numbers are exhausted, smoothly expand to Alphanumeric:
  // "A0".."A9", "AA".."AZ", ..., "Z0".."Z9", "ZA".."ZZ" (up to 1,296 total models)
  const alphaChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  for (let i = 0; i < alphaChars.length; i++) {
    for (let j = 0; j < alphaChars.length; j++) {
      const code = `${alphaChars[i]}${alphaChars[j]}`;
      if (!usedCodes.has(code)) {
        return code;
      }
    }
  }

  return "99";
}

/**
 * Dynamic SKU Generator supporting 0 to 3 classification tiers.
 * Length strictly ranges from 4 to 10 characters:
 * - 0 groups: 4 characters: [Cat(1)][Subcat(1)][ItemCode(2)] (e.g. "AB01")
 * - 1 group:  6 characters: [Base(4)][Tier1(2)] (e.g. "AB0102")
 * - 2 groups: 8 characters: [Base(4)][Tier1(2)][Tier2(2)] (e.g. "AB010203")
 * - 3 groups: 10 characters: [Base(4)][Tier1(2)][Tier2(2)][Tier3(2)] (e.g. "AB01020301")
 */
export function generateDynamicSku(
  categoryLetter: string,
  subcategoryLetter: string,
  itemCode: string,
  tierCodes: string[] = []
): string {
  const cat = (categoryLetter || "A").slice(0, 1).toUpperCase();
  const subcat = (subcategoryLetter || "B").slice(0, 1).toUpperCase();
  let item = (itemCode || "01").padStart(2, "0");
  if (item.length > 2) item = item.slice(-2);

  const base = `${cat}${subcat}${item}`; // exactly 4 chars

  const sanitizedTiers = tierCodes.slice(0, 3).map((code, idx) => {
    let clean = (code || "").trim();
    if (!clean) clean = String(idx + 1).padStart(2, "0");
    if (clean.length > 2) clean = clean.slice(-2);
    return clean.padStart(2, "0").toUpperCase();
  });

  return `${base}${sanitizedTiers.join("")}`;
}

/**
 * Deterministic or standard 2-digit code for a classification option.
 * If group is related to color or name is a recognized color -> uses getColorCode.
 * If group is related to size or name is a recognized size -> uses getSizeCode.
 * Otherwise, generates 2-digit sequential or hash-based code (01 - 99).
 */
export function getClassificationOptionCode(
  groupName: string,
  optionName: string,
  index: number = 0
): string {
  const gName = (groupName || "").toLowerCase().trim();
  const oName = (optionName || "").toLowerCase().trim();

  if (gName.includes("màu") || gName.includes("color")) {
    return getColorCode(optionName);
  }

  if (gName.includes("size") || gName.includes("kích") || gName.includes("cỡ")) {
    return getSizeCode(optionName);
  }

  if (COMMON_COLOR_CODES[oName]) {
    return COMMON_COLOR_CODES[oName];
  }

  const normSize = optionName.trim().toUpperCase().replace(/\s+/g, "");
  if (SIZE_CODE_MAP[normSize]) {
    return SIZE_CODE_MAP[normSize];
  }

  if (index >= 0 && index < 99) {
    return String(index + 1).padStart(2, "0");
  }

  let hash = 0;
  for (let i = 0; i < optionName.length; i++) {
    hash = (hash * 31 + optionName.charCodeAt(i)) % 99;
  }
  return String(hash + 1).padStart(2, "0");
}

/**
 * Generates a random N-digit numeric string for product model numbers.
 */
export function generateRandomNumericCode(length: number = 2): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += Math.floor(Math.random() * 10).toString();
  }
  return result;
}

export function indexToLetter(index: number): string {
  return String.fromCharCode(65 + (index % 26));
}

/**
 * Predefined Size Code mapping table (e.g. XS -> 01, S -> 02, M -> 03, L -> 04, XL -> 05, XXL -> 06...)
 */
export const SIZE_CODE_MAP: Record<string, string> = {
  F: "00",
  FREE: "00",
  FREESIZE: "00",
  XS: "01",
  S: "02",
  M: "03",
  L: "04",
  XL: "05",
  XXL: "06",
  "2XL": "06",
  XXXL: "07",
  "3XL": "07",
  "4XL": "08",
  "5XL": "09",
};

export function getSizeCode(sizeName?: string): string {
  if (!sizeName) return "00";
  const normalized = sizeName.trim().toUpperCase().replace(/\s+/g, "");
  if (SIZE_CODE_MAP[normalized]) return SIZE_CODE_MAP[normalized];
  
  // If size is numeric (e.g., shoe size 28, 29, 30, 39, 40, 41)
  const num = parseInt(normalized, 10);
  if (!isNaN(num) && num > 0 && num <= 99) {
    return String(num).padStart(2, "0");
  }
  
  // Reusable 2-digit hash for custom size
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 37 + normalized.charCodeAt(i)) % 80;
  }
  return String(hash + 11).padStart(2, "0");
}

/**
 * Color Code Generator helper (hash/index based 2-digit)
 */
export const COMMON_COLOR_CODES: Record<string, string> = {
  "trắng": "01", "white": "01",
  "đen": "02", "black": "02",
  "đỏ": "03", "red": "03",
  "xanh dương": "04", "blue": "04",
  "xanh lá": "05", "green": "05",
  "vàng": "06", "yellow": "06",
  "cam": "07", "orange": "07",
  "hồng": "08", "pink": "08",
  "tím": "09", "purple": "09",
  "xám": "10", "gray": "10", "grey": "10",
  "nâu": "11", "brown": "11",
  "kem": "12", "beige": "12",
};

export function getColorCode(colorName?: string): string {
  if (!colorName) return "00";
  const name = colorName.trim().toLowerCase();
  
  if (COMMON_COLOR_CODES[name]) return COMMON_COLOR_CODES[name];
  
  // Deterministic 2-digit code for custom color (13 - 99)
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 87;
  }
  return String(hash + 13).padStart(2, "0");
}

/**
 * Auto-generates Brand Code from Brand Name.
 * Format: 1 Letter + 2 Digits (e.g. "Dakblancy" -> "D01", "Adidas" -> "A01").
 */
export function generateBrandCode(brandName?: string | null): { brandName: string; brandCode: string } {
  const cleanName = (brandName || "").trim();
  if (!cleanName) {
    return { brandName: "", brandCode: "" };
  }
  const cleanChar = cleanName.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const firstLetter = cleanChar.charAt(0) || "B";
  return {
    brandName: cleanName,
    brandCode: `${firstLetter}01`,
  };
}

/**
 * Auto-generates a random Collection / Season Code.
 * Format: / + 1 Letter + 2 Digits (e.g. "/A01", "/T26", "/X99").
 * When searching, typing "/" or the code will instantly find collections without colliding with product SKUs.
 */
export function generateCollectionCode(existingCodes: string[] = [], preferredLetter?: string): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const existingSet = new Set(existingCodes.map(c => c.toUpperCase().trim()));

  for (let attempt = 0; attempt < 500; attempt++) {
    const letter = preferredLetter && /^[A-Za-z]$/.test(preferredLetter)
      ? preferredLetter.toUpperCase()
      : letters.charAt(Math.floor(Math.random() * letters.length));
    const digits = String(Math.floor(Math.random() * 100)).padStart(2, "0");
    const code = `/${letter}${digits}`;
    if (!existingSet.has(code)) {
      return code;
    }
  }

  return `/${letters.charAt(Math.floor(Math.random() * letters.length))}${String(Math.floor(Math.random() * 100)).padStart(2, "0")}`;
}
