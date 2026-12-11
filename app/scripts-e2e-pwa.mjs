import {preview} from 'vite';
import {spawn} from 'node:child_process';
const run=(args,env=process.env)=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{stdio:'inherit',env});child.on('exit',code=>resolve(code??1));child.on('error',reject);});
const code=await run(['node_modules/vite/bin/vite.js','build','--mode','backend']);if(code)process.exit(code);
const cache=await run(['scripts-cache.mjs']);if(cache)process.exit(cache);
let legacy=false;
const upgradeFixture={name:'offline-upgrade-fixture',configurePreviewServer(server){server.middlewares.use((req,res,next)=>{
 if(req.url==='/__test/legacy'){legacy=true;res.end('ready');return;}
 if(req.url==='/__test/upgrade'){legacy=false;res.end('ready');return;}
 if(req.url==='/sw.js'&&legacy){res.setHeader('Content-Type','application/javascript');res.setHeader('Cache-Control','no-store');res.end("self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));self.addEventListener('activate',e=>e.waitUntil((async()=>{await caches.open('heart-home-shell-legacy');await self.clients.claim();})()));");return;}next();
 });}};
const server=await preview({plugins:[upgradeFixture],preview:{port:5177,strictPort:true,host:'127.0.0.1'}});
try{process.exitCode=await run(['node_modules/@playwright/test/cli.js','test','--config','playwright.pwa.config.js',...process.argv.slice(2)],{...process.env,E2E_URL:'http://127.0.0.1:5177'});}finally{await new Promise(resolve=>server.httpServer.close(resolve));}
