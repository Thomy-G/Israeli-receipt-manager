export interface ReceiptItem {
  id: string;
  name: string;
  originalText?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  category: string;
  skuOrCode?: string;
}

export type ReceiptSource = 'camera' | 'upload' | 'digital' | 'manual' | 'sample';

export interface Receipt {
  id: string;
  merchantName: string;
  merchantAddress?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  currency: string;
  totalAmount: number;
  subtotalAmount?: number;
  taxAmount?: number;
  tipAmount?: number;
  paymentMethod: string;
  primaryCategory: string;
  tags: string[];
  notes?: string;
  confidenceScore?: number;
  source: ReceiptSource;
  originalImageBase64?: string;
  digitalSourceHint?: string;
  items: ReceiptItem[];
  createdAt: number;
  updatedAt: number;
  synced?: boolean;
}

export interface ProductPricePoint {
  date: string; // YYYY-MM-DD
  unitPrice: number;
  totalPrice: number;
  quantity: number;
  store: string;
  receiptId: string;
}

export interface ProductPriceRecord {
  id: string;
  normalizedName: string;
  displayName: string;
  category: string;
  history: ProductPricePoint[];
  latestPrice: number;
  lowestPrice: number;
  highestPrice: number;
  averagePrice: number;
  lastUpdatedDate: string;
  priceChangePercent: number; // vs previous price or historical average
}

export interface FireflyConfig {
  instanceUrl: string;
  personalAccessToken: string;
  defaultAssetAccount: string; // e.g. "Checking Account"
  defaultExpenseAccountPrefix?: string;
  autoTagOCR: boolean;
}

export interface SyncState {
  vaultId: string;
  passphraseHash?: string;
  isConfigured: boolean;
  lastSyncedAt?: number;
  status: 'idle' | 'syncing' | 'synced' | 'error';
  errorMessage?: string;
  deviceName: string;
  autoSync: boolean;
}

export type ExportFormat = 'firefly-csv' | 'excel-csv' | 'firefly-json' | 'custom-csv' | 'excel-items-csv';

export type NavigationTab = 'receipts' | 'dashboard' | 'prices' | 'sync' | 'export';

export interface ExportOptions {
  format: ExportFormat;
  delimiter: ',' | ';' | '\t';
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  includeLineItems: boolean;
  dateRange: 'all' | 'this-month' | 'last-month' | 'custom';
  customStartDate?: string;
  customEndDate?: string;
  categoryFilter?: string;
  fireflyAssetAccount?: string;
}

export interface CategorySummary {
  category: string;
  totalAmount: number;
  count: number;
  percentage: number;
  color: string;
}

export interface AutoCategoryRule {
  id: string;
  keyword: string;
  targetCategory: string;
  matchType: 'merchant' | 'item' | 'all';
}
