import {$,node,button,toast} from './live.js'
import {displays,resolveURL} from './display.js'
const titles={gift:'圣诞礼物',wish:'愿望树',decor:'装饰圣诞树',photo:'照片墙',note:'圣诞留言板'}
const wraps=['莓果红','松针绿','星光金','冬夜蓝']
const ornaments=['红色装饰球','金色星星','祝福卡片','冰蓝小灯']
const acts={wave:'挥手',dance:'跳舞',sit:'坐下',celebrate:'庆祝',idle:'结束动作'}

async function compress(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('请选择不超过 8 MB 的 JPG、PNG 或 WebP')
  const img=new Image(),url=URL.createObjectURL(file)
  img.src=url
  try{
    await img.decode()
    if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>32000000)throw Error()
    const canvas=node('canvas')
    for(const max of [1440,1100,800]){
      const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight))
      canvas.width=Math.max(1,Math.round(ratio*img.naturalWidth));canvas.height=Math.max(1,Math.round(ratio*img.naturalHeight))
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.81))
      if(blob?.type==='image/webp'&&blob.size<=524288)return blob
    }
  }catch{throw Error('图片损坏或分辨率过大')}
  finally{URL.revokeObjectURL(url)}
  throw Error('此浏览器无法导出合适的 WebP')
}
export function community(game,net){
  const items=new Map(),sheet=net.panel
  let pending,section='',sendButton,follow,shooting=false
  const gallery=displays(game,id=>detail(items.get(id)))
  net.pick=gallery.pick
  function render(){gallery.refresh([...items.values()])}
  net.onLeave=()=>{items.clear();pending=null;render()}
  function updateList(){
    if(!sheet.open||!$('feed'))return
    const feed=$('feed')
    feed.replaceChildren()
    for(const item of [...items.values()].reverse()){
      if(item.kind!==section)continue
      const tile=button('',()=>detail(item))
      tile.classList.add('entry')
      if(item.url){
        const img=node('img')
        img.src=resolveURL(item.url);img.alt=item.name+'的照片';img.loading='lazy'
        tile.append(img)
      }
      const group=node('div')
      group.append(node('b',byline(item)),node('p',item.text))
      tile.append(group);feed.append(tile)
    }
    if(!feed.childElementCount)feed.append(node('p','这里还空着，来留下第一份圣诞回忆吧。'))
  }
  function byline(d){
    const name=d.name+(d.mine?'（我）':'')
    if(d.kind==='gift')return name+' → '+(d.toName||'大家')+' · '+d.title
    if(d.kind==='decor')return name+' · '+ornaments[d.style]
    if(d.kind==='wish')return name+' · ♥ '+d.likes
    return name
  }
  function detail(item){
    if(!item)return
    const box=net.show(titles[item.kind])
    sheet.classList.toggle('enlarge',item.kind==='photo')
    box.append(node('b',byline(item)))
    if(item.url){
      const img=node('img',null,'large')
      img.src=resolveURL(item.url);img.alt=item.name+'的照片';box.append(img)
    }
    if(item.text)box.append(node('p',item.text))
    if(item.kind==='wish'){
      const like=button(item.liked?'取消点赞':'为愿望点赞',()=>net.send({t:'like',id:item.id}))
      like.dataset.like=item.id;box.append(like)
    }
    if(item.mine)box.append(button('删除这条记录',()=>{
      if(confirm('确定删除？')){net.send({t:'delete',id:item.id});board(item.kind)}
    }))
    box.append(button('返回'+titles[item.kind],()=>board(item.kind)))
  }
  sheet.addEventListener('close',()=>sheet.classList.remove('enlarge'))
  function board(kind,to=''){
    sheet.classList.remove('enlarge')
    section=kind
    const box=net.show(titles[kind])
    const form=node('form',null,'editor')
    const text=node('textarea')
    text.maxLength=120;text.rows=2
    text.placeholder=({gift:'写下给对方的祝福',wish:'写下新年愿望',decor:'送给大家的祝福',note:'留下你的圣诞故事',photo:'照片说明（可选）'})[kind]
    text.required=kind!=='photo'&&kind!=='decor'
    const name=node('input'),style=node('select'),target=node('select'),file=node('input')
    if(kind==='gift'){
      name.placeholder='礼物名称';name.maxLength=24;name.required=true
      target.add(new Option('公开放在树下',''))
      for(const u of net.users.values())if(u.id!==net.me)target.add(new Option('送给 '+u.name,u.id))
      if(to)target.value=to
      target.setAttribute('aria-label','礼物收件人')
      form.append(name,target)
    }
    if(['gift','decor'].includes(kind)){
      const options=kind==='gift'?wraps:ornaments
      options.forEach((v,i)=>style.add(new Option(v,i)))
      style.setAttribute('aria-label','样式');form.append(style)
      if(kind==='decor')style.onchange=()=>text.required=style.value==='2'
    }
    if(kind==='photo'){
      file.type='file';file.accept='image/jpeg,image/png,image/webp';file.required=true
      form.append(node('small','公开展示 · 每人 5 张 · JPG / PNG / WebP ≤ 8 MB'),file)
    }
    const submit=node('button',({gift:'送出礼物',wish:'挂上愿望',note:'发布留言',decor:'挂到树上',photo:'上传照片'})[kind],'choice primary')
    submit.type='submit'
    form.append(text,submit)
    form.onsubmit=async e=>{
      e.preventDefault()
      sendButton=submit;submit.disabled=true
      try{
        if(kind==='photo'){
          const blob=await compress(file.files[0])
          pending={blob,text:text.value}
          if(!net.send({t:'prepare',type:blob.type,size:blob.size}))submit.disabled=false
        }else if(!net.send({t:'create',kind,text:text.value,title:name.value,style:+style.value,to:target.value}))submit.disabled=false
      }catch(err){submit.disabled=false;feedback(err.message)}
      setTimeout(()=>submit.disabled=false,10000)
    }
    const feed=node('div');feed.id='feed'
    box.append(form,feed);updateList()
  }
  function feedback(text){
    if(!sheet.open)return toast(text)
    let status=$('result')
    if(!status){status=node('div');status.id='result';net.content.prepend(status)}
    status.textContent=text
  }
  net.message=async m=>{
    if(m.t==='snapshot'){
      items.clear()
      for(const d of m.items)items.set(d.id,d)
    }else if(m.t==='item'){
      const d=m.item
      items.set(d.id,d)
      if(d.kind==='gift'&&!d.mine)toast(d.name+' 送来了「'+d.title+'」')
      if(sheet.open&&net.content.querySelector('[data-like]')?.dataset.like===d.id)detail(d)
    }else if(m.t==='erase')items.delete(m.id)
    else if(m.t==='upload'&&pending){
      const {blob,text}=pending
      pending=null
      try{
        const response=await fetch(resolveURL(m.url),{method:'PUT',body:blob,headers:{'Content-Type':'image/webp'},signal:AbortSignal.timeout(60000)})
        if(!response.ok)throw Error()
        net.send({t:'finish',key:m.key,text})
      }catch{feedback('上传中断，请稍后重试');if(sendButton)sendButton.disabled=false}
      return
    }else if(m.t==='saved'){
      if(sendButton){sendButton.disabled=false;sendButton.form?.reset()}
      return feedback('已保存 · '+titles[m.kind])
    }else if(m.t==='notice'){
      if(sendButton)sendButton.disabled=false
      return feedback(m.text)
    }else return
    render();updateList()
  }
  net.onProfile=(u,box)=>box.append(button('赠送礼物',()=>board('gift',u.id)))
  function act(){
    const box=net.show('动作')
    for(const [id,title] of Object.entries(acts))box.append(button(title,()=>{sheet.close();game.action(id)}))
  }
  const menu=()=>{
    if(net.near)return net.openNear()
    if(follow==='照片墙')return board('photo')
    const box=net.show(follow==='圣诞树'?'圣诞树':'圣诞村')
    for(const [id,title] of Object.entries(titles))box.append(button(title,()=>board(id)))
  }
  net.tick=(p,near)=>{
    const next=near?'打招呼':Math.hypot(p.x+8,p.z+.5)<4?'照片墙':Math.hypot(p.x,p.z)<5.8?'圣诞树':'互动'
    if(next!==follow){follow=next;$('interact').textContent=next}
  }
  $('interact').onclick=game.hooks.interact=menu
  $('gifts').onclick=()=>board('gift')
  $('photos').onclick=()=>board('photo')
  $('acts').onclick=act
  $('more').onclick=()=>{
    const body=net.show('圣诞村')
    for(const [id,title] of Object.entries(titles))body.append(button(title,()=>board(id)))
  }
  $('photo').onclick=()=>{
    const body=net.show('世界合照')
    body.append(button('保存当前画面',()=>{sheet.close();game.capture()}),button('三秒后合照',()=>{
      if(shooting)return
      shooting=true
      sheet.close();game.groupPhoto(true);game.action('celebrate')
      let n=3;toast('合照倒计时 3')
      const timer=setInterval(()=>{
        if(!net.ready||--n===0){
          clearInterval(timer);shooting=false
          if(net.ready){game.capture();toast('合照已拍摄')}
          game.groupPhoto(false)
        }else toast('合照倒计时 '+n)
      },1000)
    }))
  }
}
