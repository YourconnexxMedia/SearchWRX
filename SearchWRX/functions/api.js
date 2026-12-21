const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const fail=(error,status=400)=>reply({error},status)
const digest=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
async function authorized(request,secret){
  if(!secret || secret.length<24) return false
  const a=new Uint8Array(await digest(request.headers.get('Authorization')||''))
  const b=new Uint8Array(await digest('Bearer '+secret))
  let difference=0
  for(let i=0;i<a.length;i++) difference|=a[i]^b[i]
  return difference===0
}
function fields(row){
  const values=['street','city','state','zip'].map(k=>String(row?.[k]??'').normalize('NFKC').trim().replace(/\s+/g,' '))
  values[2]=values[2].toUpperCase()
  if(values.some(v=>!v||v.length>160)||!/^[A-Z]{2}$/.test(values[2])||!/^\d{5}(-\d{4})?$/.test(values[3]))return null
  return [...values,JSON.stringify(values).toLowerCase()]
}
export async function onRequest({request,env}){
  const db=env.DB
  if(!db)return fail('Connect the DB binding in Cloudflare Pages.',503)
  const read=request.method==='GET'
  if(!read){
    if(request.method!=='POST')return fail('Method unavailable',405)
    if(!await authorized(request,env.ADMIN_PASSWORD))return fail('Check the admin password and Cloudflare secret settings.',401)
  }
  try{
    await db.prepare('CREATE TABLE IF NOT EXISTS addresses (id INTEGER PRIMARY KEY AUTOINCREMENT,street TEXT,city TEXT,state TEXT,zip TEXT,fingerprint TEXT UNIQUE)').run()
    if(read)return reply((await db.prepare('SELECT id,street,city,state,zip FROM addresses ORDER BY id DESC').all()).results)
    const {action,rows,id}=await request.json()
    if(action==='login')return reply({})
    if(['delete','edit'].includes(action)&&!Number.isSafeInteger(id))return fail('Invalid ID')
    if(action==='delete'){
      await db.prepare('DELETE FROM addresses WHERE id=?').bind(id).run()
      return reply({message:'Address deleted.'})
    }
    if(!['edit','add','import'].includes(action)||!Array.isArray(rows)||!rows.length||rows.length>(action==='import'?1000:1))return fail('Choose between 1 and 1,000 addresses.')
    const data=rows.map(fields), bad=data.indexOf(null)
    if(bad>=0)return fail('Check data row '+(bad+1)+'. Enter street, city, two-letter state and ZIP or ZIP+4.')
    if(action==='edit'){
      const r=await db.prepare('UPDATE OR IGNORE addresses SET street=?,city=?,state=?,zip=?,fingerprint=? WHERE id=?').bind(...data[0],id).run()
      return r.meta.changes?reply({message:'Address updated.'}):fail('Duplicate or missing address.',409)
    }
    const insert=db.prepare('INSERT OR IGNORE INTO addresses(street,city,state,zip,fingerprint) VALUES(?,?,?,?,?)')
    const result=await db.batch(data.map(v=>insert.bind(...v)))
    const count=result.reduce((n,r)=>n+r.meta.changes,0)
    if(action==='add'&&!count)return fail('This address already exists.',409)
    return reply({message:action==='add'?'Address added.':count+' added, '+(rows.length-count)+' duplicates skipped.'})
  }catch{return fail('Could not complete the request. Refresh and check the database binding.',500)}
}
