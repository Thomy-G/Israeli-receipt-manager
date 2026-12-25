import { Receipt } from '../types';

export interface ScanReceiptResult {
  merchantName: string;
  merchantAddress?: string;
  date: string;
  time?: string;
  currency: string;
  totalAmount: number;
  subtotalAmount?: number;
  taxAmount?: number;
  tipAmount?: number;
  paymentMethod: string;
  primaryCategory: string;
  confidenceScore?: number;
  notes?: string;
  items: Array<{
    name: string;
    originalText?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    category: string;
    skuOrCode?: string;
  }>;
}

export async function scanReceiptWithAI(imageBase64: string, mimeType: string = 'image/jpeg'): Promise<ScanReceiptResult> {
  const response = await fetch('/api/scan-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, mimeType }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Server OCR failed with status ${response.status}`);
  }

  const result = await response.json();
  return result.data;
}

export async function parseOnlineReceiptWithAI(textContent: string, sourceFormat: string = 'generic'): Promise<ScanReceiptResult> {
  const response = await fetch('/api/parse-online-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ textContent, sourceFormat }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Online receipt parser failed with status ${response.status}`);
  }

  const result = await response.json();
  return result.data;
}

export async function autoCategorizeWithAI(merchantName: string, items: any[], totalAmount: number) {
  const response = await fetch('/api/categorize-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ merchantName, items, totalAmount }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to auto-categorize');
  }

  const result = await response.json();
  return result.data;
}

export async function pushEncryptedVault(vaultId: string, encryptedPayload: { cipherTextBase64: string; ivBase64: string; saltBase64: string }, deviceId: string) {
  const response = await fetch('/api/sync/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      vaultId,
      encryptedData: encryptedPayload.cipherTextBase64,
      iv: encryptedPayload.ivBase64,
      salt: encryptedPayload.saltBase64,
      deviceId,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to push sync vault');
  }

  return response.json();
}

export async function pullEncryptedVault(vaultId: string) {
  const response = await fetch(`/api/sync/pull/${encodeURIComponent(vaultId)}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Sync Vault not found or connection failed');
  }

  return response.json();
}

export async function testFireflyConnection(instanceUrl: string, personalAccessToken: string) {
  const response = await fetch('/api/firefly/test-connection', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instanceUrl, personalAccessToken }),
  });

  return response.json();
}
