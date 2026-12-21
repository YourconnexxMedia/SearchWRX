const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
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
  const values=['street','code','notes','keyFob'].map(k=>String(row?.[k]??'').trim().replace(/\r\n?/g,'\n'))
  if(!values[0]||values.some((v,i)=>v.length>(i===2?4000:255)||(i!==2&&v.includes('\n'))))return null
  return [...values,JSON.stringify(values)]
}
export async function onRequest({request,env}){
  const db=env.DB
  if(!db)return fail('Connect the DB binding in Cloudflare Pages.',503)
  const read=request.method==='GET'
  {
    if(!read&&request.method!=='POST')return fail('Method unavailable',405)
    if(!read && !await authorized(request,env.ADMIN_PASSWORD))return fail('Check the admin password and Cloudflare secret settings.',401)
  }
  try{
    await db.prepare('CREATE TABLE IF NOT EXISTS public_entries (id INTEGER PRIMARY KEY AUTOINCREMENT,street TEXT,code TEXT,notes TEXT,keyFob TEXT,fingerprint TEXT UNIQUE)').run()
    if(read){
      const entries=(await db.prepare('SELECT id,street,code,notes,keyFob FROM public_entries ORDER BY id DESC').all()).results
      return reply(entries)
    }
    const {action,rows,id}=await request.json()
    if(action==='login')return reply({})
    if(['delete','edit'].includes(action)&&!Number.isSafeInteger(id))return fail('Invalid ID')
    if(action==='delete'){
      await db.prepare('DELETE FROM public_entries WHERE id=?').bind(id).run()
      return reply({message:'Address deleted.'})
    }
    if(!['edit','add','import'].includes(action)||!Array.isArray(rows)||!rows.length||rows.length>(action==='import'?1000:1))return fail('Choose between 1 and 1,000 addresses.')
    const data=rows.map(fields), bad=data.indexOf(null)
    if(bad>=0)return fail('Check data row '+(bad+1)+'. Street required. Limit Street, Code and Key Fob to 255 characters each and Notes to 4000.')
    if(action==='edit'){
      const r=await db.prepare('UPDATE OR IGNORE public_entries SET street=?,code=?,notes=?,keyFob=?,fingerprint=? WHERE id=?').bind(...data[0],id).run()
      return r.meta.changes?reply({message:'Address updated.'}):fail('Duplicate or missing address.',409)
    }
    const insert=db.prepare('INSERT OR IGNORE INTO public_entries(street,code,notes,keyFob,fingerprint) VALUES(?,?,?,?,?)')
    const result=await db.batch(data.map(v=>insert.bind(...v)))
    const count=result.reduce((n,r)=>n+r.meta.changes,0)
    if(action==='add'&&!count)return fail('This address already exists.',409)
    return reply({message:action==='add'?'Address added.':count+' added, '+(rows.length-count)+' duplicates skipped.'})
  }catch{return fail('Could not complete the request. Refresh and check the database binding.',500)}
}

