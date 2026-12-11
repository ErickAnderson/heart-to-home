import {preview} from 'vite';
import {spawn} from 'node:child_process';
const run=(args,env=process.env)=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{stdio:'inherit',env});child.on('exit',code=>resolve(code??1));child.on('error',reject);});
const code=await run(['node_modules/vite/bin/vite.js','build','--mode','backend']);if(code)process.exit(code);
const cache=await run(['scripts-cache.mjs']);if(cache)process.exit(cache);
const server=await preview({preview:{port:5177,strictPort:true,host:'127.0.0.1'}});
try{process.exitCode=await run(['node_modules/@playwright/test/cli.js','test','--config','playwright.pwa.config.js',...process.argv.slice(2)],{...process.env,E2E_URL:'http://127.0.0.1:5177'});}finally{await new Promise(resolve=>server.httpServer.close(resolve));}
