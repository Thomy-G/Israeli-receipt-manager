import { Receipt, ProductPriceRecord, ProductPricePoint, CategorySummary } from '../types';

// Category color palette for clear distinction
export const CATEGORY_COLORS: Record<string, string> = {
  'Groceries': '#10B981', // Emerald
  'Dairy & Eggs': '#34D399',
  'Produce': '#059669',
  'Coffee & Tea': '#D97706', // Amber
  'Dining & Restaurants': '#F59E0B',
  'Electronics': '#3B82F6', // Blue
  'Transportation': '#8B5CF6', // Purple
  'Utilities': '#6366F1', // Indigo
  'Healthcare': '#EC4899', // Pink
  'Entertainment': '#F43F5E', // Rose
  'Shopping': '#06B6D4', // Cyan
  'Home & Household': '#14B8A6', // Teal
  'Clothing': '#A855F7',
  'Subscriptions': '#64748B', // Slate
  'Office Supplies': '#EAB308',
  'Travel': '#0EA5E9',
  'Other': '#94A3B8',
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] || '#64748B';
}

// Normalize product name for matching
export function normalizeProductName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}

// Build Product Catalog & Price History Database from all receipts
export function buildProductCatalog(receipts: Receipt[]): ProductPriceRecord[] {
  const map = new Map<string, {
    displayName: string;
    category: string;
    points: ProductPricePoint[];
  }>();

  receipts.forEach((receipt) => {
    receipt.items.forEach((item) => {
      if (!item.name || item.totalPrice <= 0) return;

      const normalized = normalizeProductName(item.name);
      const unitPrice = item.unitPrice && item.unitPrice > 0
        ? item.unitPrice
        : (item.totalPrice / Math.max(item.quantity || 1, 1));

      const pricePoint: ProductPricePoint = {
        date: receipt.date,
        unitPrice: Number(unitPrice.toFixed(2)),
        totalPrice: Number(item.totalPrice.toFixed(2)),
        quantity: item.quantity || 1,
        store: receipt.merchantName,
        receiptId: receipt.id,
      };

      if (!map.has(normalized)) {
        map.set(normalized, {
          displayName: item.name,
          category: item.category || receipt.primaryCategory || 'General',
          points: [pricePoint],
        });
      } else {
        const existing = map.get(normalized)!;
        existing.points.push(pricePoint);
        // If current name is cleaner/longer, use it as display name
        if (item.name.length > existing.displayName.length) {
          existing.displayName = item.name;
        }
      }
    });
  });

  const records: ProductPriceRecord[] = [];

  map.forEach((data, normalizedName) => {
    // Sort chronologically
    const sortedPoints = data.points.sort((a, b) => a.date.localeCompare(b.date));
    const prices = sortedPoints.map((p) => p.unitPrice);

    const latestPoint = sortedPoints[sortedPoints.length - 1];
    const previousPoint = sortedPoints.length > 1 ? sortedPoints[sortedPoints.length - 2] : null;

    const lowestPrice = Math.min(...prices);
    const highestPrice = Math.max(...prices);
    const averagePrice = Number((prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2));
    const latestPrice = latestPoint.unitPrice;

    let priceChangePercent = 0;
    if (previousPoint && previousPoint.unitPrice > 0) {
      priceChangePercent = Number((((latestPrice - previousPoint.unitPrice) / previousPoint.unitPrice) * 100).toFixed(1));
    }

    records.push({
      id: `prod-${normalizedName.replace(/\s+/g, '-').slice(0, 30)}`,
      normalizedName,
      displayName: data.displayName,
      category: data.category,
      history: sortedPoints,
      latestPrice,
      lowestPrice,
      highestPrice,
      averagePrice,
      lastUpdatedDate: latestPoint.date,
      priceChangePercent,
    });
  });

  // Sort by number of recorded price points (most frequent products first)
  return records.sort((a, b) => b.history.length - a.history.length || a.displayName.localeCompare(b.displayName));
}

export const buildProductPriceIndex = buildProductCatalog;

// Calculate Monthly Spending Summaries and Category Breakdown
export function calculateSpendingAnalytics(receipts: Receipt[], targetMonthStr?: string) {
  const currentMonth = targetMonthStr || new Date().toISOString().slice(0, 7); // "YYYY-MM"

  // Filter receipts for target month
  const monthlyReceipts = receipts.filter((r) => r.date.startsWith(currentMonth));
  
  // Total spending for this month
  const currentMonthTotal = monthlyReceipts.reduce((sum, r) => sum + r.totalAmount, 0);

  // Previous month comparison
  const [year, month] = currentMonth.split('-').map(Number);
  const prevDate = new Date(year, month - 2, 1);
  const prevMonthStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthReceipts = receipts.filter((r) => r.date.startsWith(prevMonthStr));
  const prevMonthTotal = prevMonthReceipts.reduce((sum, r) => sum + r.totalAmount, 0);

  let momChangePercent = 0;
  if (prevMonthTotal > 0) {
    momChangePercent = Number((((currentMonthTotal - prevMonthTotal) / prevMonthTotal) * 100).toFixed(1));
  }

  // Category Breakdown for target month (or all if monthly is empty)
  const targetList = monthlyReceipts.length > 0 ? monthlyReceipts : receipts;
  const categoryMap = new Map<string, { total: number; count: number }>();

  targetList.forEach((r) => {
    const cat = r.primaryCategory || 'Other';
    const curr = categoryMap.get(cat) || { total: 0, count: 0 };
    curr.total += r.totalAmount;
    curr.count += 1;
    categoryMap.set(cat, curr);
  });

  const grandTotal = Array.from(categoryMap.values()).reduce((sum, v) => sum + v.total, 0);

  const categorySummaries: CategorySummary[] = Array.from(categoryMap.entries())
    .map(([category, data]) => ({
      category,
      totalAmount: Number(data.total.toFixed(2)),
      count: data.count,
      percentage: grandTotal > 0 ? Number(((data.total / grandTotal) * 100).toFixed(1)) : 0,
      color: getCategoryColor(category),
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  // Merchant spending ranking
  const merchantMap = new Map<string, { total: number; count: number }>();
  targetList.forEach((r) => {
    const curr = merchantMap.get(r.merchantName) || { total: 0, count: 0 };
    curr.total += r.totalAmount;
    curr.count += 1;
    merchantMap.set(r.merchantName, curr);
  });

  const topMerchants = Array.from(merchantMap.entries())
    .map(([merchant, data]) => ({
      merchant,
      totalAmount: Number(data.total.toFixed(2)),
      count: data.count,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 5);

  // Payment Method distribution
  const paymentMap = new Map<string, number>();
  targetList.forEach((r) => {
    const method = r.paymentMethod ? r.paymentMethod.split('(')[0].trim() : 'Other';
    paymentMap.set(method, (paymentMap.get(method) || 0) + r.totalAmount);
  });

  const paymentMethods = Array.from(paymentMap.entries()).map(([method, total]) => ({
    method,
    total: Number(total.toFixed(2)),
  })).sort((a, b) => b.total - a.total);

  // 6-Month Trend Data
  const monthlyTrend: { month: string; displayMonth: string; total: number; count: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(year, month - 1 - i, 1);
    const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const mReceipts = receipts.filter((r) => r.date.startsWith(mStr));
    const mTotal = mReceipts.reduce((sum, r) => sum + r.totalAmount, 0);
    const displayMonth = d.toLocaleString('default', { month: 'short' });

    monthlyTrend.push({
      month: mStr,
      displayMonth,
      total: Number(mTotal.toFixed(2)),
      count: mReceipts.length,
    });
  }

  return {
    currentMonth,
    currentMonthTotal: Number(currentMonthTotal.toFixed(2)),
    prevMonthTotal: Number(prevMonthTotal.toFixed(2)),
    momChangePercent,
    receiptCount: monthlyReceipts.length,
    averageReceipt: monthlyReceipts.length > 0 ? Number((currentMonthTotal / monthlyReceipts.length).toFixed(2)) : 0,
    categorySummaries,
    topMerchants,
    paymentMethods,
    monthlyTrend,
  };
}
