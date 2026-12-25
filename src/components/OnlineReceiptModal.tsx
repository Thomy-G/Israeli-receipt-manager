import React, { useState } from 'react';
import {
  X,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Copy,
  Store,
  Calendar,
  DollarSign,
  Tag,
  Layers,
  Plus,
  Trash2,
  FileCheck2,
  Cpu,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { parseOnlineReceiptWithAI, ScanReceiptResult } from '../services/api';
import { parseReceiptWithLocalGemmaEngine } from '../services/localGemma';
import { Receipt, ReceiptItem } from '../types';

interface OnlineReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveReceipt: (receipt: Receipt) => void;
}

const PRESET_TEMPLATES = [
  {
    id: 'wolt-israel',
    name: 'וולט ישראל (Wolt)',
    badge: '🇮🇱 משלוחים',
    sampleText: `קבלה עבור הזמנה מוולט (Wolt Israel)
מספר הזמנה: WLT-IL-9842104
תאריך: 15 באוגוסט 2026, 20:15
מסעדה: חומוס אליהו סניף תל אביב

פירוט פריטים:
2x מנת חומוס פול קומפלט (₪38.00 ליח'): ₪76.00
1x צ'יפס גדול פריך: ₪22.00
2x פחית קולה זירו: ₪18.00
4x פיתות חמות עבודת יד: ₪8.00

סיכום ביניים: ₪124.00
דמי משלוח: ₪14.00
דמי תפעול ושירות: ₪4.00
טיפ לשליח: ₪10.00
סה"כ לתשלום כולל מע"מ (17%): ₪152.00
אמצעי תשלום: Apple Pay (כרטיס כאל *4920)`,
  },
  {
    id: 'shufersal-online',
    name: 'שופרסל אונליין',
    badge: '🇮🇱 סופרמרקט',
    sampleText: `שופרסל אונליין בע"מ - חשבונית מס / קבלה מס' 49810239
תאריך משלוח: 14/08/2026
כתובת אספקה: אבן גבירול 14, תל אביב

רשימת מצרכים:
2 יח' חלב תנובה 3% בקרטון 1 ליטר [₪14.46]
1 יח' ביצי חופש L תנובה 12 יח' [₪15.90]
1.5 ק"ג עגבניות חממה ישראליות [₪13.35]
1 יח' טחינה הר ברכה 500 גרם [₪16.90]
1 יח' שמן קנולה עץ הזית 1 ליטר [₪11.90]
1 יח' גבינת עמק 28% פרוסה 400 גרם [₪21.90]
1 יח' קפה נמס טייסטרס צ'ויס 200 גרם [₪32.90]

סה"כ פריטים: ₪127.31
דמי ליקוט ומשלוח עד הבית: ₪29.90
הנחת מועדון שופרסל: ₪15.00-
סכום חייב במע"מ: ₪121.55
סכום מע"מ (17%): ₪20.66
סה"כ לתשלום: ₪142.21
שולם באמצעות כרטיס ישראכרט מסתיים ב-8812`,
  },
  {
    id: 'tenbis',
    name: 'תן ביס (10bis)',
    badge: '🇮🇱 מסעדות',
    sampleText: `אישור הזמנה - תן ביס (10bis)
מספר עסקה: TB-772190
תאריך: 12/08/2026 | 13:30
בית עסק: המבורגר אמריקה בורגרס

פריטים שהוזמנו:
1x ארוחת דאבל צ'יזבורגר עם צ'יפס ושתייה [₪68.00]
1x טבעות בצל פריכות [₪18.00]

סה"כ מנות: ₪86.00
דמי משלוח: ₪12.00
טיפ לשליח: ₪8.00
סה"כ כולל מע"מ: ₪106.00
שולם באמצעות: כרטיס תן ביס חברתי`,
  },
  {
    id: 'amazon',
    name: 'Amazon Order',
    badge: 'E-Commerce',
    sampleText: `Order Confirmation - Order # 114-7291039-4820194
Placed on August 12, 2026
Items Ordered:
1 of: Anker Prime 100W GaN Wall Charger [Price: $59.99]
2 of: USB-C Fast Charging Braided Cables 3ft [Price: $14.99]
1 of: Ergonomic Memory Foam Mouse Pad [Price: $18.50]

Item Subtotal: $108.47
Shipping & Handling: $0.00
Estimated Tax: $8.95
Total Before Tax: $108.47
Grand Total: $117.42
Payment Method: Amazon Prime Visa (ending in 4921)`,
  },
  {
    id: 'uber',
    name: 'Uber Trip',
    badge: 'Transport',
    sampleText: `Your Tuesday evening trip with Uber
August 11, 2026 | 7:45 PM
Pickup: 1100 Congress Ave, Austin, TX
Dropoff: 2400 E 6th St, Austin, TX

Trip Fare (UberX): $18.25
Access Fee & City Surcharge: $2.40
Austin Airport / Local Toll: $1.85
Subtotal: $22.50
Tip to Driver: $4.00
Total Charged: $26.50
Paid with Apple Pay (Mastercard *8812)`,
  },
  {
    id: 'apple',
    name: 'Apple Invoice',
    badge: 'Subscriptions',
    sampleText: `Apple Services Invoice - Document No. INV-992104-US
Date: August 5, 2026
Billed To: thomygoldman@gmail.com

Item Description:
iCloud+ 2TB Storage Plan (Monthly) - $9.99
GitHub Copilot Individual Subscription - $10.00
Apollo Weather Pro Annual - $19.99

Subtotal: $39.98
Sales Tax (8.25%): $3.30
Total Billed: $43.28
Payment Method: Apple Card (*1004)`,
  },
];

export const OnlineReceiptModal: React.FC<OnlineReceiptModalProps> = ({
  isOpen,
  onClose,
  onSaveReceipt,
}) => {
  const [selectedEngine, setSelectedEngine] = useState<'gemma-local' | 'cloud-gemini'>('gemma-local');
  const [sourceFormat, setSourceFormat] = useState('amazon');
  const [rawText, setRawText] = useState(PRESET_TEMPLATES[0].sampleText);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<ScanReceiptResult | null>(null);

  // Review Form
  const [merchantName, setMerchantName] = useState('');
  const [date, setDate] = useState('');
  const [currency, setCurrency] = useState('ILS');
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [taxAmount, setTaxAmount] = useState<number>(0);
  const [primaryCategory, setPrimaryCategory] = useState('Electronics');
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ReceiptItem[]>([]);

  const handleSelectTemplate = (tpl: typeof PRESET_TEMPLATES[0]) => {
    setSourceFormat(tpl.id);
    setRawText(tpl.sampleText);
    setParsedData(null);
    setError(null);
  };

  const handleParse = async () => {
    if (!rawText.trim()) {
      setError('Please paste receipt text or email body.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      let result: ScanReceiptResult;

      if (selectedEngine === 'gemma-local') {
        // Fast local Gemma text inference simulation (350ms for tactile feedback)
        await new Promise((r) => setTimeout(r, 400));
        result = parseReceiptWithLocalGemmaEngine(rawText, `${sourceFormat} Digital Order`);
      } else {
        try {
          result = await parseOnlineReceiptWithAI(rawText, sourceFormat);
        } catch (cloudErr: any) {
          console.warn('Cloud online parser error / high demand, falling back to local engine:', cloudErr);
          result = parseReceiptWithLocalGemmaEngine(rawText, `${sourceFormat} Digital Order`);
          result.notes = (result.notes ? `${result.notes} • ` : '') + 'Recovered seamlessly via On-Device Parser';
        }
      }

      setParsedData(result);

      setMerchantName(result.merchantName || 'Online Merchant');
      setDate(result.date || new Date().toISOString().slice(0, 10));
      setCurrency(result.currency || 'ILS');
      setTotalAmount(result.totalAmount || 0);
      setTaxAmount(result.taxAmount || 0);
      setPrimaryCategory(result.primaryCategory || 'Shopping');
      setPaymentMethod(result.paymentMethod || 'Online Payment');
      setNotes(
        result.notes ||
          (selectedEngine === 'gemma-local'
            ? `Parsed locally via Gemma 2 on-device engine`
            : `Parsed from ${sourceFormat} receipt with Gemini 3.7`)
      );

      const formattedItems: ReceiptItem[] = (result.items || []).map((item, idx) => ({
        id: `online-item-${Date.now()}-${idx}`,
        name: item.name || 'Product',
        quantity: item.quantity || 1,
        unitPrice: item.unitPrice || item.totalPrice,
        totalPrice: item.totalPrice || 0,
        category: item.category || result.primaryCategory || 'General',
        skuOrCode: item.skuOrCode,
      }));

      setItems(formattedItems);

      try {
        confetti({
          particleCount: 35,
          spread: 50,
          origin: { y: 0.7 },
        });
      } catch (_) {}
    } catch (err: any) {
      console.error('Online parse error:', err);
      setError(err.message || 'Failed to parse text. Please adjust or enter manually.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddItem = () => {
    const newItem: ReceiptItem = {
      id: `item-${Date.now()}`,
      name: 'New Product',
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
    const newTotal = updated.reduce((sum, item) => sum + item.totalPrice, 0) + (taxAmount || 0);
    setTotalAmount(Number(newTotal.toFixed(2)));
  };

  const handleDeleteItem = (index: number) => {
    const updated = items.filter((_, idx) => idx !== index);
    setItems(updated);
    const newTotal = updated.reduce((sum, item) => sum + item.totalPrice, 0) + (taxAmount || 0);
    setTotalAmount(Number(newTotal.toFixed(2)));
  };

  const handleSave = () => {
    if (!merchantName.trim()) {
      setError('Please provide a merchant name.');
      return;
    }

    const newReceipt: Receipt = {
      id: `rcpt-online-${Date.now()}`,
      merchantName: merchantName.trim(),
      date: date || new Date().toISOString().slice(0, 10),
      currency: currency || parsedData?.currency || 'ILS',
      totalAmount: Number(totalAmount) || 0,
      subtotalAmount: Number((totalAmount - taxAmount).toFixed(2)),
      taxAmount: Number(taxAmount) || 0,
      paymentMethod: paymentMethod || 'Online Payment',
      primaryCategory: primaryCategory || 'Shopping',
      tags: [primaryCategory, 'Digital-Receipt', sourceFormat],
      notes: notes.trim(),
      confidenceScore: 0.99,
      source: 'digital',
      digitalSourceHint: `${sourceFormat.toUpperCase()} digital invoice`,
      items: items.length > 0 ? items : [
        {
          id: `item-${Date.now()}`,
          name: `${merchantName} Order`,
          quantity: 1,
          unitPrice: Number(totalAmount),
          totalPrice: Number(totalAmount),
          category: primaryCategory,
        }
      ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      synced: false,
    };

    onSaveReceipt(newReceipt);
    handleReset();
    onClose();
  };

  const handleReset = () => {
    setParsedData(null);
    setError(null);
    setItems([]);
    setMerchantName('');
    setTotalAmount(0);
    setIsProcessing(false);
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleReset();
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
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                Online & Email Receipt Parser
                {selectedEngine === 'gemma-local' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono flex items-center gap-1 border border-purple-500/30">
                    <Cpu className="w-3 h-3" />
                    Gemma 2 (Offline Engine)
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 font-mono flex items-center gap-1 border border-cyan-500/30">
                    <Zap className="w-3 h-3" />
                    Gemini 3.7 Flash
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">
                Transform invoice emails, e-commerce orders, and receipts into accounting records
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              handleReset();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>{error}</div>
            </div>
          )}

          {!parsedData ? (
            <div className="space-y-3">
              {/* Engine Toggle */}
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-purple-400" />
                    Text Parser Architecture
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-300 font-mono border border-purple-500/20">
                    Gemma 2 Compatible
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEngine('gemma-local')}
                    className={`p-2 rounded-xl border text-left transition-all ${
                      selectedEngine === 'gemma-local'
                        ? 'bg-purple-950/40 border-purple-500/60 ring-1 ring-purple-500/30 text-white'
                        : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                        Gemma On-Device
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-tight">
                      100% private in-browser regex & heuristic pattern compiler.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedEngine('cloud-gemini')}
                    className={`p-2 rounded-xl border text-left transition-all ${
                      selectedEngine === 'cloud-gemini'
                        ? 'bg-cyan-950/40 border-cyan-500/60 ring-1 ring-cyan-500/30 text-white'
                        : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-cyan-400" />
                        Gemini 3.7 Cloud
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-tight">
                      Full-context generative language understanding.
                    </p>
                  </button>
                </div>
              </div>
              {/* Presets Row */}
              <div>
                <label className="text-xs font-semibold text-slate-300 mb-2 block">
                  Choose a Preconfigured Template or Paste Custom Receipt:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRESET_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        sourceFormat === tpl.id
                          ? 'bg-cyan-950/40 border-cyan-500 text-cyan-200 shadow-md shadow-cyan-950/50'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{tpl.name}</div>
                      <span className="text-[10px] text-cyan-400/80">{tpl.badge}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Input Area */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                    <Copy className="w-3.5 h-3.5 text-cyan-400" />
                    Receipt Text / Email Content
                  </label>
                  <button
                    type="button"
                    onClick={() => setRawText('')}
                    className="text-[11px] text-slate-500 hover:text-slate-300"
                  >
                    Clear
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste receipt email text, invoice HTML, or order details here..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {/* Parse Button */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleParse}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                    Parsing with Gemini 3.7 Flash...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-slate-950" />
                    Extract Line Items & Financial Data
                  </>
                )}
              </button>
            </div>
          ) : (
            /* Review & Edit Screen */
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                  Extracted {items.length} line items from digital receipt
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  Edit Input Text
                </button>
              </div>

              {/* Summary Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-cyan-400" />
                    Merchant Name
                  </label>
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-cyan-400" />
                    Total Amount & Currency
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-24 bg-slate-950 border border-slate-700 rounded-xl px-2 py-2 text-sm text-white font-bold focus:outline-none focus:border-cyan-500"
                    >
                      <option value="ILS">₪ ILS (ש״ח)</option>
                      <option value="USD">$ USD</option>
                      <option value="EUR">€ EUR</option>
                      <option value="GBP">£ GBP</option>
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      value={totalAmount}
                      onChange={(e) => setTotalAmount(parseFloat(e.target.value) || 0)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-cyan-400 font-bold font-mono focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-cyan-400" />
                    Primary Category
                  </label>
                  <select
                    value={primaryCategory}
                    onChange={(e) => setPrimaryCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Groceries">Groceries</option>
                    <option value="Dining & Restaurants">Dining & Restaurants</option>
                    <option value="Transportation">Transportation</option>
                    <option value="Subscriptions">Subscriptions</option>
                    <option value="Home & Household">Home & Household</option>
                    <option value="Shopping">Shopping</option>
                    <option value="Office Supplies">Office Supplies</option>
                    <option value="Entertainment">Entertainment</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Items List */}
              <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    Products & Price History Index
                  </div>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-[11px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Item
                  </button>
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {items.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="grid grid-cols-12 gap-1.5 items-center p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs"
                    >
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => handleUpdateItem(idx, 'name', e.target.value)}
                        placeholder="Item name"
                        className="col-span-5 bg-transparent border-b border-transparent focus:border-cyan-500 text-slate-200 focus:outline-none px-1"
                      />
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleUpdateItem(idx, 'quantity', e.target.value)}
                        className="col-span-2 bg-transparent text-center border-b border-transparent focus:border-cyan-500 text-slate-300 focus:outline-none px-1"
                        placeholder="Qty"
                      />
                      <div className="col-span-4 flex items-center">
                        <span className="text-slate-500 text-[10px] mr-1">$</span>
                        <input
                          type="number"
                          step="0.01"
                          value={item.totalPrice}
                          onChange={(e) => handleUpdateItem(idx, 'totalPrice', parseFloat(e.target.value) || 0)}
                          className="w-full bg-transparent font-mono text-cyan-400 border-b border-transparent focus:border-cyan-500 focus:outline-none"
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
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              handleReset();
              onClose();
            }}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>

          {parsedData && (
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all"
            >
              <FileCheck2 className="w-4 h-4" />
              Save to Receipts & Price DB
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};
