const ExcelJS = require('exceljs');

/**
 * Official Meesho Bulk Catalogue Upload Columns (Simplified / Generic)
 */
const MEESHO_BULK_COLUMNS = [
  { header: 'SKU ID', key: 'sku', width: 18 },
  { header: 'Product Name', key: 'title', width: 40 },
  { header: 'Category', key: 'category', width: 22 },
  { header: 'Brand', key: 'brand', width: 16 },
  { header: 'Meesho Price', key: 'sellingPrice', width: 14 },
  { header: 'MRP', key: 'mrp', width: 12 },
  { header: 'GST %', key: 'gstPct', width: 10 },
  { header: 'HSN Code', key: 'hsnCode', width: 14 },
  { header: 'Product Weight (gms)', key: 'weightGrams', width: 20 },
  { header: 'Length (cm)', key: 'lengthCm', width: 13 },
  { header: 'Width (cm)', key: 'widthCm', width: 13 },
  { header: 'Height (cm)', key: 'heightCm', width: 13 },
  { header: 'Size', key: 'size', width: 12 },
  { header: 'Color', key: 'color', width: 14 },
  { header: 'Material', key: 'material', width: 16 },
  { header: 'Country of Origin', key: 'countryOfOrigin', width: 18 },
  { header: 'Description', key: 'description', width: 50 },
  { header: 'Search Keywords', key: 'keywords', width: 35 },
  { header: 'Front Image URL', key: 'frontImageUrl', width: 32 },
  { header: 'Image 2 URL', key: 'image2Url', width: 28 },
  { header: 'Image 3 URL', key: 'image3Url', width: 28 },
];

/**
 * Exact 50-column structure matching Meesho's Night Lights Bulk Upload Template
 * (Home & Kitchen/Indoor Lighting/Specialty Lighting/Night Lights)
 */
const MEESHO_NIGHT_LIGHTS_COLUMNS = [
  { header: 'ERROR STATUS', key: 'errorStatus', type: 'system', width: 15 },
  { header: 'ERROR MESSAGE', key: 'errorMessage', type: 'system', width: 20 },
  { header: 'Product Name', key: 'productName', type: 'compulsory', width: 36 },
  { header: 'Variation', key: 'variation', type: 'compulsory', width: 14 },
  { header: 'Meesho Price', key: 'meeshoPrice', type: 'compulsory', width: 14 },
  { header: 'Wrong/Defective Return Discount(₹)', key: 'wrongDefectiveDiscount', type: 'optional', width: 22 },
  { header: 'MRP', key: 'mrp', type: 'compulsory', width: 12 },
  { header: 'GST %', key: 'gstPct', type: 'compulsory', width: 10 },
  { header: 'HSN ID', key: 'hsnId', type: 'compulsory', width: 14 },
  { header: 'Net Weight (gms)', key: 'netWeightGms', type: 'compulsory', width: 16 },
  { header: 'Inventory', key: 'inventory', type: 'compulsory', width: 12 },
  { header: 'Country of Origin', key: 'countryOfOrigin', type: 'compulsory', width: 16 },
  { header: 'Manufacturer Name', key: 'manufacturerName', type: 'compulsory', width: 24 },
  { header: 'Manufacturer Address', key: 'manufacturerAddress', type: 'compulsory', width: 32 },
  { header: 'Manufacturer Pincode', key: 'manufacturerPincode', type: 'compulsory', width: 18 },
  { header: 'Packer Name', key: 'packerName', type: 'compulsory', width: 24 },
  { header: 'Packer Address', key: 'packerAddress', type: 'compulsory', width: 32 },
  { header: 'Packer Pincode', key: 'packerPincode', type: 'compulsory', width: 16 },
  { header: 'Importer Name', key: 'importerName', type: 'compulsory', width: 22 },
  { header: 'Importer Address', key: 'importerAddress', type: 'compulsory', width: 28 },
  { header: 'Importer Pincode', key: 'importerPincode', type: 'compulsory', width: 16 },
  { header: 'Color', key: 'color', type: 'compulsory', width: 14 },
  { header: 'Generic Name', key: 'genericName', type: 'compulsory', width: 18 },
  { header: 'Is Assembly Required', key: 'isAssemblyRequired', type: 'compulsory', width: 18 },
  { header: 'Material', key: 'material', type: 'compulsory', width: 14 },
  { header: 'Net Quantity (N)', key: 'netQuantity', type: 'compulsory', width: 15 },
  { header: 'Power Source', key: 'powerSource', type: 'compulsory', width: 18 },
  { header: 'Product Breadth', key: 'productBreadth', type: 'compulsory', width: 15 },
  { header: 'Product Height', key: 'productHeight', type: 'compulsory', width: 15 },
  { header: 'Product Length', key: 'productLength', type: 'compulsory', width: 15 },
  { header: 'Product Unit', key: 'productUnit', type: 'compulsory', width: 13 },
  { header: 'Product Weight', key: 'productWeight', type: 'compulsory', width: 14 },
  { header: 'Type of Bulb', key: 'typeOfBulb', type: 'compulsory', width: 16 },
  { header: 'Voltage', key: 'voltage', type: 'compulsory', width: 12 },
  { header: 'Warranty Period', key: 'warrantyPeriod', type: 'compulsory', width: 15 },
  { header: 'Wattage', key: 'wattage', type: 'compulsory', width: 12 },
  { header: 'Weight Unit', key: 'weightUnit', type: 'compulsory', width: 12 },
  { header: 'Image 1 (Front)', key: 'image1', type: 'compulsory', width: 32 },
  { header: 'Image 2', key: 'image2', type: 'compulsory', width: 28 },
  { header: 'Image 3', key: 'image3', type: 'optional', width: 28 },
  { header: 'Image 4', key: 'image4', type: 'optional', width: 28 },
  { header: 'Product ID / Style ID', key: 'styleId', type: 'optional', width: 18 },
  { header: 'SKU ID', key: 'skuId', type: 'optional', width: 18 },
  { header: 'Brand Name', key: 'brandName', type: 'optional', width: 16 },
  { header: 'Group ID', key: 'groupId', type: 'optional', width: 14 },
  { header: 'Product Description', key: 'productDescription', type: 'optional', width: 42 },
  { header: 'Brand', key: 'brand', type: 'optional', width: 16 },
  { header: 'CM/L Number', key: 'cmlNumber', type: 'optional', width: 16 },
  { header: 'IS Number', key: 'isNumber', type: 'optional', width: 16 },
];

const RETURN_REASONS = [
  ['Did not like the fit', '✅', '❌'],
  ['Size correct but too tight', '✅', '❌'],
  ['Size correct but too loose', '✅', '❌'],
  ['Did not like the product', '✅', '❌'],
  ['Changed my mind', '✅', '❌'],
  ['Ordered by mistake', '✅', '❌'],
  ['Found lower price elsewhere', '✅', '❌'],
  ['Delivery was late', '✅', '❌'],
  ['Completely different product', '✅', '✅'],
  ['Product was broken or torn', '✅', '✅'],
  ['Wrong size delivered', '✅', '✅'],
  ['Same product but different colour', '✅', '✅'],
  ['Part of the product missing', '✅', '✅'],
  ['Got less quantity than ordered', '✅', '✅'],
  ['Product was dirty or had stains', '✅', '✅'],
  ['Both packaging and product were broken or torn', '✅', '✅'],
  ["Product's quality or performance is not good", '✅', '✅'],
];

function normalizeHeaderName(str) {
  return String(str || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function getCellText(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if ('result' in val) return String(val.result ?? '');
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text || '').join('');
    }
    if ('text' in val) return String(val.text || '');
  }
  return String(val);
}

/**
 * Generates an .xlsx buffer matching Meesho's generic bulk catalogue upload headers.
 */
async function generateBulkCatalogueXlsx(products) {
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error('At least one product row is required to generate the Excel file.');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Meesho Seller Assistant';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Catalogue');
  sheet.columns = MEESHO_BULK_COLUMNS;

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F766E' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const item of products) {
    const keywordsStr = Array.isArray(item.keywords)
      ? item.keywords.join(', ')
      : String(item.keywords || '');

    sheet.addRow({
      sku: String(item.sku || item.skuId || '').trim(),
      title: String(item.title || item.productName || '').trim().slice(0, 60),
      category: String(item.category || '').trim(),
      brand: String(item.brand || item.brandName || 'Generic').trim(),
      sellingPrice: Number(item.sellingPrice ?? item.meeshoPrice) || 0,
      mrp: Number(item.mrp) || 0,
      gstPct: Number(item.gstPct ?? 5),
      hsnCode: String(item.hsnCode || item.hsnId || '').trim(),
      weightGrams: Number(item.weightGrams ?? item.netWeightGms) || 0,
      lengthCm: Number(item.lengthCm ?? item.productLength) || 0,
      widthCm: Number(item.widthCm ?? item.productBreadth) || 0,
      heightCm: Number(item.heightCm ?? item.productHeight) || 0,
      size: String(item.size || item.variation || 'Free Size').trim(),
      color: String(item.color || '').trim(),
      material: String(item.material || '').trim(),
      countryOfOrigin: String(item.countryOfOrigin || 'India').trim(),
      description: String(item.description || item.productDescription || '').trim(),
      keywords: keywordsStr,
      frontImageUrl: String(item.frontImageUrl || item.image1 || '').trim(),
      image2Url: String(item.image2Url || item.image2 || '').trim(),
      image3Url: String(item.image3Url || item.image3 || '').trim(),
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

const path = require('node:path');
const fs = require('node:fs');

const OFFICIAL_NL_TEMPLATE_PATH = path.join(
  __dirname,
  '..',
  'templates',
  'Night-Lights-Meesho-Official.xlsx'
);

let cachedOfficialNlBuffer = null;

/**
 * Generates an .xlsx directly from Meesho's OFFICIAL Night Lights Bulk Template
 * preserving all 5 sheets (Instructions, Night-Lights-Fill this, Example Sheet,
 * Validation Sheet, Return Reasons), dropdown validations, formatting, and formulas.
 * Data rows start at Row 5, Columns D(4)..AX(50).
 */
async function generateMeeshoTemplateXlsx(products) {
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error('At least one product row is required to generate the Meesho template.');
  }
  if (!cachedOfficialNlBuffer) {
    if (!fs.existsSync(OFFICIAL_NL_TEMPLATE_PATH)) {
      throw new Error('Official Night Lights template file missing on server.');
    }
    cachedOfficialNlBuffer = fs.readFileSync(OFFICIAL_NL_TEMPLATE_PATH);
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(cachedOfficialNlBuffer);
  const ws = wb.getWorksheet('Night-Lights-Fill this');
  if (!ws) {
    throw new Error('Official template sheet "Night-Lights-Fill this" not found.');
  }

  const setNum = (row, col, val) => {
    if (val === '' || val === null || val === undefined) return;
    const n = Number(val);
    if (Number.isFinite(n)) ws.getCell(row, col).value = n;
  };
  const setStr = (row, col, val) => {
    if (val === '' || val === null || val === undefined) return;
    ws.getCell(row, col).value = String(val).trim();
  };

  products.forEach((item, i) => {
    const r = 5 + i;
    const country = String(item.countryOfOrigin || 'India').trim();
    const isIndia = country.toLowerCase() === 'india';

    // Exact official Meesho columns D(4) .. AX(50)
    setStr(r, 4, item.productName || item.title);
    setStr(r, 5, item.variation || item.size || 'Free Size');
    setNum(r, 6, item.meeshoPrice ?? item.sellingPrice);
    // Col 7 (G): Wrong/Defective Return Discount(₹) — preserve official formula unless user overrides
    if (item.wrongDefectiveDiscount !== '' && item.wrongDefectiveDiscount != null) {
      setNum(r, 7, item.wrongDefectiveDiscount);
    } else {
      ws.getCell(r, 7).value = {
        formula: `IF(INT(MIN(F${r}*30/100,19))=0,"",INT(MIN(F${r}*30/100,19)))`,
      };
    }
    setNum(r, 8, item.mrp);
    setNum(r, 9, item.gstPct ?? 18);
    setStr(r, 10, item.hsnId || item.hsnCode);
    setNum(r, 11, item.netWeightGms ?? item.weightGrams);
    setNum(r, 12, item.inventory ?? 100);
    setStr(r, 13, country);
    setStr(r, 14, item.manufacturerName);
    setStr(r, 15, item.manufacturerAddress);
    setStr(r, 16, item.manufacturerPincode);
    setStr(r, 17, item.packerName || item.manufacturerName);
    setStr(r, 18, item.packerAddress || item.manufacturerAddress);
    setStr(r, 19, item.packerPincode || item.manufacturerPincode);

    // Cols 20,21,22 (T,U,V): Importer fields — preserve official formula for India
    if (isIndia) {
      ws.getCell(r, 20).value = { formula: `IF(M${r}="India","Not Required","")`, result: 'Not Required' };
      ws.getCell(r, 21).value = { formula: `IF(M${r}="India","Not Required","")`, result: 'Not Required' };
      ws.getCell(r, 22).value = { formula: `IF(M${r}="India","Not Required","")`, result: 'Not Required' };
    } else {
      setStr(r, 20, item.importerName);
      setStr(r, 21, item.importerAddress);
      setStr(r, 22, item.importerPincode);
    }

    setStr(r, 23, item.color);
    setStr(r, 24, item.genericName || 'Night Lights');
    setStr(r, 25, item.isAssemblyRequired || 'No');
    setStr(r, 26, item.material);
    setNum(r, 27, item.netQuantity ?? 1);
    setStr(r, 28, item.powerSource);
    setNum(r, 29, item.productBreadth ?? item.widthCm);
    setNum(r, 30, item.productHeight ?? item.heightCm);
    setNum(r, 31, item.productLength ?? item.lengthCm);
    setStr(r, 32, item.productUnit || 'cm');
    setNum(r, 33, item.productWeight);
    setStr(r, 34, item.typeOfBulb || 'LED');
    setStr(r, 35, item.voltage);
    setStr(r, 36, item.warrantyPeriod || 'No Warranty');
    setStr(r, 37, item.wattage);
    setStr(r, 38, item.weightUnit || 'kg');
    setStr(r, 39, item.image1 || item.frontImageUrl);
    setStr(r, 40, item.image2 || item.image2Url);
    setStr(r, 41, item.image3 || item.image3Url);
    setStr(r, 42, item.image4);
    setStr(r, 43, item.styleId);
    setStr(r, 44, item.skuId || item.sku);
    setStr(r, 45, item.brandName || item.brand);
    setStr(r, 46, item.groupId);
    setStr(r, 47, item.productDescription || item.description);
    setStr(r, 48, item.brand || item.brandName);
    setStr(r, 49, item.cmlNumber);
    setStr(r, 50, item.isNumber);
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/**
 * Fills ANY uploaded Meesho category .xlsx template with the user's product rows,
 * preserving all original sheets, styling, instructions, and validation sheets.
 */
async function findTemplateTargetSheetAndHeader(templateBuffer) {
  if (!templateBuffer || templateBuffer.length === 0) {
    throw new Error('Uploaded template file is empty.');
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(templateBuffer);

  let targetSheet = null;
  let bestScore = -1;
  for (const ws of wb.worksheets) {
    const n = String(ws.name || '').toLowerCase();
    let score = ws.columnCount || 0;
    if (n.includes('fill this') || n.includes('fill_this') || n.includes('catalog') || n.includes('product')) {
      score += 300;
    }
    if (n.includes('template')) score += 100;
    if (
      n.includes('instruction') ||
      n.includes('return') ||
      n.includes('validation') ||
      n.includes('guide') ||
      n.includes('example') ||
      n.includes('dropdown')
    ) {
      score -= 300;
    }
    if (score > bestScore) {
      bestScore = score;
      targetSheet = ws;
    }
  }
  if (!targetSheet) {
    throw new Error('Could not find a product template worksheet in the uploaded Excel file.');
  }

  let headerRowIdx = 1;
  let maxHits = 0;
  const headerTargets = [
    'product_name',
    'meesho_price',
    'mrp',
    'sku_id',
    'hsn_id',
    'hsn_code',
    'net_weight',
    'gst',
    'variation',
    'image_1',
    'size',
    'color',
  ];
  const extractHeaderTitle = (cellVal) => {
    const full = getCellText(cellVal);
    return full.split(/\r?\n/).map((s) => s.trim()).find(Boolean) || full.trim();
  };

  for (let r = 1; r <= Math.min(12, targetSheet.rowCount); r++) {
    let hits = 0;
    targetSheet.getRow(r).eachCell({ includeEmpty: false }, (cell) => {
      const nk = normalizeHeaderName(extractHeaderTitle(cell.value));
      if (nk && headerTargets.some((t) => nk.includes(t))) hits += 1;
    });
    if (hits > maxHits) {
      maxHits = hits;
      headerRowIdx = r;
    }
  }

  const colMap = [];
  targetSheet.getRow(headerRowIdx).eachCell({ includeEmpty: false }, (cell, colIdx) => {
    const raw = extractHeaderTitle(cell.value);
    const nk = normalizeHeaderName(raw);
    if (nk) colMap.push({ colIdx, nk, raw });
  });

  // Detect first writable data row after header (skip tutorial, description, system, or single example row)
  let startRow = headerRowIdx + 1;
  for (let r = headerRowIdx + 1; r <= Math.min(headerRowIdx + 6, targetSheet.rowCount); r++) {
    const row = targetSheet.getRow(r);
    const sampleTexts = [];
    for (let c = 1; c <= Math.min(8, targetSheet.columnCount || 8); c++) {
      const txt = getCellText(row.getCell(c).value).trim();
      if (txt) sampleTexts.push(txt);
    }
    const joined = sampleTexts.join(' ').toLowerCase();
    if (!joined) break;
    if (
      /tutorial|example|sample|description|for system use|do not edit|watch|mandatory|optional|guideline/.test(joined)
    ) {
      startRow = r + 1;
      continue;
    }
    // If the row right below header is filled (Meesho example row) and the following row is blank, skip it
    if (r === headerRowIdx + 1 && sampleTexts.length >= 2) {
      const nextRow = targetSheet.getRow(r + 1);
      let nextHasData = false;
      for (let c = 1; c <= Math.min(6, targetSheet.columnCount || 6); c++) {
        if (getCellText(nextRow.getCell(c).value).trim()) {
          nextHasData = true;
          break;
        }
      }
      if (!nextHasData) {
        startRow = r + 1;
        continue;
      }
    }
    break;
  }

  return { wb, targetSheet, headerRowIdx, startRow, colMap };
}

function pickValueForHeader(nk, raw, item) {
  if (item.customFields && typeof item.customFields === 'object') {
    if (item.customFields[nk] !== undefined && item.customFields[nk] !== '') {
      return item.customFields[nk];
    }
    if (raw && item.customFields[raw] !== undefined && item.customFields[raw] !== '') {
      return item.customFields[raw];
    }
  }

  const aliases = [
    [['product_name', 'title'], item.productName || item.title],
    [['variation', 'size'], item.variation || item.size],
    [['meesho_price', 'selling_price'], item.meeshoPrice ?? item.sellingPrice],
    [['wrong_defective_return_discount'], item.wrongDefectiveDiscount],
    [['mrp'], item.mrp],
    [['gst'], item.gstPct],
    [['hsn_id', 'hsn_code', 'hsn'], item.hsnId || item.hsnCode],
    [['net_weight'], item.netWeightGms ?? item.weightGrams],
    [['inventory', 'stock'], item.inventory],
    [['country_of_origin'], item.countryOfOrigin || 'India'],
    [['manufacturer_name'], item.manufacturerName],
    [['manufacturer_address'], item.manufacturerAddress],
    [['manufacturer_pincode'], item.manufacturerPincode],
    [['packer_name'], item.packerName || item.manufacturerName],
    [['packer_address'], item.packerAddress || item.manufacturerAddress],
    [['packer_pincode'], item.packerPincode || item.manufacturerPincode],
    [['importer_name'], (item.countryOfOrigin || 'India').toLowerCase() === 'india' ? 'Not Required' : item.importerName],
    [['importer_address'], (item.countryOfOrigin || 'India').toLowerCase() === 'india' ? 'Not Required' : item.importerAddress],
    [['importer_pincode'], (item.countryOfOrigin || 'India').toLowerCase() === 'india' ? 'Not Required' : item.importerPincode],
    [['color', 'colour'], item.color],
    [['generic_name'], item.genericName],
    [['is_assembly_required'], item.isAssemblyRequired],
    [['fabric'], item.fabric || item.material],
    [['material'], item.material],
    [['pattern'], item.pattern],
    [['occasion'], item.occasion],
    [['sleeve_length', 'sleeve'], item.sleeveLength],
    [['neck'], item.neck],
    [['fit_shape', 'fit'], item.fitShape],
    [['net_quantity', 'number_of_items', 'multipack'], item.netQuantity],
    [['power_source'], item.powerSource],
    [['product_breadth', 'breadth', 'width'], item.productBreadth ?? item.widthCm],
    [['product_height', 'height'], item.productHeight ?? item.heightCm],
    [['product_length', 'length'], item.productLength ?? item.lengthCm],
    [['product_unit'], item.productUnit],
    [['product_weight'], item.productWeight],
    [['type_of_bulb'], item.typeOfBulb],
    [['voltage'], item.voltage],
    [['warranty_period', 'warranty'], item.warrantyPeriod],
    [['wattage'], item.wattage],
    [['weight_unit'], item.weightUnit],
    [['image_1', 'front_image'], item.image1 || item.frontImageUrl],
    [['image_2'], item.image2 || item.image2Url],
    [['image_3'], item.image3 || item.image3Url],
    [['image_4'], item.image4],
    [['product_id_style_id', 'style_id'], item.styleId],
    [['sku_id', 'seller_sku', 'sku'], item.skuId || item.sku],
    [['brand_name'], item.brandName || item.brand],
    [['group_id'], item.groupId],
    [['product_description', 'description'], item.productDescription || item.description],
    [['cm_l_number', 'cml_number'], item.cmlNumber],
    [['is_number'], item.isNumber],
    [['brand'], item.brand || item.brandName],
  ];
  for (const [keys, val] of aliases) {
    if (keys.some((k) => nk === k || nk.includes(k))) {
      return val !== undefined && val !== null && val !== '' ? val : undefined;
    }
  }
  return undefined;
}

/**
 * Inspects any uploaded Meesho category .xlsx template and returns detected columns.
 */
async function inspectUploadedTemplateXlsx(templateBuffer) {
  const { targetSheet, headerRowIdx, startRow, colMap } = await findTemplateTargetSheetAndHeader(templateBuffer);
  const probeItem = {
    productName: 'x', variation: 'x', meeshoPrice: 1, wrongDefectiveDiscount: 1, mrp: 1, gstPct: 1,
    hsnId: 'x', netWeightGms: 1, inventory: 1, countryOfOrigin: 'India', manufacturerName: 'x',
    manufacturerAddress: 'x', manufacturerPincode: '1', packerName: 'x', packerAddress: 'x',
    packerPincode: '1', importerName: 'x', importerAddress: 'x', importerPincode: '1', color: 'x',
    genericName: 'x', isAssemblyRequired: 'No', material: 'x', netQuantity: 1, powerSource: 'x',
    productBreadth: 1, productHeight: 1, productLength: 1, productUnit: 'cm', productWeight: 1,
    typeOfBulb: 'x', voltage: 'x', warrantyPeriod: 'x', wattage: 'x', weightUnit: 'g',
    image1: 'x', image2: 'x', image3: 'x', image4: 'x', styleId: 'x', skuId: 'x', brandName: 'x',
    groupId: 'x', productDescription: 'x', cmlNumber: 'x', isNumber: 'x', brand: 'x',
  };
  const columns = colMap.map(({ nk, raw }) => {
    const isSystem = nk.includes('error_status') || nk.includes('error_message');
    const isKnown = !isSystem && pickValueForHeader(nk, raw, probeItem) !== undefined;
    return { key: nk, header: raw, isSystem, isKnown };
  });
  return {
    sheetName: targetSheet.name,
    headerRowIdx,
    startRow,
    totalColumns: columns.length,
    columns,
  };
}

/**
 * Fills ANY user-uploaded Meesho category .xlsx template with product rows,
 * preserving all original sheets, styling, instructions, and validation sheets.
 */
async function fillUploadedTemplateXlsx(templateBuffer, products) {
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error('At least one product row is required.');
  }

  const { wb, targetSheet, startRow, colMap } = await findTemplateTargetSheetAndHeader(templateBuffer);

  products.forEach((item, i) => {
    const r = startRow + i;
    for (const { colIdx, nk, raw } of colMap) {
      if (nk.includes('error_status') || nk.includes('error_message')) continue;
      const val = pickValueForHeader(nk, raw, item);
      if (val !== undefined) {
        const numVal = Number(val);
        const isNumericField =
          nk.includes('price') ||
          nk === 'mrp' ||
          nk.includes('gst') ||
          nk.includes('weight') ||
          nk.includes('inventory') ||
          nk.includes('quantity') ||
          nk.includes('breadth') ||
          nk.includes('height') ||
          nk.includes('length');
        targetSheet.getCell(r, colIdx).value =
          isNumericField && Number.isFinite(numVal) && String(val).trim() !== '' ? numVal : val;
      }
    }
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

module.exports = {
  MEESHO_BULK_COLUMNS,
  MEESHO_NIGHT_LIGHTS_COLUMNS,
  generateBulkCatalogueXlsx,
  generateMeeshoTemplateXlsx,
  inspectUploadedTemplateXlsx,
  fillUploadedTemplateXlsx,
};
