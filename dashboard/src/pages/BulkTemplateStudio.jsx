import React, { useState, useEffect } from 'react';
import {
  Save,
  Copy,
  Trash2,
  Plus,
  Download,
  UploadCloud,
  FileSpreadsheet,
  Layers,
  Sparkles,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';

const STORAGE_KEY = 'meesho_saved_bulk_templates_v1';

const COLORS = [
  'Beige', 'Black', 'Blue', 'Bronze', 'Brown', 'Clear', 'Gold', 'Green', 'Grey',
  'Ivory', 'Metallic', 'Multi', 'Multicolour', 'Off-white', 'Orange', 'Pink',
  'Purple', 'Red', 'Silver', 'Transparent', 'Turquoise', 'White', 'Yellow',
];
const MATERIALS = ['Bakelite', 'Bamboo', 'Ceramic', 'Crystal', 'Faux Wood', 'Glass', 'Metal', 'Others', 'Plastic', 'Resin', 'Wood'];
const POWER_SOURCES = ['Battery Powered', 'Corded Electric', 'Solar Powered'];
const BULB_TYPES = ['LED', 'Compact fluorescent', 'Eco Halogen', 'Electric', 'Energy Efficient', 'Fluorescent', 'Halogen Lamp', 'Incandescent', 'Neon', 'OLED'];
const HSN_OPTIONS = ['94054200', '940510', '940520', '940530', '940540', '851310', '852990', '85365020', '732690', '330499'];
const WARRANTIES = ['No Warranty', '6 months', '1 Year', '2 Years', '3 Years', '5 Years', 'Replacement'];
const VOLTAGES = ['5V', '9V', '12V', '24V', '110V', '120V', '220V', '230V', '240V'];
const WATTAGES = ['0.5W', '1W', '2W', '3W', '5W', '7W', '10W'];

const EMPTY_FORM = {
  templateName: '',
  productName: '',
  variation: 'Free Size',
  meeshoPrice: 299,
  wrongDefectiveDiscount: '',
  mrp: 799,
  gstPct: 18,
  hsnId: '94054200',
  netWeightGms: 250,
  inventory: 100,
  countryOfOrigin: 'India',
  manufacturerName: '',
  manufacturerAddress: '',
  manufacturerPincode: '',
  packerName: '',
  packerAddress: '',
  packerPincode: '',
  importerName: 'Not Required',
  importerAddress: 'Not Required',
  importerPincode: 'Not Required',
  color: 'Multicolour',
  genericName: 'Night Lights',
  isAssemblyRequired: 'No',
  material: 'Plastic',
  netQuantity: 1,
  powerSource: 'Corded Electric',
  productBreadth: 12,
  productHeight: 14,
  productLength: 12,
  productUnit: 'cm',
  productWeight: 0.25,
  typeOfBulb: 'LED',
  voltage: '220V',
  warrantyPeriod: 'No Warranty',
  wattage: '3W',
  weightUnit: 'kg',
  image1: '',
  image2: '',
  image3: '',
  image4: '',
  styleId: '',
  skuId: '',
  brandName: '',
  groupId: 'Group 01',
  productDescription: '',
  brand: '',
  cmlNumber: '',
  isNumber: '',
};

const STARTER_TEMPLATE = {
  id: 'starter-night-light',
  savedAt: 'Starter Preset',
  ...EMPTY_FORM,
  templateName: 'Night Lights — LED Lamp Preset',
  productName: 'LED Star Projector Night Light Lamp for Bedroom',
  manufacturerName: 'Your Business Name',
  manufacturerAddress: 'Street, City, State',
  manufacturerPincode: '302001',
  packerName: 'Your Business Name',
  packerAddress: 'Street, City, State',
  packerPincode: '302001',
  skuId: 'NL-STAR-01',
  styleId: 'STYLE-NL-01',
  productDescription:
    'Energy-efficient LED night lamp suitable for bedroom, kids room, and gifting. Easy plug-and-play setup with bright warm lighting.',
};

function getUserStorageKey() {
  try {
    const raw = localStorage.getItem('meesho_auth_user');
    const user = raw ? JSON.parse(raw) : null;
    const id = user?.id || user?.email || 'guest';
    return `${STORAGE_KEY}_${String(id).toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`;
  } catch {
    return `${STORAGE_KEY}_guest`;
  }
}

function loadTemplates(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function BulkTemplateStudio({ backendUrl, apiKey, onToast }) {
  const baseUrl = backendUrl.replace(/\/+$/, '');
  const [userStorageKey] = useState(getUserStorageKey);
  const [templates, setTemplates] = useState(() => loadTemplates(userStorageKey));
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM }));
  const [activeSection, setActiveSection] = useState('core');
  const [batch, setBatch] = useState([]);
  const [bulkColors, setBulkColors] = useState('Multicolour, White, Blue');
  const [bulkVariations, setBulkVariations] = useState('Free Size');
  const [skuPrefix, setSkuPrefix] = useState('SKU');
  const [uploadedTemplate, setUploadedTemplate] = useState(null);
  const [templateInfo, setTemplateInfo] = useState(null);
  const [inspectingTemplate, setInspectingTemplate] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState('Women Kurtis');
  const [listingCount, setListingCount] = useState(10);
  const [selectedProfileId, setSelectedProfileId] = useState(() => loadTemplates(getUserStorageKey())[0]?.id || '');

  useEffect(() => {
    try {
      localStorage.setItem(userStorageKey, JSON.stringify(templates));
    } catch {
      // ignore storage quota errors
    }
  }, [templates, userStorageKey]);

  const setField = (key) => (e) => {
    const val = e.target.value;
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'countryOfOrigin' && val.trim().toLowerCase() === 'india') {
        next.importerName = 'Not Required';
        next.importerAddress = 'Not Required';
        next.importerPincode = 'Not Required';
      }
      return next;
    });
  };

  const setCustomField = (key) => (e) => {
    const val = e.target.value;
    setForm((prev) => ({
      ...prev,
      customFields: { ...(prev.customFields || {}), [key]: val },
    }));
  };

  const handleTemplateFileSelected = async (file) => {
    setUploadedTemplate(file);
    setTemplateInfo(null);
    if (!file) return;
    setInspectingTemplate(true);
    try {
      const fd = new FormData();
      fd.append('templateFile', file);
      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
      const res = await fetch(`${baseUrl}/api/listing/inspect-template`, {
        method: 'POST',
        headers,
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok && json.data) {
        setTemplateInfo(json.data);
        onToast({
          variant: 'success',
          message: `Detected "${json.data.sheetName}" (${json.data.totalColumns} columns, starts at row ${json.data.startRow}).`,
        });
      }
    } catch {
      // optional inspect failure does not block export
    } finally {
      setInspectingTemplate(false);
    }
  };

  const autoDiscountPreview = (() => {
    const price = Number(form.meeshoPrice) || 0;
    const d = Math.floor(Math.min((price * 30) / 100, 19));
    return d > 0 ? `₹${d} (auto formula)` : '—';
  })();

  const handleCopyPackerFromManufacturer = () => {
    setForm((prev) => ({
      ...prev,
      packerName: prev.manufacturerName,
      packerAddress: prev.manufacturerAddress,
      packerPincode: prev.manufacturerPincode,
    }));
    onToast({ variant: 'success', message: 'Copied Manufacturer details to Packer.' });
  };

  const handleSaveTemplate = () => {
    const name = (form.templateName || form.productName || '').trim();
    if (!name) {
      onToast({ variant: 'error', message: 'Enter a Template Name or Product Name first.' });
      return;
    }
    const existingIdx = templates.findIndex((t) => t.templateName.toLowerCase() === name.toLowerCase());
    const entry = {
      ...form,
      id: existingIdx >= 0 ? templates[existingIdx].id : `tpl-${Date.now()}`,
      templateName: name,
      savedAt: new Date().toLocaleDateString('en-IN'),
    };
    setTemplates((prev) =>
      existingIdx >= 0
        ? prev.map((t, i) => (i === existingIdx ? entry : t))
        : [entry, ...prev]
    );
    setForm(entry);
    onToast({
      variant: 'success',
      message: existingIdx >= 0 ? `Updated template "${name}".` : `Saved template "${name}".`,
    });
  };

  const handleLoadTemplate = (tpl) => {
    setForm({ ...EMPTY_FORM, ...tpl });
    onToast({ variant: 'success', message: `Loaded "${tpl.templateName}".` });
  };

  const handleDeleteTemplate = (id) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    onToast({ variant: 'success', message: 'Template deleted.' });
  };

  const handleAddSingleToBatch = () => {
    if (!form.productName.trim()) {
      onToast({ variant: 'error', message: 'Product Name is required.' });
      return;
    }
    setBatch((prev) => [...prev, { ...form, _rowId: crypto.randomUUID() }]);
    onToast({ variant: 'success', message: 'Added 1 row to bulk upload batch.' });
  };

  const handleGenerateVariants = () => {
    if (!form.productName.trim()) {
      onToast({ variant: 'error', message: 'Enter Product Name before generating variant rows.' });
      return;
    }
    const colors = bulkColors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const variations = bulkVariations
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (colors.length === 0 || variations.length === 0) {
      onToast({ variant: 'error', message: 'Provide at least 1 Color and 1 Variation.' });
      return;
    }

    const prefix = (skuPrefix || form.skuId || 'SKU').trim().toUpperCase();
    const generated = [];
    let counter = batch.length + 1;
    for (const color of colors) {
      for (const variation of variations) {
        const cCode = color.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
        const vCode = variation.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
        generated.push({
          ...form,
          color,
          variation,
          skuId: `${prefix}-${cCode}-${vCode}-${counter}`,
          _rowId: crypto.randomUUID(),
        });
        counter += 1;
      }
    }
    setBatch((prev) => [...prev, ...generated]);
    onToast({
      variant: 'success',
      message: `Generated ${generated.length} variant row(s) from your template!`,
    });
  };

  const handleGenerateCountListings = () => {
    if (!form.productName.trim()) {
      onToast({ variant: 'error', message: 'Step 2 me Product Name fill karein.' });
      return;
    }
    const count = Math.min(30, Math.max(1, Number(listingCount) || 1));
    const colors = bulkColors.split(',').map((s) => s.trim()).filter(Boolean);
    const variations = bulkVariations.split(',').map((s) => s.trim()).filter(Boolean);
    const prefix = (skuPrefix || form.skuId || 'SKU').trim().toUpperCase();
    const generated = [];
    for (let i = 0; i < count; i += 1) {
      const color = colors.length ? colors[i % colors.length] : form.color || 'Multicolour';
      const variation = variations.length ? variations[Math.floor(i / Math.max(1, colors.length)) % variations.length] : form.variation || 'Free Size';
      const num = String(i + 1).padStart(2, '0');
      generated.push({
        ...form,
        category: selectedCategory,
        color,
        variation,
        skuId: `${prefix}-${num}`,
        _rowId: crypto.randomUUID(),
      });
    }
    setBatch(generated);
    onToast({
      variant: 'success',
      message: `${generated.length} listings generate ho gayi (Max 30)! Ab Download Excel dabao.`,
    });
  };

  const handleSmartDownloadExcel = () => {
    if (uploadedTemplate) {
      return handleExportIntoUploadedTemplate();
    }
    return handleExportBuiltInTemplate();
  };

  const getRowsForExport = () => (batch.length > 0 ? batch : form.productName.trim() ? [form] : []);

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportBuiltInTemplate = async () => {
    const rows = getRowsForExport();
    if (rows.length === 0) {
      onToast({ variant: 'error', message: 'Fill the form or add rows to the batch first.' });
      return;
    }
    setExporting(true);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/listing/export-template-xlsx`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ products: rows }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error((json && json.error) || 'Failed to generate Meesho template.');
      }
      const blob = await res.blob();
      downloadBlob(blob, 'meesho-night-lights-filled.xlsx');
      onToast({
        variant: 'success',
        message: `Downloaded ${rows.length} row(s) in exact Meesho 50-column .xlsx format!`,
      });
    } catch (err) {
      onToast({ variant: 'error', message: err.message || 'Export failed.' });
    } finally {
      setExporting(false);
    }
  };

  const handleExportIntoUploadedTemplate = async () => {
    const rows = getRowsForExport();
    if (!uploadedTemplate) {
      onToast({ variant: 'error', message: 'Choose your Meesho sample .xlsx file first.' });
      return;
    }
    if (rows.length === 0) {
      onToast({ variant: 'error', message: 'Fill the form or add rows to the batch first.' });
      return;
    }
    setExporting(true);
    try {
      const fd = new FormData();
      fd.append('templateFile', uploadedTemplate);
      fd.append('products', JSON.stringify(rows));
      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/listing/fill-uploaded-template`, {
        method: 'POST',
        headers,
        body: fd,
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error((json && json.error) || 'Failed to fill uploaded template.');
      }
      const blob = await res.blob();
      const baseName = uploadedTemplate.name.replace(/\.xlsx$/i, '');
      downloadBlob(blob, `${baseName}-filled.xlsx`);
      onToast({
        variant: 'success',
        message: `Filled ${rows.length} row(s) into "${uploadedTemplate.name}"!`,
      });
    } catch (err) {
      onToast({ variant: 'error', message: err.message || 'Could not fill template.' });
    } finally {
      setExporting(false);
    }
  };

  const inputCls =
    'w-full h-9 px-2.5 rounded-lg border border-neutral-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-brand-500';
  const labelCls = 'block text-[11px] font-medium text-neutral-700 mb-1';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-white border border-neutral-200">
        <div>
          <h2 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-600" />
            Bulk Listing Templates (Official Meesho Format)
          </h2>
          <p className="text-xs text-neutral-600 mt-0.5">
            Fill once, save template, generate variants, and export official 5-sheet <strong>.xlsx</strong> ready to upload on Meesho.
          </p>
        </div>
        <a
          href={`${baseUrl}/api/listing/night-lights-sample`}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold transition"
        >
          <Download className="w-3.5 h-3.5 text-brand-600" />
          Download Official Sample
        </a>
      </div>

      {/* 3-Step Guided Bulk Listing Wizard */}
      <Card className="border-brand-200 bg-brand-50/20">
        <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-neutral-200">
          {[
            { step: 1, label: '1. Category & Meesho Excel' },
            { step: 2, label: '2. Details & Auto-Fill Profile' },
            { step: 3, label: '3. Generate (Max 30) & Download' },
          ].map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => setWizardStep(item.step)}
              className={`h-8 px-3 rounded-full text-xs font-semibold transition ${
                wizardStep === item.step
                  ? 'bg-brand-600 text-white'
                  : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {wizardStep === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <label className="block">
              <span className={labelCls}>Step 1A: Select Category</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className={inputCls}
              >
                <option value="Women Kurtis">Women Kurtis</option>
                <option value="Sarees">Sarees</option>
                <option value="Night Lights">Night Lights</option>
                <option value="Artificial Jewellery">Artificial Jewellery</option>
                <option value="Hair Accessories">Hair Accessories</option>
                <option value="Bedsheets">Bedsheets</option>
                <option value="Men T-Shirts">Men T-Shirts</option>
                <option value="Other">Other / General</option>
              </select>
            </label>

            <div>
              <span className={labelCls}>Step 1B: Meesho Sample Excel (.xlsx) Upload</span>
              <label className="flex items-center justify-center gap-2 h-9 px-3 rounded-lg border-2 border-dashed border-neutral-300 hover:border-brand-500 bg-white text-xs font-medium text-neutral-700 cursor-pointer">
                <UploadCloud className="w-4 h-4 text-brand-600 shrink-0" />
                <span className="truncate">
                  {uploadedTemplate ? uploadedTemplate.name : 'Upload Meesho .xlsx (Optional)'}
                </span>
                <input
                  type="file"
                  accept=".xlsx"
                  className="sr-only"
                  onChange={(e) => handleTemplateFileSelected(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => setWizardStep(2)}
              className="h-9 px-5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
            >
              Next: Fill Details →
            </button>
          </div>
        )}

        {wizardStep === 2 && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className={labelCls}>Saved Profile (1-Click Auto-Fill)</span>
                <select
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-neutral-200 text-xs bg-white min-w-[180px]"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.templateName}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  const tpl = templates.find((t) => t.id === selectedProfileId) || templates[0];
                  if (tpl) handleLoadTemplate(tpl);
                }}
                className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Auto-Fill Form
              </button>
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="h-9 px-4 rounded-lg border border-brand-600 text-brand-700 bg-white hover:bg-brand-50 text-xs font-semibold"
              >
                Save Profile
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWizardStep(1)}
                className="h-9 px-3 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setWizardStep(3)}
                className="h-9 px-5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
              >
                Next: Generate (Max 30) →
              </button>
            </div>
          </div>
        )}

        {wizardStep === 3 && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block">
                <span className={labelCls}>Kitni Listings Banani Hain? (Max 30)</span>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={listingCount}
                  onChange={(e) => setListingCount(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-32 h-9 px-2.5 rounded-lg border border-neutral-200 text-xs bg-white"
                />
              </label>
              <button
                type="button"
                onClick={handleGenerateCountListings}
                className="h-9 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                Generate {Math.min(30, Math.max(1, Number(listingCount) || 1))} Listings
              </button>
              <button
                type="button"
                onClick={handleSmartDownloadExcel}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting ? 'Preparing...' : 'Download Excel (.xlsx)'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setWizardStep(2)}
              className="h-9 px-3 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700"
            >
              ← Back to Details
            </button>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: Saved Templates */}
        <div className="lg:col-span-3 space-y-4">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-neutral-900">Saved Templates</h3>
              <Badge variant="neutral">{templates.length}</Badge>
            </div>
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-2.5 rounded-lg border border-neutral-200 hover:border-brand-400 bg-neutral-50/70 transition"
                >
                  <div className="text-xs font-semibold text-neutral-900 truncate">
                    {tpl.templateName}
                  </div>
                  <div className="text-[10px] text-neutral-500 mt-0.5">
                    ₹{tpl.meeshoPrice} · HSN {tpl.hsnId || '—'} · {tpl.savedAt}
                  </div>
                  <div className="flex items-center gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => handleLoadTemplate(tpl)}
                      className="flex-1 h-7 rounded bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold transition"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      title="Delete template"
                      className="h-7 w-7 flex items-center justify-center rounded border border-neutral-200 bg-white text-neutral-500 hover:text-red-600 hover:border-red-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Upload Own Meesho Template */}
          <Card>
            <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-1.5 mb-2">
              <FileSpreadsheet className="w-4 h-4 text-brand-600" />
              Fill Your Own Template
            </h3>
            <p className="text-[11px] text-neutral-500 mb-3">
              Upload any category <strong>.xlsx</strong> downloaded from Meesho Supplier Panel. We preserve all sheets & fill your rows automatically.
            </p>
            <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-lg border-2 border-dashed border-neutral-300 hover:border-brand-500 bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer transition">
              <UploadCloud className="w-4 h-4 text-brand-600 shrink-0" />
              <span className="truncate">
                {uploadedTemplate ? uploadedTemplate.name : 'Choose Meesho .xlsx'}
              </span>
              <input
                type="file"
                accept=".xlsx"
                className="sr-only"
                onChange={(e) => handleTemplateFileSelected(e.target.files?.[0] || null)}
              />
            </label>
            {inspectingTemplate && (
              <div className="mt-2 text-[11px] text-neutral-500">Reading Meesho Excel columns...</div>
            )}
            {templateInfo && (
              <div className="mt-2 p-2 rounded-md bg-teal-50 border border-teal-200 text-[11px] text-teal-900">
                Sheet: <strong>{templateInfo.sheetName}</strong> · {templateInfo.totalColumns} cols · Row {templateInfo.startRow}+
              </div>
            )}
            <button
              type="button"
              onClick={handleExportIntoUploadedTemplate}
              disabled={exporting || !uploadedTemplate}
              className="mt-2.5 w-full h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40 transition"
            >
              Fill & Download My Template
            </button>
          </Card>
        </div>

        {/* Right Main Panel: Form + Variant Multiplier + Batch */}
        <div className="lg:col-span-9 space-y-5">
          <Card>
            {/* Template Name & Save Header */}
            <div className="flex flex-wrap items-end justify-between gap-3 pb-4 mb-4 border-b border-neutral-200">
              <label className="flex-1 min-w-[220px]">
                <span className={labelCls}>Template Name (Save once, reuse forever)</span>
                <input
                  type="text"
                  value={form.templateName}
                  onChange={setField('templateName')}
                  placeholder="e.g., Night Lights — Star Projector"
                  className={inputCls}
                />
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Template
                </button>
                <button
                  type="button"
                  onClick={handleAddSingleToBatch}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-brand-600 text-brand-700 hover:bg-brand-50 text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Row
                </button>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {[
                { id: 'core', label: '1. Pricing & Core*' },
                { id: 'legal', label: '2. Manufacturer & Packer*' },
                { id: 'specs', label: '3. Specs & Dimensions*' },
                { id: 'images', label: '4. Images, SKU & Description' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveSection(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeSection === t.id
                      ? 'bg-neutral-900 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeSection === 'core' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <label className="sm:col-span-2">
                  <span className={labelCls}>Product Name *</span>
                  <input type="text" value={form.productName} onChange={setField('productName')} placeholder="LED Star Projector Night Light" className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Variation (Size) *</span>
                  <input type="text" value={form.variation} onChange={setField('variation')} placeholder="Free Size" className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Meesho Price (₹) *</span>
                  <input type="number" min="0" value={form.meeshoPrice} onChange={setField('meeshoPrice')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>MRP (₹) *</span>
                  <input type="number" min="0" value={form.mrp} onChange={setField('mrp')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Wrong/Defective Discount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.wrongDefectiveDiscount}
                    onChange={setField('wrongDefectiveDiscount')}
                    placeholder={`Auto: ${autoDiscountPreview}`}
                    className={inputCls}
                  />
                </label>
                <label>
                  <span className={labelCls}>GST % *</span>
                  <select value={form.gstPct} onChange={setField('gstPct')} className={inputCls}>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                  </select>
                </label>
                <label>
                  <span className={labelCls}>HSN ID *</span>
                  <input list="hsn-list" value={form.hsnId} onChange={setField('hsnId')} className={inputCls} />
                  <datalist id="hsn-list">
                    {HSN_OPTIONS.map((h) => <option key={h} value={h} />)}
                  </datalist>
                </label>
                <label>
                  <span className={labelCls}>Net Weight (gms) *</span>
                  <input type="number" min="0" value={form.netWeightGms} onChange={setField('netWeightGms')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Inventory (Stock) *</span>
                  <input type="number" min="0" value={form.inventory} onChange={setField('inventory')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Country of Origin *</span>
                  <input type="text" value={form.countryOfOrigin} onChange={setField('countryOfOrigin')} className={inputCls} />
                </label>
              </div>
            )}

            {activeSection === 'legal' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label>
                    <span className={labelCls}>Manufacturer Name *</span>
                    <input type="text" value={form.manufacturerName} onChange={setField('manufacturerName')} className={inputCls} />
                  </label>
                  <label>
                    <span className={labelCls}>Manufacturer Address *</span>
                    <input type="text" value={form.manufacturerAddress} onChange={setField('manufacturerAddress')} className={inputCls} />
                  </label>
                  <label>
                    <span className={labelCls}>Manufacturer Pincode *</span>
                    <input type="text" value={form.manufacturerPincode} onChange={setField('manufacturerPincode')} className={inputCls} />
                  </label>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                  <span className="text-xs font-semibold text-neutral-700">Packer Details *</span>
                  <button
                    type="button"
                    onClick={handleCopyPackerFromManufacturer}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
                  >
                    <Copy className="w-3 h-3" /> Same as Manufacturer
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label>
                    <span className={labelCls}>Packer Name *</span>
                    <input type="text" value={form.packerName} onChange={setField('packerName')} className={inputCls} />
                  </label>
                  <label>
                    <span className={labelCls}>Packer Address *</span>
                    <input type="text" value={form.packerAddress} onChange={setField('packerAddress')} className={inputCls} />
                  </label>
                  <label>
                    <span className={labelCls}>Packer Pincode *</span>
                    <input type="text" value={form.packerPincode} onChange={setField('packerPincode')} className={inputCls} />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-neutral-100">
                  <label>
                    <span className={labelCls}>Importer Name *</span>
                    <input type="text" value={form.importerName} onChange={setField('importerName')} className={inputCls} />
                  </label>
                  <label>
                    <span className={labelCls}>Importer Address *</span>
                    <input type="text" value={form.importerAddress} onChange={setField('importerAddress')} className={inputCls} />
                  </label>
                  <label>
                    <span className={labelCls}>Importer Pincode *</span>
                    <input type="text" value={form.importerPincode} onChange={setField('importerPincode')} className={inputCls} />
                  </label>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <Info className="w-3.5 h-3.5 text-brand-600" />
                  When Country of Origin is <strong>India</strong>, Importer fields automatically export as <code>Not Required</code> via Excel formula.
                </div>
              </div>
            )}

            {activeSection === 'specs' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                <label>
                  <span className={labelCls}>Color *</span>
                  <select value={form.color} onChange={setField('color')} className={inputCls}>
                    {COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Generic Name *</span>
                  <input type="text" value={form.genericName} onChange={setField('genericName')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Is Assembly Required *</span>
                  <select value={form.isAssemblyRequired} onChange={setField('isAssemblyRequired')} className={inputCls}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Material *</span>
                  <select value={form.material} onChange={setField('material')} className={inputCls}>
                    {MATERIALS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Net Quantity (N) *</span>
                  <input type="number" min="1" value={form.netQuantity} onChange={setField('netQuantity')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Power Source *</span>
                  <select value={form.powerSource} onChange={setField('powerSource')} className={inputCls}>
                    {POWER_SOURCES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Type of Bulb *</span>
                  <select value={form.typeOfBulb} onChange={setField('typeOfBulb')} className={inputCls}>
                    {BULB_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Warranty Period *</span>
                  <select value={form.warrantyPeriod} onChange={setField('warrantyPeriod')} className={inputCls}>
                    {WARRANTIES.map((w) => <option key={w} value={w}>{w}</option>)}
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Length *</span>
                  <input type="number" step="0.5" value={form.productLength} onChange={setField('productLength')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Breadth *</span>
                  <input type="number" step="0.5" value={form.productBreadth} onChange={setField('productBreadth')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Height *</span>
                  <input type="number" step="0.5" value={form.productHeight} onChange={setField('productHeight')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Product Unit *</span>
                  <select value={form.productUnit} onChange={setField('productUnit')} className={inputCls}>
                    <option value="cm">cm</option>
                    <option value="Inch">Inch</option>
                    <option value="mm">mm</option>
                    <option value="Ft">Ft</option>
                    <option value="M">M</option>
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Product Weight *</span>
                  <input type="number" step="0.05" value={form.productWeight} onChange={setField('productWeight')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Weight Unit *</span>
                  <select value={form.weightUnit} onChange={setField('weightUnit')} className={inputCls}>
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Voltage *</span>
                  <select value={form.voltage} onChange={setField('voltage')} className={inputCls}>
                    {VOLTAGES.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label>
                  <span className={labelCls}>Wattage *</span>
                  <select value={form.wattage} onChange={setField('wattage')} className={inputCls}>
                    {WATTAGES.map((w) => <option key={w} value={w}>{w}</option>)}
                  </select>
                </label>
              </div>
            )}

            {activeSection === 'images' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <label>
                  <span className={labelCls}>Image 1 (Front) URL *</span>
                  <input type="url" value={form.image1} onChange={setField('image1')} placeholder="Meesho image link (not Drive)" className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Image 2 URL *</span>
                  <input type="url" value={form.image2} onChange={setField('image2')} placeholder="Back/Label image link" className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Image 3 URL (Optional)</span>
                  <input type="url" value={form.image3} onChange={setField('image3')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Image 4 URL (Optional)</span>
                  <input type="url" value={form.image4} onChange={setField('image4')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>SKU ID</span>
                  <input type="text" value={form.skuId} onChange={setField('skuId')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Product ID / Style ID</span>
                  <input type="text" value={form.styleId} onChange={setField('styleId')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Brand Name</span>
                  <input type="text" value={form.brandName} onChange={setField('brandName')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>Group ID</span>
                  <input type="text" value={form.groupId} onChange={setField('groupId')} placeholder="Group 01" className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>CM/L Number (BIS)</span>
                  <input type="text" value={form.cmlNumber} onChange={setField('cmlNumber')} className={inputCls} />
                </label>
                <label>
                  <span className={labelCls}>IS Number (BIS)</span>
                  <input type="text" value={form.isNumber} onChange={setField('isNumber')} className={inputCls} />
                </label>
                <label className="sm:col-span-2 lg:col-span-3">
                  <span className={labelCls}>Product Description</span>
                  <textarea
                    rows={3}
                    value={form.productDescription}
                    onChange={setField('productDescription')}
                    className="w-full p-2.5 rounded-lg border border-neutral-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>
              </div>
            )}
          </Card>

          {templateInfo &&
            templateInfo.columns?.some((c) => !c.isKnown && !c.isSystem) && (
              <Card className="border-amber-200 bg-amber-50/40">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-amber-900">
                    Extra Category Fields (from {uploadedTemplate?.name || 'your .xlsx'})
                  </h3>
                  <Badge variant="warning">
                    {templateInfo.columns.filter((c) => !c.isKnown && !c.isSystem).length} extra
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {templateInfo.columns
                    .filter((c) => !c.isKnown && !c.isSystem)
                    .map((col) => (
                      <label key={col.key}>
                        <span className={labelCls}>{col.header}</span>
                        <input
                          type="text"
                          value={(form.customFields && form.customFields[col.key]) || ''}
                          onChange={setCustomField(col.key)}
                          placeholder={`Enter ${col.header}`}
                          className={inputCls}
                        />
                      </label>
                    ))}
                </div>
              </Card>
            )}

          {/* Bulk Variant Multiplier */}
          <Card className="bg-teal-50/40 border-teal-200">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <h3 className="text-sm font-semibold text-teal-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-teal-600" />
                One-Click Bulk Variant Generator (Same Product → Multiple Rows)
              </h3>
              <Badge variant="success">Auto SKU</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <label>
                <span className={labelCls}>Colors (comma separated)</span>
                <input type="text" value={bulkColors} onChange={(e) => setBulkColors(e.target.value)} className={inputCls} />
              </label>
              <label>
                <span className={labelCls}>Variations / Sizes</span>
                <input type="text" value={bulkVariations} onChange={(e) => setBulkVariations(e.target.value)} className={inputCls} />
              </label>
              <label>
                <span className={labelCls}>SKU Prefix</span>
                <input type="text" value={skuPrefix} onChange={(e) => setSkuPrefix(e.target.value)} className={inputCls} />
              </label>
              <button
                type="button"
                onClick={handleGenerateVariants}
                className="h-9 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition"
              >
                Generate Variant Rows
              </button>
            </div>
          </Card>

          {/* Batch Queue & Export */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900">
                  Export Batch ({batch.length} row{batch.length === 1 ? '' : 's'})
                </h3>
                <p className="text-[11px] text-neutral-500">
                  {batch.length === 0
                    ? 'Tip: Export works directly with the current form, or add multiple rows above.'
                    : 'All rows below will be exported together into a single Meesho .xlsx sheet.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {batch.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setBatch((prev) =>
                          prev.map((r) => ({
                            ...r,
                            meeshoPrice: Math.max(1, Math.round((Number(r.meeshoPrice) || 0) * 0.95)),
                          }))
                        )
                      }
                      className="h-9 px-2.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      title="Reduce all batch Meesho Prices by 5%"
                    >
                      Price -5%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBatch((prev) =>
                          prev.map((r) => ({
                            ...r,
                            meeshoPrice: Math.max(1, (Number(r.meeshoPrice) || 0) - 10),
                          }))
                        )
                      }
                      className="h-9 px-2.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      title="Reduce all batch Meesho Prices by ₹10"
                    >
                      Price -₹10
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBatch((prev) => prev.map((r) => ({ ...r, inventory: (Number(r.inventory) || 0) + 50 })))
                      }
                      className="h-9 px-2.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      title="Add +50 stock to all batch rows"
                    >
                      Stock +50
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatch([])}
                      className="h-9 px-3 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-600 hover:text-red-600"
                    >
                      Clear Batch
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleExportBuiltInTemplate}
                  disabled={exporting}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50 transition"
                >
                  <Download className="w-4 h-4" />
                  {exporting ? 'Generating...' : 'Export Night Lights .xlsx'}
                </button>
              </div>
            </div>

            {batch.length > 0 && (
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-xs text-left">
                  <thead className="bg-neutral-50 text-[10px] uppercase text-neutral-600 sticky top-0">
                    <tr>
                      <th className="py-2 px-2">#</th>
                      <th className="py-2 px-2">SKU ID</th>
                      <th className="py-2 px-2">Product Name</th>
                      <th className="py-2 px-2">Color</th>
                      <th className="py-2 px-2">Variation</th>
                      <th className="py-2 px-2 text-right">Price</th>
                      <th className="py-2 px-2 text-right">MRP</th>
                      <th className="py-2 px-2 text-right">Stock</th>
                      <th className="py-2 px-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    {batch.map((row, idx) => (
                      <tr key={row._rowId}>
                        <td className="py-1.5 px-2 text-neutral-400">{idx + 1}</td>
                        <td className="py-1.5 px-2 font-mono font-semibold">{row.skuId || '—'}</td>
                        <td className="py-1.5 px-2 truncate max-w-[200px]">{row.productName}</td>
                        <td className="py-1.5 px-2">{row.color}</td>
                        <td className="py-1.5 px-2">{row.variation}</td>
                        <td className="py-1.5 px-2 text-right">₹{row.meeshoPrice}</td>
                        <td className="py-1.5 px-2 text-right">₹{row.mrp}</td>
                        <td className="py-1.5 px-2 text-right">{row.inventory}</td>
                        <td className="py-1.5 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => setBatch((p) => p.filter((x) => x._rowId !== row._rowId))}
                            className="text-neutral-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
