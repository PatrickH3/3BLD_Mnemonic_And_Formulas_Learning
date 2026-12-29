import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { newId, validateStoryWords } from './solveLog';
import type { PairRow, Scope, Story } from './solveLog';

const model = 'gemini-3.6-flash';

export function storyRequest(_scope: Scope, rows: PairRow[]): string {
  const words = rows.map(row => row.selected);
  return [
    'Ти допомагаєш створювати мнемонічні історії для blindfold cubing.',
    'Напиши 2–3 короткі, яскраві й легко уявні історії українською мовою.',
    'Для кожної історії використай усі наведені нижче мнемонічні слова у вказаній послідовності.',
    'Кожне слово встав дослівно, у початковій формі. Не замінюй його літерою, парою літер, синонімом чи іншим словом.',
    'З’єднай образи однією конкретною дією. Зроби подію незвичною, виразною та легкою для запам’ятовування.',
    'Не додавай пояснень, заголовків чи нумерації до тексту історії.',
    'Поверни JSON із масивом stories. Кожен елемент має text та words. У words скопіюй список слів без змін.',
    'Мнемонічні слова в потрібному порядку: ' + JSON.stringify(words),
  ].join('\n');
}

type GeminiResponse = { status: number; ok: boolean; json: () => Promise<unknown> };

export async function retryUnavailable(send: () => Promise<GeminiResponse>): Promise<GeminiResponse> {
  const delays = [1000, 3000];
  for (let attempt = 0; ; attempt++) {
    const response = await send();
    if (response.status !== 503 || attempt >= delays.length) return response;
    await new Promise<void>(resolve => window.setTimeout(resolve, delays[attempt]));
  }
}

async function structuredGemini(key: string, input: string, schema: object): Promise<unknown> {
  if (!key.trim()) throw new Error('Введіть ключ Gemini API у налаштуваннях.');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 180000);
  try {
    const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
    const headers = { 'Content-Type': 'application/json', 'x-goog-api-key': key.trim(), 'Api-Revision': '2026-05-20' };
    const data = { model, input, store: false, response_format: { type: 'text', mime_type: 'application/json', schema } };
    const send = async (): Promise<GeminiResponse> => {
    if (Capacitor.isNativePlatform()) {
      const native = await CapacitorHttp.request({
        url, method: 'POST', headers, data, responseType: 'json', connectTimeout: 30000, readTimeout: 180000,
      });
      return { status: native.status, ok: native.status >= 200 && native.status < 300,
        json: async () => typeof native.data === 'string' ? JSON.parse(native.data) : native.data };
    } else {
      return await fetch(url, { method: 'POST', headers, body: JSON.stringify(data), signal: controller.signal });
    }
    };
    const response = await retryUnavailable(send);
    if (response.status === 503) throw new Error('Gemini тимчасово недоступний (503). Після трьох спроб сервіс не відповів. Спробуйте пізніше.');
    if (response.status === 429) throw new Error('Квоту Gemini вичерпано. Спробуйте пізніше.');
    if (response.status === 401 || response.status === 403) throw new Error('Gemini не дозволив запит. Перевірте доступ до API.');
    if (!response.ok) throw new Error('Gemini повернув помилку ' + response.status + '.');
    const body = await response.json() as {
      output_text?: string; steps?: Array<{ type: string; content?: Array<{ type: string; text?: string }> }>;
    };
    const text = body.output_text ?? (body.steps ?? []).filter(s => s.type === 'model_output')
      .flatMap(s => s.content ?? []).filter(c => c.type === 'text').map(c => c.text ?? '').join('');
    try { return JSON.parse(text); } catch { throw new Error('Gemini повернув некоректний JSON. Спробуйте ще раз.'); }
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Не вдалося з’єднатися з API Gemini. Спробуйте ще раз.');
    if (error instanceof Error && error.name === 'AbortError') throw new Error('Час очікування Gemini вичерпано.');
    throw error;
  } finally { window.clearTimeout(timer); }
}

const storySchema = {
  type: 'object', properties: { stories: { type: 'array', items: {
    type: 'object', properties: { text: { type: 'string' }, words: { type: 'array', items: { type: 'string' } } },
    required: ['text', 'words'],
  } } }, required: ['stories'],
};

export async function generateStories(key: string, scope: Scope, rows: PairRow[]): Promise<Story[]> {
  if (!rows.length || rows.some(r => !r.selected.trim())) throw new Error('Спочатку оберіть слово для кожної пари.');
  const raw = await structuredGemini(key, storyRequest(scope, rows), storySchema) as { stories?: unknown };
  if (!raw || !Array.isArray(raw.stories)) throw new Error('Gemini не повернув історій.');
  const stories: Story[] = [];
  for (const item of raw.stories.slice(0, 3)) {
    if (!item || typeof item.text !== 'string' || item.text.length > 12000 || !Array.isArray(item.words) ||
      !item.words.every((w: unknown) => typeof w === 'string') || !validateStoryWords(item.text, item.words, rows)) continue;
    stories.push({ id: newId(), scope, text: item.text.trim(), words: item.words });
  }
  if (stories.length < 2) throw new Error('Gemini не зберіг порядок усіх пар у двох історіях. Спробуйте ще раз.');
  return stories;
}

export async function storyImagePrompt(key: string, story: Story): Promise<string> {
  const raw = await structuredGemini(key,
    'Перетвори українську історію на короткий конкретний англійський промпт для одного зображення. ' +
    'Покажи предмети та персонажів у порядку зліва направо або в спільній дії. ' +
    'Збережи всі ключові образи. Стиль: clean stylized 2D vector illustration, crisp dark outlines, soft shading, ' +
    'vibrant balanced colors, solid off-white #F8F9FA background, square composition, no text, letters or logos. ' +
    'Поверни лише JSON з полем prompt. Історія: ' + JSON.stringify(story.text),
    { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] }) as { prompt?: unknown };
  if (typeof raw?.prompt !== 'string' || !raw.prompt.trim() || raw.prompt.length > 2048)
    throw new Error('Gemini не повернув придатний промпт.');
  return raw.prompt.trim();
}
