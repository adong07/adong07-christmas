import {randomUUID} from 'node:crypto'
import {clean} from './live.js'
import {storage,maxBytes} from './storage.js'
const caps={gift:80,wish:60,note:80,decor:64,photo:36}
function allowed(c,d){return !d.recipient||d.owner===c.owner||d.recipient===c.owner}
export async function community(){
  const db=await storage()
  const docs=new Map((await db.list()).sort((a,b)=>a.at-b.at).map(d=>[d.id,d]))
  const pending=new Map()
  let serial=Promise.resolve(),waiting=0
  function view(c,d){
    const {owner,recipient,votes,key,...item}=d
    if(key)item.url=db.files.link(key)
    item.mine=owner===c.owner
    if(votes){item.likes=votes.length;item.liked=votes.includes(c.owner)}
    return item
  }
  function sync(c,send){
    send(c,{t:'snapshot',items:[...docs.values()].filter(d=>allowed(c,d)).map(d=>view(c,d))})
  }
  async function change(c,m,clients,send){
    const warn=text=>send(c,{t:'notice',text})
    const all=kind=>[...docs.values()].filter(d=>d.kind===kind)
    async function save(d){
      await db.save(d);docs.set(d.id,d)
      for(const peer of clients)if(peer.room&&allowed(peer,d))send(peer,{t:'item',item:view(peer,d)})
    }
    async function erase(d){
      await db.erase(d.id);docs.delete(d.id)
      for(const peer of clients)if(peer.room&&allowed(peer,d))send(peer,{t:'erase',id:d.id})
      if(d.key)await db.files.remove(d.key)
    }
    const old=docs.get(m.id)
    if(m.t==='delete'){
      if(old&&old.owner===c.owner)await erase(old)
      return
    }
    if(m.t==='like'){
      if(old?.kind!=='wish')return
      const votes=new Set(old.votes)
      if(votes.has(c.owner))votes.delete(c.owner)
      else if(votes.size<500)votes.add(c.owner)
      await save({...old,votes:[...votes]})
      return
    }
    const kind=m.t==='prepare'||m.t==='finish'?'photo':m.kind
    if(typeof kind!=='string'||!Object.hasOwn(caps,kind))return
    const list=all(kind)
    const d={id:randomUUID(),kind,name:c.user.name,owner:c.owner,at:Date.now(),text:clean(m.text,120)}
    if(kind==='photo'){
      if(list.length>=caps.photo||list.filter(x=>x.owner===c.owner).length>=5)return warn('照片数量已达上限，请先删除旧照片')
      if(m.t==='prepare'){
        if(!Number.isInteger(m.size)||m.size<24||m.size>maxBytes||m.type!=='image/webp')return warn('图片格式或大小不符合要求')
        if(pending.has(c.owner)||pending.size>=16)return warn('请稍后再上传')
        const key=d.id+'.webp'
        const url=await db.files.sign(key,m.size)
        const ticket={key,size:m.size}
        pending.set(c.owner,ticket)
        setTimeout(()=>{
          if(pending.get(c.owner)!==ticket)return
          pending.delete(c.owner)
          db.files.remove(key).catch(()=>{})
        },120000).unref()
        return send(c,{t:'upload',key,url})
      }
      const entry=pending.get(c.owner)
      if(!entry||entry.key!==m.key||m.t!=='finish')return
      if(!await db.files.check(entry.key,entry.size))return warn('照片验证失败')
      d.key=entry.key
    }else{
      if(m.t!=='create')return
      if(!d.text&&(kind!=='decor'||m.style===2))return warn('请填写内容')
      if(kind==='wish')d.votes=[]
      if(kind==='gift'||kind==='decor'){
        d.style=[0,1,2,3].includes(m.style)?m.style:0
        d.title=clean(m.title,24)
        if(kind==='gift'&&!d.title)return warn('请填写礼物名称')
        if(kind==='gift'&&m.to){
          const target=[...c.room].find(p=>p.user.id===m.to)
          if(!target||target===c)return warn('请选择房间中的其他玩家')
          d.recipient=target.owner;d.toName=target.user.name
        }
      }
      if(list.length>=caps[kind])await erase(list[0])
    }
    await save(d)
    if(kind==='photo')pending.delete(c.owner)
    send(c,{t:'saved',kind})
  }
  function handle(c,m,clients,send){
    if(!['create','like','prepare','finish','delete'].includes(m.t))return
    const now=Date.now()
    if(waiting>=16||now<(c.nextWrite||0))return send(c,{t:'notice',text:'操作太快，请稍后重试'})
    c.nextWrite=now+(m.t==='prepare'?0:m.t==='create'?1100:350)
    waiting++
    serial=serial.then(()=>change(c,m,clients,send)).catch(err=>{
      console.warn('Community write failed',err.message)
      send(c,{t:'notice',text:'保存失败，请稍后重试'})
    }).finally(()=>waiting--)
  }
  return {sync,handle}
}
