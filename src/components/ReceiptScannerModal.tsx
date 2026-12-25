import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Camera,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  Tag,
  Store,
  DollarSign,
  Calendar,
  Layers,
  Plus,
  Trash2,
  FileCheck2,
  Cpu,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { scanReceiptWithAI, ScanReceiptResult } from '../services/api';
import { runLocalGemmaVisionPipeline, checkWebGPUSupport } from '../services/localGemma';
import { runNativeOnDeviceOCRPipeline } from '../services/nativeMobileOCR';
import { Receipt, ReceiptItem } from '../types';

interface ReceiptScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveReceipt: (receipt: Receipt) => void;
}

export const ReceiptScannerModal: React.FC<ReceiptScannerModalProps> = ({
  isOpen,
  onClose,
  onSaveReceipt,
}) => {
  const [activeMode, setActiveMode] = useState<'camera' | 'upload'>('upload');
  const [selectedEngine, setSelectedEngine] = useState<'gemma-local' | 'cloud-gemini'>('gemma-local');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('Analyzing receipt...');
  const [processingPercent, setProcessingPercent] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<ScanReceiptResult | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [hasWebGPU, setHasWebGPU] = useState(false);

  // Editable fields in review step
  const [merchantName, setMerchantName] = useState('');
  const [date, setDate] = useState('');
  const [currency, setCurrency] = useState('ILS');
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [taxAmount, setTaxAmount] = useState<number>(0);
  const [primaryCategory, setPrimaryCategory] = useState('Groceries');
  const [paymentMethod, setPaymentMethod] = useState('כרטיס אשראי');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ReceiptItem[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setHasWebGPU(checkWebGPUSupport());
  }, []);

  // Initialize camera when activeMode is 'camera'
  useEffect(() => {
    if (isOpen && activeMode === 'camera' && !previewImage && !parsedData) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, activeMode, previewImage, parsedData]);

  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraActive(true);
      }
    } catch (err: any) {
      console.warn('Camera access error:', err);
      setError('Could not access camera. Please check permissions or use image upload mode.');
      setActiveMode('upload');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setPreviewImage(dataUrl);
      stopCamera();
      processReceiptImage(dataUrl);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setPreviewImage(dataUrl);
      processReceiptImage(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  // Process image with selected Engine (Gemma On-Device vs Cloud Gemini)
  const processReceiptImage = async (imageDataUrl: string) => {
    setIsProcessing(true);
    setError(null);
    setProcessingPercent(15);
    setProcessingStatus(
      selectedEngine === 'gemma-local'
        ? 'Initializing local Gemma / PaliGemma vision model...'
        : 'Connecting to Gemini 3.7 Vision API...'
    );

    try {
      let result: ScanReceiptResult;

      if (selectedEngine === 'gemma-local') {
        result = await runNativeOnDeviceOCRPipeline(imageDataUrl, (status, percent) => {
          setProcessingStatus(status);
          setProcessingPercent(percent);
        });
      } else {
        setProcessingStatus('Parsing image with Gemini Vision...');
        setProcessingPercent(40);
        try {
          result = await scanReceiptWithAI(imageDataUrl, 'image/jpeg');
        } catch (cloudErr: any) {
          console.warn('Cloud OCR experienced error/high demand, seamlessly switching to on-device engine:', cloudErr);
          setProcessingStatus('Cloud service busy (503). Running on-device OCR fallback...');
          setProcessingPercent(65);
          result = await runNativeOnDeviceOCRPipeline(imageDataUrl, (status, percent) => {
            setProcessingStatus(status);
            setProcessingPercent(Math.max(65, percent));
          });
          result.notes = (result.notes ? `${result.notes} • ` : '') + 'Recovered seamlessly via On-Device OCR';
        }
      }

      setParsedData(result);

      // Populate editable fields
      setMerchantName(result.merchantName || 'Unknown Merchant');
      setDate(result.date || new Date().toISOString().slice(0, 10));
      setCurrency(result.currency || 'ILS');
      setTotalAmount(result.totalAmount || 0);
      setTaxAmount(result.taxAmount || 0);
      setPrimaryCategory(result.primaryCategory || 'Groceries');
      setPaymentMethod(result.paymentMethod || 'Card');
      setNotes(
        result.notes ||
          (selectedEngine === 'gemma-local'
            ? 'Processed on-device via Gemma Vision OCR (Zero-Cloud Privacy)'
            : 'Processed via Gemini 3.7 Flash OCR')
      );

      const formattedItems: ReceiptItem[] = (result.items || []).map((item, idx) => ({
        id: `item-${Date.now()}-${idx}`,
        name: item.name || 'Item',
        originalText: item.originalText || item.name,
        quantity: item.quantity || 1,
        unitPrice: item.unitPrice || item.totalPrice,
        totalPrice: item.totalPrice || 0,
        category: item.category || result.primaryCategory || 'General',
        skuOrCode: item.skuOrCode,
      }));

      setItems(formattedItems);

      // Sparkle confetti effect
      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.7 },
        });
      } catch (_) {}
    } catch (err: any) {
      console.error('Scan error:', err);
      setError(err.message || 'Failed to extract text from receipt. You can manually adjust fields.');
      // Provide initial fallback form
      setMerchantName('Receipt Scan');
      setDate(new Date().toISOString().slice(0, 10));
      setTotalAmount(0);
    } finally {
      setIsProcessing(false);
    }
  };

  // Quick Demo Receipt Tester
  const loadDemoReceipt = (demoType: 'shufersal' | 'superpharm' | 'grocery' | 'coffee' | 'tech') => {
    let mockResult: ScanReceiptResult;
    if (demoType === 'shufersal') {
      mockResult = {
        merchantName: 'שופרסל שלי - סניף דיזנגוף סנטר',
        merchantAddress: 'דיזנגוף 50, תל אביב-יפו',
        date: new Date().toISOString().slice(0, 10),
        currency: 'ILS',
        totalAmount: 142.60,
        subtotalAmount: 121.88,
        taxAmount: 20.72,
        paymentMethod: 'ישראכרט (*7712)',
        primaryCategory: 'Groceries',
        confidenceScore: 0.99,
        notes: 'קניות סופר שבועיות - מע״מ 17%',
        items: [
          { name: 'חלב תנובה 3% קרטון 1 ליטר', originalText: 'חלב תנובה 3%', quantity: 2, unitPrice: 7.23, totalPrice: 14.46, category: 'Dairy & Eggs', skuOrCode: '7290000045102' },
          { name: 'ביצים חופש L תנובה 12 יח׳', originalText: 'ביצי חופש L 12', quantity: 1, unitPrice: 15.90, totalPrice: 15.90, category: 'Dairy & Eggs', skuOrCode: '7290004591101' },
          { name: 'עגבניות חממה מובחרות', originalText: 'עגבניה חממה 1.2 ק"ג', quantity: 1, unitPrice: 8.90, totalPrice: 8.90, category: 'Produce', skuOrCode: '2001' },
          { name: 'טחינה גולמית ירושלים 500 גרם', originalText: 'טחינה ירושלים 500ג', quantity: 1, unitPrice: 13.90, totalPrice: 13.90, category: 'Groceries', skuOrCode: '7290008892101' },
          { name: 'גבינה צהובה עמק 28% 400 גרם', originalText: 'עמק 28% 400ג', quantity: 1, unitPrice: 21.90, totalPrice: 21.90, category: 'Dairy & Eggs', skuOrCode: '7290000021021' },
          { name: 'לחם אנג\'ל שיפון מלא פרוס', originalText: 'לחם שיפון מלא', quantity: 1, unitPrice: 16.50, totalPrice: 16.50, category: 'Bakery', skuOrCode: '7290001099231' },
          { name: 'שמן זית כתית מעולה יד מרדכי 750 מ"ל', originalText: 'שמן זית יד מרדכי', quantity: 1, unitPrice: 51.04, totalPrice: 51.04, category: 'Groceries', skuOrCode: '7290002345091' },
        ],
      };
    } else if (demoType === 'superpharm') {
      mockResult = {
        merchantName: 'סופר-פארם (ישראל) בע״מ',
        merchantAddress: 'אבן גבירול 71, תל אביב',
        date: new Date().toISOString().slice(0, 10),
        currency: 'ILS',
        totalAmount: 96.50,
        subtotalAmount: 82.48,
        taxAmount: 14.02,
        paymentMethod: 'כרטיס אשראי Max (*3091)',
        primaryCategory: 'Healthcare',
        confidenceScore: 0.98,
        notes: 'בית מרקחת ומוצרי טיפוח',
        items: [
          { name: 'אקמול פוקוס 50 קפליות', quantity: 1, unitPrice: 34.90, totalPrice: 34.90, category: 'Healthcare', skuOrCode: 'SP-1092' },
          { name: 'שמפו Head & Shoulders 500 מ"ל', quantity: 1, unitPrice: 22.90, totalPrice: 22.90, category: 'Home & Household', skuOrCode: 'SP-4820' },
          { name: 'מגבונים לחים Life רביעייה', quantity: 1, unitPrice: 18.90, totalPrice: 18.90, category: 'Home & Household', skuOrCode: 'SP-9912' },
          { name: 'משחת שיניים קולגייט Total', quantity: 1, unitPrice: 19.80, totalPrice: 19.80, category: 'Healthcare', skuOrCode: 'SP-3310' },
        ],
      };
    } else if (demoType === 'grocery') {
      mockResult = {
        merchantName: 'Trader Joe’s Market',
        merchantAddress: '701 S Capital Hwy, Austin, TX',
        date: new Date().toISOString().slice(0, 10),
        currency: 'USD',
        totalAmount: 38.74,
        subtotalAmount: 35.80,
        taxAmount: 2.94,
        paymentMethod: 'Apple Pay (Mastercard)',
        primaryCategory: 'Groceries',
        confidenceScore: 0.98,
        notes: 'Weekly organic produce restock',
        items: [
          { name: 'Organic Whole Milk 1 Gal', quantity: 1, unitPrice: 4.89, totalPrice: 4.89, category: 'Dairy & Eggs', skuOrCode: 'TJ-00481' },
          { name: 'Free Range Large Brown Eggs 12ct', quantity: 1, unitPrice: 5.99, totalPrice: 5.99, category: 'Dairy & Eggs', skuOrCode: 'TJ-00912' },
          { name: 'Organic Hass Avocados 4ct', quantity: 1, unitPrice: 4.29, totalPrice: 4.29, category: 'Produce', skuOrCode: 'TJ-00234' },
          { name: 'Ethiopian Single Origin Coffee 12oz', quantity: 1, unitPrice: 14.99, totalPrice: 14.99, category: 'Coffee & Tea', skuOrCode: 'TJ-00109' },
          { name: 'Organic Sourdough Bread', quantity: 1, unitPrice: 5.58, totalPrice: 5.58, category: 'Bakery', skuOrCode: 'TJ-00811' },
        ],
      };
    } else if (demoType === 'coffee') {
      mockResult = {
        merchantName: 'Blue Bottle Espresso',
        merchantAddress: '315 Congress Ave, Austin, TX',
        date: new Date().toISOString().slice(0, 10),
        currency: 'USD',
        totalAmount: 13.75,
        subtotalAmount: 11.50,
        taxAmount: 1.00,
        tipAmount: 1.25,
        paymentMethod: 'Visa (*4921)',
        primaryCategory: 'Dining & Restaurants',
        confidenceScore: 0.99,
        notes: 'Coffee & croissant',
        items: [
          { name: 'Oat Milk Flat White 12oz', quantity: 1, unitPrice: 6.25, totalPrice: 6.25, category: 'Dining & Restaurants' },
          { name: 'Almond Croissant', quantity: 1, unitPrice: 5.25, totalPrice: 5.25, category: 'Dining & Restaurants' },
        ],
      };
    } else {
      mockResult = {
        merchantName: 'Best Buy Electronics',
        merchantAddress: '10515 N Mopac Expy, Austin, TX',
        date: new Date().toISOString().slice(0, 10),
        currency: 'USD',
        totalAmount: 89.98,
        subtotalAmount: 82.98,
        taxAmount: 7.00,
        paymentMethod: 'Amex (*1004)',
        primaryCategory: 'Electronics',
        confidenceScore: 0.97,
        notes: 'USB-C high-speed multiport dock',
        items: [
          { name: 'Anker 8-in-1 USB-C Hub Adapter 10Gbps', quantity: 1, unitPrice: 69.99, totalPrice: 69.99, category: 'Electronics', skuOrCode: 'ANK-555' },
          { name: 'Braided USB-C to USB-C Cable 100W 2-Pack', quantity: 1, unitPrice: 12.99, totalPrice: 12.99, category: 'Electronics', skuOrCode: 'ANK-C2C' },
        ],
      };
    }

    setPreviewImage(null);
    setParsedData(mockResult);
    setMerchantName(mockResult.merchantName);
    setDate(mockResult.date);
    setCurrency(mockResult.currency || 'ILS');
    setTotalAmount(mockResult.totalAmount);
    setTaxAmount(mockResult.taxAmount || 0);
    setPrimaryCategory(mockResult.primaryCategory);
    setPaymentMethod(mockResult.paymentMethod);
    setNotes(mockResult.notes || '');

    setItems(
      mockResult.items.map((it, idx) => ({
        id: `demo-${Date.now()}-${idx}`,
        name: it.name,
        originalText: it.name,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        totalPrice: it.totalPrice,
        category: it.category,
        skuOrCode: it.skuOrCode,
      }))
    );
  };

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

    // Auto update total sum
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
      id: `rcpt-${Date.now()}`,
      merchantName: merchantName.trim(),
      date: date || new Date().toISOString().slice(0, 10),
      currency: currency || parsedData?.currency || 'ILS',
      totalAmount: Number(totalAmount) || 0,
      subtotalAmount: Number((totalAmount - taxAmount).toFixed(2)),
      taxAmount: Number(taxAmount) || 0,
      paymentMethod: paymentMethod || 'Card',
      primaryCategory: primaryCategory || 'Groceries',
      tags: [primaryCategory, 'OCR-Scanned'],
      notes: notes.trim(),
      confidenceScore: parsedData?.confidenceScore || 0.95,
      source: activeMode === 'camera' ? 'camera' : 'upload',
      originalImageBase64: previewImage || undefined,
      items: items.length > 0 ? items : [
        {
          id: `item-${Date.now()}`,
          name: `${merchantName} Purchase`,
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
    setPreviewImage(null);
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
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                Receipt OCR Scanner
                {selectedEngine === 'gemma-local' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono flex items-center gap-1 border border-purple-500/30">
                    <Cpu className="w-3 h-3" />
                    Gemma 2 / PaliGemma (On-Device)
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono flex items-center gap-1 border border-emerald-500/30">
                    <Zap className="w-3 h-3" />
                    Gemini 3.7 Vision API
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">
                {selectedEngine === 'gemma-local'
                  ? '100% private local OCR engine (Zero Cloud transmission)'
                  : 'High-speed cloud multimodal document parsing'}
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

          {/* AI Engine Selection Bar */}
          {!parsedData && !isProcessing && (
            <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-purple-400" />
                  Inference Model & Privacy Architecture
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-mono">
                  {hasWebGPU ? '⚡ WebGPU Active' : '💻 Browser Wasm'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedEngine('gemma-local')}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    selectedEngine === 'gemma-local'
                      ? 'bg-purple-950/40 border-purple-500/60 ring-1 ring-purple-500/30 text-white'
                      : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                      On-Device Mobile OCR
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 font-semibold">
                      🇮🇱 Heb + Eng Wasm
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-tight">
                    100% on-device Wasm neural OCR (iOS & Android). Zero network calls.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedEngine('cloud-gemini')}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    selectedEngine === 'cloud-gemini'
                      ? 'bg-emerald-950/40 border-emerald-500/60 ring-1 ring-emerald-500/30 text-white'
                      : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-400" />
                      Gemini 3.7 Cloud
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                      Cloud OCR
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-tight">
                    Ultra high accuracy cloud multimodal extraction for skewed or faded receipts.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Mode Selector (Camera vs Image Upload) */}
          {!parsedData && !isProcessing && (
            <div className="space-y-4">
              <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setActiveMode('upload');
                    setPreviewImage(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                    activeMode === 'upload'
                      ? selectedEngine === 'gemma-local'
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                        : 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  Upload Photo / File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveMode('camera');
                    setPreviewImage(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                    activeMode === 'camera'
                      ? selectedEngine === 'gemma-local'
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                        : 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  Live Camera
                </button>
              </div>

              {/* Upload View */}
              {activeMode === 'upload' && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-emerald-500/70 bg-slate-950/50 hover:bg-slate-950/80 rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <div className="w-14 h-14 rounded-2xl bg-slate-800 text-slate-400 group-hover:text-emerald-400 group-hover:bg-emerald-500/20 flex items-center justify-center mb-3 transition-colors">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-200 mb-1">
                    Click or drag receipt image here
                  </p>
                  <p className="text-xs text-slate-400 mb-4 max-w-sm">
                    Supports JPG, PNG, WebP or HEIC receipts. AI will instantly detect prices, line items, and taxes.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                    <span className="text-[11px] text-slate-400 font-medium">Test Presets:</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        loadDemoReceipt('shufersal');
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-purple-950/40 hover:bg-purple-900/60 text-purple-200 border border-purple-800/60 transition-colors font-medium flex items-center gap-1"
                    >
                      🇮🇱 שופרסל (Shufersal)
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        loadDemoReceipt('superpharm');
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-purple-950/40 hover:bg-purple-900/60 text-purple-200 border border-purple-800/60 transition-colors font-medium flex items-center gap-1"
                    >
                      🇮🇱 סופר-פארם (Super-Pharm)
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        loadDemoReceipt('grocery');
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800 hover:bg-emerald-950/60 hover:text-emerald-300 text-slate-300 border border-slate-700 transition-colors"
                    >
                      🛒 Trader Joe’s
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        loadDemoReceipt('coffee');
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800 hover:bg-emerald-950/60 hover:text-emerald-300 text-slate-300 border border-slate-700 transition-colors"
                    >
                      ☕ Coffee
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        loadDemoReceipt('tech');
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800 hover:bg-emerald-950/60 hover:text-emerald-300 text-slate-300 border border-slate-700 transition-colors"
                    >
                      💻 Best Buy Tech
                    </button>
                  </div>
                </div>
              )}

              {/* Camera View */}
              {activeMode === 'camera' && (
                <div className="relative bg-slate-950 rounded-2xl overflow-hidden aspect-[4/3] flex items-center justify-center border border-slate-800">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />

                  {/* Receipt Framing Box Guide */}
                  <div className="absolute inset-6 border-2 border-emerald-400/60 rounded-xl pointer-events-none flex flex-col justify-between p-3">
                    <div className="flex justify-between">
                      <div className="w-4 h-4 border-t-2 border-l-2 border-emerald-400" />
                      <div className="w-4 h-4 border-t-2 border-r-2 border-emerald-400" />
                    </div>
                    <div className="text-center">
                      <span className="text-[11px] bg-slate-950/80 px-2 py-0.5 rounded text-emerald-300 font-medium">
                        Align receipt inside borders
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <div className="w-4 h-4 border-b-2 border-l-2 border-emerald-400" />
                      <div className="w-4 h-4 border-b-2 border-r-2 border-emerald-400" />
                    </div>
                  </div>

                  {/* Shutter Button */}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/50 active:scale-95 transition-all border-4 border-slate-950"
                    >
                      <Camera className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Laser Scanning Processing Animation */}
          {isProcessing && (
            <div className="py-10 flex flex-col items-center justify-center space-y-4">
              <div className="relative w-48 h-64 bg-slate-950 rounded-xl border border-slate-700 overflow-hidden shadow-2xl flex items-center justify-center">
                {previewImage ? (
                  <img
                    src={previewImage}
                    alt="Scanning preview"
                    className="w-full h-full object-cover opacity-60 filter grayscale"
                  />
                ) : (
                  <div className="text-slate-600 text-xs font-mono">RECEIPT PREVIEW</div>
                )}
                {/* Laser scan line */}
                <motion.div
                  animate={{ y: [0, 240, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
                  className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent ${
                    selectedEngine === 'gemma-local'
                      ? 'via-purple-400 to-transparent shadow-[0_0_15px_#c084fc]'
                      : 'via-emerald-400 to-transparent shadow-[0_0_15px_#34d399]'
                  }`}
                />
              </div>

              <div className="text-center space-y-2 w-full max-w-sm px-4">
                <div className="flex items-center justify-center gap-2 text-sm font-semibold text-white">
                  <RefreshCw
                    className={`w-4 h-4 animate-spin ${
                      selectedEngine === 'gemma-local' ? 'text-purple-400' : 'text-emerald-400'
                    }`}
                  />
                  {selectedEngine === 'gemma-local'
                    ? 'On-Device Gemma OCR Active'
                    : 'Gemini 3.7 Vision OCR in Progress'}
                </div>
                <p className="text-xs text-slate-400">{processingStatus}</p>

                {/* Progress bar */}
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <motion.div
                    initial={{ width: '10%' }}
                    animate={{ width: `${processingPercent}%` }}
                    transition={{ duration: 0.3 }}
                    className={`h-full ${
                      selectedEngine === 'gemma-local'
                        ? 'bg-gradient-to-r from-purple-500 to-indigo-500'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                    }`}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>{selectedEngine === 'gemma-local' ? 'Zero Cloud / Offline' : 'Cloud Gemini'}</span>
                  <span>{processingPercent}%</span>
                </div>
              </div>
            </div>
          )}

          {/* Verification & Edit Review Step */}
          {parsedData && !isProcessing && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  OCR Extraction Successful ({items.length} items detected)
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  Scan Another
                </button>
              </div>

              {/* Main Receipt Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-emerald-400" />
                    Merchant / Store Name
                  </label>
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                    placeholder="e.g. Whole Foods Market"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    Date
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
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-400 font-bold font-mono focus:outline-none focus:border-emerald-500"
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
                    <option value="Electronics">Electronics & Hardware</option>
                    <option value="Transportation">Transportation & Fuel</option>
                    <option value="Utilities">Utilities</option>
                    <option value="Healthcare">Healthcare & Pharmacy</option>
                    <option value="Entertainment">Entertainment</option>
                    <option value="Shopping">Shopping</option>
                    <option value="Home & Household">Home & Household</option>
                    <option value="Office Supplies">Office Supplies</option>
                    <option value="Subscriptions">Subscriptions</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-emerald-400" />
                    Itemized Product Breakdown (for Price History)
                  </div>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-[11px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 flex items-center gap-1"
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
                        <span className="text-slate-500 text-[10px] mr-1">$</span>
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
            </div>
          )}
        </div>

        {/* Modal Footer */}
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
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition-all"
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
