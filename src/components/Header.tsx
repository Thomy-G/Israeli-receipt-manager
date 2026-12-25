import React from 'react';
import {
  ReceiptText,
  ShieldCheck,
  RefreshCw,
  Download,
  Camera,
  FileText,
  Sparkles,
} from 'lucide-react';
import { SyncState } from '../types';

interface HeaderProps {
  receiptCount: number;
  syncState: SyncState;
  onOpenScanner: () => void;
  onOpenOnlineParser: () => void;
  onOpenExport: () => void;
  onOpenSyncSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  receiptCount,
  syncState,
  onOpenScanner,
  onOpenOnlineParser,
  onOpenExport,
  onOpenSyncSettings,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 text-slate-100 px-4 py-3 sm:px-6 shadow-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        {/* Brand Logo & Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shadow-inner group">
            <ReceiptText className="w-5 h-5 text-emerald-400 transition-transform group-hover:scale-110" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base sm:text-lg text-white tracking-tight flex items-center gap-1.5">
                ReceiptVault
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-semibold uppercase tracking-wider">
                  AI + Firefly III
                </span>
              </h1>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              OCR Receipt Scanner, Price Tracker & E2EE Sync
            </p>
          </div>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-2">
          {/* Quick Scan Action (Desktop) */}
          <button
            type="button"
            onClick={onOpenScanner}
            className="hidden md:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 hover:border-slate-600 transition-colors shadow-xs"
            title="Scan Physical Receipt with OCR"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-400" />
            <span>Scan OCR</span>
          </button>

          {/* Quick Digital Parser Action (Desktop) */}
          <button
            type="button"
            onClick={onOpenOnlineParser}
            className="hidden lg:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 hover:border-slate-600 transition-colors shadow-xs"
            title="Parse Email & Digital Receipts"
          >
            <FileText className="w-3.5 h-3.5 text-cyan-400" />
            <span>Online Receipt</span>
          </button>

          {/* E2EE Sync Status Pill */}
          <button
            type="button"
            onClick={onOpenSyncSettings}
            className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border transition-all ${
              syncState.isConfigured
                ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300 hover:bg-emerald-900/40'
                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Multi-Device E2EE Sync Settings"
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${syncState.isConfigured ? 'text-emerald-400' : 'text-slate-400'}`} />
            <span className="hidden sm:inline">
              {syncState.isConfigured ? 'E2EE Synced' : 'Sync Vault'}
            </span>
            {syncState.status === 'syncing' && (
              <RefreshCw className="w-3 h-3 animate-spin text-emerald-400" />
            )}
          </button>

          {/* Export Center Button */}
          <button
            type="button"
            onClick={onOpenExport}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-950/30 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
            <span className="bg-emerald-700/80 text-emerald-100 px-1.5 py-0.2 rounded-md text-[10px] font-mono font-bold">
              {receiptCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
