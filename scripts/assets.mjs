import QRCode from 'qrcode';
import fs from 'node:fs/promises';
const source=await fs.readFile(new URL('../src/config/event.ts',import.meta.url),'utf8');
const url=source.match(/registration:\s*'([^']+)'/)?.[1];if(!url)throw Error('Registration URL missing');
await QRCode.toFile(new URL('../public/assets/register-qr.png',import.meta.url).pathname,url,{width:272,margin:4,color:{dark:'#062553',light:'#ffffff'}});
