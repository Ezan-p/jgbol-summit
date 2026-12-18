// Canvas equivalent of the CocosBuilder properties used by the client.
// Keyframes and TexturePacker trim rectangles are read from the game files.
const radians=Math.PI/180
const mix=(a,b,t)=>a+(b-a)*t
function ease(t,mode,rate=2) {
  if(mode===0)return 0
  if(mode===2)return t**rate
  if(mode===3)return t**(1/rate)
  if(mode===4)return t<.5?(2*t)**rate/2:1-(2-2*t)**rate/2
  if(mode===7 && t>0 && t<1){
    const x=2*t-1
    return (x<0?0:1)+(x<0?-.5:.5)*2**(-10*Math.abs(x))*Math.sin((x-rate/4)*2*Math.PI/rate)
  }
  return t
}

export function sample(node,key,time) {
  const track=node.tracks[key]
  if(!track?.length)return node[key]
  if(time<=track[0][0])return track[0][1]
  for(let i=1;i<track.length;i++){
    const [end,b]=track[i]
    if(time>=end)continue
    const [start,a,mode,rate]=track[i-1]
    if(!mode || typeof a==='boolean' || typeof a==='string')return a
    const t=ease((time-start)/(end-start),mode,rate)
    return Array.isArray(a)?a.map((v,j)=>mix(v,b[j],t)):mix(a,b,t)
  }
  return track.at(-1)[1]
}

function blit(ctx,img,frame) {
  const [x,y,w,h]=frame.rect
  if(frame.rotated){
    ctx.translate(0,h)
    ctx.rotate(-Math.PI/2)
    ctx.drawImage(img,x,y,h,w,0,0,h,w)
  }else ctx.drawImage(img,x,y,w,h,0,0,w,h)
}

// Tint only the trimmed sprite. Cache by frame, never by replay time.
const tinted=new WeakMap()
function tint(img,frame,rgb) {
  const color=rgb.map(Math.round).join(',')
  const prev=tinted.get(frame)
  if(prev?.color===color)return prev.image
  const image=document.createElement('canvas')
  image.width=frame.rect[2]
  image.height=frame.rect[3]
  const ctx=image.getContext('2d',{willReadFrequently:true})
  blit(ctx,img,frame)
  const pixels=ctx.getImageData(0,0,image.width,image.height)
  const data=pixels.data
  for(let i=0;i<data.length;i+=4){
    data[i]*=rgb[0]/255
    data[i+1]*=rgb[1]/255
    data[i+2]*=rgb[2]/255
  }
  ctx.putImageData(pixels,0,0)
  tinted.set(frame,{color,image})
  return image
}

function sprite(ctx,node,frame,img,time) {
  const [w,h]=frame.size, [ax,ay]=node.anchorPoint
  const [dx,dy]=frame.offset, [,,sw,sh]=frame.rect
  ctx.translate((.5-ax)*w,(ay-.5)*h)
  ctx.scale(node.flip[0]?-1:1,node.flip[1]?-1:1)
  ctx.translate(dx-sw/2,-dy-sh/2)
  const color=sample(node,'color',time)
  if(color.some(c=>c!==255))ctx.drawImage(tint(img,frame,color),0,0)
  else blit(ctx,img,frame)
}

// Reconstruct each live particle from its emission index. This keeps a seek
// or a pause independent of the frame rate and of previous animation frames.
function particles(ctx,p,img,time) {
  const rate=p.emissionRate, end=p.duration<0?time:Math.min(time,p.duration)
  const last=Math.floor(end*rate)
  for(let i=Math.max(0,last-p.totalParticles+1);i<=last;i++){
    let seed=i+1
    const vary=([v,d])=>v+d*(Math.sin(seed++*7919.57))
    const age=time-i/rate, t=age/vary(p.life)
    if(t>1)continue
    const size=mix(vary(p.startSize),vary(p.endSize),t)
    if(size<=0)continue
    const spin=mix(vary(p.startSpin),vary(p.endSpin),t)
    let angle=vary(p.angle)*radians
    let x=vary([0,p.posVar[0]]), y=vary([0,p.posVar[1]])
    if(p.emitterMode===1){
      angle+=vary(p.rotatePerSecond)*age*radians
      const radius=mix(vary(p.startRadius),vary(p.endRadius),t)
      x-=radius*Math.cos(angle)
      y-=radius*Math.sin(angle)
    }else{
      const dist=age*vary(p.speed)+.5*age**2*vary(p.radialAccel)
      x+=dist*Math.cos(angle)+.5*age**2*p.gravity[0]
      y+=dist*Math.sin(angle)+.5*age**2*p.gravity[1]
    }
    ctx.save()
    ctx.translate(x,-y)
    ctx.rotate(spin*radians)
    ctx.globalAlpha*=Math.min(1,mix(p.startColor[3],p.endColor[3],t))*(1-t)
    ctx.drawImage(img,-size/2,-size/2,size,size)
    ctx.restore()
  }
}

export function drawClip(ctx,images,clip,time,x,y,scale=1) {
  if(!clip || time<0 || time>clip.duration)return
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(scale,scale)
  for(const node of [...clip.sprites,...clip.particles]){
    const alpha=sample(node,'opacity',time)/255
    if(alpha<=0 || !sample(node,'visible',time))continue
    const frame=clip.frames[node.texture || node.displayFrame]
    const img=images.get(frame?.image)
    if(!img)continue
    const [dx,dy]=sample(node,'position',time)
    const [sx,sy]=sample(node,'scale',time)
    ctx.save()
    if(node.parent!==undefined){
      const parent=clip.sprites[node.parent]
      const [px,py]=sample(parent,'position',time)
      ctx.translate(px,-py)
      ctx.scale(...sample(parent,'scale',time))
    }
    ctx.translate(dx,-dy)
    ctx.rotate(sample(node,'rotation',time)*radians)
    ctx.scale(sx,sy)
    ctx.globalAlpha*=Math.min(1,alpha)
    if([1,772].includes(node.blendFunc[1]))ctx.globalCompositeOperation='lighter'
    if(node.texture){
      // These additive emitters fade from a coloured texture to black.
      // Tint once and apply the per-particle fade in particles().
      const rgb=node.startColor.slice(0,3).map(channel=>channel*255)
      particles(ctx,node,tint(img,frame,rgb),time)
    }else sprite(ctx,node,frame,img,time)
    ctx.restore()
  }
  ctx.restore()
}
