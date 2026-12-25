import React, { useState, useMemo } from 'react';
import {
  Search,
  Receipt as ReceiptIcon,
  Store,
  Calendar,
  DollarSign,
  ChevronRight,
  Sparkles,
  Camera,
  FileText,
  Trash2,
  Download,
  CheckSquare,
  Square,
  ArrowUpDown,
  Plus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Receipt } from '../types';
import { getCategoryColor } from '../utils/priceAnalytics';
import { formatCurrency } from '../utils/currency';

interface ReceiptListProps {
  receipts: Receipt[];
  onSelectReceipt: (receipt: Receipt) => void;
  onOpenScanner: () => void;
  onOpenOnlineParser: () => void;
  onExportSelected: (selectedReceipts: Receipt[]) => void;
  onDeleteBatch: (ids: string[]) => void;
}

export const ReceiptList: React.FC<ReceiptListProps> = ({
  receipts,
  onSelectReceipt,
  onOpenScanner,
  onOpenOnlineParser,
  onExportSelected,
  onDeleteBatch,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>('date-desc');

  // Categories list derived from current receipts
  const categories = useMemo(() => {
    const set = new Set<string>();
    receipts.forEach((r) => {
      if (r.primaryCategory) set.add(r.primaryCategory);
    });
    return Array.from(set).sort();
  }, [receipts]);

  // Filtered & Sorted receipts
  const filteredReceipts = useMemo(() => {
    return receipts
      .filter((r) => {
        const matchesCat = selectedCategory === 'all' || r.primaryCategory === selectedCategory;
        const q = searchQuery.toLowerCase().trim();
        if (!q) return matchesCat;

        const matchesMerchant = r.merchantName.toLowerCase().includes(q);
        const matchesDate = r.date.includes(q);
        const matchesTags = r.tags.some((t) => t.toLowerCase().includes(q));
        const matchesItems = r.items.some((item) => item.name.toLowerCase().includes(q));
        const matchesCategory = r.primaryCategory?.toLowerCase().includes(q);

        return matchesCat && (matchesMerchant || matchesDate || matchesTags || matchesItems || matchesCategory);
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') return b.date.localeCompare(a.date) || b.createdAt - a.createdAt;
        if (sortBy === 'date-asc') return a.date.localeCompare(b.date) || a.createdAt - b.createdAt;
        if (sortBy === 'amount-desc') return b.totalAmount - a.totalAmount;
        if (sortBy === 'amount-asc') return a.totalAmount - b.totalAmount;
        return 0;
      });
  }, [receipts, searchQuery, selectedCategory, sortBy]);

  // Key stats
  const totalAmount = useMemo(() => {
    return filteredReceipts.reduce((sum, r) => sum + r.totalAmount, 0);
  }, [filteredReceipts]);

  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const selectAll = () => {
    if (selectedIds.size === filteredReceipts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredReceipts.map((r) => r.id)));
    }
  };

  const handleBatchExport = () => {
    const selected = receipts.filter((r) => selectedIds.has(r.id));
    onExportSelected(selected);
  };

  const handleBatchDelete = () => {
    if (confirm(`Delete ${selectedIds.size} selected receipts permanently?`)) {
      onDeleteBatch(Array.from(selectedIds));
      setSelectedIds(new Set());
    }
  };

  return (
    <div className="space-y-4 pb-28 max-w-5xl mx-auto">
      {/* Top Banner KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm min-w-0 overflow-hidden">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Total Scanned Volume</div>
          <div className="text-xl sm:text-2xl font-bold text-white font-mono mt-0.5 sm:mt-1 truncate tabular-nums">
            ${totalAmount.toFixed(2)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-emerald-400 font-medium mt-0.5 sm:mt-1 truncate">
            {filteredReceipts.length} transactions recorded
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm min-w-0 overflow-hidden">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Average Transaction</div>
          <div className="text-xl sm:text-2xl font-bold text-white font-mono mt-0.5 sm:mt-1 truncate tabular-nums">
            ${filteredReceipts.length > 0 ? (totalAmount / filteredReceipts.length).toFixed(2) : '0.00'}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 sm:mt-1 truncate">Per store purchase</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm min-w-0 overflow-hidden">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Indexed Products</div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-400 font-mono mt-0.5 sm:mt-1 truncate tabular-nums">
            {filteredReceipts.reduce((sum, r) => sum + r.items.length, 0)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 sm:mt-1 truncate">In price trend database</div>
        </div>
      </div>

      {/* Quick Action Bar to Scan / Add Receipts */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>Quick Capture & OCR Scanner</span>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={onOpenScanner}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors shadow-xs"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Receipt (OCR)</span>
          </button>
          <button
            type="button"
            onClick={onOpenOnlineParser}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 hover:border-slate-600 font-semibold text-xs transition-colors shadow-xs"
          >
            <FileText className="w-4 h-4 text-cyan-400" />
            <span>Email / Online Receipt</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search store, product name, tag, date..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-slate-500 hover:text-slate-300 text-xs px-1"
              >
                ×
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="relative shrink-0">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 focus:outline-none focus:border-emerald-500 appearance-none pr-7 cursor-pointer"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="amount-desc">Highest $</option>
              <option value="amount-asc">Lowest $</option>
            </select>
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
        </div>

        {/* Category Pills Slider */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1 rounded-full whitespace-nowrap transition-all font-medium ${
              selectedCategory === 'all'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            All ({receipts.length})
          </button>
          {categories.map((cat) => {
            const count = receipts.filter((r) => r.primaryCategory === cat).length;
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full whitespace-nowrap transition-all flex items-center gap-1.5 font-medium ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: getCategoryColor(cat) }}
                />
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Batch Action Toolbar */}
      {selectedIds.size > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-emerald-950/80 border border-emerald-700/60 rounded-2xl p-2.5 px-4 flex items-center justify-between shadow-lg"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
            <span>{selectedIds.size} receipts selected</span>
            <button
              type="button"
              onClick={selectAll}
              className="text-[11px] text-emerald-400 underline hover:text-emerald-300 ml-2"
            >
              {selectedIds.size === filteredReceipts.length ? 'Deselect All' : 'Select All'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBatchExport}
              className="text-xs px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Export Selected
            </button>
            <button
              type="button"
              onClick={handleBatchDelete}
              className="text-xs p-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white transition-colors"
              title="Delete Selected"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}

      {/* Receipts List */}
      {filteredReceipts.length === 0 ? (
        <div className="bg-slate-900 border border-dashed border-slate-800 rounded-3xl p-10 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-800 text-slate-500 mx-auto flex items-center justify-center">
            <ReceiptIcon className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-200">No receipts found</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Scan your first physical store receipt with AI OCR or paste a digital e-commerce invoice.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onOpenScanner}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-sm"
            >
              <Camera className="w-4 h-4" />
              Scan Receipt (OCR)
            </button>
            <button
              type="button"
              onClick={onOpenOnlineParser}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 font-semibold text-xs flex items-center gap-2 border border-slate-700"
            >
              <FileText className="w-4 h-4 text-cyan-400" />
              Paste Email Receipt
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredReceipts.map((receipt) => {
            const isSelected = selectedIds.has(receipt.id);
            const categoryColor = getCategoryColor(receipt.primaryCategory);

            return (
              <motion.div
                key={receipt.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => onSelectReceipt(receipt)}
                className={`group bg-slate-900 hover:bg-slate-850 border rounded-2xl p-3 sm:p-3.5 transition-all cursor-pointer flex items-center justify-between gap-2.5 sm:gap-3 shadow-xs hover:shadow-sm min-w-0 overflow-hidden ${
                  isSelected
                    ? 'border-emerald-500/80 bg-emerald-950/20'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Left: Checkbox + Avatar + Merchant Info */}
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => toggleSelect(receipt.id, e)}
                    className="text-slate-500 hover:text-emerald-400 transition-colors shrink-0 p-0.5"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-600" />
                    )}
                  </button>

                  {/* Store / Category Avatar */}
                  <div
                    className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${categoryColor}15`,
                      borderColor: `${categoryColor}35`,
                      color: categoryColor,
                    }}
                  >
                    <Store className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>

                  {/* Merchant & Line Items preview */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h4 className="font-bold text-xs sm:text-sm text-white truncate">
                        {receipt.merchantName}
                      </h4>
                      {receipt.source === 'digital' && (
                        <span className="text-[8px] sm:text-[9px] px-1.5 py-0.2 rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/40 font-medium shrink-0">
                          Digital
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 truncate">
                      <span className="shrink-0">{receipt.date}</span>
                      <span>•</span>
                      <span
                        className="px-1.5 py-0.2 rounded-md text-[9px] sm:text-[10px] font-medium shrink-0"
                        style={{
                          backgroundColor: `${categoryColor}20`,
                          color: categoryColor,
                        }}
                      >
                        {receipt.primaryCategory}
                      </span>
                      <span>•</span>
                      <span className="text-[10px] sm:text-[11px] text-slate-400 shrink-0">
                        {receipt.items.length} items
                      </span>
                    </div>

                    {/* Top line items text preview */}
                    {receipt.items.length > 0 && (
                      <p className="text-[10px] sm:text-[11px] text-slate-400 truncate mt-0.5">
                        {receipt.items.map((i) => i.name).slice(0, 3).join(', ')}
                        {receipt.items.length > 3 && ` (+${receipt.items.length - 3} more)`}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Amount & Action */}
                <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 text-right">
                  <div>
                    <div className="font-mono font-bold text-sm sm:text-base text-white tabular-nums">
                      {formatCurrency(receipt.totalAmount, receipt.currency || 'ILS')}
                    </div>
                    <div className="text-[9px] sm:text-[10px] text-slate-400 font-medium">
                      {receipt.paymentMethod || 'Card'}
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
