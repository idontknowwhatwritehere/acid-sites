/* Two depths of falling snow, plus a separate particle system inside the glass. */
(()=>{
  const canvas=$('flakes'),ctx=canvas.getContext('2d')
  const rand=(a,b)=>a+(b-a)*Math.random()
  const tau=Math.PI*2
  let w,h,rect,handle,last,time=0,storm=0,flakes=[],confetti=[]
  const globeSnow=Array.from({length:190},()=>({
    x:rand(-1,1),y:rand(-1,.68),z:rand(.16,1),v:rand(.055,.18),phase:rand(0,tau)
  }))
  const lights=[[.600,.210],[.593,.26],[.612,.297],[.582,.327],[.621,.37],[.577,.42],[.619,.48],[.681,.488],[.728,.458],[.846,.36],[.668,.55],[.979,.14],[.966,.323],[.974,.935]]
  function makeSprite(color){
    const c=document.createElement('canvas')
    c.width=c.height=64
    const g=c.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32)
    grad.addColorStop(0,color+'ff');grad.addColorStop(.22,color+'90');grad.addColorStop(.48,color+'40');grad.addColorStop(1,color+'00')
    g.fillStyle=grad;g.fillRect(0,0,64,64)
    return c
  }
  const lamp=makeSprite('#ffb842'),soft=makeSprite('#e3f2ff')
  function resize(){
    w=innerWidth;h=innerHeight
    const dpr=Math.min(devicePixelRatio,1.8)
    canvas.width=w*dpr;canvas.height=h*dpr
    ctx.setTransform(dpr,0,0,dpr,0,0)
    rect=$('picture').getBoundingClientRect()
    flakes=Array.from({length:Math.min(240,Math.max(58,w*h/8200))},()=>{
      const z=Math.random()**2
      return {x:Math.random()*w,y:Math.random()*h,z,phase:rand(0,6),speed:rand(.6,1.4)}
    })
  }
  function dot(x,y,r,alpha){
    ctx.globalAlpha=alpha
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }
  function glass(dt){
    const R=rect.width*.217,cx=rect.x+rect.width*.712,cy=rect.y+rect.height*.411
    ctx.globalCompositeOperation='lighter'
    lights.forEach(([a,b],i)=>{
      const r=R*(i===0?.092:i>10?.122:.052)*(.85+.2*Math.sin(i+time*2))
      ctx.globalAlpha=.4+.27*Math.sin(time*(1.9+i*.11)+i*13)
      ctx.drawImage(lamp,rect.x+rect.width*a-r,rect.y+rect.height*b-r,2*r,2*r)
    })
    ctx.globalCompositeOperation='source-over'
    storm*=Math.exp(-dt*1.25)
    for(const f of globeSnow){
      const theta=storm*dt*(1.55+f.z*2),s=Math.sin(theta),c=Math.cos(theta)
      const x=f.x*c-(f.y+.1)*s,y=f.x*s+(f.y+.1)*c-.1
      f.x=x+dt*.043*Math.sin(time*1.7+f.phase)
      f.y=y+dt*f.v*(1-2*storm)
      if(f.y>.68||Math.abs(f.x)>1.08||f.y< -1.02){f.x=rand(-.91,.91);f.y=-.99}
      if(f.x*f.x+f.y*f.y>.935)continue
      dot(cx+f.x*R,cy+f.y*R,(.0038*f.z+.0012)*R,.28+f.z*.54)
    }
  }
  function outer(dt){
    for(const f of flakes){
      f.y+=dt*(12+f.z*57)*f.speed
      f.x+=dt*(Math.cos(time*.7+f.phase)*14+7+storm*48)*(f.z+.5)
      if(f.y>h+8){f.y=-8;f.x=rand(0,w)}
      if(f.x>w+10)f.x=-10
      const fade=screenId==='home'&&f.x<w*.45&&f.y>h*.25&&f.y<h*.72?.54:1
      const alpha=fade*(.2+.49*f.z+.09*Math.sin(f.phase+time*1.4))
      if(f.z>.81){
        ctx.globalAlpha=alpha
        const r=f.z*6.5
        ctx.drawImage(soft,f.x-r,f.y-r,r*2,r*2)
      }else dot(f.x,f.y,.5+f.z*1.9,alpha)
    }
  }
  function celebrate(){
    if(!animated)return
    const bounds=document.querySelector('.parcel').getBoundingClientRect()
    const colors=['#ffc16b','#ffeaad','#ff3748','#fff8ee','#efaa47']
    confetti=Array.from({length:165},(_,i)=>{
      const angle=rand(-1.28,1.28),speed=rand(.5,1.25)*Math.min(h,950)
      return {x:w/2,y:bounds.y+bounds.height*.4,vx:Math.sin(angle)*speed,vy:-Math.cos(angle)*speed,
        size:rand(4,11),life:rand(1.7,3.8),spin:rand(0,10),color:colors[i%colors.length]}
    })
  }
  function party(dt){
    confetti=confetti.filter(f=>f.life>0&&f.y<h+10)
    for(const f of confetti){
      f.life-=dt;f.vx*=Math.exp(-dt*1.4);f.vy+=dt*(780-f.vy*.45)
      f.x+=dt*f.vx;f.y+=dt*f.vy
      ctx.save()
      ctx.globalAlpha=Math.min(1,Math.max(f.life,0))
      ctx.translate(f.x,f.y);ctx.rotate(f.spin+time*3)
      ctx.fillStyle=f.color
      ctx.fillRect(0,0,f.size*Math.sin(time*6+f.spin),f.size*.55)
      ctx.restore()
    }
  }
  function frame(now){
    const dt=Math.min(.045,(now-last)/1000);last=now;time+=dt
    ctx.clearRect(0,0,w,h)
    ctx.fillStyle='#fffcf3'
    if(screenId==='home')glass(dt)
    outer(dt)
    if(confetti.length)party(dt)
    handle=requestAnimationFrame(frame)
  }
  function change(){
    cancelAnimationFrame(handle)
    ctx.clearRect(0,0,w,h)
    if(!animated||document.hidden)return
    last=performance.now()
    handle=requestAnimationFrame(frame)
  }
  $('globe').onclick=()=>{
    if(!animated)return
    storm=1
    for(const f of globeSnow){f.y=rand(-.88,.62);f.x=rand(-.9,.9)}
    replay($('goldlight'),[{opacity:1,filter:'brightness(3)'},{opacity:.6,filter:'brightness(1)'}],1350)
  }
  addEventListener('resize',resize)
  $('picture').addEventListener('animationend',resize,{once:true})
  document.addEventListener('motionchange',()=>{resize();change()})
  document.addEventListener('visibilitychange',change)
  document.addEventListener('celebrate',celebrate)
  resize();change()
})()
