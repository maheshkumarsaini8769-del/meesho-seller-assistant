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

/**
 * Generates an .xlsx matching the exact 50-column Meesho Night Lights Bulk Template
 * including compulsory/optional header labels, Excel formulas, and Return Reasons sheet.
 */
async function generateMeeshoTemplateXlsx(products, templateTitle) {
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error('At least one product row is required to generate the Meesho template.');
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Meesho Seller Assistant';
  wb.created = new Date();

  const sheetName = 'Night Lights Template';
  const ws = wb.addWorksheet(sheetName);
  const titleText =
    templateTitle ||
    'Night Lights Template (Home & Kitchen/Indoor Lighting/Specialty Lighting/Night Lights)';

  // Row 1: Banner
  ws.getCell(1, 1).value = titleText;
  ws.mergeCells(1, 1, 1, MEESHO_NIGHT_LIGHTS_COLUMNS.length);
  ws.getRow(1).font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  ws.getRow(1).height = 26;
  ws.getRow(1).alignment = { vertical: 'middle', horizontal: 'left' };

  // Row 2: Field Type markers
  MEESHO_NIGHT_LIGHTS_COLUMNS.forEach((col, idx) => {
    const cell = ws.getCell(2, idx + 1);
    cell.value =
      col.type === 'system'
        ? 'Do not fill (Meesho only)'
        : col.type === 'compulsory'
          ? '* Compulsory Field'
          : 'Optional Field';
    cell.font = { bold: true, size: 10, color: { argb: col.type === 'compulsory' ? 'FFB91C1C' : 'FF475569' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: col.type === 'system' ? 'FFE2E8F0' : col.type === 'compulsory' ? 'FFFEF2F2' : 'FFF8FAFC' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    ws.getColumn(idx + 1).width = col.width;
  });
  ws.getRow(2).height = 22;

  // Row 3: Exact Header Names
  MEESHO_NIGHT_LIGHTS_COLUMNS.forEach((col, idx) => {
    const cell = ws.getCell(3, idx + 1);
    cell.value = col.header;
    cell.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
  ws.getRow(3).height = 30;
  ws.views = [{ state: 'frozen', ySplit: 3 }];

  // Row 4+: Product Rows
  products.forEach((item, i) => {
    const r = 4 + i;
    const country = String(item.countryOfOrigin || 'India').trim();
    const isIndia = country.toLowerCase() === 'india';

    const rowValues = {
      errorStatus: '',
      errorMessage: '',
      productName: String(item.productName || item.title || '').trim(),
      variation: String(item.variation || item.size || 'Free Size').trim(),
      meeshoPrice: Number(item.meeshoPrice ?? item.sellingPrice) || 0,
      wrongDefectiveDiscount:
        item.wrongDefectiveDiscount !== '' && item.wrongDefectiveDiscount != null
          ? Number(item.wrongDefectiveDiscount)
          : { formula: `IF(INT(MIN(E${r}*30/100,19))=0,"",INT(MIN(E${r}*30/100,19)))` },
      mrp: Number(item.mrp) || 0,
      gstPct: Number(item.gstPct ?? 18),
      hsnId: String(item.hsnId || item.hsnCode || '').trim(),
      netWeightGms: Number(item.netWeightGms ?? item.weightGrams) || 0,
      inventory: Number(item.inventory ?? 50),
      countryOfOrigin: country,
      manufacturerName: String(item.manufacturerName || '').trim(),
      manufacturerAddress: String(item.manufacturerAddress || '').trim(),
      manufacturerPincode: String(item.manufacturerPincode || '').trim(),
      packerName: String(item.packerName || item.manufacturerName || '').trim(),
      packerAddress: String(item.packerAddress || item.manufacturerAddress || '').trim(),
      packerPincode: String(item.packerPincode || item.manufacturerPincode || '').trim(),
      importerName: isIndia
        ? { formula: `IF(L${r}="India","Not Required","")`, result: 'Not Required' }
        : String(item.importerName || '').trim(),
      importerAddress: isIndia
        ? { formula: `IF(L${r}="India","Not Required","")`, result: 'Not Required' }
        : String(item.importerAddress || '').trim(),
      importerPincode: isIndia
        ? { formula: `IF(L${r}="India","Not Required","")`, result: 'Not Required' }
        : String(item.importerPincode || '').trim(),
      color: String(item.color || '').trim(),
      genericName: String(item.genericName || 'Night Lights').trim(),
      isAssemblyRequired: String(item.isAssemblyRequired || 'No').trim(),
      material: String(item.material || '').trim(),
      netQuantity: Number(item.netQuantity ?? 1),
      powerSource: String(item.powerSource || 'Corded Electric').trim(),
      productBreadth: Number(item.productBreadth ?? item.widthCm) || 0,
      productHeight: Number(item.productHeight ?? item.heightCm) || 0,
      productLength: Number(item.productLength ?? item.lengthCm) || 0,
      productUnit: String(item.productUnit || 'cm').trim(),
      productWeight: Number(item.productWeight ?? 0.25),
      typeOfBulb: String(item.typeOfBulb || 'LED').trim(),
      voltage: String(item.voltage || '220V').trim(),
      warrantyPeriod: String(item.warrantyPeriod || 'No Warranty').trim(),
      wattage: String(item.wattage || '1W').trim(),
      weightUnit: String(item.weightUnit || 'kg').trim(),
      image1: String(item.image1 || item.frontImageUrl || '').trim(),
      image2: String(item.image2 || item.image2Url || '').trim(),
      image3: String(item.image3 || item.image3Url || '').trim(),
      image4: String(item.image4 || '').trim(),
      styleId: String(item.styleId || '').trim(),
      skuId: String(item.skuId || item.sku || '').trim(),
      brandName: String(item.brandName || item.brand || '').trim(),
      groupId: String(item.groupId || '').trim(),
      productDescription: String(item.productDescription || item.description || '').trim(),
      brand: String(item.brand || item.brandName || '').trim(),
      cmlNumber: String(item.cmlNumber || '').trim(),
      isNumber: String(item.isNumber || '').trim(),
    };

    MEESHO_NIGHT_LIGHTS_COLUMNS.forEach((col, idx) => {
      ws.getCell(r, idx + 1).value = rowValues[col.key];
    });
  });

  // Add Return Reasons reference sheet
  const rrWs = wb.addWorksheet('Return Reasons');
  rrWs.columns = [
    { header: 'Return Reasons', width: 46 },
    { header: 'Returns allowed under Meesho Price?', width: 32 },
    { header: 'Returns allowed under Wrong/Defective Returns Price?', width: 44 },
  ];
  rrWs.getRow(1).font = { bold: true };
  RETURN_REASONS.forEach((row) => rrWs.addRow(row));

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/**
 * Fills ANY uploaded Meesho category .xlsx template with the user's product rows,
 * preserving all original sheets, styling, instructions, and validation sheets.
 */
async function fillUploadedTemplateXlsx(templateBuffer, products) {
  if (!templateBuffer || templateBuffer.length === 0) {
    throw new Error('Uploaded template file is empty.');
  }
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error('At least one product row is required.');
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(templateBuffer);

  // Locate the main product upload sheet (avoid Instructions, Return Reasons, Validation Sheet)
  let targetSheet = null;
  let bestScore = -1;
  for (const ws of wb.worksheets) {
    const n = String(ws.name || '').toLowerCase();
    let score = ws.columnCount || 0;
    if (n.includes('template')) score += 100;
    if (n.includes('instruction') || n.includes('return') || n.includes('validation') || n.includes('guide')) {
      score -= 200;
    }
    if (score > bestScore) {
      bestScore = score;
      targetSheet = ws;
    }
  }
  if (!targetSheet) {
    throw new Error('Could not find a product template worksheet in the uploaded Excel file.');
  }

  // Find header row (usually row 2, 3, or 4 in Meesho templates)
  let headerRowIdx = 1;
  let maxHits = 0;
  const headerTargets = ['product_name', 'meesho_price', 'mrp', 'sku_id', 'hsn_id', 'net_weight', 'gst', 'variation', 'image_1'];
  for (let r = 1; r <= Math.min(10, targetSheet.rowCount); r++) {
    let hits = 0;
    targetSheet.getRow(r).eachCell({ includeEmpty: false }, (cell) => {
      const nk = normalizeHeaderName(getCellText(cell.value));
      if (nk && headerTargets.some((t) => nk.includes(t))) hits += 1;
    });
    if (hits > maxHits) {
      maxHits = hits;
      headerRowIdx = r;
    }
  }

  // Build map: column index -> normalized field key
  const colMap = [];
  targetSheet.getRow(headerRowIdx).eachCell({ includeEmpty: false }, (cell, colIdx) => {
    const raw = getCellText(cell.value);
    const nk = normalizeHeaderName(raw);
    if (nk) colMap.push({ colIdx, nk, raw });
  });

  // Detect first empty data row after header (skip formula-only helper / tutorial link rows)
  let startRow = headerRowIdx + 1;
  for (let r = headerRowIdx + 1; r <= Math.min(headerRowIdx + 5, targetSheet.rowCount); r++) {
    const rowText = getCellText(targetSheet.getRow(r).getCell(1).value).toLowerCase();
    const rowText4 = getCellText(targetSheet.getRow(r).getCell(4).value).trim();
    if (rowText.includes('tutorial') || rowText.includes('description') || rowText.includes('for system use')) {
      startRow = r + 1;
    } else if (rowText4 === '' && r >= headerRowIdx + 1) {
      break;
    }
  }

  const pickValueForHeader = (nk, item) => {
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
      [['material'], item.material],
      [['net_quantity'], item.netQuantity],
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
  };

  products.forEach((item, i) => {
    const r = startRow + i;
    for (const { colIdx, nk } of colMap) {
      if (nk.includes('error_status') || nk.includes('error_message')) continue;
      const val = pickValueForHeader(nk, item);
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
        targetSheet.getCell(r, colIdx).value = isNumericField && Number.isFinite(numVal) && String(val).trim() !== '' ? numVal : val;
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
  fillUploadedTemplateXlsx,
};
