import { useState } from 'react';
import manifest from './imageManifest.json';
import type { Mnemonic } from './model';

const available = new Set(manifest as string[]);

export default function MnemonicImage({ mnemonic }: { mnemonic: Mnemonic }) {
  const [failedPath, setFailedPath] = useState<string | null>(null);
  if (!available.has(mnemonic.image) || failedPath === mnemonic.image) {
    return <div className="placeholder" aria-hidden="true">{mnemonic.kind === 'custom' ? '＋' : mnemonic.slot}</div>;
  }
  return <img className="mnemonic-image" src={import.meta.env.BASE_URL + mnemonic.image}
    alt={mnemonic.text} loading="lazy" onError={() => setFailedPath(mnemonic.image)} />;
}

