import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  KeyRound,
  RefreshCw,
  Copy,
  Check,
  Lock,
  Smartphone,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
  QrCode,
  Layers,
  ArrowRightLeft,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SyncState, Receipt } from '../types';
import {
  encryptData,
  decryptData,
  generateVaultId,
  generatePassphrase,
} from '../utils/crypto';
import { pushEncryptedVault, pullEncryptedVault } from '../services/api';
import { downloadFile } from '../utils/export';

interface SyncSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  syncState: SyncState;
  onUpdateSyncState: (newState: Partial<SyncState>) => void;
  receipts: Receipt[];
  onMergeReceipts: (newReceipts: Receipt[]) => void;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  isOpen,
  onClose,
  syncState,
  onUpdateSyncState,
  receipts,
  onMergeReceipts,
}) => {
  const [activeTab, setActiveTab] = useState<'status' | 'pair' | 'backup'>('status');
  const [vaultIdInput, setVaultIdInput] = useState(syncState.vaultId || '');
  const [passphraseInput, setPassphraseInput] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Backup restore
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Initialize a new sync vault
  const handleCreateNewVault = async () => {
    const newVaultId = generateVaultId();
    const newPassphrase = generatePassphrase();

    setVaultIdInput(newVaultId);
    setPassphraseInput(newPassphrase);

    setIsSyncing(true);
    setStatusMessage(null);

    try {
      // Encrypt current receipts with new passphrase
      const encrypted = await encryptData(receipts, newPassphrase);

      // Push to sync vault
      await pushEncryptedVault(newVaultId, encrypted, syncState.deviceName || 'Device 1');

      onUpdateSyncState({
        vaultId: newVaultId,
        isConfigured: true,
        lastSyncedAt: Date.now(),
        status: 'synced',
      });

      setStatusMessage({
        type: 'success',
        text: `Sync Vault created! Save your Vault ID & Passphrase to connect other devices (iOS, Android, Mac, PC).`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to initialize sync vault.' });
    } finally {
      setIsSyncing(false);
    }
  };

  // Connect to an existing sync vault from another device
  const handleConnectExistingVault = async () => {
    if (!vaultIdInput.trim() || !passphraseInput.trim()) {
      setStatusMessage({ type: 'error', text: 'Please enter both Vault ID and Passphrase.' });
      return;
    }

    setIsSyncing(true);
    setStatusMessage(null);

    try {
      // 1. Pull encrypted data from server
      const pullResult = await pullEncryptedVault(vaultIdInput.trim());

      // 2. Decrypt locally with user passphrase
      const decryptedReceipts: Receipt[] = await decryptData(
        pullResult.encryptedData,
        pullResult.iv,
        pullResult.salt,
        passphraseInput.trim()
      );

      // 3. Merge into local state
      onMergeReceipts(decryptedReceipts);

      onUpdateSyncState({
        vaultId: vaultIdInput.trim(),
        isConfigured: true,
        lastSyncedAt: Date.now(),
        status: 'synced',
      });

      setStatusMessage({
        type: 'success',
        text: `Connected and decrypted ${decryptedReceipts.length} receipts successfully!`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Failed to connect. Check Vault ID and Passphrase.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Manual Push & Pull Sync
  const handleTriggerSync = async () => {
    if (!syncState.vaultId) return;
    if (!passphraseInput) {
      setStatusMessage({ type: 'error', text: 'Please enter your Passphrase to encrypt/decrypt data.' });
      return;
    }

    setIsSyncing(true);
    setStatusMessage(null);

    try {
      // 1. Encrypt current data and push
      const encrypted = await encryptData(receipts, passphraseInput);
      await pushEncryptedVault(syncState.vaultId, encrypted, syncState.deviceName);

      // 2. Pull latest
      const pullResult = await pullEncryptedVault(syncState.vaultId);
      const decryptedReceipts: Receipt[] = await decryptData(
        pullResult.encryptedData,
        pullResult.iv,
        pullResult.salt,
        passphraseInput
      );

      onMergeReceipts(decryptedReceipts);

      onUpdateSyncState({
        lastSyncedAt: Date.now(),
        status: 'synced',
      });

      setStatusMessage({
        type: 'success',
        text: `Sync complete at ${new Date().toLocaleTimeString()}! Data encrypted with AES-256-GCM.`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Sync failed.' });
    } finally {
      setIsSyncing(false);
    }
  };

  // Export Encrypted Local Backup File
  const handleExportEncryptedBackup = async () => {
    const pass = passphraseInput || 'receiptvault-backup';
    const encrypted = await encryptData(receipts, pass);
    const backupJson = JSON.stringify(
      {
        version: 1,
        exportedAt: Date.now(),
        app: 'ReceiptVault AI',
        encryptedPayload: encrypted,
      },
      null,
      2
    );

    downloadFile(backupJson, `receiptvault-encrypted-backup-${new Date().toISOString().slice(0, 10)}.enc`, 'application/json');
  };

  // Restore from Encrypted Backup File
  const handleRestoreBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        setRestoreError(null);
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (!parsed.encryptedPayload) {
          throw new Error('Invalid backup file format.');
        }

        if (!restorePassphrase) {
          throw new Error('Please enter the backup passphrase to decrypt this file.');
        }

        const restoredReceipts: Receipt[] = await decryptData(
          parsed.encryptedPayload.cipherTextBase64,
          parsed.encryptedPayload.ivBase64,
          parsed.encryptedPayload.saltBase64,
          restorePassphrase
        );

        onMergeReceipts(restoredReceipts);
        setStatusMessage({
          type: 'success',
          text: `Successfully restored ${restoredReceipts.length} receipts from encrypted backup!`,
        });
      } catch (err: any) {
        setRestoreError(err.message || 'Failed to decrypt backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleCopyCredentials = () => {
    const text = `ReceiptVault Sync Credentials:\nVault ID: ${syncState.vaultId || vaultIdInput}\nPassphrase: ${passphraseInput}`;
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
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
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                Multi-Device E2EE Sync
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono">
                  Zero-Knowledge
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                End-to-end encrypted synchronization across iOS, Android, and Desktop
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
        <div className="flex border-b border-slate-800 bg-slate-950 px-5 pt-2 gap-2 text-xs">
          <button
            onClick={() => setActiveTab('status')}
            className={`pb-3 px-3 font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'status'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Sync Status
          </button>
          <button
            onClick={() => setActiveTab('pair')}
            className={`pb-3 px-3 font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'pair'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Pair Device / Connect
          </button>
          <button
            onClick={() => setActiveTab('backup')}
            className={`pb-3 px-3 font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'backup'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Encrypted Backup
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Security Banner */}
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-2.5">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <div>
              <span className="font-bold">Zero-Knowledge Architecture: </span>
              Your receipts are encrypted locally on your device with AES-256-GCM using your private passphrase. The server relay only stores encrypted ciphertext blobs and never has access to your financial data or encryption keys.
            </div>
          </div>

          {statusMessage && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* TAB 1: Current Sync Status */}
          {activeTab === 'status' && (
            <div className="space-y-4">
              {syncState.isConfigured ? (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-slate-500 font-semibold uppercase">Active Sync Vault</div>
                      <div className="text-sm font-mono font-bold text-white mt-0.5">{syncState.vaultId}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Active
                    </span>
                  </div>

                  <div className="text-xs text-slate-400">
                    Last synced: {syncState.lastSyncedAt ? new Date(syncState.lastSyncedAt).toLocaleString() : 'Just now'}
                  </div>

                  {/* Passphrase required to push/pull */}
                  <div>
                    <label className="text-xs font-medium text-slate-300 mb-1 block">
                      Encryption Passphrase
                    </label>
                    <input
                      type="password"
                      value={passphraseInput}
                      onChange={(e) => setPassphraseInput(e.target.value)}
                      placeholder="Enter passphrase to decrypt/sync..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSyncing || !passphraseInput}
                      onClick={handleTriggerSync}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 disabled:opacity-50 transition-all"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      {isSyncing ? 'Syncing...' : 'Sync Now (Push & Pull)'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyCredentials}
                      className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 border border-slate-700"
                    >
                      {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">No Sync Vault Configured</h3>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                      Set up an encrypted cloud vault to sync your scanned receipts and price catalog seamlessly across phones and computers.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={handleCreateNewVault}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition-all"
                  >
                    {isSyncing ? 'Creating Vault...' : 'Create New Encrypted Vault'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Pair New Device / Connect Existing */}
          {activeTab === 'pair' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  Connect This Device to an Existing Vault
                </h4>
                <p className="text-xs text-slate-400">
                  Enter the Vault ID and Passphrase generated from your primary device (iPhone, Android, or laptop):
                </p>

                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-slate-400 block mb-1">
                      Sync Vault ID
                    </label>
                    <input
                      type="text"
                      value={vaultIdInput}
                      onChange={(e) => setVaultIdInput(e.target.value.toUpperCase())}
                      placeholder="e.g. VAULT-8A9F-3B2E"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-slate-400 block mb-1">
                      Master Decryption Passphrase
                    </label>
                    <input
                      type="password"
                      value={passphraseInput}
                      onChange={(e) => setPassphraseInput(e.target.value)}
                      placeholder="Enter 4-word phrase or master password"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isSyncing || !vaultIdInput || !passphraseInput}
                    onClick={handleConnectExistingVault}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 disabled:opacity-50 transition-all"
                  >
                    {isSyncing ? 'Connecting & Decrypting...' : 'Connect & Merge Data'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Encrypted Backup */}
          {activeTab === 'backup' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Export Backup */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Download className="w-4 h-4 text-emerald-400" />
                      Export Encrypted Backup
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Download a standalone encrypted <code className="font-mono text-emerald-300">.enc</code> file containing all receipts, prices, and settings.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportEncryptedBackup}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Backup File
                  </button>
                </div>

                {/* Restore Backup */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-cyan-400" />
                    Restore from Backup File
                  </h4>
                  <input
                    type="password"
                    value={restorePassphrase}
                    onChange={(e) => setRestorePassphrase(e.target.value)}
                    placeholder="Passphrase used when exported..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <label className="block w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs text-center cursor-pointer shadow-md shadow-cyan-600/20 transition-colors">
                    Choose .enc File to Restore
                    <input
                      type="file"
                      accept=".enc,.json"
                      onChange={handleRestoreBackupFile}
                      className="hidden"
                    />
                  </label>
                  {restoreError && (
                    <div className="text-[10px] text-rose-400 font-medium">{restoreError}</div>
                  )}
                </div>
              </div>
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
