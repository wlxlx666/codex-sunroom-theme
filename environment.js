(function createEnvironment(ctx,fx,art){
 'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
 const mix=(a,b,f)=>a+(b-a)*f;
 // A single pressure pulse, sampled at 120 Hz. Propagation, damping and inertia
 // are integrated once, so seeking backwards is identical to playing forwards.
 const hz=120,duration=8,steps=duration*hz;
 const pulse=s=>smooth(s/.81)*(1-smooth((s-1.45)/1.21))*(.86+.14*Math.cos((s-1.05)*5.1))
                +.19*smooth((s-1.86)/.42)*(1-smooth((s-2.28)/.66));
 function response(delay,freq,damping){
  const curve=new Float32Array(steps+1);
  let pos=0,vel=0;
  for(let n=0;n<=steps;n++){
   const t=n/hz,force=pulse(t-delay);
   vel+=((force-pos)*freq*freq-2*damping*freq*vel)/hz;pos+=vel/hz;
   curve[n]=pos*(1-smooth((t-6.4)/1.6));
  }
  return curve;
 }
 const tracks={
  leaves:response(0,12,.38),twig:response(.115,8.8,.48),
  cloth:response(.34,5.4,.48),hem:response(.66,4.3,.31),
  stem:response(1.04,6.5,.44),bell:response(1.25,5.8,.205),
  bud:response(1.37,6.8,.3),hair:response(.92,5.1,.58),light:response(.09,4.1,.85)
 };
 const events=[[1.6,.72,1],[14.9,.44,.93],[24.2,.86,1.09],[41.7,.56,1.03],[53.8,.68,.96]];
 function sample(ms,strength=1,single=false){
  const s=ms/1000,clock=single?s:((s%69)+69)%69;
  let local=single?s:-1,weight=clamp(strength);
  if(!single)for(const [start,amp,scale] of events)if(clock>=start&&clock<start+duration*scale){
   local=(clock-start)/scale;weight*=amp;break;
  }
  const active=local>=0&&local<duration&&weight>0;
  const n=active?local*hz:0,i=Math.floor(n);
  const p={active,time:local};
  for(const k in tracks)p[k]=mix(tracks[k][i],tracks[k][i+1],n-i)*weight;
  return p;
 }
 // A soft displacement field per piece. No writes outside these rectangles.
 // The last band of every patch stays still. Samples always use the untouched art.
 function patch(x,y,w,h,field,mask,under,rects=[[0,0,w,h]]){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(art,x,y,w,h,0,0,w,h);
  const src=g.getImageData(0,0,w,h).data,output=g.getImageData(0,0,w,h),dst=output.data;
  let coverage,bg;
  if(mask){
   g.clearRect(0,0,w,h);g.translate(-x,-y);g.fill(new Path2D(mask));
   coverage=g.getImageData(0,0,w,h).data;bg=src.slice();
  }
  const index=[],vectors=[];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const v=field(x+i,y+j);
   if(!v)continue;
   const k=(j*w+i)*4;
   if(under){
    const b=under(x+i,y+j);
    if(b!=null){
     const sample=((b[1]-y)*w+b[0]-x)*4;
     for(let l=0;l<3;l++)bg[k+l]=src[sample+l];
    }else coverage[k+3]=255;
   }
   index.push(k);vectors.push(...v);
  }
  const ids=Uint32Array.from(index),v=Float32Array.from(vectors);
  // Interpolate R/B together and G separately for the opaque interiors.
  // Only the moving silhouette needs the slower background reconstruction.
  const pixels=new Uint32Array(src.buffer),result=new Uint32Array(dst.buffer);
  const rb=0xff00ff,green=0xff00;
  let touched=false;
  function reset(){
   if(!touched)return;
   for(const [u,v,r,s] of rects)ctx.drawImage(art,x+u,y+v,r,s,x+u,y+v,r,s);
   touched=false;
  }
  function draw(a,b,d){
   if(Math.max(Math.abs(a),Math.abs(b),Math.abs(d))<.001){reset();return}
   for(let n=0,r=0;n<ids.length;n++,r+=6){
    const k=ids[n];
    const dx=v[r]*a+v[r+1]*b+v[r+2]*d,dy=v[r+3]*a+v[r+4]*b+v[r+5]*d;
    const ix=Math.floor(dx),iy=Math.floor(dy),rx=dx-ix,ry=dy-iy;
    const j=k+4*(iy*w+ix),j2=j+4*w;
    let opacity=1;
    if(coverage&&(coverage[j+3]&coverage[j+7]&coverage[j2+3]&coverage[j2+7])!==255){
     const f=coverage[j+3],h=coverage[j2+3];
     opacity=mix(f+(coverage[j+7]-f)*rx,h+(coverage[j2+7]-h)*rx,ry)/255;
    }
    if(opacity>=.999){
     const p=j>>2,q=p+w,X=Math.round(rx*256),Y=Math.round(ry*256);
     const A=pixels[p],B=pixels[p+1],C=pixels[q],D=pixels[q+1];
     const top=(((A&rb)*(256-X)+(B&rb)*X+0x800080)>>>8)&rb;
     const bottom=(((C&rb)*(256-X)+(D&rb)*X+0x800080)>>>8)&rb;
     const g0=((A&green)*(256-X)+(B&green)*X)>>>8;
     const g1=((C&green)*(256-X)+(D&green)*X)>>>8;
     result[k>>2]=0xff000000|(((top*(256-Y)+bottom*Y+0x800080)>>>8)&rb)|
       (((g0*(256-Y)+g1*Y+32768)>>>8)&green);
     continue;
    }
    for(let l=0;l<3;l++){
     const u=src[j+l],z=src[j2+l];
     const color=mix(u+(src[j+l+4]-u)*rx,z+(src[j2+l+4]-z)*rx,ry);
     // Restore the occluded pane only in the sliver the foreground actually left.
     const base=coverage[k+3]?bg[k+l]:src[k+l];
     const blend=clamp(1.9*(Math.abs(dx)+Math.abs(dy)));
     dst[k+l]=mix(src[k+l],mix(base,color,opacity),blend);
    }
   }
   for(const r of rects)ctx.putImageData(output,x,y,...r);
   touched=true;
  }
  return {draw,reset};
 }
 const mound=(x,y,cx,cy,w,h)=>smooth(1-((x-cx)/w)**2-((y-cy)/h)**2);
 const leaves=patch(350,0,423,181,(x,y)=>{
  if(y<4||x>740||x<429-y*.47||y>175||y>119&&x>489)return;
  const w=smooth((x-429+y*.47)/29)*smooth((741-x)/45)*smooth((y-4)/22)*
    smooth((176-y)/30)*Math.max(smooth((120-y)/29),smooth((490-x)/38));
  if(!w)return;
  const tip=.42+.38*Math.sin(x*.042+y*.017),v=w*(1-tip);
  return [-6*w*tip,-4.3*v,0,2.9*w*tip,-1.7*v,0];
 },null,null,[[0,0,391,120],[0,120,141,60]]);
 // Curtain and foliage taper to zero before their shared boundary.
 const edge=[[0,422],[59,396],[103,374],[151,342],[202,303],[278,250],[316,221],[347,195],[394,159],[457,146],[493,138],[551,123],[578,114]];
 function edgeX(y){
  const i=edge.findIndex(p=>p[0]>=y);if(i<1)return edge[0][1];
  const [a,b]=edge[i-1],[c,d]=edge[i];return mix(b,d,(y-a)/(c-a));
 }
 const clothMask='M0 0H422 Q390 101 303 202 L250 278 Q207 335 159 394 Q149 447 138 493 L114 578 H0Z';
 const curtain=patch(0,0,350,577,(x,y)=>{
  if(y<67||y>569||x<5||x>338)return;
  const border=edgeX(y),dist=border-x;
  if(dist< -15)return;
  const stroke=smooth((x-5)/22)*smooth((y-67)/145)*smooth((570-y)/72)*
    smooth((338-x)/35)*smooth((dist+15)/8);
  const fold=.72+.22*Math.cos((x+y*.48)*.055)+.06*Math.sin(y*.034+x*.023);
  const w=stroke*fold,late=smooth((y-112)/364),upper=w*(1-late),lower=w*late;
  if(!w)return;
  return [-6*upper,-10.6*lower,0,1.7*upper,3.2*lower,0];
 },clothMask,(x,y)=>{
  if(y<211||edgeX(y)-x>22)return null;
  if(y<379)return [x,Math.min(y+39,425)];
  // Crossbar slopes slightly down to the right. Follow that slope when extending it.
  return [Math.min(185,x+29),Math.min(575,y+Math.round(29*.16))];
 });
 const flowerMask='M0 566 H164 L175 590 Q180 592 182 595 Q192 594 193 604 Q211 603 214 622 L221 622 Q221 629 212 630 L211 635 L207 636 Q201 643 195 641 Q188 648 183 641 Q177 647 167 643 L164 650 L162 660 L165 663 Q177 663 177 672 Q192 672 195 693 L204 692 Q203 699 193 700 Q184 710 178 708 Q172 718 168 708 Q157 716 150 710 L149 730 H0Z';
 const flowers=patch(0,560,239,174,(x,y)=>{
  if(y<569||y>727||x<2||x>230||x<108&&y>=716)return;
  const root=smooth((718-y)/95),tip=smooth((x-91)/48),leaf=mound(x,y,49,612,32,67);
  const top=smooth((665-y)/31),bottom=smooth((y-642)/30);
  const arm=smooth((731-y)/67),upper=tip*top,lower=tip*bottom;
  const inBell=upper*smooth((y-588)/28)+lower*smooth((y-655)/30);
  const w=smooth((x-2)/14)*smooth((y-569)/13)*smooth((231-x)/10)*smooth((728-y)/9)*
    Math.max(smooth((716-y)/12),smooth((x-108)/19));
  const stem=w*root*(1-inBell),head=w*upper*inBell,small=w*lower*inBell;
  const left=w*mound(x,y,32,652,35,44);
  const sway=w*arm*smooth((x-73)/44);
  return [-3.7*stem-1.55*leaf*w-1.7*sway,-5.3*head-1.85*left,-4.1*small,
          .9*stem-.6*leaf*w,-1.6*head+.7*left,-1.25*small];
 },flowerMask,(x,y)=>{
  if(x<176)return null;
  return [x,y<653?570:650];
 });
 // A mobile pool of filtered light. Dust is limited to the outer margin.
 function light(p,{tint='255,239,194',gain=1,margin=114}={}){
  fx.clearRect(0,0,350,561);
  if(!p.active||p.light<.002)return;
  const t=p.time,amount=Math.min(1,p.light)*gain;
  fx.save();fx.beginPath();fx.rect(0,0,325,552);fx.clip();
  for(const [x,y,r] of [[95,178,98],[195,321,91],[151,413,56]]){
   fx.save();fx.translate(x+48*p.light+7*t,y-16*p.cloth);fx.rotate(-.79);fx.scale(1,.41);
   const grad=fx.createRadialGradient(0,0,0,0,0,r);
   grad.addColorStop(0,'rgba('+tint+','+.22*amount+')');grad.addColorStop(1,'rgba('+tint+',0)');
   fx.fillStyle=grad;fx.fillRect(-r,-r,2*r,2*r);fx.restore();
  }
  for(let i=0;i<6;i++){
   const x=33+(i*41)%77+17*p.cloth+t*(3+i*.5),y=155+i*54-t*(4+i*.5);
   if(x>margin-5)continue;
   fx.globalAlpha=amount*.68*smooth((margin-5-x)/16);
   fx.fillStyle='#fffceb';fx.beginPath();fx.arc(x,y,1.1+i%3*.43,0,Math.PI*2);fx.fill();
  }
  fx.restore();
 }
 let last=false;
 function reset(){
  if(!last)return;
  leaves.reset();curtain.reset();flowers.reset();fx.clearRect(0,0,350,561);last=false;
 }
 function draw(p,lighting){
  if(!p.active){reset();return}
  leaves.draw(p.leaves,p.twig,0);curtain.draw(p.cloth,p.hem,0);flowers.draw(p.stem,p.bell,p.bud);light(p,lighting);last=true;
 }
 return {sample,draw,reset};
})
