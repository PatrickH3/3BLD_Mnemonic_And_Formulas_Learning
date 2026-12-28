import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const { pairs } = JSON.parse(readFileSync(resolve(root, 'pairs-y2awmo.json'), 'utf8'));
const images = pairs.flatMap(pair => pair.mnemonics.map(m => m.image))
  .filter(path => /^images\/[A-Z]{3}\/[A-Z]{3}_[A-Z]{3}_[1-4]\.webp$/.test(path))
  .filter(path => existsSync(resolve(root, 'public', path)));
writeFileSync(resolve(root, 'src/imageManifest.json'), JSON.stringify(images, null, 2) + '\n');
console.log(`Indexed ${images.length} mnemonic images.`);

