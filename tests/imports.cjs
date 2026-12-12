const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined})
try{
 const p=await b.newPage();p.setDefaultTimeout(6000)
 for (const [i,f] of process.argv.slice(2).entries()){
  await p.goto('http://127.0.0.1:18877')
  await p.click('[data-act=import]')
  await p.setInputFiles('#file',f)
  await p.waitForSelector('#body')
  const s=await p.inputValue('#body')
  assert(s.includes(['SmartNotes','Alpha','Текст'][i]))
  console.log('Import OK',s.length)
 }
}finally{await b.close()}
})()
