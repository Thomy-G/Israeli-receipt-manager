import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Search,
  Store,
  Calendar,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Tag,
  Package,
  Layers,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Receipt, ProductPriceRecord } from '../types';
import { buildProductPriceIndex } from '../utils/priceAnalytics';
import { formatCurrency } from '../utils/currency';

interface ProductPriceTrackerProps {
  receipts: Receipt[];
}

export const ProductPriceTracker: React.FC<ProductPriceTrackerProps> = ({ receipts }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('detail');

  // Build price records from receipts
  const productRecords = useMemo(() => {
    return buildProductPriceIndex(receipts);
  }, [receipts]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    productRecords.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [productRecords]);

  // Filtered products list
  const filteredProducts = useMemo(() => {
    return productRecords.filter((p) => {
      const matchesCat = selectedCategory === 'all' || p.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchesCat;
      return matchesCat && (p.displayName.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    });
  }, [productRecords, searchQuery, selectedCategory]);

  // Active selected product
  const activeProduct = useMemo(() => {
    if (selectedProductId) {
      return productRecords.find((p) => p.id === selectedProductId) || filteredProducts[0] || null;
    }
    return filteredProducts[0] || null;
  }, [productRecords, selectedProductId, filteredProducts]);

  // Chart data for active product
  const chartData = useMemo(() => {
    if (!activeProduct) return [];
    return activeProduct.history.map((pt) => ({
      date: pt.date,
      price: pt.unitPrice,
      store: pt.store,
      quantity: pt.quantity,
    }));
  }, [activeProduct]);

  const handleSelectProduct = (id: string) => {
    setSelectedProductId(id);
    setMobileTab('detail');
  };

  return (
    <div className="space-y-4 pb-28 max-w-5xl mx-auto">
      {/* Top Banner Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm min-w-0 overflow-hidden">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">
              Product & Grocery Price Tracker
            </h2>
            <p className="text-xs text-slate-400 truncate">
              Track itemized grocery inflation, price fluctuations, and store bargains
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-400 font-bold tabular-nums">
            {productRecords.length} Items Indexed
          </div>
        </div>
      </div>

      {productRecords.length === 0 ? (
        <div className="bg-slate-900 border border-dashed border-slate-800 rounded-3xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-500 mx-auto flex items-center justify-center">
            <Package className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-white">No Price History Available Yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Scan receipts with itemized lines or import invoices. The engine will automatically track unit prices, store variations, and historical trends.
          </p>
        </div>
      ) : (
        <div>
          {/* Mobile Tab Switcher */}
          <div className="grid grid-cols-2 lg:hidden gap-1.5 bg-slate-950 p-1 rounded-2xl border border-slate-800 mb-3">
            <button
              type="button"
              onClick={() => setMobileTab('list')}
              className={`py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                mobileTab === 'list'
                  ? 'bg-slate-800 text-emerald-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Items ({filteredProducts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('detail')}
              className={`py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                mobileTab === 'detail'
                  ? 'bg-slate-800 text-emerald-400 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span className="truncate">{activeProduct?.displayName || 'Price Analysis'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Product Search & List (5 cols) */}
            <div className={`lg:col-span-5 space-y-3 ${mobileTab === 'detail' ? 'hidden lg:block' : 'block'}`}>
              {/* Search and Category Filter */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2 shadow-sm min-w-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search item (e.g. Milk, Eggs, Coffee)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs scrollbar-none">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`px-2.5 py-0.5 rounded-full whitespace-nowrap transition-all font-medium text-[11px] ${
                      selectedCategory === 'all'
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                    }`}
                  >
                    All ({productRecords.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2.5 py-0.5 rounded-full whitespace-nowrap transition-all font-medium text-[11px] ${
                        selectedCategory === cat
                          ? 'bg-emerald-500 text-slate-950 font-bold'
                          : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Product Index Cards */}
              <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
                {filteredProducts.map((p) => {
                  const isSelected = activeProduct?.id === p.id;
                  const hasChange = p.priceChangePercent !== 0;

                  return (
                    <div
                      key={p.id}
                      onClick={() => handleSelectProduct(p.id)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 shadow-xs min-w-0 overflow-hidden ${
                        isSelected
                          ? 'bg-emerald-950/30 border-emerald-500/80'
                          : 'bg-slate-900 hover:bg-slate-850 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-white truncate">{p.displayName}</h4>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5 truncate">
                          <span className="text-emerald-400/90 font-medium shrink-0">{p.category}</span>
                          <span>•</span>
                          <span className="shrink-0">{p.history.length} price logs</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-xs text-white tabular-nums">
                          {formatCurrency(p.latestPrice, 'ILS')}
                        </div>
                        {hasChange ? (
                          <div
                            className={`text-[10px] font-semibold flex items-center justify-end tabular-nums ${
                              p.priceChangePercent > 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {p.priceChangePercent > 0 ? (
                              <ArrowUpRight className="w-3 h-3 inline" />
                            ) : (
                              <ArrowDownRight className="w-3 h-3 inline" />
                            )}
                            {Math.abs(p.priceChangePercent)}%
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500">Stable</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Selected Product Detail & Trend Chart (7 cols) */}
            <div className={`lg:col-span-7 space-y-3 ${mobileTab === 'list' ? 'hidden lg:block' : 'block'}`}>
              {activeProduct ? (
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4 sm:space-y-5 shadow-sm min-w-0 overflow-hidden">
                  {/* Header */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3 min-w-0">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full inline-block">
                        {activeProduct.category}
                      </span>
                      <h3 className="text-base font-bold text-white mt-1.5 truncate">{activeProduct.displayName}</h3>
                      <p className="text-[11px] text-slate-400 truncate">
                        Last logged {activeProduct.lastUpdatedDate} across {activeProduct.history.length} purchases
                      </p>
                    </div>
                  </div>

                  {/* 3 Metric Cards: Lowest, Average, Highest */}
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                    <div className="bg-slate-950 border border-slate-800 rounded-xl sm:rounded-2xl p-2 sm:p-3 text-center min-w-0 overflow-hidden">
                      <div className="text-[9px] sm:text-[10px] uppercase font-semibold text-slate-500 truncate">Lowest Price</div>
                      <div className="text-xs sm:text-base font-mono font-bold text-emerald-400 mt-0.5 truncate tabular-nums">
                        {formatCurrency(activeProduct.lowestPrice, 'ILS')}
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 rounded-xl sm:rounded-2xl p-2 sm:p-3 text-center min-w-0 overflow-hidden">
                      <div className="text-[9px] sm:text-[10px] uppercase font-semibold text-slate-500 truncate">Average Price</div>
                      <div className="text-xs sm:text-base font-mono font-bold text-white mt-0.5 truncate tabular-nums">
                        {formatCurrency(activeProduct.averagePrice, 'ILS')}
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 rounded-xl sm:rounded-2xl p-2 sm:p-3 text-center min-w-0 overflow-hidden">
                      <div className="text-[9px] sm:text-[10px] uppercase font-semibold text-slate-500 truncate">Highest Price</div>
                      <div className="text-xs sm:text-base font-mono font-bold text-rose-400 mt-0.5 truncate tabular-nums">
                        {formatCurrency(activeProduct.highestPrice, 'ILS')}
                      </div>
                    </div>
                  </div>

                  {/* Price Trend Chart */}
                  <div className="space-y-2 min-w-0 overflow-hidden">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                      <span className="flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Price Fluctuation History</span>
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">USD ($)</span>
                    </div>

                    <div className="h-44 w-full pt-1">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData} margin={{ top: 5, right: 10, left: -22, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} />
                          <YAxis
                            stroke="#64748b"
                            fontSize={10}
                            tickLine={false}
                            width={42}
                            domain={['dataMin - 0.5', 'dataMax + 0.5']}
                            tickFormatter={(v) => `$${v.toFixed(2)}`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0f172a',
                              borderColor: '#334155',
                              borderRadius: '12px',
                              fontSize: '11px',
                              color: '#f8fafc',
                            }}
                            formatter={(val: any) => [`$${Number(val).toFixed(2)}`, 'Unit Price']}
                            labelFormatter={(label, payload) => {
                              const storeName = payload?.[0]?.payload?.store || '';
                              return `${label} @ ${storeName}`;
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="price"
                            stroke="#10b981"
                            strokeWidth={2.5}
                            dot={{ r: 4, fill: '#10b981' }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Store Price Log Table */}
                  <div className="space-y-2 min-w-0">
                    <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Store Purchases Log</span>
                    </div>

                    <div className="border border-slate-800 rounded-2xl overflow-x-auto">
                      <table className="w-full text-left text-xs min-w-[280px]">
                        <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase font-semibold border-b border-slate-800">
                          <tr>
                            <th className="py-2 px-3">Store</th>
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3 text-center">Qty</th>
                            <th className="py-2 px-3 text-right">Unit Price</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800 text-slate-300">
                          {activeProduct.history.map((pt, idx) => (
                            <tr key={idx} className="hover:bg-slate-850/50">
                              <td className="py-2 px-3 font-medium text-white flex items-center gap-1.5">
                                <Store className="w-3 h-3 text-slate-500 shrink-0" />
                                <span className="truncate">{pt.store}</span>
                              </td>
                              <td className="py-2 px-3 text-slate-400 text-[11px]">{pt.date}</td>
                              <td className="py-2 px-3 text-center font-mono text-slate-400 tabular-nums">{pt.quantity}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                                {formatCurrency(pt.unitPrice, 'ILS')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
