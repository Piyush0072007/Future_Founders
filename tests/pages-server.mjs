/* Simulate GitHub Pages' repository mount, rejecting requests outside base. */
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,join,sep} from 'node:path';
import {base} from '../src/config/deployment.mjs';

export const prefix=base.replace(/\/+$/,'');
export const pagePath=(path='/')=>prefix+'/'+path.replace(/^\/+/,'');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff':'font/woff','.woff2':'font/woff2','.ics':'text/calendar','.xml':'application/xml','.webmanifest':'application/manifest+json','.txt':'text/plain'};

export async function startPagesServer(){
  const root=resolve('dist');
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://127.0.0.1');
      if(url.pathname===prefix&&prefix){
        res.writeHead(301,{Location:prefix+'/'+url.search}).end();return;
      }
      if(!url.pathname.startsWith(prefix+'/')){
        res.writeHead(404).end('Outside deployed site base');return;
      }
      const relative=decodeURIComponent(url.pathname.slice(prefix.length));
      let file=resolve(root,'.'+relative);
      if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
      if((await stat(file)).isDirectory()){
        if(!url.pathname.endsWith('/')){
          res.writeHead(301,{Location:url.pathname+'/'+url.search}).end();return;
        }
        file=join(file,'index.html');
      }
      const content=await readFile(file);
      res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'}).end(content);
    }catch{
      res.writeHead(404,{'content-type':'text/plain'}).end('Not found');
    }
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {server,origin:'http://127.0.0.1:'+server.address().port};
}

export const launchOptions=()=>({
  headless:true,
  executablePath:process.env.FF_CHROMIUM_PATH||undefined,
  args:process.env.FF_SOFTWARE_GL==='1'?['--no-sandbox','--disable-dev-shm-usage','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-zygote','--in-process-gpu']:[]
});
