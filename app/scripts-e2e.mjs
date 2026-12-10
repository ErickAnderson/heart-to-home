import {createServer} from 'vite';
import {spawn} from 'node:child_process';
const backend=process.env.E2E_BACKEND==='1';
const server=await createServer({mode:backend?'backend':'test',server:{port:backend?5175:5174,strictPort:true,host:'127.0.0.1'}});
let child;
try{
 await server.listen();
 child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test',...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,E2E_URL:backend?'http://127.0.0.1:5175':'http://127.0.0.1:5174'}});
 const code=await new Promise((resolve,reject)=>{child.on('exit',code=>resolve(code??1));child.on('error',reject);});
 process.exitCode=code;
}finally{await server.close();}
