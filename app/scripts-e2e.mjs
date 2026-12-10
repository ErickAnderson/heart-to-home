import {createServer} from 'vite';
import {spawn} from 'node:child_process';
const backend=process.env.E2E_BACKEND==='1',hosted=process.env.E2E_HOSTED==='1';
const port=hosted?5176:backend?5175:5174;
const server=await createServer({mode:hosted?'hosted':backend?'backend':'test',server:{port,strictPort:true,host:'127.0.0.1'}});
let child;
try{
 await server.listen();
 child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test',...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,E2E_URL:'http://127.0.0.1:'+port}});
 const code=await new Promise((resolve,reject)=>{child.on('exit',code=>resolve(code??1));child.on('error',reject);});
 process.exitCode=code;
}finally{await server.close();}
