const ExcelJS = require('exceljs');

/**
 * Official Meesho Bulk Catalogue Upload Columns
 * Operators upload the generated .xlsx manually in Meesho Supplier Panel -> Catalog Upload.
 * Compliance Note: Meesho ToS compliance is the operator's responsibility.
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
 * Generates an .xlsx buffer matching Meesho's bulk catalogue upload headers.
 * @param {Array<object>} products
 * @returns {Promise<Buffer>}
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

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4F46E5' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const item of products) {
    const keywordsStr = Array.isArray(item.keywords)
      ? item.keywords.join(', ')
      : String(item.keywords || '');

    sheet.addRow({
      sku: String(item.sku || '').trim(),
      title: String(item.title || '').trim().slice(0, 60),
      category: String(item.category || '').trim(),
      brand: String(item.brand || 'Generic').trim(),
      sellingPrice: Number(item.sellingPrice) || 0,
      mrp: Number(item.mrp) || 0,
      gstPct: Number(item.gstPct ?? 5),
      hsnCode: String(item.hsnCode || '').trim(),
      weightGrams: Number(item.weightGrams) || 0,
      lengthCm: Number(item.lengthCm) || 0,
      widthCm: Number(item.widthCm) || 0,
      heightCm: Number(item.heightCm) || 0,
      size: String(item.size || 'Free Size').trim(),
      color: String(item.color || '').trim(),
      material: String(item.material || '').trim(),
      countryOfOrigin: String(item.countryOfOrigin || 'India').trim(),
      description: String(item.description || '').trim(),
      keywords: keywordsStr,
      frontImageUrl: String(item.frontImageUrl || '').trim(),
      image2Url: String(item.image2Url || '').trim(),
      image3Url: String(item.image3Url || '').trim(),
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

module.exports = {
  MEESHO_BULK_COLUMNS,
  generateBulkCatalogueXlsx,
};
