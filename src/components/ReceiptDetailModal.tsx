import React, { useState, useEffect } from 'react';
import {
  X,
  Store,
  Calendar,
  DollarSign,
  Tag,
  CreditCard,
  Layers,
  Plus,
  Trash2,
  Download,
  Save,
  Clock,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Receipt, ReceiptItem } from '../types';
import { generateFireflyCSV, generateExcelCSV, downloadFile } from '../utils/export';
import { getCurrencySymbol, formatCurrency } from '../utils/currency';

interface ReceiptDetailModalProps {
  receipt: Receipt | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateReceipt: (updated: Receipt) => void;
  onDeleteReceipt: (id: string) => void;
}

export const ReceiptDetailModal: React.FC<ReceiptDetailModalProps> = ({
  receipt,
  isOpen,
  onClose,
  onUpdateReceipt,
  onDeleteReceipt,
}) => {
  if (!isOpen || !receipt) return null;

  const [merchantName, setMerchantName] = useState(receipt.merchantName);
  const [date, setDate] = useState(receipt.date);
  const [currency, setCurrency] = useState(receipt.currency || 'USD');
  const [totalAmount, setTotalAmount] = useState<number>(receipt.totalAmount);
  const [taxAmount, setTaxAmount] = useState<number>(receipt.taxAmount || 0);
  const [tipAmount, setTipAmount] = useState<number>(receipt.tipAmount || 0);
  const [paymentMethod, setPaymentMethod] = useState(receipt.paymentMethod || 'Card');
  const [primaryCategory, setPrimaryCategory] = useState(receipt.primaryCategory || 'Groceries');
  const [notes, setNotes] = useState(receipt.notes || '');
  const [tags, setTags] = useState<string[]>(receipt.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [items, setItems] = useState<ReceiptItem[]>(receipt.items || []);
  const [isSavedBanner, setIsSavedBanner] = useState(false);

  useEffect(() => {
    if (receipt) {
      setMerchantName(receipt.merchantName);
      setDate(receipt.date);
      setCurrency(receipt.currency || 'USD');
      setTotalAmount(receipt.totalAmount);
      setTaxAmount(receipt.taxAmount || 0);
      setTipAmount(receipt.tipAmount || 0);
      setPaymentMethod(receipt.paymentMethod || 'Card');
      setPrimaryCategory(receipt.primaryCategory || 'Groceries');
      setNotes(receipt.notes || '');
      setTags(receipt.tags || []);
      setItems(receipt.items || []);
    }
  }, [receipt]);

  const handleAddItem = () => {
    const newItem: ReceiptItem = {
      id: `item-${Date.now()}`,
      name: 'New Item',
      quantity: 1,
      unitPrice: 0,
      totalPrice: 0,
      category: primaryCategory,
    };
    setItems([...items, newItem]);
  };

  const handleUpdateItem = (index: number, field: keyof ReceiptItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'quantity' || field === 'unitPrice') {
      const q = field === 'quantity' ? Number(value) : updated[index].quantity;
      const p = field === 'unitPrice' ? Number(value) : updated[index].unitPrice;
      updated[index].totalPrice = Number((q * p).toFixed(2));
    }
    setItems(updated);
    const newTotal = updated.reduce((sum, item) => sum + item.totalPrice, 0) + (taxAmount || 0) + (tipAmount || 0);
    setTotalAmount(Number(newTotal.toFixed(2)));
  };

  const handleDeleteItem = (index: number) => {
    const updated = items.filter((_, idx) => idx !== index);
    setItems(updated);
    const newTotal = updated.reduce((sum, item) => sum + item.totalPrice, 0) + (taxAmount || 0) + (tipAmount || 0);
    setTotalAmount(Number(newTotal.toFixed(2)));
  };

  const handleAddTag = () => {
    if (!tagInput.trim()) return;
    if (!tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSave = () => {
    const updated: Receipt = {
      ...receipt,
      merchantName: merchantName.trim(),
      date,
      currency,
      totalAmount: Number(totalAmount),
      taxAmount: Number(taxAmount),
      tipAmount: Number(tipAmount),
      subtotalAmount: Number((totalAmount - taxAmount - tipAmount).toFixed(2)),
      paymentMethod,
      primaryCategory,
      notes: notes.trim(),
      tags,
      items,
      updatedAt: Date.now(),
      synced: false,
    };

    onUpdateReceipt(updated);
    setIsSavedBanner(true);
    setTimeout(() => setIsSavedBanner(false), 2000);
  };

  const handleSingleExportFirefly = () => {
    const csv = generateFireflyCSV([receipt], {
      format: 'firefly-csv',
      delimiter: ',',
      dateFormat: 'YYYY-MM-DD',
      includeLineItems: true,
      dateRange: 'all',
      fireflyAssetAccount: 'Checking Account',
    });
    downloadFile(csv, `firefly-receipt-${receipt.id}.csv`);
  };

  const handleSingleExportExcel = () => {
    const csv = generateExcelCSV([receipt], {
      format: 'excel-csv',
      delimiter: ',',
      dateFormat: 'YYYY-MM-DD',
      includeLineItems: true,
      dateRange: 'all',
    });
    downloadFile(csv, `excel-receipt-${receipt.id}.csv`);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto cursor-pointer"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                {merchantName || 'Receipt Details'}
              </h2>
              <p className="text-xs text-slate-400">
                Receipt #{receipt.id} • {date}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (confirm('Delete this receipt permanently?')) {
                  onDeleteReceipt(receipt.id);
                  onClose();
                }
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              title="Delete Receipt"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {isSavedBanner && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold text-center"
            >
              Changes saved to local database & ready for sync!
            </motion.div>
          )}

          {/* Top Form Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-emerald-400" />
                Merchant / Payee Name
              </label>
              <input
                type="text"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                Transaction Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                Total Amount & Currency
              </label>
              <div className="flex gap-2">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-24 bg-slate-950 border border-slate-700 rounded-xl px-2 py-2 text-sm text-white font-bold focus:outline-none focus:border-emerald-500"
                >
                  <option value="ILS">₪ ILS</option>
                  <option value="USD">$ USD</option>
                  <option value="EUR">€ EUR</option>
                  <option value="GBP">£ GBP</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(parseFloat(e.target.value) || 0)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-400 font-mono font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-emerald-400" />
                Primary Category
              </label>
              <select
                value={primaryCategory}
                onChange={(e) => setPrimaryCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Groceries">Groceries</option>
                <option value="Dining & Restaurants">Dining & Restaurants</option>
                <option value="Electronics">Electronics</option>
                <option value="Transportation">Transportation</option>
                <option value="Utilities">Utilities</option>
                <option value="Healthcare">Healthcare</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Shopping">Shopping</option>
                <option value="Home & Household">Home & Household</option>
                <option value="Subscriptions">Subscriptions</option>
                <option value="Office Supplies">Office Supplies</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                Payment Method
              </label>
              <input
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">
                  Tax Amount ({getCurrencySymbol(currency)})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">
                  Tip ({getCurrencySymbol(currency)})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Line Items Manager */}
          <div className="border border-slate-800 rounded-2xl bg-slate-950/60 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                Line Items ({items.length})
              </span>
              <button
                type="button"
                onClick={handleAddItem}
                className="text-[11px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Item
              </button>
            </div>

            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {items.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="grid grid-cols-12 gap-1.5 items-center p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs"
                >
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => handleUpdateItem(idx, 'name', e.target.value)}
                    placeholder="Product name"
                    className="col-span-5 bg-transparent border-b border-transparent focus:border-emerald-500 text-slate-200 focus:outline-none px-1"
                  />
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => handleUpdateItem(idx, 'quantity', e.target.value)}
                    className="col-span-2 bg-transparent text-center border-b border-transparent focus:border-emerald-500 text-slate-300 focus:outline-none px-1"
                    placeholder="Qty"
                  />
                  <div className="col-span-4 flex items-center">
                    <span className="text-slate-500 text-[10px] mr-1">{getCurrencySymbol(currency)}</span>
                    <input
                      type="number"
                      step="0.01"
                      value={item.totalPrice}
                      onChange={(e) => handleUpdateItem(idx, 'totalPrice', parseFloat(e.target.value) || 0)}
                      className="w-full bg-transparent font-mono text-emerald-400 border-b border-transparent focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(idx)}
                    className="col-span-1 text-slate-500 hover:text-rose-400 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Tags & Notes */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-400 block">Firefly III Tags</label>
            <div className="flex flex-wrap gap-1.5 items-center">
              {tags.map((t) => (
                <span
                  key={t}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1"
                >
                  #{t}
                  <button
                    onClick={() => handleRemoveTag(t)}
                    className="text-slate-500 hover:text-rose-400 text-xs"
                  >
                    ×
                  </button>
                </span>
              ))}
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  placeholder="New tag..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 w-24"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="p-1 rounded bg-slate-800 text-emerald-400 hover:bg-slate-700 text-xs"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1 block">Notes / Description</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              placeholder="Add optional transaction notes or reference..."
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
          {/* Quick single export buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleSingleExportFirefly}
              className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 border border-slate-700 transition-colors"
            >
              <Download className="w-3 h-3 text-emerald-400" />
              Firefly CSV
            </button>
            <button
              onClick={handleSingleExportExcel}
              className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 border border-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-3 h-3 text-emerald-400" />
              Excel CSV
            </button>
          </div>

          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition-all"
          >
            <Save className="w-3.5 h-3.5" />
            Save Changes
          </button>
        </div>
      </motion.div>
    </div>
  );
};
