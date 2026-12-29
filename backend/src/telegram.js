import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {answer} from './dialogue.js';

export function responder(api){
 const memory=new Map();
 return async update=>{
  const m=update.message;
  if(m?.chat?.type!=='private'||m.from?.is_bot||!Number.isSafeInteger(m.chat.id)||!m.text)return;
  const id=m.chat.id, now=Date.now(), prior=memory.get(id);
  if(prior&&now-prior.last<700)return;
  const reply=answer(m.text.slice(0,1200),prior&&now-prior.last<900000?prior:undefined);
  memory.delete(id);
  if(memory.size>=2000)memory.delete(memory.keys().next().value);
  memory.set(id,{last:now,topic:reply.topic,part:reply.part});
  const keys=reply.choices.map(text=>({text})),keyboard=[];
  while(keys.length)keyboard.push(keys.splice(0,2));
  if(reply.topic)keyboard.push([{text:'Меню'}]);
  await api('sendMessage',{chat_id:id,text:reply.text,reply_markup:{keyboard,resize_keyboard:true},link_preview_options:{is_disabled:true}});
 };
}

export async function run(token){
 if(!/^\d+:[\w-]{20,}$/.test(token))throw Error('missing token');
 const api=async(method,args={})=>{
  const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{
   method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(args),
   signal:AbortSignal.timeout(40000),redirect:'error'
  });
  const body=await r.json();
  if(!body.ok)throw Object.assign(Error('Telegram API'),{code:body.error_code,retry:body.parameters?.retry_after});
  return body.result;
 };
 const me=await api('getMe');
 if(me.username?.toLowerCase()!=='mw_redmadfox_bot')throw Error('wrong bot');
 if((await api('getWebhookInfo')).url)throw Error('webhook active');
 const reply=responder(api);
 console.info('Telegram bot ready');
 let offset,backoff=1;
 for(;;){
  try{
   const updates=await api('getUpdates',{offset,timeout:25,allowed_updates:['message']});
   for(const u of updates){
    try{if(u.message?.date>Date.now()/1000-300)await reply(u)}
    catch(e){if(e.code===429)await delay(1000*Math.min(120,e.retry||5));else console.warn('Reply unavailable')}
    offset=u.update_id+1;
   }
   backoff=1;
  }catch(e){
   if([401,404,409].includes(e.code))throw e;
   await delay(1000*Math.min(120,e.retry||backoff));backoff=Math.min(60,backoff*2);
  }
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const token=process.env.TELEGRAM_TOKEN_FILE?readFileSync(process.env.TELEGRAM_TOKEN_FILE,'utf8'):process.env.TELEGRAM_BOT_TOKEN;
  await run((token||'').trim());
 }catch(e){
  const reason=['wrong bot','webhook active','missing token'].includes(e.message)?e.message:(Number.isInteger(e.code)?e.code:'check credentials and network');
  console.error('Telegram bot stopped:',reason);process.exitCode=1;
 }
}
