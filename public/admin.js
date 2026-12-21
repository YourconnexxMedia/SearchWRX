const $=id=>document.getElementById(id)
let password='',records=[],editing=null,busy=false
async function request(action,rows,id){
 const response=await fetch('/api',action?{method:'POST',headers:{Authorization:'Bearer '+password,'Content-Type':'application/json'},body:JSON.stringify({action,rows,id})}:{cache:'no-store',headers:{Authorization:'Bearer '+password}})
 const data=await response.json()
 if(!response.ok)throw Error(data.error)
 return data
}
async function run(work){
 if(busy)return
 busy=true
 $('status').textContent='Working…'
 try{$('status').textContent=await work()||''}
 catch(e){$('status').textContent=e.message}
 finally{busy=false}
}
async function refresh(){records=await request();render()}
function reset(){
 editing=null
 $('editor').reset()
 $('cancel').hidden=true
 $('heading').textContent=$('save').textContent='Add address'
}
function render(){
 const q=$('query').value.toLowerCase().trim().split(/[ ,]+/)
 const found=records.filter(r=>q.every(word=>[r.street,r.code,r.notes,r.keyFob].join(' ').toLowerCase().includes(word)))
 $('count').textContent='Addresses · '+found.length
 $('list').textContent=found.length?'':records.length?'No matches.':'Add your first address above.'
 for(const r of found){
 const row=document.createElement('article')
 row.innerHTML='<div><strong></strong><small></small></div><button>Edit</button><button class="danger">Delete</button>'
 row.querySelector('strong').textContent=r.street
 row.querySelector('small').textContent='Code · '+r.code+'\nNotes · '+r.notes+'\nKey Fob · '+r.keyFob
 row.querySelector('button').onclick=()=>{
 editing=r.id
 $('status').textContent=''
 for(const field of ['street','code','notes','keyFob'])$('editor').elements[field].value=r[field]
 $('heading').textContent='Edit address'
 $('save').textContent='Save changes'
 $('cancel').hidden=false
 $('editor').elements.street.focus()
 }
 row.lastChild.onclick=()=>{
 if(confirm('Delete '+r.street+', '+'Code · '+r.code+'\nNotes · '+r.notes+'\nKey Fob · '+r.keyFob+'?'))run(async()=>{
 const result=await request('delete',[],r.id)
 if(editing===r.id)reset()
 await refresh()
 return result.message
 })
 }
 $('list').append(row)
 }
}
$('query').oninput=render
$('cancel').onclick=reset
$('logout').onclick=()=>location.reload()
$('login').onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
 password=$('password').value
 $('password').value=''
 await request('login')
 await refresh()
 $('login').hidden=true
 document.querySelector('main').hidden=$('logout').hidden=false
 })
}
$('editor').onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
 const result=await request(editing?'edit':'add',[Object.fromEntries(new FormData($('editor')))],editing)
 reset()
 $('query').value=''
 await refresh()
 return result.message
 })
}
$('upload').onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
 const rows=await parseAddresses($('file').files[0])
 if(!rows.length||rows.length>1000)throw Error('Include 1 to 1,000 data rows.')
 if(!confirm('Publish up to '+rows.length+' addresses to the directory?'))return
 const result=await request('import',rows)
 $('upload').reset()
 $('query').value=''
 await refresh()
 return result.message
 })
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})


function directoryCSV(rows){
 const quote=value=>'"'+String(value??'').replace(/"/g,'""')+'"'
 return '\uFEFFStreet,Code,Notes,Key Fob\r\n'+rows.map(r=>
   [r.street,r.code,r.notes,r.keyFob].map(quote).join(',')
 ).join('\r\n')
}
const csvButton=document.createElement('button')
csvButton.type='button'
csvButton.textContent='Export All Addresses (CSV)'
$('count').after(csvButton)
csvButton.onclick=()=>run(async()=>{
 await request('login')
 const rows=await request()
 if(!rows.length)return 'No addresses to export.'
 const blob=new Blob([directoryCSV(rows)],{type:'text/csv;charset=utf-8'})
 const url=URL.createObjectURL(blob)
 const link=document.createElement('a')
 const now=new Date()
 const date=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
 link.download='SearchWRX-'+date+'.csv'
 link.href=url
 document.body.append(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
 return 'CSV download requested for '+rows.length+' addresses. Import all columns as text in Excel.'
})

