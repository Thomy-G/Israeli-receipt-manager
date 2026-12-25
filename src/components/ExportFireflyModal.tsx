import React, { useState } from 'react';
import {
  X,
  Download,
  FileSpreadsheet,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Server,
  Settings,
  Flame,
  FileText,
  Sliders,
  ExternalLink,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Receipt, ExportOptions } from '../types';
import {
  generateFireflyCSV,
  generateExcelCSV,
  generateItemizedExcelCSV,
  generateFireflyJSON,
  downloadFile,
} from '../utils/export';
import { testFireflyConnection } from '../services/api';

interface ExportFireflyModalProps {
  isOpen: boolean;
  onClose: () => void;
  receipts: Receipt[];
  selectedReceipts?: Receipt[];
}

export const ExportFireflyModal: React.FC<ExportFireflyModalProps> = ({
  isOpen,
  onClose,
  receipts,
  selectedReceipts,
}) => {
  const [activeTab, setActiveTab] = useState<'firefly' | 'excel' | 'api-json' | 'direct-sync'>('firefly');
  const [copied, setCopied] = useState(false);

  // Export settings
  const [delimiter, setDelimiter] = useState<',' | ';' | '\t'>(',');
  const [dateFormat, setDateFormat] = useState<'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY'>('YYYY-MM-DD');
  const [assetAccount, setAssetAccount] = useState('Checking Account');
  const [includeLineItems, setIncludeLineItems] = useState(true);
  const [exportTarget, setExportTarget] = useState<'all' | 'selected'>(
    selectedReceipts && selectedReceipts.length > 0 ? 'selected' : 'all'
  );

  // Firefly Direct Sync Settings
  const [instanceUrl, setInstanceUrl] = useState('');
  const [personalAccessToken, setPersonalAccessToken] = useState('');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<{ success?: boolean; message?: string } | null>(null);

  if (!isOpen) return null;

  const targetReceipts = exportTarget === 'selected' && selectedReceipts && selectedReceipts.length > 0
    ? selectedReceipts
    : receipts;

  const options: ExportOptions = {
    format: 'firefly-csv',
    delimiter,
    dateFormat,
    includeLineItems,
    dateRange: 'all',
    fireflyAssetAccount: assetAccount,
  };

  const fireflyCsvContent = generateFireflyCSV(targetReceipts, options);
  const excelSummaryCsvContent = generateExcelCSV(targetReceipts, options);
  const excelItemizedCsvContent = generateItemizedExcelCSV(targetReceipts, options);
  const fireflyJsonContent = generateFireflyJSON(targetReceipts, options);

  const handleDownloadFirefly = () => {
    downloadFile(fireflyCsvContent, `firefly-iii-export-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const handleDownloadExcelSummary = () => {
    downloadFile(excelSummaryCsvContent, `receipts-summary-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const handleDownloadExcelItemized = () => {
    downloadFile(excelItemizedCsvContent, `receipts-itemized-products-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(fireflyJsonContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTestConnection = async () => {
    if (!instanceUrl || !personalAccessToken) {
      setConnectionStatus({ success: false, message: 'Please enter both Instance URL and Access Token.' });
      return;
    }

    setIsTestingConnection(true);
    setConnectionStatus(null);
    try {
      const result = await testFireflyConnection(instanceUrl, personalAccessToken);
      if (result.success) {
        setConnectionStatus({ success: true, message: `Connected successfully to Firefly III as: ${result.user?.data?.attributes?.email || 'Authenticated User'}` });
      } else {
        setConnectionStatus({ success: false, message: result.error || 'Connection failed.' });
      }
    } catch (err: any) {
      setConnectionStatus({ success: false, message: err.message || 'Failed to reach Firefly III.' });
    } finally {
      setIsTestingConnection(false);
    }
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
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                Export to Excel & Firefly III
              </h2>
              <p className="text-xs text-slate-400">
                Ready to export {targetReceipts.length} receipts formatted for FOSS accounting and spreadsheets
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-950 px-5 pt-2 gap-2 overflow-x-auto text-xs">
          <button
            onClick={() => setActiveTab('firefly')}
            className={`pb-3 px-3 font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'firefly'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            Firefly III CSV
          </button>
          <button
            onClick={() => setActiveTab('excel')}
            className={`pb-3 px-3 font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'excel'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel CSV Formats
          </button>
          <button
            onClick={() => setActiveTab('api-json')}
            className={`pb-3 px-3 font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'api-json'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Firefly API JSON
          </button>
          <button
            onClick={() => setActiveTab('direct-sync')}
            className={`pb-3 px-3 font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'direct-sync'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            Direct API Connection
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Export Options Bar */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 font-medium mb-1 block">Export Scope</label>
              <select
                value={exportTarget}
                onChange={(e) => setExportTarget(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">All Receipts ({receipts.length})</option>
                {selectedReceipts && selectedReceipts.length > 0 && (
                  <option value="selected">Selected Receipts ({selectedReceipts.length})</option>
                )}
              </select>
            </div>

            <div>
              <label className="text-slate-400 font-medium mb-1 block">CSV Delimiter</label>
              <select
                value={delimiter}
                onChange={(e) => setDelimiter(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value=",">Comma (,)</option>
                <option value=";">Semicolon (;)</option>
                <option value="	">Tab (\t)</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 font-medium mb-1 block">Date Format</label>
              <select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO standard)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (UK/EU)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
              </select>
            </div>
          </div>

          {/* TAB 1: Firefly III CSV */}
          {activeTab === 'firefly' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                <div className="font-semibold flex items-center gap-1.5 mb-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Firefly III Preconfigured CSV Import
                </div>
                <p className="text-slate-400">
                  Includes headers matched for Firefly III's CSV Import Tool: <code className="font-mono text-emerald-300">date, description, amount, type, source_name, destination_name, category, tags</code>.
                </p>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 mb-1 block">
                  Firefly III Asset Account (Source)
                </label>
                <input
                  type="text"
                  value={assetAccount}
                  onChange={(e) => setAssetAccount(e.target.value)}
                  placeholder="e.g. Checking Account, Main Wallet, Chase Sapphire"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Expenses will be deducted as Withdrawals from this asset account.
                </p>
              </div>

              {/* Preview Box */}
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">CSV Preview (First lines)</label>
                <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-40 leading-relaxed">
                  {fireflyCsvContent.split('\n').slice(0, 8).join('\n')}
                </pre>
              </div>

              <button
                onClick={handleDownloadFirefly}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all"
              >
                <Download className="w-4 h-4" />
                Download Firefly III CSV File
              </button>
            </div>
          )}

          {/* TAB 2: Excel CSV Formats */}
          {activeTab === 'excel' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Format 1: Summary */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                      1. Transaction Summary CSV
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-1">
                      1 row per receipt. Includes Date, Store, Total, Tax, Tip, Category, Payment Method, and top items summary.
                    </p>
                  </div>
                  <button
                    onClick={handleDownloadExcelSummary}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Summary CSV
                  </button>
                </div>

                {/* Format 2: Itemized Products */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
                      2. Itemized Line-Items CSV
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-1">
                      1 row per line-item. Ideal for inventory, groceries price tracking, and deep category pivot tables.
                    </p>
                  </div>
                  <button
                    onClick={handleDownloadExcelItemized}
                    className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-cyan-600/20 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Itemized CSV
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Itemized Preview</label>
                <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-36">
                  {excelItemizedCsvContent.split('\n').slice(0, 6).join('\n')}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 3: API JSON */}
          {activeTab === 'api-json' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Payload formatted for Firefly III API: <code className="text-emerald-400 font-mono">POST /api/v1/transactions</code>
                </span>
                <button
                  onClick={handleCopyJson}
                  className="text-xs px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 border border-slate-700"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy JSON'}
                </button>
              </div>

              <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-72 leading-relaxed">
                {fireflyJsonContent}
              </pre>
            </div>
          )}

          {/* TAB 4: Direct Connection */}
          {activeTab === 'direct-sync' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-300 mb-1 block">
                    Firefly III Instance URL
                  </label>
                  <input
                    type="url"
                    value={instanceUrl}
                    onChange={(e) => setInstanceUrl(e.target.value)}
                    placeholder="https://firefly.yourdomain.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 mb-1 block">
                    Personal Access Token (PAT)
                  </label>
                  <input
                    type="password"
                    value={personalAccessToken}
                    onChange={(e) => setPersonalAccessToken(e.target.value)}
                    placeholder="eyJ0eXAiOiJKV1QiLC..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Created under Firefly III Profile → OAuth → Personal Access Tokens.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isTestingConnection}
                  onClick={handleTestConnection}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-semibold text-xs flex items-center gap-2 border border-slate-700 transition-colors"
                >
                  <Server className="w-3.5 h-3.5" />
                  {isTestingConnection ? 'Testing Connection...' : 'Test Firefly III API Link'}
                </button>
              </div>

              {connectionStatus && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    connectionStatus.success
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {connectionStatus.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{connectionStatus.message}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/90 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
};
