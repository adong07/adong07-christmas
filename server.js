import {community} from './backend/community.js'
import {live} from './backend/live.js'
import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {stat,readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {timingSafeEqual} from 'node:crypto'
import {recordVisitor,listVisitors} from './backend/visitors.js'

const mime = {'.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.ttf':'font/ttf','.svg':'image/svg+xml','.txt':'text/plain'}
const server = createServer(async (req,res) => {
  const path = req.url.split('?')[0]
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()
  if (path === '/healthz') return res.writeHead(200).end('ok')
  if (path === '/api/visitors') {
    const adminKey = process.env.ADMIN_KEY || ''
    const given = new URL(req.url,'http://localhost').searchParams.get('key') || ''
    const ok = adminKey && given.length === adminKey.length &&
      timingSafeEqual(Buffer.from(given),Buffer.from(adminKey))
    if (!ok) return res.writeHead(403,{'Content-Type':'application/json'}).end('{"error":"forbidden"}')
    const limit = new URL(req.url,'http://localhost').searchParams.get('limit')
    return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
      .end(JSON.stringify({visitors:listVisitors(limit)}))
  }
  if (!/^\/[\w./-]*$/.test(path) || path.includes('..')) return res.writeHead(400).end()
  const file = new URL('./public' + (path === '/' ? '/index.html' : path),import.meta.url)
  let info = await stat(file).catch(()=>null)
  if (!info?.isFile()) {
    const b64 = await readFile(new URL(file.href+'.b64')).catch(()=>null)
    if (!b64) return res.writeHead(404).end()
    const buf = Buffer.from(b64.toString().trim(),'base64')
    res.writeHead(200,{'Content-Type': mime[extname(file.pathname)] || 'application/octet-stream','Content-Length':buf.length,'Cache-Control':'public, max-age=86400'})
    return res.end(req.method==='HEAD'?undefined:buf)
  }
  let source=file
  if(file.pathname.endsWith('.js')&&/\bbr\b/.test(req.headers['accept-encoding']||'')){
    const encoded=new URL(file.href+'.br')
    const compressed=await stat(encoded).catch(()=>null)
    if(compressed&&compressed.mtimeMs>=info.mtimeMs){
      source=encoded;info=compressed;res.setHeader('Content-Encoding','br')
    }
  }
  res.setHeader('Vary','Accept-Encoding')
  const etag = 'W/"'+info.size+'-'+Math.floor(info.mtimeMs)+'"'
  if (req.headers['if-none-match'] === etag) return res.writeHead(304,{etag}).end()
  res.writeHead(200,{'Content-Type': mime[extname(file.pathname)] || 'application/octet-stream',
    'Content-Length':info.size, 'Cache-Control':path.startsWith('/vendor/')?'public, max-age=86400':'no-cache', etag})
  if(req.method === 'HEAD') return res.end()
  const stream=createReadStream(source)
  res.on('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
})
live(server,await community(),recordVisitor)
server.listen(Number(process.env.PORT || 4180),process.env.HOST || (process.env.RENDER?'0.0.0.0':'127.0.0.1'),()=>{
  console.log('http://'+server.address().address+':'+server.address().port)
})
