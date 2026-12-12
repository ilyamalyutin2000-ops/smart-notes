const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true,args:['--no-first-run']})
try{
const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1.5})
p.setDefaultTimeout(4500)
p.on('dialog',d=>d.accept());p.on('pageerror',e=>console.error(e))
const act=async a=>{await p.locator('[data-act="'+a+'"]').first().click();await p.waitForFunction(()=>!busy)}
const snap=i=>p.screenshot({path:'screen'+i+'.png'})
await p.goto('http://127.0.0.1:18877');await p.waitForSelector('#query')
if(!await p.evaluate(()=>rev===0)) throw Error('Use an empty test database');await act('new');await act('save');await p.waitForSelector('#body')
await p.fill('#folder','Математика');await p.fill('#title','Элементы графа')
await p.fill('#body','Вершина — отдельный объект графа.\n\nРебро — связь двух вершин.\n\nПуть — последовательность смежных вершин.')
await act('save');await p.reload();await p.waitForSelector('#query')
await p.fill('#query','смежных');assert.equal(await p.locator('article').count(),1)
await p.locator('article .star').click();await p.waitForFunction(()=>!busy);await act('fav')
await p.locator('article button.go').click();await p.waitForSelector('#count');
await act('list');await p.fill('#query','');await act('fav');await snap(1)
await act('study:1');await p.locator('summary').first().click();await snap(2)
await act('done:0');await p.waitForSelector('progress',{timeout:100}).catch(()=>{})
await act('cards');await act('flip');await snap(3);await act('quiz');await act('pick:0')
await act('chat');await p.fill('#ask','Что такое границы?');await act('find')
assert((await p.innerText('main')).includes('индексы начала'));await snap(4)
assert(await p.evaluate(()=>current().total===1&&current().done.length===1&&current().chat.length===1))
await p.click('#theme');await p.waitForFunction(()=>!busy);await p.reload();await p.waitForSelector('#query');assert(await p.evaluate(()=>data.dark));await p.click('#theme');await p.waitForFunction(()=>!busy)
const long='Определение. '.repeat(700)+'Кварцит уникальный.'
assert(await p.evaluate(t=>split(t,8).join('')===t&&find({body:t},'Кварцит').includes('уникальный'),long))
await p.fill('#query','графа');await p.locator('article button').nth(1).click();await act('edit');await p.fill('#title','Новый граф');await act('save');await act('delete')
assert(await p.evaluate(()=>data.notes.length===1))
await p.setViewportSize({width:1280,height:800});await snap(5)
await act('stats');const dl=p.waitForEvent('download');await act('export');const file=await (await dl).path()
await act('restore');await p.setInputFiles('#file',file);await p.waitForSelector('#query')
assert(await p.evaluate(()=>data.notes[0].chat.length===1))
console.log('Browser OK')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

