import { useEffect, useState } from 'react';
import manifest from './imageManifest.json';
import type { Mnemonic } from './model';
import { getImage, imageKey } from './imageStore';

const available = new Set(manifest as string[]);
export const hasBundledImage = (mnemonic: Mnemonic) => available.has(mnemonic.image);

export default function MnemonicImage({ mnemonic, pairId, generated }: { mnemonic: Mnemonic; pairId: number; generated: boolean }) {
  const key = imageKey(pairId, mnemonic.slot);
  const [loaded, setLoaded] = useState<{ key: string; data: string } | null>(null);
  const [failedPath, setFailedPath] = useState<string | null>(null);
  useEffect(() => {
    if (!generated) return;
    let cancelled = false;
    void getImage(key).then(data => { if (!cancelled && data) setLoaded({ key, data }); }).catch(() => {});
    return () => { cancelled = true; };
  }, [key, generated]);
  const src = generated && loaded?.key === key ? loaded.data :
    hasBundledImage(mnemonic) ? import.meta.env.BASE_URL + mnemonic.image : '';
  if (!src || failedPath === src) return <div className="placeholder" aria-hidden="true">{mnemonic.kind === 'custom' ? '＋' : mnemonic.slot}</div>;
  return <img className="mnemonic-image" src={src} alt={mnemonic.text} loading="lazy" onError={() => setFailedPath(src)} />;
}

