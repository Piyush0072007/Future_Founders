import QRCode from 'qrcode';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = await fs.readFile(
  new URL('../src/config/event.ts', import.meta.url),
  'utf8'
);

const url = source.match(/registration:\s*'([^']+)'/)?.[1];

if (!url) throw Error('Registration URL missing');

const outputDir = new URL('../public/assets/', import.meta.url);

await fs.mkdir(outputDir, { recursive: true });

await QRCode.toFile(
  fileURLToPath(new URL('register-qr.png', outputDir)),
  url,
  {
    width: 272,
    margin: 4,
    color: {
      dark: '#062553',
      light: '#ffffff'
    }
  }
);
