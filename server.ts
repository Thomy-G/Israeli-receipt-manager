import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// In-memory encrypted sync vault store (stores ciphertext blobs only, key zero-knowledge)
interface EncryptedVaultRecord {
  vaultId: string;
  encryptedData: string; // Base64 ciphertext
  iv: string; // Base64 initialization vector
  salt: string; // Base64 PBKDF2 salt
  updatedAt: number;
  deviceCount: number;
}

const syncVaults = new Map<string, EncryptedVaultRecord>();

// Initialize Gemini SDK lazily / safely
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the environment.");
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Helper to call Gemini generateContent with fallback models on 503 / 429 errors
async function generateContentWithFallback(ai: GoogleGenAI, requestConfig: any) {
  // Primary model and available fallback options
  const models = ["gemini-3.7-flash", "gemini-3.1-pro-preview"];
  
  let lastError: any = null;
  for (let attempt = 0; attempt < models.length; attempt++) {
    const model = models[attempt];
    try {
      const response = await ai.models.generateContent({
        ...requestConfig,
        model: model,
      });
      return response;
    } catch (error: any) {
      lastError = error;
      const isRateLimitOrUnavailable =
        error?.status === 503 ||
        error?.code === 503 ||
        error?.status === 429 ||
        error?.code === 429 ||
        (error?.message && (error.message.includes("503") || error.message.includes("demand") || error.message.includes("quota") || error.message.includes("Resource has been exhausted")));

      console.warn(`[Gemini API] Call to model ${model} failed (attempt ${attempt + 1}/${models.length}):`, error?.message || error);

      if (isRateLimitOrUnavailable && attempt < models.length - 1) {
        // Short jitter before trying fallback model
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for JSON body parsing with reasonable size limit for receipt images
  app.use(express.json({ limit: "25mb" }));

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      timestamp: Date.now(),
    });
  });

  // 1. OCR Receipt Scanner endpoint using Gemini 3.7 Flash
  app.post("/api/scan-receipt", async (req, res) => {
    try {
      const { imageBase64, mimeType = "image/jpeg" } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "Missing imageBase64 in request body." });
      }

      // Clean base64 string if data URI prefix is present
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, "");

      const ai = getGeminiClient();

      const prompt = `You are a high-precision multilingual OCR and receipt data extraction system with specialized expertise in Hebrew and Israeli receipts as well as English/European receipts.
Analyze the provided receipt image carefully.
HEBREW & ISRAELI RECEIPT OPTIMIZATIONS:
1. RTL & Language: If the receipt is in Hebrew (or mixed Hebrew/English), preserve authentic Hebrew text accurately (e.g. שופרסל, רמי לוי, ויקטורי, יוחננוף, טיב טעם, סופר-פארם, אמ:פמ, אושר עד, מגה, ארומה, קפה גרג, מקדונלדס, זארה, פוקס, דלק, פז, סונול).
2. Currency: Default to "ILS" (or currency symbol ₪) when Israeli merchant or Hebrew text is present (or EUR/USD if indicated).
3. Israeli Tax & Totals:
   - "סה\"כ" / "סה״כ לתשלום" / "לתשלום" / "סך הכל" -> totalAmount
   - "כולל מע\"מ" / "מע\"מ" / "מע״מ (17%)" -> taxAmount (calculate or extract the 17% Israeli VAT amount)
   - "סה\"כ לפני מע\"מ" -> subtotalAmount
   - "הנחה" / "מבצע" -> discount or adjusted line item price
4. Payment Methods:
   - "כרטיס אשראי" / "ויזה" / "ישראכרט" / "מסטרקארד" / "מקס" / "דיינרס" / "אפל פיי" / "מזומן" -> Translate payment method cleanly (e.g. Isracard, Visa, Mastercard, Max, Diners, Bit, Apple Pay, Cash).
5. Line items:
   - Extract individual Hebrew product names (e.g. "חלב תנובה 3%", "לחם אחיד פרוס", "ביצים L 12 יח'", "עגבניות חממה", "קפה שחור עלית", "טחינה גולמית", "גבינה צהובה עמק 28%").
   - Extract accurate quantity ("כמות" or multiplier like "2 x 6.90") and unit/total prices.
6. Categorize the overall transaction and each item into standard personal finance categories (e.g. Groceries, Dining & Restaurants, Electronics, Transportation, Utilities, Healthcare, Entertainment, Shopping, Home & Household, Clothing, Subscriptions, Office Supplies, Travel, Other).
If any field cannot be determined with 100% certainty, provide your best reasoned estimate or leave null.
Format dates as YYYY-MM-DD. For amounts, provide clean numeric numbers (no currency symbols).`;

      const response = await generateContentWithFallback(ai, {
        contents: {
          parts: [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: mimeType,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchantName: { type: Type.STRING, description: "Name of the store or merchant" },
              merchantAddress: { type: Type.STRING, description: "Address, branch or location of store if visible" },
              date: { type: Type.STRING, description: "Date of receipt in YYYY-MM-DD format" },
              time: { type: Type.STRING, description: "Time of purchase in HH:MM format if visible" },
              currency: { type: Type.STRING, description: "ISO 3-letter currency code, e.g. USD, EUR, GBP, CAD" },
              totalAmount: { type: Type.NUMBER, description: "Total final amount charged on receipt" },
              subtotalAmount: { type: Type.NUMBER, description: "Subtotal before tax/tip" },
              taxAmount: { type: Type.NUMBER, description: "Sales tax or VAT amount" },
              tipAmount: { type: Type.NUMBER, description: "Tip or gratuity amount if any" },
              paymentMethod: { type: Type.STRING, description: "Payment method: Visa, Mastercard, AMEX, Cash, Debit, Apple Pay, PayPal, etc." },
              primaryCategory: { type: Type.STRING, description: "Best overall budget/accounting category" },
              confidenceScore: { type: Type.NUMBER, description: "Confidence score between 0.0 and 1.0 for OCR extraction quality" },
              notes: { type: Type.STRING, description: "Brief summary or notable notes (e.g. invoice/order #)" },
              items: {
                type: Type.ARRAY,
                description: "Itemized list of products or services purchased",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Standardized product/item name" },
                    originalText: { type: Type.STRING, description: "Exact raw text from receipt line" },
                    quantity: { type: Type.NUMBER, description: "Quantity purchased, default 1" },
                    unitPrice: { type: Type.NUMBER, description: "Unit price per item" },
                    totalPrice: { type: Type.NUMBER, description: "Total price for this line item" },
                    category: { type: Type.STRING, description: "Product specific category" },
                    skuOrCode: { type: Type.STRING, description: "SKU, barcode, or item code if present" }
                  },
                  required: ["name", "quantity", "totalPrice"]
                }
              }
            },
            required: ["merchantName", "date", "currency", "totalAmount", "primaryCategory", "items"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("No data received from Gemini OCR.");
      }

      const parsedData = JSON.parse(responseText);
      res.json({ success: true, data: parsedData });
    } catch (error: any) {
      console.error("Error in /api/scan-receipt:", error);
      res.status(500).json({
        error: error.message || "Failed to parse receipt with OCR.",
        fallback: true
      });
    }
  });

  // 2. Parse Online / Digital Receipts (Email text, HTML invoice, E-commerce order summary)
  app.post("/api/parse-online-receipt", async (req, res) => {
    try {
      const { textContent, sourceFormat = "generic" } = req.body;
      if (!textContent || typeof textContent !== "string") {
        return res.status(400).json({ error: "Missing textContent in request body." });
      }

      const ai = getGeminiClient();

      const prompt = `You are an expert digital receipt and invoice parser with full Hebrew (עברית) and multilingual support.
Extract the transaction details from the following digital receipt, confirmation email, SMS invoice, or invoice snippet.
Source format hint: "${sourceFormat}".
Text content to analyze:
---
${textContent.slice(0, 10000)}
---
HEBREW & ISRAELI PARSING RULES:
- Detect Hebrew merchant names (e.g. שופרסל אונליין, וולט / Wolt Israel, תן ביס / 10bis, סופר-פארם, רמי לוי באינטרנט, בזק, חברת החשמל, סלקום, פרטנר, פנגו / Pango, סלו / Cello).
- Default currency to "ILS" / ₪ if Hebrew content or Israeli Shekels are detected.
- Accurately parse Hebrew monetary keywords ("סה״כ לתשלום", "חשבונית מס / קבלה", "מע״מ", "דמי משלוח", "טיפ").
- Extract all financial details, merchant information, categorized line items, tax, and payment information into the exact JSON schema.
Dates must be YYYY-MM-DD. Numerical amounts only.`;

      const response = await generateContentWithFallback(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchantName: { type: Type.STRING, description: "Name of online merchant or provider (e.g. Amazon, Uber, Apple, Netflix, Steam, Deliveroo)" },
              orderNumber: { type: Type.STRING, description: "Order ID, invoice number or booking reference" },
              date: { type: Type.STRING, description: "Transaction date in YYYY-MM-DD format" },
              currency: { type: Type.STRING, description: "ISO 3-letter currency code, e.g. USD, EUR, GBP" },
              totalAmount: { type: Type.NUMBER, description: "Total charged amount" },
              subtotalAmount: { type: Type.NUMBER, description: "Subtotal before tax/fees" },
              taxAmount: { type: Type.NUMBER, description: "Tax, VAT or service fee" },
              tipAmount: { type: Type.NUMBER, description: "Tip or delivery fee if separated" },
              paymentMethod: { type: Type.STRING, description: "Card ending, PayPal, Apple Pay, etc." },
              primaryCategory: { type: Type.STRING, description: "Firefly III / Accounting standard category" },
              notes: { type: Type.STRING, description: "Summary or order notes" },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Item title or description" },
                    quantity: { type: Type.NUMBER, description: "Quantity" },
                    unitPrice: { type: Type.NUMBER, description: "Unit price" },
                    totalPrice: { type: Type.NUMBER, description: "Total line price" },
                    category: { type: Type.STRING, description: "Item category" },
                    skuOrCode: { type: Type.STRING, description: "ASIN, SKU or product code" }
                  },
                  required: ["name", "quantity", "totalPrice"]
                }
              }
            },
            required: ["merchantName", "date", "currency", "totalAmount", "primaryCategory", "items"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("No data received from Gemini online parser.");
      }

      const parsedData = JSON.parse(responseText);
      res.json({ success: true, data: parsedData });
    } catch (error: any) {
      console.error("Error in /api/parse-online-receipt:", error);
      res.status(500).json({
        error: error.message || "Failed to parse online receipt.",
      });
    }
  });

  // 3. AI Automatic Categorization & Price Insight Helper
  app.post("/api/categorize-receipt", async (req, res) => {
    try {
      const { merchantName, items = [], totalAmount } = req.body;
      const ai = getGeminiClient();

      const prompt = `Categorize this transaction and its line items for personal accounting (like Firefly III).
Merchant: ${merchantName}
Total: ${totalAmount}
Items: ${JSON.stringify(items)}

Return the best overall category and suggested Firefly III tags, along with individual item categories.`;

      const response = await generateContentWithFallback(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              fireflyTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              itemCategories: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemName: { type: Type.STRING },
                    category: { type: Type.STRING }
                  },
                  required: ["itemName", "category"]
                }
              },
              budgetSuggestion: { type: Type.STRING }
            },
            required: ["category", "fireflyTags", "itemCategories"]
          }
        }
      });

      res.json({ success: true, data: JSON.parse(response.text || "{}") });
    } catch (error: any) {
      console.error("Error in /api/categorize-receipt:", error);
      res.status(500).json({ error: error.message || "Failed to categorize." });
    }
  });

  // 4. Encrypted Sync Vault Endpoints (Zero-Knowledge: server never sees keys or plaintext)
  app.post("/api/sync/push", (req, res) => {
    try {
      const { vaultId, encryptedData, iv, salt, deviceId } = req.body;
      if (!vaultId || !encryptedData || !iv || !salt) {
        return res.status(400).json({ error: "Missing required sync payload parameters." });
      }

      const existing = syncVaults.get(vaultId);
      const record: EncryptedVaultRecord = {
        vaultId,
        encryptedData,
        iv,
        salt,
        updatedAt: Date.now(),
        deviceCount: existing ? existing.deviceCount + 1 : 1,
      };

      syncVaults.set(vaultId, record);

      res.json({
        success: true,
        vaultId,
        updatedAt: record.updatedAt,
        message: "Encrypted payload stored securely in sync vault.",
      });
    } catch (error: any) {
      console.error("Error in /api/sync/push:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/sync/pull/:vaultId", (req, res) => {
    try {
      const { vaultId } = req.params;
      const record = syncVaults.get(vaultId);

      if (!record) {
        return res.status(404).json({ error: "Vault not found. Please verify your Sync Vault ID." });
      }

      res.json({
        success: true,
        vaultId: record.vaultId,
        encryptedData: record.encryptedData,
        iv: record.iv,
        salt: record.salt,
        updatedAt: record.updatedAt,
      });
    } catch (error: any) {
      console.error("Error in /api/sync/pull:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Test Firefly III connection endpoint
  app.post("/api/firefly/test-connection", async (req, res) => {
    try {
      const { instanceUrl, personalAccessToken } = req.body;
      if (!instanceUrl || !personalAccessToken) {
        return res.status(400).json({ error: "Instance URL and Personal Access Token are required." });
      }

      const cleanUrl = instanceUrl.replace(/\/+$/, "");
      const targetEndpoint = `${cleanUrl}/api/v1/about/user`;

      const response = await fetch(targetEndpoint, {
        headers: {
          "Authorization": `Bearer ${personalAccessToken}`,
          "Accept": "application/vnd.api+json",
        },
      });

      if (!response.ok) {
        const text = await response.text();
        return res.status(response.status).json({
          success: false,
          error: `Firefly III responded with HTTP ${response.status}: ${text.slice(0, 200)}`,
        });
      }

      const data = await response.json();
      res.json({ success: true, user: data });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to reach Firefly III instance.",
      });
    }
  });

  // Vite middleware for development vs static serve for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ReceiptVault AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
