import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { ReceiptList } from './components/ReceiptList';
import { SpendingDashboard } from './components/SpendingDashboard';
import { ProductPriceTracker } from './components/ProductPriceTracker';
import { ReceiptScannerModal } from './components/ReceiptScannerModal';
import { OnlineReceiptModal } from './components/OnlineReceiptModal';
import { ReceiptDetailModal } from './components/ReceiptDetailModal';
import { ExportFireflyModal } from './components/ExportFireflyModal';
import { SyncSettingsModal } from './components/SyncSettingsModal';
import { Receipt, NavigationTab, SyncState } from './types';
import { INITIAL_MOCK_RECEIPTS } from './utils/mockReceipts';

const STORAGE_KEY_RECEIPTS = 'receiptvault_receipts_v1';
const STORAGE_KEY_SYNC = 'receiptvault_sync_v1';

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<NavigationTab>('receipts');

  // Receipts State (loaded from localStorage or initialized with mock)
  const [receipts, setReceipts] = useState<Receipt[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_RECEIPTS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load receipts from localStorage:', e);
    }
    return INITIAL_MOCK_RECEIPTS;
  });

  // Sync State
  const [syncState, setSyncState] = useState<SyncState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SYNC);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load syncState from localStorage:', e);
    }
    return {
      isConfigured: false,
      status: 'idle',
      deviceName: 'My Device',
    };
  });

  // Modals
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isOnlineParserOpen, setIsOnlineParserOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [batchSelectedReceipts, setBatchSelectedReceipts] = useState<Receipt[]>([]);

  // Persist receipts
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RECEIPTS, JSON.stringify(receipts));
    } catch (e) {
      console.error('Failed to save receipts:', e);
    }
  }, [receipts]);

  // Persist sync state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SYNC, JSON.stringify(syncState));
    } catch (e) {
      console.error('Failed to save syncState:', e);
    }
  }, [syncState]);

  // Handlers
  const handleSaveNewReceipt = (newReceipt: Receipt) => {
    setReceipts((prev) => [newReceipt, ...prev]);
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch (_) {}
  };

  const handleUpdateReceipt = (updated: Receipt) => {
    setReceipts((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setSelectedReceipt(updated);
  };

  const handleDeleteReceipt = (id: string) => {
    setReceipts((prev) => prev.filter((r) => r.id !== id));
  };

  const handleDeleteBatch = (ids: string[]) => {
    const idSet = new Set(ids);
    setReceipts((prev) => prev.filter((r) => !idSet.has(r.id)));
  };

  const handleExportSelected = (selected: Receipt[]) => {
    setBatchSelectedReceipts(selected);
    setIsExportOpen(true);
  };

  const handleMergeReceipts = (newReceipts: Receipt[]) => {
    setReceipts((prev) => {
      const existingIds = new Set(prev.map((r) => r.id));
      const additions = newReceipts.filter((r) => !existingIds.has(r.id));
      return [...additions, ...prev];
    });
  };

  const handleUpdateSyncState = (newState: Partial<SyncState>) => {
    setSyncState((prev) => ({ ...prev, ...newState }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-emerald-500 selection:text-slate-950">
      {/* Top Header */}
      <Header
        receiptCount={receipts.length}
        syncState={syncState}
        onOpenScanner={() => setIsScannerOpen(true)}
        onOpenOnlineParser={() => setIsOnlineParserOpen(true)}
        onOpenExport={() => {
          setBatchSelectedReceipts([]);
          setIsExportOpen(true);
        }}
        onOpenSyncSettings={() => setIsSyncModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5">
        <AnimatePresence mode="wait">
          {activeTab === 'receipts' && (
            <motion.div
              key="receipts"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <ReceiptList
                receipts={receipts}
                onSelectReceipt={(r) => setSelectedReceipt(r)}
                onOpenScanner={() => setIsScannerOpen(true)}
                onOpenOnlineParser={() => setIsOnlineParserOpen(true)}
                onExportSelected={handleExportSelected}
                onDeleteBatch={handleDeleteBatch}
              />
            </motion.div>
          )}

          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <SpendingDashboard receipts={receipts} />
            </motion.div>
          )}

          {activeTab === 'prices' && (
            <motion.div
              key="prices"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <ProductPriceTracker receipts={receipts} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Floating Navigation (Mobile & Desktop Responsive) */}
      <Navigation
        activeTab={activeTab}
        onChangeTab={(tab) => {
          if (tab === 'export') {
            setBatchSelectedReceipts([]);
            setIsExportOpen(true);
          } else if (tab === 'sync') {
            setIsSyncModalOpen(true);
          } else {
            setActiveTab(tab);
          }
        }}
        receiptCount={receipts.length}
      />

      {/* Modal Dialogs */}
      <ReceiptScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onSaveReceipt={handleSaveNewReceipt}
      />

      <OnlineReceiptModal
        isOpen={isOnlineParserOpen}
        onClose={() => setIsOnlineParserOpen(false)}
        onSaveReceipt={handleSaveNewReceipt}
      />

      <ReceiptDetailModal
        receipt={selectedReceipt}
        isOpen={!!selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
        onUpdateReceipt={handleUpdateReceipt}
        onDeleteReceipt={handleDeleteReceipt}
      />

      <ExportFireflyModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        receipts={receipts}
        selectedReceipts={batchSelectedReceipts}
      />

      <SyncSettingsModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        syncState={syncState}
        onUpdateSyncState={handleUpdateSyncState}
        receipts={receipts}
        onMergeReceipts={handleMergeReceipts}
      />
    </div>
  );
}
