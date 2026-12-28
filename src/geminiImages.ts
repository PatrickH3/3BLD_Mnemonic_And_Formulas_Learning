export const imageModels = ['gemini-nano-banana-3', 'gemini-3.1-flash-image'] as const;
export type ImageModel = typeof imageModels[number];

export function imagePrompt(word: string): string {
  return `Create a square 1:1 illustration for one Ukrainian memory-training flashcard. Subject (Ukrainian): "${word}".
Depict the recognizable meaning of the subject as a single centered object or character. Clean stylized modern vector icon illustration, flat-to-soft 2D icon art, crisp dark outlines, soft subtle shading, vibrant balanced colors, cohesive educational icon style. Uniform solid very light off-white background #F8F9FA, generous empty padding around the subject, high readability at small mobile size. No gradients in the background, no noise, no complex scene, no border. NO TEXT, no letters, numbers, labels, logos, signatures or watermarks.`;
}

export function extractImage(response: unknown): string {
  if (!response || typeof response !== 'object') throw new Error('Порожня відповідь Gemini.');
  const body = response as { steps?: Array<{ type?: string; content?: Array<{ type?: string; data?: string; mime_type?: string }> }>; output_image?: { data?: string; mime_type?: string } };
  const blocks = (body.steps ?? []).filter(s => s.type === 'model_output').flatMap(s => s.content ?? []);
  const image = blocks.find(b => b.type === 'image' && b.data) ?? body.output_image;
  if (!image?.data || !/^[A-Za-z0-9+/]+={0,2}$/.test(image.data) || image.data.length > 20_000_000) {
    throw new Error('Gemini не повернув зображення. Спробуйте іншу мнемоніку або модель.');
  }
  const mime = image.mime_type ?? 'image/png';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) throw new Error('Непідтримуваний формат зображення.');
  return `data:${mime};base64,${image.data}`;
}

export async function generateImage(key: string, model: ImageModel, word: string): Promise<string> {
  if (!key.trim()) throw new Error('Введіть ключ Gemini у налаштуваннях.');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 300_000);
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key.trim(), 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({ model, input: imagePrompt(word), store: false, response_format: { type: 'image', aspect_ratio: '1:1' } }),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error('Gemini відхилив ключ або доступ до моделі.');
      if (response.status === 429) throw new Error('Досягнуто ліміту Gemini. Перевірте квоту та оплату.');
      throw new Error(`Gemini повернув помилку ${response.status}. Перевірте доступність моделі й оплату.`);
    }
    return await resizeImage(extractImage(await response.json()));
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Не вдалося з’єднатися з Gemini. Перевірте інтернет.');
    if (error instanceof Error && error.name === 'AbortError') throw new Error('Час очікування Gemini вичерпано.');
    throw error;
  } finally { window.clearTimeout(timer); }
}

export function resizeImage(data: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Не вдалося прочитати зображення.'));
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Не вдалося підготувати зображення.')); return; }
      ctx.fillStyle = '#F8F9FA'; ctx.fillRect(0, 0, 512, 512);
      const scale = Math.min(512 / img.width, 512 / img.height);
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, (512 - w) / 2, (512 - h) / 2, w, h);
      resolve(canvas.toDataURL('image/webp', .86));
    };
    img.src = data;
  });
}

