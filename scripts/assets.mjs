
import QRCode from 'qrcode';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = await fs.readFile(
  new URL('../src/config/event.ts', import.meta.url),
  'utf8'
);

const url = source.match(/registration:\s*'([^']+)'/)?.[1];

if (!url) {
  throw new Error('Registration URL missing');
}

const outputPath = fileURLToPath(
  new URL('../public/assets/register-qr.png', import.meta.url)
);

await QRCode.toFile(outputPath, url, {
  width: 272,
  margin: 4,
  color: {
    dark: '#062553',
    light: '#ffffff'
  }
});

console.log('Registration QR generated successfully.');
