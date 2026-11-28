import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '15mb' }));

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/extract-invoice', async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to run live AI extraction.',
      });
    }

    const { fileName, mimeType, base64Data, textContent } = req.body as {
      fileName?: string;
      mimeType?: string;
      base64Data?: string;
      textContent?: string;
    };

    if (!base64Data && !textContent) {
      return res.status(400).json({ error: 'Provide either an uploaded document or invoice text content.' });
    }

    const instruction = `You are a high-precision financial document extraction engine for BackOffice AI.
Extract structured invoice data from the provided document.
- Return clean formatted values.
- For dates, return format like "Nov 28, 2026".
- If a PO number is not explicitly present, return null or empty string "".
- Calculate subtotal, gst (tax), and totalAmount accurately as numbers.
- Provide an ocrConfidence score between 60 and 99 representing extraction certainty.
- Extract lineItems if present (at least 1 summary item).`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (base64Data && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    parts.push({
      text: textContent
        ? `Extract invoice fields from the following document (${fileName || 'uploaded_invoice'}):\n\n${textContent}`
        : `Extract all structured invoice fields and line items from the attached document (${fileName || 'invoice'}).`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction: instruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            invoiceNumber: { type: Type.STRING, description: 'Invoice identifier e.g. INV-2026-0842' },
            vendor: { type: Type.STRING, description: 'Vendor or supplier legal name' },
            invoiceDate: { type: Type.STRING, description: 'Invoice issue date e.g. Nov 28, 2026' },
            dueDate: { type: Type.STRING, description: 'Payment due date e.g. Dec 28, 2026' },
            poNumber: { type: Type.STRING, description: 'Referenced Purchase Order number or empty string if missing' },
            subtotal: { type: Type.NUMBER, description: 'Pre-tax subtotal in USD' },
            gst: { type: Type.NUMBER, description: 'Tax / GST / VAT amount in USD' },
            totalAmount: { type: Type.NUMBER, description: 'Total invoice amount due in USD' },
            ocrConfidence: { type: Type.NUMBER, description: 'Extraction confidence percentage 0-100' },
            lineItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  description: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unitPrice: { type: Type.NUMBER },
                  total: { type: Type.NUMBER },
                },
                required: ['description', 'quantity', 'unitPrice', 'total'],
              },
            },
          },
          required: ['invoiceNumber', 'vendor', 'invoiceDate', 'subtotal', 'gst', 'totalAmount', 'ocrConfidence', 'lineItems'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const extracted = JSON.parse(rawText);
    return res.json({ extracted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to extract invoice data via Gemini API.';
    console.error('Invoice extraction error:', err);
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BackOffice AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
