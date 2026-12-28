import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { imagePrompt, resizeImage } from './geminiImages';

export const cloudflareModel = '@cf/black-forest-labs/flux-1-schnell';

export function cloudflareImageData(value: unknown): string {
  if (typeof value === 'string') {
    try { return cloudflareImageData(JSON.parse(value)); } catch {
      if (/^[A-Za-z0-9+/]+={0,2}$/.test(value) && value.length <= 20_000_000)
        return 'data:image/jpeg;base64,' + value;
      throw new Error('Cloudflare повернув невідомий формат картинки.');
    }
  }
  if (!value || typeof value !== 'object') throw new Error('Cloudflare не повернув картинку.');
  const body = value as { success?: boolean; result?: { image?: string }; image?: string };
  if (body.success === false) throw new Error('Cloudflare не зміг створити картинку.');
  const image = body.result?.image ?? body.image;
  if (!image || !/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > 20_000_000)
    throw new Error('Cloudflare не повернув картинку.');
  return 'data:image/jpeg;base64,' + image;
}

function imageFromBytes(bytes: Uint8Array, mime: string): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return 'data:' + mime + ';base64,' + btoa(binary);
}

export function translatedText(value: unknown): string {
  if (!value || typeof value !== 'object') throw new Error('Cloudflare не повернув переклад.');
  const body = value as { success?: boolean; result?: { translated_text?: string }; translated_text?: string };
  const text = body.result?.translated_text ?? body.translated_text;
  if (body.success === false || typeof text !== 'string' || !text.trim() || text.length > 500)
    throw new Error('Cloudflare не повернув переклад. Вкажіть англійський опис у промпті.');
  return text.trim();
}

export async function translateMnemonic(account: string, token: string, word: string): Promise<string> {
  if (!/[А-Яа-яІіЇїЄєҐґ]/.test(word)) return word;
  const url = 'https://api.cloudflare.com/client/v4/accounts/' + account.trim() + '/ai/run/@cf/meta/m2m100-1.2b';
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token.trim() };
  const data = { text: word, source_lang: 'uk', target_lang: 'en' };
  try {
    if (Capacitor.isNativePlatform()) {
      const response = await CapacitorHttp.request({
        url, method: 'POST', headers, data, responseType: 'json',
        connectTimeout: 30000, readTimeout: 120000,
      });
      if (response.status < 200 || response.status >= 300) throw cloudflareError(response.status);
      return translatedText(response.data);
    }
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(data) });
    if (!response.ok) throw cloudflareError(response.status);
    return translatedText(await response.json());
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Не вдалося з’єднатися з Cloudflare для перекладу.');
    throw error;
  }
}

export function replaceMnemonicWithTranslation(prompt: string, word: string, translation: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return word ? prompt.replace(new RegExp(escaped, 'giu'), () => translation) : prompt;
}

export async function generateCloudflareImage(account: string, token: string, word: string, prompt = imagePrompt(word)): Promise<string> {
  if (!/^[a-f0-9]{32}$/i.test(account.trim()) || !token.trim())
    throw new Error('Введіть Cloudflare Account ID і API token у налаштуваннях.');
  const url = 'https://api.cloudflare.com/client/v4/accounts/' + account.trim() + '/ai/run/' + cloudflareModel;
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token.trim() };
  if (!prompt.trim() || prompt.length > 2048) throw new Error('Промпт має містити від 1 до 2048 символів.');
  const translated = prompt.toLocaleLowerCase('uk').includes(word.trim().toLocaleLowerCase('uk'))
    ? await translateMnemonic(account, token, word.trim()) : word;
  const englishPrompt = replaceMnemonicWithTranslation(prompt, word.trim(), translated);
  if (englishPrompt.length > 2048) throw new Error('Промпт після перекладу перевищує 2048 символів.');
  const data = { prompt: englishPrompt, steps: 4 };
  let image: string;
  try {
    if (Capacitor.isNativePlatform()) {
      const response = await CapacitorHttp.request({
        url, method: 'POST', headers, data, responseType: 'arraybuffer',
        connectTimeout: 30000, readTimeout: 300000,
      });
      if (response.status < 200 || response.status >= 300) throw cloudflareError(response.status);
      image = cloudflareImageData(response.data);
    } else {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 300000);
      try {
        const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(data), signal: controller.signal });
        if (!response.ok) throw cloudflareError(response.status);
        const mime = response.headers.get('content-type')?.split(';')[0] ?? '';
        if (mime.startsWith('image/')) {
          const bytes = new Uint8Array(await response.arrayBuffer());
          image = imageFromBytes(bytes, mime);
        } else image = cloudflareImageData(await response.json());
      } finally { window.clearTimeout(timer); }
    }
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Не вдалося з’єднатися з Cloudflare.');
    if (error instanceof Error && error.name === 'AbortError') throw new Error('Час очікування Cloudflare вичерпано.');
    throw error;
  }
  return resizeImage(image);
}

function cloudflareError(status: number): Error {
  if (status === 401 || status === 403) return new Error('Cloudflare не дозволив запит. Перевірте Account ID і токен.');
  if (status === 429) return new Error('Досягнуто ліміту Cloudflare Workers AI.');
  return new Error('Cloudflare повернув помилку ' + status + '.');
}
