import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answer} from '../src/dialogue.js';
import {responder} from '../src/telegram.js';
test('Russian, English, series and gameplay',()=>{
 for(const [input,topic] of [['колофдюти','cod'],['Call of Duty','cod'],['Можерн варфаер','mw'],['Кто такой Гоуст?','ghost'],['А Прайс?','price'],['Black Ops','black'],['/support','help'],['Где магазин?','shop'],['Как готовить?','food'],['Warzone','warzone']])assert.equal(answer(input).topic,topic);
 assert.match(answer('Чем отличаются две MW2?').text,/2009.+2022/);
 assert.match(answer('MWIII').text,/2023/);
 assert.match(answer('Как купить?').text,/Оплатить/);
});
test('private conversations have distinct context, reset and keyboard',async()=>{
 const out=[], send=responder(async(method,msg)=>out.push([method,msg]));
 const msg=(id,text,type='private')=>send({message:{text,chat:{id,type}}});
 await msg(1,'Кто такой Гоуст?');await msg(2,'Как кушать?');await msg(3,'привет','group');
 assert.equal(out.length,2);assert.equal(out[0][0],'sendMessage');assert.ok(out[0][1].reply_markup.keyboard.length);
 await new Promise(r=>setTimeout(r,720));
 await msg(1,'подробнее');await msg(2,'Да');
 assert.match(out[2][1].text,/Соупом/);assert.match(out[3][1].text,/плит/);
 assert.equal(answer('/reset',answer('Гоуст')).topic,'');
});
