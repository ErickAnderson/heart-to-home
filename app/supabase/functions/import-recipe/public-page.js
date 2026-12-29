import {lookup} from 'node:dns/promises';
import {Client} from 'undici';
import ipaddr from 'ipaddr.js';
import robotsParser from 'robots-parser';

const agent='HeartToHome-RecipeImport/1.0';
const redirectCodes=[301,302,303,307,308];
const denied=()=>{throw Error('Unavailable');};

export function publicURL(input){
 const url=new URL(input);
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.port||
    !url.hostname.includes('.')||url.hostname.endsWith('.')||url.hostname.includes(':')||
    /(?:^|\.)(?:localhost|local|internal|home|lan|arpa|onion|invalid|test)$/i.test(url.hostname))denied();
 if(ipaddr.isValid(url.hostname)&&!publicAddress(url.hostname))denied();
 url.hash='';
 return url;
}

export function publicAddress(address){
 const ip=ipaddr.parse(address);
 return ip.range()==='unicast'&&(ip.kind()==='ipv4'||ip.match(ipaddr.parse('2000::'),3));
}

// Resolve each hop once, connect only to the checked IP, and retain the original
// Host header and TLS server name. Never forward credentials or cookies.
async function request(url,limit,signal){
 const records=await lookup(url.hostname,{all:true});
 if(!records.length||records.some(r=>!publicAddress(r.address)))denied();
 const ip=records.find(r=>r.family===4)||records[0];
 const literal=ip.family===6?'['+ip.address+']':ip.address;
 const client=new Client(url.protocol+'//'+literal,{connect:{servername:url.hostname},maxResponseSize:limit});
 try{
  const {statusCode:status,headers,body}=await client.request({method:'GET',path:url.pathname+url.search,
   signal,headers:{host:url.host,'user-agent':agent,'accept-encoding':'identity',accept:'text/html, application/xhtml+xml, text/plain'}});
  if(status!==200)return {status,location:headers.location};
  if(headers['content-encoding']&&headers['content-encoding']!=='identity')denied();
  const type=headers['content-type']||'';
  const encoding=type.match(/charset=["']?([\w-]+)/i)?.[1]||'utf-8';
  return {status,type,text:new TextDecoder(encoding).decode(await body.arrayBuffer())};
 }finally{await client.destroy();}
}

async function rules(origin,get,signal){
 const original=new URL('/robots.txt',origin);
 let url=original;
 for(let i=0;i<=5;i++){
  const response=await get(url,524288,signal);
  if([404,410].includes(response.status))return robotsParser(original.href,'');
  if(redirectCodes.includes(response.status)&&response.location){
   url=publicURL(new URL(response.location,url));
   continue;
  }
  if(response.status!==200||/<(?:html|form|body)\b/i.test(response.text))denied();
  return robotsParser(original.href,response.text);
 }
 denied();
}

export async function publicPage(input,get=request){
 let url=publicURL(input);
 const policies=new Map(),signal=AbortSignal.timeout(20000);
 for(let i=0;i<=5;i++){
  if(!policies.has(url.origin))policies.set(url.origin,await rules(url.origin,get,signal));
  if(!policies.get(url.origin).isAllowed(url.href,agent))denied();
  const response=await get(url,4000000,signal);
  if(redirectCodes.includes(response.status)&&response.location){
   url=publicURL(new URL(response.location,url));
   continue;
  }
  if(response.status!==200||!/^((?:text\/html)|application\/xhtml\+xml)\b/i.test(response.type))denied();
  return response.text;
 }
 denied();
}
