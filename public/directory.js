
const get=s=>document.querySelector(s), list=get('#rows'), search=get('aside input'), sort=get('select')
let data=[]
function render(){
const q=search.value.trim().toLowerCase().split(/[ ,]+/)
get('h2').textContent=q[0]?'Search results':'All addresses'
const rows=data.filter(r=>q.every(t=>Object.values(r).join(' ').toLowerCase().includes(t)))
if(sort.value)rows.sort((a,b)=>a[sort.value].localeCompare(b[sort.value],'en',{numeric:true}))
get('output').textContent=rows.length
list.innerHTML=rows.length?'':'<article>No addresses found.</article>'
for(const {street,code,notes,keyFob} of rows){
const row=document.createElement('article'), local='\nCode · '+code+'\nNotes · '+notes+'\nKey Fob · '+keyFob, full=street
row.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 22S4 14 4 10a8 8 0 1 1 16 0q0 4-8 12Z"/><circle cx="12" cy="10" r="3"/></svg><p><b></b></p><button title="Copy address"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg></button><a target="_blank" rel="noopener" title="Open in Google Maps"><span>View map</span><svg viewBox="0 0 24 24"><path d="M6 18L18 6M6 6h12v12"/></svg></a>'
row.querySelector('b').textContent=street
row.querySelector('p').append(local)
row.querySelector('a').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(full)
const btn=row.querySelector('button'), original=btn.innerHTML
btn.onclick=async()=>{try{await navigator.clipboard.writeText(full);btn.textContent='Copied';setTimeout(()=>btn.innerHTML=original,1500)}catch{prompt('Copy address',full)}}
list.append(row)
}}
fetch('/api',{cache:'no-store'}).then(r=>{
 if(!r.ok)throw Error()
 return r.json()
}).then(rows=>{
 data=rows
 render()
 search.oninput=sort.onchange=render
}).catch(()=>list.textContent='Unable to load addresses. Please retry later.')
