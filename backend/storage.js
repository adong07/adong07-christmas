import {createServer} from 'node:http'
import {createReadStream,createWriteStream} from 'node:fs'
import {mkdir,open,unlink,stat} from 'node:fs/promises'
import {join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'

export const maxBytes=512*1024
const valid=(b,size)=>b.length>=16&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'&&
  ['VP8 ','VP8L','VP8X'].includes(b.toString('ascii',12,16))&&b.readUInt32LE(4)+8===size

// Local development uses a different HTTP listener. File data flows to disk with backpressure.
async function objects(dir){
  const tickets=new Map()
  const http=createServer(async(req,res)=>{
    res.setHeader('Access-Control-Allow-Origin','*')
    res.setHeader('Access-Control-Allow-Methods','PUT, GET, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers','content-type')
    res.setHeader('X-Content-Type-Options','nosniff')
    if(req.method==='OPTIONS')return res.writeHead(204).end()
    if(!/^\/[a-f0-9-]{36}\.webp(?:\?token=[a-f0-9-]{36})?$/.test(req.url))return res.writeHead(404).end()
    const u=new URL(req.url,'http://localhost')
    if(!/^\/[a-f0-9-]{36}\.webp$/.test(u.pathname))return res.writeHead(404).end()
    const key=u.pathname.slice(1),path=join(dir,key)
    try{
      if(req.method==='GET'){
        const file=await stat(path)
        res.writeHead(200,{'Content-Type':'image/webp','Content-Length':file.size,'Cache-Control':'public, max-age=86400'})
        await pipeline(createReadStream(path),res)
        return
      }
      const ticket=tickets.get(key)
      if(req.method!=='PUT'||!ticket||ticket.token!==u.searchParams.get('token')||ticket.expiry<Date.now())return res.writeHead(403).end()
      if(Number(req.headers['content-length'])!==ticket.size||req.headers['content-type']!=='image/webp')return res.writeHead(415).end()
      tickets.delete(key)
      try{
        await pipeline(req,createWriteStream(path,{flags:'wx'}))
        if(!await check(key,ticket.size))throw Error('format')
        res.writeHead(201).end()
      }catch{await unlink(path).catch(()=>{});res.writeHead(415).end()}
    }catch{res.writeHead(404).end()}
  })
  async function check(key,size){
    const f=await open(join(dir,key),'r')
    try{
      const {buffer}=await f.read(Buffer.alloc(16),0,16,0)
      return (await f.stat()).size===size&&valid(buffer,size)
    }finally{await f.close()}
  }
  http.listen(Number(process.env.OBJECT_PORT||0),process.env.HOST||'127.0.0.1')
  await once(http,'listening')
  return {
    link:key=>':'+http.address().port+'/'+key,
    sign(key,size){
      const token=randomUUID()
      tickets.set(key,{token,size,expiry:Date.now()+120000})
      setTimeout(()=>tickets.delete(key),121000).unref()
      return this.link(key)+'?token='+token
    },
    check,remove:key=>unlink(join(dir,key)).catch(()=>{})
  }
}
export async function storage(){
  const base=process.env.SUPABASE_URL?.replace(/\/$/,'')
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!base&&!secret){
    const dir=process.env.DATA_DIR||'data'
    await mkdir(dir,{recursive:true})
    const {DatabaseSync}=await import('node:sqlite')
    const db=new DatabaseSync(join(dir,'village.sqlite'))
    db.exec('CREATE TABLE IF NOT EXISTS village (id TEXT PRIMARY KEY, doc TEXT NOT NULL)')
    return {
      files:await objects(dir),
      list:()=>db.prepare('SELECT doc FROM village').all().map(x=>JSON.parse(x.doc)),
      save:doc=>db.prepare('INSERT OR REPLACE INTO village VALUES (?,?)').run(doc.id,JSON.stringify(doc)),
      erase:id=>db.prepare('DELETE FROM village WHERE id=?').run(id)
    }
  }
  if(!base?.startsWith('https://')||!secret)throw Error('Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  const origin=base+'/storage/v1',bucket='christmas'
  async function request(url,method='GET',body){
    const res=await fetch(url,{method,signal:AbortSignal.timeout(8000),headers:{
      apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json',
      Prefer:'resolution=merge-duplicates,return=minimal'
    },body:body&&JSON.stringify(body)})
    if(!res.ok)throw Error('Storage response '+res.status)
    return res
  }
  const table=base+'/rest/v1/village'
  return {
    list:async()=> (await (await request(table+'?select=doc')).json()).map(x=>x.doc),
    save:doc=>request(table,'POST',{id:doc.id,doc}),
    erase:id=>request(table+'?id=eq.'+id,'DELETE'),
    files:{
      link:key=>origin+'/object/public/'+bucket+'/'+key,
      async sign(key){
        const {url}=await (await request(origin+'/object/upload/sign/'+bucket+'/'+key,'POST',{})).json()
        if(!url.startsWith('/object/upload/sign/'))throw Error('Invalid storage URL')
        return origin+url
      },
      async check(key,size){
        const res=await fetch(this.link(key),{headers:{Range:'bytes=0-15'},signal:AbortSignal.timeout(6500)})
        if(res.status!==206||res.headers.get('content-type')!=='image/webp'||!res.headers.get('content-range')?.endsWith('/'+size)){
          await res.body?.cancel()
          return false
        }
        return valid(Buffer.from(await res.arrayBuffer()),size)
      },
      remove:key=>request(origin+'/object/'+bucket,'DELETE',{prefixes:[key]})
    }
  }
}
