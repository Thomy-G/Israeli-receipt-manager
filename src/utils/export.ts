import { Receipt, ExportOptions } from '../types';

/**
 * Utility to convert receipt collections into Firefly III and Excel compatible formats.
 */

// Escape CSV field properly
function escapeCSV(field: any, delimiter: string = ','): string {
  if (field === null || field === undefined) return '""';
  const stringValue = String(field);
  if (stringValue.includes(delimiter) || stringValue.includes('"') || stringValue.includes('\n') || stringValue.includes('\r')) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

// Format date according to export preferences
function formatDate(dateStr: string, format: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;

  switch (format) {
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'YYYY-MM-DD':
    default:
      return dateStr;
  }
}

/**
 * 1. Export Firefly III Standard CSV
 * Firefly III CSV import wizard standard column mapping
 */
export function generateFireflyCSV(receipts: Receipt[], options: ExportOptions): string {
  const delimiter = options.delimiter || ',';
  const assetAccount = options.fireflyAssetAccount || 'Checking Account';

  const headers = [
    'date',
    'description',
    'amount',
    'type',
    'source_name',
    'destination_name',
    'category',
    'currency_code',
    'tags',
    'notes',
    'internal_reference',
    'payment_method',
    'tax_amount',
  ];

  const rows = receipts.map((r) => {
    const formattedDate = formatDate(r.date, options.dateFormat);
    const description = r.items.length > 0
      ? `${r.merchantName} - ${r.items.map((i) => i.name).slice(0, 3).join(', ')}${r.items.length > 3 ? ` (+${r.items.length - 3} items)` : ''}`
      : `${r.merchantName} Receipt`;

    const tagList = [...r.tags, 'ReceiptVault'];
    if (r.source) tagList.push(`source:${r.source}`);

    return [
      escapeCSV(formattedDate, delimiter),
      escapeCSV(description, delimiter),
      escapeCSV(r.totalAmount.toFixed(2), delimiter),
      escapeCSV('Withdrawal', delimiter),
      escapeCSV(assetAccount, delimiter),
      escapeCSV(r.merchantName, delimiter),
      escapeCSV(r.primaryCategory || 'General', delimiter),
      escapeCSV(r.currency || 'USD', delimiter),
      escapeCSV(tagList.join(','), delimiter),
      escapeCSV(r.notes || (r.merchantAddress ? `Location: ${r.merchantAddress}` : ''), delimiter),
      escapeCSV(r.id, delimiter),
      escapeCSV(r.paymentMethod || 'Card', delimiter),
      escapeCSV(r.taxAmount ? r.taxAmount.toFixed(2) : '0.00', delimiter),
    ].join(delimiter);
  });

  return [headers.join(delimiter), ...rows].join('\n');
}

/**
 * 2. Export Standard Excel CSV (Summary per receipt)
 */
export function generateExcelCSV(receipts: Receipt[], options: ExportOptions): string {
  const delimiter = options.delimiter || ',';

  const headers = [
    'Date',
    'Merchant Name',
    'Category',
    'Total Amount',
    'Currency',
    'Tax Amount',
    'Tip Amount',
    'Payment Method',
    'Items Count',
    'Top Items',
    'Tags',
    'Notes',
    'Receipt ID',
  ];

  const rows = receipts.map((r) => {
    const formattedDate = formatDate(r.date, options.dateFormat);
    const topItems = r.items.map((i) => `${i.name} (x${i.quantity})`).slice(0, 4).join('; ');

    return [
      escapeCSV(formattedDate, delimiter),
      escapeCSV(r.merchantName, delimiter),
      escapeCSV(r.primaryCategory, delimiter),
      escapeCSV(r.totalAmount.toFixed(2), delimiter),
      escapeCSV(r.currency, delimiter),
      escapeCSV(r.taxAmount ? r.taxAmount.toFixed(2) : '', delimiter),
      escapeCSV(r.tipAmount ? r.tipAmount.toFixed(2) : '', delimiter),
      escapeCSV(r.paymentMethod, delimiter),
      escapeCSV(r.items.length, delimiter),
      escapeCSV(topItems, delimiter),
      escapeCSV(r.tags.join(', '), delimiter),
      escapeCSV(r.notes || '', delimiter),
      escapeCSV(r.id, delimiter),
    ].join(delimiter);
  });

  return [headers.join(delimiter), ...rows].join('\n');
}

/**
 * 3. Export Itemized Excel CSV (Every line item in separate row)
 */
export function generateItemizedExcelCSV(receipts: Receipt[], options: ExportOptions): string {
  const delimiter = options.delimiter || ',';

  const headers = [
    'Date',
    'Merchant Name',
    'Item Name',
    'Item Category',
    'Quantity',
    'Unit Price',
    'Line Total',
    'SKU / Code',
    'Currency',
    'Receipt Total',
    'Payment Method',
    'Receipt ID',
  ];

  const rows: string[] = [];

  receipts.forEach((r) => {
    const formattedDate = formatDate(r.date, options.dateFormat);
    if (r.items.length === 0) {
      rows.push([
        escapeCSV(formattedDate, delimiter),
        escapeCSV(r.merchantName, delimiter),
        escapeCSV('General Purchase', delimiter),
        escapeCSV(r.primaryCategory, delimiter),
        escapeCSV('1', delimiter),
        escapeCSV(r.totalAmount.toFixed(2), delimiter),
        escapeCSV(r.totalAmount.toFixed(2), delimiter),
        escapeCSV('', delimiter),
        escapeCSV(r.currency, delimiter),
        escapeCSV(r.totalAmount.toFixed(2), delimiter),
        escapeCSV(r.paymentMethod, delimiter),
        escapeCSV(r.id, delimiter),
      ].join(delimiter));
    } else {
      r.items.forEach((item) => {
        rows.push([
          escapeCSV(formattedDate, delimiter),
          escapeCSV(r.merchantName, delimiter),
          escapeCSV(item.name, delimiter),
          escapeCSV(item.category || r.primaryCategory, delimiter),
          escapeCSV(item.quantity, delimiter),
          escapeCSV(item.unitPrice ? item.unitPrice.toFixed(2) : (item.totalPrice / Math.max(item.quantity, 1)).toFixed(2), delimiter),
          escapeCSV(item.totalPrice.toFixed(2), delimiter),
          escapeCSV(item.skuOrCode || '', delimiter),
          escapeCSV(r.currency, delimiter),
          escapeCSV(r.totalAmount.toFixed(2), delimiter),
          escapeCSV(r.paymentMethod, delimiter),
          escapeCSV(r.id, delimiter),
        ].join(delimiter));
      });
    }
  });

  return [headers.join(delimiter), ...rows].join('\n');
}

/**
 * 4. Generate Firefly III API JSON payload
 */
export function generateFireflyJSON(receipts: Receipt[], options: ExportOptions): string {
  const assetAccount = options.fireflyAssetAccount || 'Checking Account';

  const transactions = receipts.map((r) => ({
    type: 'withdrawal',
    date: `${r.date}T12:00:00+00:00`,
    amount: r.totalAmount.toFixed(2),
    description: `${r.merchantName} - ${r.items.slice(0, 3).map((i) => i.name).join(', ') || 'Receipt'}`,
    source_name: assetAccount,
    destination_name: r.merchantName,
    category_name: r.primaryCategory,
    currency_code: r.currency || 'USD',
    tags: [...r.tags, 'ReceiptVault'],
    notes: r.notes || `Scanned via ReceiptVault. Total items: ${r.items.length}`,
    internal_reference: r.id,
  }));

  return JSON.stringify({ transactions }, null, 2);
}

/**
 * Trigger file download in browser
 */
export function downloadFile(content: string, filename: string, mimeType: string = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
