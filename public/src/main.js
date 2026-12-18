const el=id=>document.getElementById(id)
const dialog=document.querySelector('#preferences')
const mobile=matchMedia('(pointer:coarse)').matches
let net,game,active=false,timer,ctx,beat
let look=0
el('nick').value='雪客'+Math.floor(Math.random()*9000+1000)
try{el('nick').value=localStorage.getItem('nickname')||el('nick').value;look=+localStorage.getItem('coat')||0}catch{}
const looks=[...el('looks').children]
looks.forEach((b,i)=>b.onclick=()=>{
  look=i;looks.forEach((item,j)=>item.setAttribute('aria-pressed',i===j))
})
looks[look]?.click()
el('view').onclick=()=>el('view').textContent=game.view()?'第一人称':'第三人称'
el('jump').onclick=()=>game.jump()
el('nick').onkeydown=e=>{if(e.key==='Enter')el('enter').click()}
const settings=()=>({quality:+el('quality').value,snow:el('snow').checked,speed:+el('speed').value})
el('quality').value=mobile?'1':'2'
for(const name of ['quality','snow','speed']){
  const field=el(name)
  try{
    const stored=localStorage.getItem('village-'+name)
    if(stored!==null) name==='snow'?field.checked=stored==='true':field.value=stored
  }catch{}
  field.oninput=()=>{
    try{localStorage.setItem('village-'+name,settings()[name])}catch{}
    game?.configure(settings())
  }
}
function show(section){
  el('help').hidden=section!=='help'
  el('options').hidden=section!=='options'
  dialog.showModal()
  game?.pause()
}
dialog.onclose=()=>{if(active&&!document.hidden) game.start()}
dialog.onclick=e=>{if(e.target===dialog) dialog.close()}
el('guide').onclick=()=>show('help')
el('settings').onclick=()=>show('options')
el('reset').onclick=()=>{game.reset();dialog.close()}
el('audio').onclick=async()=>{
  if(beat){
    clearInterval(beat);beat=null
    await ctx.close()
  }else{
    ctx=new AudioContext()
    await ctx.resume()
    const melody=[76,0,79,81,79,0,76,0,74,76,72,0,69,0,0,0,74,0,77,79,77,0,74,0,71,72,74,0,67,0,0,0]
    let i=0
    function bell(n,volume){
      if(!n)return
      const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
      osc.frequency.value=440*2**((n-69)/12)
      gain.gain.setValueAtTime(0,now)
      gain.gain.linearRampToValueAtTime(volume,now+.025)
      gain.gain.exponentialRampToValueAtTime(.0001,now+2.6)
      osc.connect(gain).connect(ctx.destination)
      osc.start();osc.stop(now+2.7)
    }
    const play=()=>{
      if(document.hidden)return
      if(i%4===0)bell([48,55,53,57,50,55,55,43][i/4],.055)
      bell(melody[i],.08);bell(melody[i]?melody[i]+12:0,.015)
      i=(i+1)%melody.length
    }
    play();beat=setInterval(play,365)
  }
  el('audio').querySelector('use').setAttribute('href',beat?'#sound':'#mute')
  el('audio').ariaLabel=el('audio').title=beat?'关闭音乐':'开启音乐'
}
const overlay=el('flakes'), pen=overlay.getContext('2d')
const flakes=Array.from({length:130},()=>[Math.random(),Math.random(),Math.random()**3])
function drift(t){
  if(active)return
  if(overlay.width!==innerWidth || overlay.height!==innerHeight){
    overlay.width=innerWidth;overlay.height=innerHeight
  }
  pen.clearRect(0,0,innerWidth,innerHeight)
  pen.fillStyle='#fff'
  if(el('snow').checked)for(const [x,y,r] of flakes){
    pen.globalAlpha=.28+r*.46
    pen.beginPath()
    pen.arc(innerWidth*x+Math.sin(t*.0006+x*32)*17,((y+t*.000054*(1+r))%1)*innerHeight,.6+r*1.7,0,7)
    pen.fill()
  }
  requestAnimationFrame(drift)
}
requestAnimationFrame(drift)
el('enter').onclick=async()=>{
  const b=el('enter')
  const name=el('nick').value.replace(/[<>\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim()
  if(!name){el('status').textContent='请先输入昵称';return}
  try{localStorage.setItem('nickname',name);localStorage.setItem('coat',look)}catch{}
  b.disabled=true;b.querySelector('b').textContent='正在加载'
  try{
    if(!game){
      const {createWorld}=await import('./world.js')
      game=await createWorld(el('world'),el('pad'),settings(),v=>el('place').textContent=v)
    }
    if(!net){
      const {online}=await import('./live.js')
      const {community}=await import('./community.js')
      net=online(game)
      community(game,net)
    }
    game.dress(look);game.hooks.view=el('view').onclick
    game.reset();game.configure(settings())
    net.join(name,look)
    active=true
    el('welcome').hidden=true
    el('hud').hidden=el('view').hidden=el('reset').hidden=false
    if(!dialog.open&&!document.hidden)game.start()
    el('tips').style.opacity=1
    clearTimeout(timer);timer=setTimeout(()=>el('tips').style.opacity=0,5500)
    el('status').textContent=''
  }catch(error){
    console.error(error)
    el('status').textContent=error.message==='WebGL2'?'请使用支持 WebGL 2 的浏览器并开启硬件加速':'场景载入失败，请重新进入'
  }finally{b.disabled=false;b.querySelector('b').textContent='进入世界'}
}
el('homeBtn').onclick=()=>{
  active=false;net.leave();game.pause()
  el('welcome').hidden=false
  el('hud').hidden=el('view').hidden=el('reset').hidden=true
  requestAnimationFrame(drift)
}
el('photo').onclick=()=>game.capture()
document.addEventListener('visibilitychange',()=>{
  if(!active)return
  if(document.hidden)game.pause()
  else if(!dialog.open)game.start()
})
// 全屏游玩：原生全屏 + 横屏锁定；iOS 等不支持时降级为沉浸模式 + 提示
const fsBtn=el('fullscreen'),fsHint=el('fsHint')
let immersive=false,hintTimer
const nativeFs=()=>document.fullscreenElement||document.webkitFullscreenElement
function hint(text){
  fsHint.textContent=text;fsHint.hidden=false
  clearTimeout(hintTimer);hintTimer=setTimeout(()=>fsHint.hidden=true,6000)
}
function syncFs(){
  const on=!!nativeFs()||immersive
  fsBtn.querySelector('use').setAttribute('href',on?'#compress':'#expand')
  fsBtn.ariaLabel=fsBtn.title=on?'退出全屏':'全屏游玩'
  document.body.classList.toggle('immersive',immersive)
  // 尺寸变化后通知 Three.js 重算画布（world.js 监听 resize）
  requestAnimationFrame(()=>dispatchEvent(new Event('resize')))
}
async function enterFs(){
  const root=document.documentElement
  const req=root.requestFullscreen||root.webkitRequestFullscreen
  if(req){
    try{
      await Promise.resolve(req.call(root,{navigationUI:'hide'})).catch(()=>req.call(root))
      try{await screen.orientation?.lock?.('landscape')}catch{}
      syncFs();return
    }catch{}
  }
  // iOS Safari 等不支持网页全屏：沉浸模式 + 手动横屏提示
  immersive=true;syncFs()
  scrollTo(0,1)
  hint('当前浏览器不支持网页全屏：请将手机横屏游玩；或用浏览器菜单「添加到主屏幕」后打开，效果接近全屏')
}
async function exitFs(){
  immersive=false
  try{screen.orientation?.unlock?.()}catch{}
  const exit=document.exitFullscreen||document.webkitExitFullscreen
  if(nativeFs()&&exit)try{await exit.call(document)}catch{}
  syncFs()
}
fsBtn.onclick=()=>(nativeFs()||immersive)?exitFs():enterFs()
document.addEventListener('fullscreenchange',syncFs)
document.addEventListener('webkitfullscreenchange',syncFs)
addEventListener('orientationchange',()=>setTimeout(syncFs,60))
