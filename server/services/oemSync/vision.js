import { env } from '../../config/env.js';
import { normalizeSize } from './fetchers.mjs';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';

/**
 * Extracts validated tyre size tokens from a fitment chart JPEG/PNG URL using
 * Groq Vision. Never throws — returns [] when no key is set or extraction fails.
 */
export async function extractSizesFromImage(imageUrl, groqApiKey, userAgent = 'Mozilla/5.0') {
  const key = String(groqApiKey || env.groqApiKey || '').trim();
  if (!key || !imageUrl || !/^https:\/\//i.test(imageUrl)) return [];

  try {
    const imgRes = await fetch(imageUrl, {
      headers: { 'User-Agent': userAgent, Accept: 'image/*' },
      signal: AbortSignal.timeout(20000),
    });
    if (!imgRes.ok) return [];
    const ct = (imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0];
    if (!ct.startsWith('image/')) return [];
    const b64 = Buffer.from(await imgRes.arrayBuffer()).toString('base64');

    const res = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: GROQ_VISION_MODEL,
        temperature: 0,
        max_tokens: 2048,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Extract every unique passenger/SUV tyre size listed in this chart. Return ONLY a JSON array of strings like ["165/65 R14","205/55 R16"]. No explanation, no markdown.',
              },
              {
                type: 'image_url',
                image_url: { url: `data:${ct};base64,${b64}` },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return [];
    const json = await res.json();
    const raw = String(json?.choices?.[0]?.message?.content || '');
    const sizes = new Set();
    for (const m of raw.matchAll(/\b(\d{3})\s*[\/\s]\s*(\d{2})\s*R\s*(\d{2})\b/gi)) {
      sizes.add(normalizeSize(`${m[1]}/${m[2]}R${m[3]}`));
    }
    return [...sizes];
  } catch {
    return [];
  }
}
