'use strict'
const $=s=>document.getElementById(s), app=$('app'), desktop=location.hostname==='127.0.0.1', key='SmartNotes2'
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(title,act,cls='')=>`<button class="${cls}" data-act="${act}">${esc(title)}</button>`
const day=(offset=0)=>new Date(Date.now()+offset*86400000).toLocaleDateString('ru')
const sample={id:1,title:'Двоичный поиск',subject:'Информатика',body:'Упорядоченность — условие, при котором элементы массива расположены по возрастанию или неубыванию.\n\nСередина — индекс элемента, с которым сравнивают искомое значение. При совпадении поиск завершён.\n\nГраницы — индексы начала и конца области поиска. Если цель меньше среднего элемента, оставляют левую половину, иначе правую.\n\nСложность — O(log n) сравнений, так как каждый шаг сокращает область поиска примерно вдвое.',date:'Пример',done:[],chat:[],parts:4,good:0,total:0}
let data,rev,ai,ocr,id,tab='list',fav=false,subject='',q='',busy=false,timer,card=0,turned=false,quiz=false,selected=-1
const current=()=>data.notes.find(n=>n.id===id)
const say=s=>{clearTimeout(timer);$('toast').textContent=s;timer=setTimeout(()=>$('toast').textContent='',4000)}
async function call(route,body){
 const r=await fetch('/'+route,body?{method:'POST',headers:{'X-Smart':'2'},body:body instanceof File?body:JSON.stringify(body)}:{})
 const j=await r.json()
 if(!r.ok)throw Error(j.error||'Операция недоступна')
 return j
}
async function start(){
 const state=desktop?await call('state'):{library:JSON.parse(localStorage.getItem(key)||'null')}
 data=state.library||{notes:[sample],dark:false}
 rev=state.rev;ai=state.ai;ocr=state.ocr
 id=data.notes[0]?.id
 $('mode').textContent=desktop?'Локально · SQLite':'На устройстве'
 render()
}
async function commit(next){
 if(desktop)rev=(await call('save',{library:next,rev})).rev
 else localStorage.setItem(key,JSON.stringify(next))
 data=next
}
async function patch(fields){
 await commit({...data,notes:data.notes.map(n=>n.id===id?{...n,...fields}:n)})
}
// Boundaries are character offsets. Slices are contiguous, including whitespace.
function split(text,count){
 const cuts=[0]
 for(let i=1;i<count;i++){
  const pos=Math.floor(i*text.length/count),span=Math.min(240,Math.floor(text.length/count/3))
  let end=pos
  for(const sep of ['\n\n','\n','. ',' ']){
   const j=text.lastIndexOf(sep,pos+span)
   if(j>pos-span){end=j+sep.length;break}
  }
  if(end>cuts.at(-1)&&end<text.length)cuts.push(end)
 }
 return cuts.map((x,i)=>text.slice(x,cuts[i+1])).filter(Boolean)
}
const chunks=n=>split(n.body,n.parts)
const title=s=>s.trim().split(/[\n.!?]/)[0].slice(0,74)||'Фрагмент'
function find(n,question){
 const words=[...new Set(question.toLowerCase().match(/[\p{L}\d]{3,}/gu)||[])].filter(w=>!['что','как','это','такое','такой','где','для','или','объясни'].includes(w))
 return n.body.split(/\n+|(?<=[.!?])\s+/).flatMap(x=>split(x,Math.ceil(x.length/1400)))
 .map((s,i)=>({s,i,score:words.filter(w=>s.toLowerCase().includes(w.slice(0,Math.max(4,w.length-2)))).length}))
 .filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,4)
 .map(x=>`[${x.i+1}] ${x.s}`).join('\n\n')
}
function cards(n){
 return n.body.split(/\n+|(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>s.length>3).map(s=>{
  const m=s.match(/^(.{1,65}?)\s*(?:—|–|:| - )\s*(.+)$/)
  if(m)return [m[1],m[2]]
  const term=s.match(/[\p{L}\d]{4,}/gu)?.sort((a,b)=>b.length-a.length)[0]||s.split(' ')[0]
  return [s.replaceAll(term,'_____'),term]
 })
}
function list(){
 const rows=data.notes.filter(n=>(!fav||n.star)&&(!subject||n.subject===subject)&&[n.body,n.title,n.subject].join(' ').toLowerCase().includes(q.toLowerCase()))
 $('list').innerHTML=rows.map(n=>`<article class="card"><div class="row"><div class="grow"><span class="tag">${esc(n.subject)}</span></div>${btn(n.star?'★':'☆','star:'+n.id,'star')}</div><h2>${esc(n.title)}</h2><p class="grow">${esc(n.body.slice(0,124))}${n.body.length>124?'…':''}</p><small>${esc(n.date)} · Изучено ${n.done.length} из ${chunks(n).length}</small><progress max="${chunks(n).length}" value="${n.done.length}"></progress><div class="row">${btn('Открыть','open:'+n.id)}${btn('Учить →','study:'+n.id,'go')}</div></article>`).join('')||'<p>Здесь пока пусто. Добавьте запись или измените фильтры.</p>'
}
function choose(){
 return `<select id="choose" aria-label="Конспект">${data.notes.map(n=>`<option value="${n.id}" ${n.id===id?'selected':''}>${esc(n.title)}</option>`).join('')}</select>`
}
function render(){
 const n=current(),notes=data.notes
 document.body.classList.toggle('dark',!!data.dark)
 $('nav').innerHTML=[['list','Конспекты'],['study','План'],['cards','Карточки'],['chat','Чат'],['stats','Итоги']].map(([a,b])=>btn(b,a,a===tab?'active':'')).join('')
 if(tab==='list'){
 app.innerHTML=`<section class="hero"><small>МОЯ БИБЛИОТЕКА</small><h1>Конспекты</h1><p>Записей: ${notes.length} · Предметов: ${new Set(notes.map(x=>x.subject)).size}</p><div class="row">${btn('＋ Создать','new')}${btn('Импорт','import')}</div></section>
 <input type="search" id="query" value="${esc(q)}" placeholder="Поиск по названию, предмету и тексту"><div class="row"><select id="subject" class="grow" aria-label="Предмет"><option value="">Все предметы</option>${[...new Set(notes.map(x=>x.subject))].map(s=>`<option ${s===subject?'selected':''}>${esc(s)}</option>`).join('')}</select>${btn('★ Избранное','fav',fav?'active':'')}</div><div id="list" class="grid"></div>`
 $('query').oninput=e=>{q=e.target.value;list()};$('subject').onchange=e=>{subject=e.target.value;list()};list()
 }else if(tab==='edit'){
 app.innerHTML=`<h1>${n?'Редактирование':'Новый конспект'}</h1><label>Название<input id="title" maxlength="140" value="${esc(n?.title||'')}"></label><label>Предмет<input id="folder" maxlength="70" value="${esc(n?.subject||'')}" placeholder="Без группы"></label><label>Материал<textarea id="body" maxlength="500000" placeholder="Вставьте текст или пары «Термин — определение»">${esc(n?.body||'')}</textarea></label><div class="row">${btn('Сохранить','save','go')}${btn('Отмена','list')}</div><small>При замене текста сбрасываются история чата и результаты этой записи.</small>`
 }else if(tab==='stats'){
 const total=notes.reduce((a,x)=>a+x.total,0),good=notes.reduce((a,x)=>a+x.good,0)
 app.innerHTML=`<section class="hero"><small>МОЙ ПРОГРЕСС</small><h1>${good} из ${total}</h1><p>Правильные ответы в тестах</p></section>${notes.map(x=>`<div class="card"><h3>${esc(x.title)}</h3>Изучено ${x.done.length} из ${chunks(x).length} · Тесты ${x.good}/${x.total}</div>`).join('')}<h2>Резервная копия</h2><p>JSON содержит тексты и переписку без шифрования. Храните его в надёжном месте.</p><div class="row">${btn('Экспорт JSON','export')}${btn('Восстановить','restore')}</div>`
 }else if(!n){
 app.innerHTML='<h2>Выберите или создайте конспект</h2>'+btn('К библиотеке','list')
 }else if(tab==='open'){
 app.innerHTML=`<small>${esc(n.subject)}</small><h1>${esc(n.title)}</h1><div class="row">${btn('Учить','study','go')}${btn('Изменить','edit')}${btn('Удалить','delete','bad')}</div><article class="card body">${esc(n.body)}</article>`
 }else if(tab==='study'){
 let pieces=chunks(n)
 app.innerHTML=`<h1>План занятий</h1>${choose()}<div class="row"><label class="grow">Частей<input id="count" type="number" min="1" max="50" value="${n.parts}"></label><label class="grow">До экзамена<input id="exam" type="date" value="${esc(n.exam||'')}"></label>${btn('Обновить','plan')}</div><p>Изучено ${n.done.length} из ${pieces.length}</p>${pieces.map((s,i)=>{
 let days=n.exam?Math.max(1,Math.ceil((new Date(n.exam+'T00:00')-Date.now())/86400000)):pieces.length
 const left=pieces.filter((_,j)=>!n.done.includes(j)).length
 const slot=Math.floor(pieces.slice(0,i).filter((_,j)=>!n.done.includes(j)).length*days/Math.max(1,left))
 return `<details><summary>${n.done.includes(i)?'✓':i+1+'.'} ${esc(title(s))} <br><small>${n.done.includes(i)?'Изучено':day(slot)}</small></summary><div class="body">${esc(s)}</div><div class="row">${btn(n.done.includes(i)?'Повторить':'Изучено','done:'+i,'go')}${btn('Обсудить','explain:'+i)}</div></details>`}).join('')}`
 }else if(tab==='cards'){
 const deck=cards(n);card%=deck.length||1
 if(!deck.length){app.innerHTML=choose()+'<p>Нужны предложения длиннее трёх символов.</p>';return}
 const [prompt,answer]=deck[card],options=[...new Set([answer,...deck.map(d=>d[1])])].slice(0,4)
 options.sort((a,b)=>a.localeCompare(b,'ru'))
 app.innerHTML=`<h1>Повторение</h1>${choose()}<div class="row">${btn('Карточки','flash',!quiz?'active':'')}${btn('Тест','quiz',quiz?'active':'')}</div><div class="hero"><small>${card+1} / ${deck.length}</small><h2>${esc(prompt)}</h2></div>${quiz?(options.length<2?'Добавьте ещё одно определение.':selected<0?options.map((o,i)=>`<div class="row">${btn(o,'pick:'+i)}</div>`).join(''):`<div class="card"><h3>${options[selected]===answer?'Верно!':'Правильный ответ'}</h3>${esc(answer)}</div>`):turned?`<div class="card">${esc(answer)}</div>`:btn('Показать ответ','flip')}<div class="row">${btn('Дальше →','next','go')}</div>`
 }else if(tab==='chat'){
 app.innerHTML=`<h1>Чат по записи</h1>${choose()}<div class="row"><small>${ai?'Поиск на устройстве или запрос в OpenRouter':'Локальный поиск цитат · без отправки данных'}</small></div>${n.chat.map(([a,b])=>`<div class="card chat body">${esc(a)}</div><div class="card body">${esc(b)}</div>`).join('')}<input id="ask" maxlength="1500" placeholder="Что найти в конспекте?"><div class="row">${btn('Найти цитаты','find','go')}${ai?btn('Спросить ИИ','ask'):''}${btn('Очистить','clear')}</div>`
 $('ask').onkeydown=e=>{if(e.key==='Enter')execute('find')}
 }
 if($('choose'))$('choose').onchange=e=>execute(tab+':'+e.target.value)
}
let fromPart=null
function reset(){card=0;turned=false;selected=-1;fromPart=null}
function valid(x){
 const str=s=>typeof s==='string'
 return x&&Array.isArray(x.notes)&&new Set(x.notes.map(n=>n.id)).size===x.notes.length&&x.notes.every(n=>
 Number.isSafeInteger(n.id)&&n.id>0&&[n.title,n.body,n.subject,n.date].every(str)&&n.body.trim()&&n.body.length<=500000&&Number.isInteger(n.parts)&&n.parts>=1&&n.parts<=50&&
 (!n.exam||/^\d{4}-\d{2}-\d{2}$/.test(n.exam))&&Array.isArray(n.chat)&&n.chat.every(a=>Array.isArray(a)&&a.length===2&&a.every(str))&&Array.isArray(n.done)&&n.done.every(Number.isInteger)&&[n.total,n.good].every(Number.isSafeInteger))
}
async function importFile(f,restore){
 if(f.size>12*1024*1024)throw Error('Максимум 12 МБ')
 if(restore){
  const copy=JSON.parse(await f.text())
  if(!valid(copy))throw Error('Неверная структура копии')
  if(confirm('Заменить библиотеку и историю данными из копии?')){
   await commit(copy);id=data.notes[0]?.id;subject=q='';fav=false;tab='list';render()
  }
  return
 }
 let text=''
 if(/\.txt$/i.test(f.name))text=await f.text()
 else if(/\.pdf$/i.test(f.name)){
  const pdf=await import('./pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs'
  const book=await pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise
  try{
   for(let i=1;i<=book.numPages;i++){
    const p=await book.getPage(i)
    text+=(await p.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')+'\n'
    if(text.length>500000)throw Error('Слишком длинная книга')
   }
  }finally{await book.destroy()}
 }else if(desktop&&/\.docx$/i.test(f.name))text=(await call('docx',f)).text
 else if(ocr&&/\.(jpe?g|png)$/i.test(f.name))text=(await call('ocr',f)).text
 else throw Error('Поддерживаются TXT, текстовые PDF'+(desktop?', DOCX и фото с Tesseract':''))
 if(!text.trim()||text.length>500000)throw Error('Нужен текст от 1 до 500 000 знаков. Скан без текстового слоя не подходит.')
 id=null;tab='edit';render();$('body').value=text.trim();$('title').value=f.name.replace(/\.[^.]+$/,'').slice(0,140)
}
async function execute(action){
 if(busy)return
 busy=true
 try{
 let [a,arg]=action.split(':'),n=current()
 if(a==='theme'){
  await commit({...data,dark:!data.dark});document.body.classList.toggle('dark',!!data.dark);return
 }
 if(tab==='edit'&&a!=='save'&&!confirm('Выйти без сохранения?'))return
 if(a==='save'){
  const body=$('body').value.trim(),name=$('title').value.trim(),folder=$('folder').value.trim()
  if(!body||!name)return say('Введите название и текст')
  if(n&&n.body!==body&&!confirm('Обновить текст и сбросить прогресс и чат этой записи?'))return
  const row={...(n?.body===body?n:{done:[],chat:[],total:0,good:0,star:n?.star||false,parts:Math.min(12,Math.max(1,body.split(/\n\s*\n/).length,Math.ceil(body.length/1400)))}),title:name,body,subject:folder||'Без группы',id:n?.id||Date.now(),date:day()}
  await commit({...data,notes:[row,...data.notes.filter(x=>x.id!==row.id)]})
  id=row.id;q=subject='';fav=false;tab='open';say('Сохранено')
 }else if(a==='star'){
  await commit({...data,notes:data.notes.map(x=>x.id===+arg?{...x,star:!x.star}:x)});list();return
 }else if(a==='fav')fav=!fav
 else if(a==='delete'){
  if(!confirm('Удалить запись, чат и прогресс?'))return
  await commit({...data,notes:data.notes.filter(x=>x.id!==id)});id=data.notes[0]?.id;subject='';tab='list'
 }else if(a==='import'||a==='restore'){
  const f=$('file');f.value='';f.accept=a==='restore'?'.json':desktop?'.txt,.pdf,.docx,.jpg,.jpeg,.png':'.txt,.pdf'
  f.onchange=async()=>{if(!f.files.length)return;busy=true;try{await importFile(f.files[0],a==='restore')}catch(e){say(e.message)}finally{busy=false}}
  f.click();return
 }else if(a==='export'){
  const link=document.createElement('a');link.download='SmartNotes-'+Date.now()+'.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),20000);return
 }else if(a==='plan'){
  const parts=+$('count').value,exam=$('exam').value
  if(!Number.isInteger(parts)||parts<1||parts>50)return say('От 1 до 50 частей')
  if(exam&&new Date(exam+'T23:59')<new Date())return say('Выберите будущую дату')
  if(parts!==n.parts&&n.done.length&&!confirm('Изменение плана сбросит отметки. Продолжить?'))return
  await patch({parts,exam,done:parts===n.parts?n.done:[]})
 }else if(a==='done')await patch({done:n.done.includes(+arg)?n.done.filter(i=>i!==+arg):[...n.done,+arg]})
 else if(a==='flash'||a==='quiz'){quiz=a==='quiz';reset()}
 else if(a==='next'){card++;selected=-1;turned=false}
 else if(a==='flip')turned=true
 else if(a==='pick'){
  const deck=cards(n),answer=deck[card][1],opts=[...new Set([answer,...deck.map(d=>d[1])])].slice(0,4).sort((a,b)=>a.localeCompare(b,'ru'))
  await patch({total:n.total+1,good:n.good+Number(opts[+arg]===answer)});selected=+arg
 }else if(a==='explain'){
  tab='chat';fromPart=+arg;render();$('ask').value='Объясни простыми словами: '+title(chunks(n)[fromPart]);$('ask').focus();return
 }else if(a==='clear'){
  if(!confirm('Удалить историю этого конспекта?'))return
  await patch({chat:[]});fromPart=null
 }else if(a==='find'||a==='ask'){
  const question=$('ask').value.trim();if(!question)return say('Введите вопрос')
  const source=fromPart!==null?'['+(fromPart+1)+'] '+chunks(n)[fromPart]:find(n,question)
  let answer=source||'Нет совпадений. Попробуйте термин из текста.'
  if(a==='ask'){
   if(!source)return say('Уточните тему или выберите часть в плане')
   if(!confirm('Отправить OpenRouter вопрос, до 9000 знаков выбранного материала и три последних обмена? Не отправляйте личные данные.'))return
   $('ask').disabled=true;say('Получаю объяснение…')
   try{answer=(await call('chat',{question,source:source.slice(0,9000),history:n.chat.slice(-3)})).text}
   finally{$('ask').disabled=false;say('')}
  }
  await patch({chat:[...n.chat,[question,answer]].slice(-50)});fromPart=null
 }else{
  reset()
  if(arg)id=+arg
  if(a==='new'){id=null;tab='edit'}else{tab=a;if(!current())id=data.notes[0]?.id}
 }
 render();scrollTo(0,tab==='chat'?document.body.scrollHeight:0)
 }catch(e){say(e.message)}finally{busy=false}
}
document.onclick=e=>{const b=e.target.closest('[data-act]');if(b)execute(b.dataset.act)}
$('theme').onclick=()=>execute('theme')
window.onbeforeunload=e=>{if(tab==='edit'){e.preventDefault();e.returnValue=''}}
start().catch(e=>app.textContent='Не удалось прочитать библиотеку. '+e.message)

