(function createCharacter(ctx,art,original){
 'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x)), ease=x=>(x=clamp(x),x*x*(3-2*x));
 const mix=(a,b,t)=>a+(b-a)*t;
 const path=s=>new Path2D(s);
 const region=[476,410,276,152];
 const [rx,ry,rw,rh]=region;
 const light=art.eyeLight?.(...region);
 const tile=light?document.createElement('canvas'):null;
 if(tile){tile.width=rw;tile.height=rh}
 const brush=tile?tile.getContext('2d'):ctx;
 if(tile)brush.translate(-rx,-ry);
 const eyeSource=light&&original?original:art;
 const fill=(p,c)=>{brush.fillStyle=c;brush.fill(p)};
 const stroke=(p,c,w)=>{brush.strokeStyle=c;brush.lineWidth=w;brush.stroke(p)};
 const eyeRestore=(x,y,w,h)=>brush.drawImage(eyeSource,x,y,w,h,x,y,w,h);
 const ramp=(g,...colors)=>{colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g};
 const restore=(x,y,w,h)=>ctx.drawImage(art,x,y,w,h,x,y,w,h);
 // All curves run from the ear toward the nose. Each lash and lid shares both canthi.
 const eyes=[
  {
   upper:[502,532, 503,508,535,473,565.5,490],
   lower:[502,532, 518,559,550,543,569,528],
   shut:[497,534, 516,548,549,536,568,519],
   skin:'M487 539 Q489 533 489 518 L494 511 Q496 499 510 489 Q518 480 535 477 Q555 473 567 484 L574 506 Q579 524 568 532 Q540 553 518 550 Q499 545 487 539Z',
   iris:'M520.2 497 C520 483 544 478 555 487 C565 493 574 519 565 526 Q554 538 539 532 Q521 524 520.2 497Z',
   texture:'M520 498 Q538 481 556 488 L574 502 L573 540 L518 540Z',
   bbox:[516,479,60,60],front:['M549 465 Q562 487 585 493 L579 463Z'],
   crease:'M501 501 Q520 464 556 473', dx:[0,-6,-3],dy:[0,3.1,9.5]
  },{
   upper:[725,458, 716,442,669,431,647.5,462],
   lower:[725,458, 727,487,700,496,675,492],
   shut:[727,464, 719,484,683,491,657,477],
   skin:'M642 459 Q647 433 673 428 Q695 424 716 431 L728 441 L744 449 L744 454 L731 464 Q722 500 672 495 Q650 490 642 459Z',
   iris:'M655 454 Q657 438 683 441 C700 441 708 473 697 483 Q684 495 669 485 C660 478 654 464 655 454Z',
   texture:'M654 455 Q669 438 690 443 L706 449 L708 495 L650 495Z',
   bbox:[649,436,60,60],front:[],
   crease:'M644 446 Q657 423 690 429',dx:[0,4.2,4.8],dy:[0,3.3,10]
  }
 ];
 for(const e of eyes){
  for(const k of ['skin','iris','texture','crease'])e[k]=path(e[k]);
  e.front=e.front.map(path);
 }
 function eye(index,b,gx,gy){
  const ctx=brush,restore=eyeRestore;
  const e=eyes[index],sign=index?-1:1;
  if(!b&&!gx&&!gy)return;
  const up=e.upper.map((v,i)=>mix(v,e.shut[i],b));
  const low=e.lower.map((v,i)=>mix(v,e.shut[i],b*(.48+.52*b)));
  const [x,y,a,d,c,f,u,v]=up;
  const [lx,ly,l1,l2,l3,l4,ex,ey]=low;
  const open=new Path2D();
  open.moveTo(x,y);open.bezierCurveTo(a,d,c,f,u,v);
  open.quadraticCurveTo((index?u:ex)+sign*(index?0:7)*(1-b),mix(v,ey,index?.88:.45),ex,ey);
  open.bezierCurveTo(l3,l4,l1,l2,x,y);open.closePath();
  const [X,Y,W,H]=e.bbox;
  ctx.save();
  if(b>0){
   const grad=ramp(ctx.createLinearGradient(X,Y-5,X+8,Y+68),'#ffeff2','#ffecef','#fff3f4','#fff0f1');
   ctx.save();ctx.globalAlpha=ease(b/.085);fill(e.skin,grad);
   stroke(e.crease,'#ce7c8975',1.1);
   if(index){
    fill(path('M727 442 L731 444 L744 447 L745 455 L730 464 Q730 452 727 442Z'),'#faf4ff');
    stroke(path('M723.5 433 Q732 454 728 475'),'#b69abd',1.1);
    stroke(path('M734 440 Q737 457 733 467'),'#d6c6e297',.8);
    fill(path('M685 426 Q694 440 706 445 Q697 438 692 426Z'),'#fff8ff');
    stroke(path('M685 426 Q694 440 706 445'),'#c4aaca',.9);
   }else{
    fill(path('M485 515 Q490 539 502 551 L482 535Z'),'#f6f1ff');
    stroke(path('M490 500 Q489 534 501 550'),'#b68ba9',1.25);
    fill(path('M491 486 Q494 503 505 507 Q501 502 500 486Z'),'#fcf8ff');
    stroke(path('M491 486 Q494 503 505 507'),'#ae829e',.95);
    stroke(path('M496 480 Q495 498 505 507'),'#ddc6de',.9);
    fill(path('M509 479 Q514 492 522 498 Q517 490 517 479Z'),'#fffcff');
    stroke(path('M509 479 Q514 492 522 498'),'#bc9cb4',1);
    stroke(path('M517 472 Q515 486 522 498'),'#dbc3d5',.9);
   }
   ctx.restore();
  }
  if(b<.996){
   ctx.save();ctx.clip(open);
   if(!b)ctx.globalAlpha=ease(Math.hypot(gx,gy)/1.6);
   ctx.fillStyle='#fffafd';ctx.fillRect(X-28,Y-14,W+58,H+45);
   // Reconstruct only the narrow iris cap hidden by the original lashes.
   ctx.save();ctx.translate(gx,gy);ctx.clip(e.iris);
   fill(e.iris,ramp(ctx.createLinearGradient(X,Y,X,Y+46),'#524070','#947dbd','#cec0ee'));
   stroke(e.iris,'#584476',2.6);
   ctx.clip(e.texture);restore(X,Y,W,H);ctx.restore();
   ctx.lineCap='round';
   const shadow=new Path2D();shadow.moveTo(x,y);shadow.bezierCurveTo(a,d,c,f,u,v);
   stroke(shadow,'#62478227',15*(1-b)+3);
   stroke(shadow,'#48386922',5);
   ctx.restore();
  }
  if(b>0){
   ctx.save();ctx.globalAlpha=ease(b/.085);
   // Taper at the nose and retain the warm outer corner as the lash rolls over.
   const h=8.5-4.8*b,wing=10-1.6*b;
   const lash=new Path2D();
   lash.moveTo(x-sign*wing,y+sign*3-2*b);
   lash.bezierCurveTo(a-sign*wing,d-h*.87,c,f-h*1.36,u+sign*2,v);
   lash.bezierCurveTo(c,f+.2,a,d+.7,x,y+1);
   lash.quadraticCurveTo(x-sign*3,y+2,x-sign*wing,y+sign*3-2*b);
   fill(lash,ramp(ctx.createLinearGradient(x,y,u,v),'#975768','#563555','#503350','#774254'));
   const edge=new Path2D();edge.moveTo(x,y);edge.bezierCurveTo(a,d,c,f,u,v);
   stroke(edge,'#553457b5',1.25);
   for(const t of [.11,.25,.38]){
    const k=1-t;
    const at=(p,q,r,s)=>k*k*k*p+3*k*k*t*q+3*k*t*t*r+t*t*t*s;
    const px=at(x,a,c,u),py=at(y,d,f,v)-h*.38;
    const sprig=new Path2D();
    sprig.moveTo(px+sign*2,py+1);sprig.quadraticCurveTo(px-sign*4,py-1,px-sign*8,py-5+1.5*b);
    sprig.quadraticCurveTo(px-sign*3,py+1,px,py+2);
    fill(sprig,'#75435dc4');
   }
   if(b<.96){
    ctx.globalAlpha*=1-b;
    const rim=new Path2D();rim.moveTo(ex,ey);rim.quadraticCurveTo(mix(ex,l3,.42),mix(ey,l4,.42)+1,mix(ex,l3,.85),mix(ey,l4,.85));
    stroke(rim,'#a36079ad',.95);
   }
   ctx.restore();
  }
  for(const p of e.front){ctx.save();ctx.clip(p);restore(X-35,Y-22,W+75,H+44);ctx.restore()}
  ctx.restore();
 }
 // Inverse displacement is evaluated only inside soft local envelopes. Pixels are
 // sampled from immutable source each time, so rest never accumulates resampling.
 function patch(x,y,w,h,weights,regions){
  const temp=document.createElement('canvas');temp.width=w;temp.height=h;
  const g=temp.getContext('2d',{willReadFrequently:true});
  g.drawImage(art,x,y,w,h,0,0,w,h);
  const src=g.getImageData(0,0,w,h).data,out=g.getImageData(0,0,w,h),dst=out.data;
  const data=[];
  for(let j=8;j<h-8;j++)for(let i=8;i<w-8;i++){
   const [a,b,c=0]=weights(x+i,y+j);
   const edge=ease((Math.min(i,j,w-1-i,h-1-j)-8)/10);
   if((Math.abs(a)+Math.abs(b)+Math.abs(c))*edge>.001)data.push((j*w+i)*4,a*edge,b*edge,c*edge);
  }
  const m=Float32Array.from(data);
  return (p,q,r=0)=>{
   for(let i=0;i<m.length;i+=4){
    const k=m[i],dx=m[i+1]*p+m[i+3]*r,dy=m[i+2]*q;
    const ix=Math.floor(dx),iy=Math.floor(dy),fx=dx-ix,fy=dy-iy;
    const j=k+4*(iy*w+ix),l=j+w*4;
    for(let ch=0;ch<3;ch++){
     const a=src[j+ch],b=src[l+ch];
     dst[k+ch]=mix(a+(src[j+ch+4]-a)*fx,b+(src[l+ch+4]-b)*fx,fy);
    }
   }
   if(regions)for(const rect of regions)ctx.putImageData(out,x,y,...rect);
   else ctx.putImageData(out,x,y);
  };
 }
 const bell=(x,y,X,Y,w,h)=>ease(1-((x-X)/w)**2-((y-Y)/h)**2);
 const chest=patch(485,610,351,314,(x,y)=>{
  const cloth=bell(x,y,638,748,145,165)*ease((y-620)/42);
  const shoulder=bell(x,y,765,747,67,89);
  const hair=bell(x,y,716,787,42,76)-.76*bell(x,y,544,722,30,52);
  const trim=bell(x,y,774,858,58,55);
  return [-1.1*shoulder,Math.max(4.1*cloth,3.1*shoulder,3*trim),-3.7*hair-2.8*trim];
 });
 const tips=patch(852,482,124,98,(x,y)=>{
  const w=bell(x,y,933,548,68,28)*ease((x-871)/65);
  return [-3.6*w,5.1*w];
 });
 // Wrist pivot, foreshortening and a delayed relaxation at the fingertips.
 // Interpolate the outer contour by height. Keep the fixed cheek and cuff out.
 const strip=[[565,486,488],[582,483,491],[589,478,497],[595,470,508],[599,466,512],
 [614,457,518],[632,451,517],[646,448,506],[663,451,505],[699,459,504],[718,455,499],[738,451,495]];
 const palm=patch(427,561,114,193,(x,y)=>{
  let n=1;
  while(n<strip.length-1&&strip[n][0]<y)n++;
  const a=strip[n-1],b=strip[n],u=clamp((y-a[0])/(b[0]-a[0]));
  const l=mix(a[1],b[1],u),r=mix(a[2],b[2],u);
  const envelope=ease((y-571)/10)*ease((726-y)/29)*ease((x-l+16)/12)*ease((r+13-x)/10);
  const arm=(726-y)/143,tip=ease((650-y)/55);
  return [envelope*(2.55*arm+.006*(x-476)),envelope*(1.42*arm-.012*(x-476)),envelope*.47*tip];
 },[[0,0,114,106],[0,106,99,87]]);
 const leftLocks=patch(252,580,166,234,(x,y)=>{
  const tip=bell(x,y,321,670,79,51);
  const curl=bell(x,y,308,766,60,55);
  return [-5.5*tip-6*curl,6*tip-4.6*curl];
 });
 const rightLocks=patch(840,590,136,222,(x,y)=>{
  const wave=bell(x,y,919,670,59,87)+.72*bell(x,y,932,769,44,54);
  const loose=wave*ease((957-x)/14);
  return [-5.8*loose,4.6*loose];
 });
 // The composer can cover the lower hem. Include the loose upper ruffle,
 // leaving the adjacent curl to leftLocks and anchoring the wrist at x=425.
 const leftCuff=patch(270,754,214,287,(x,y)=>{
  const fold=bell(x,y,356,938,90,132);
  const edge=bell(x,y,389,825,54,65)*ease((427-x)/26);
  const mask=Math.max(ease((x-368)/18),ease((y-814)/21));
  return [(-5.9*fold-4.8*edge)*mask,(4.6*fold+4*edge)*mask];
 },[[98,0,116,60],[0,60,214,227]]);
 const rightCuff=patch(714,924,202,122,(x,y)=>{
  const fold=bell(x,y,837,977,88,63);
  return [-4.7*fold,-3.4*fold];
 });
 const puff=patch(528,133,154,111,(x,y)=>{
  const w=ease((y-137)/11)*ease((233-y)/34)*ease((x-532)/12)*ease((675-x)/10);
  return [.36*w,1.75*w];
 });
 // Interpolate the cloud's own shading just inside the two small eye sockets.
 function cloudBase(x,y){
  const c=document.createElement('canvas');c.width=28;c.height=34;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(art,x-14,y-17,28,34,0,0,28,34);
  const image=g.getImageData(0,0,28,34),a=image.data;
  for(let j=0;j<34;j++)for(let i=0;i<28;i++){
   const k=4*(28*j+i),r=Math.hypot((i-13.5)/11.3,(j-16.5)/14);
   for(let ch=0;ch<3;ch++)a[k+ch]=mix(a[j*112+ch],a[j*112+108+ch],i/27);
   a[k+3]=255*ease((1.15-r)/.19);
  }
  g.putImageData(image,0,0);return c;
 }
 const cloudPads=[cloudBase(575,193),cloudBase(606,199)];
 function cloudEye(x,y,v,amount){
  const lift=ease((233-y)/34);
  ctx.save();ctx.translate(x-.36*v*lift,y-1.75*v*lift);ctx.rotate(.19);
  const fade=ease(amount/.18);
  ctx.globalAlpha=fade;
  ctx.save();ctx.rotate(-.19);ctx.drawImage(cloudPads[x<590?0:1],-14,-17);ctx.restore();
  const h=12.6*(1-amount);
  if(h>.9){
   ctx.save();ctx.scale(1,h/12.6);ctx.rotate(-.19);
   ctx.drawImage(art,x-10,y-14,20,28,-10,-14,20,28);ctx.restore();
  }
  const line=new Path2D();line.moveTo(-9,1);line.quadraticCurveTo(0,8,9,1);
  ctx.globalAlpha=ease((amount-.66)/.31);ctx.lineCap='round';ctx.strokeStyle='#445fb4';ctx.lineWidth=2.3;ctx.stroke(line);
  ctx.restore();
 }
 const names=['up','screen','input'];
 let change=0,from=[0,0,0,0],to=from,target='up',forced=-1e6,cloudForced=-1e6;
 const gaze=t=>from.map((v,i)=>mix(v,to[i],ease((t-change)/187)));
 function look(name,t){
  if(name===target||!names.includes(name))return;
  from=gaze(t);target=name;change=t;
  const i=names.indexOf(name);to=eyes.flatMap(e=>[e.dx[i],e.dy[i]]);
 }
 function blink(dt){return dt<0||dt>312?0:dt<103?ease(dt/103):1-ease((dt-139)/173)}
 const cycles=[2150,6830,11210,11590,17360,22890,26500,32990,37940,43510,43920,49410,54660,59440];
 const clouds=[3970,9890,15760,23900,30500,36520,42040,50700,57200];
 const event=(t,seq,speed=1)=>seq.reduce((v,start)=>Math.max(v,blink((t%63000-start)*speed)),0);
 function pose(t){
  const phase=t*Math.PI*2/4900+.17*Math.sin(t*Math.PI*2/16100);
  return {wrist:.85*Math.sin(phase-.35)+.15*Math.sin(phase*1.65-.45),
   curl:Math.sin(phase-.71),gaze:gaze(t),blink:Math.max(event(t,cycles),blink(t-forced)),
   breath:Math.sin(phase)*.88+.12*Math.sin(phase*2-.6),
   hair:Math.sin(phase-.49)*.83+.17*Math.sin(phase*1.81-.55),
   sleeve:.78*Math.sin(phase-.94)+.22*Math.sin(phase*1.42-.7),
   cloud:Math.sin(t*Math.PI*2/3570)*.84+.16*Math.sin(t*Math.PI*2/5310),
   cloudBlink:Math.max(event(t,clouds,1.27),blink((t-cloudForced)*1.27))};
 }
 let lastEyes=null;
 function drawEyes(p){
  if(!p.blink&&!p.gaze.some(Boolean)){restore(...region);lastEyes=null;return}
  if(!tile||!lastEyes||lastEyes.blink!==p.blink||p.gaze.some((v,i)=>v!==lastEyes.gaze[i])){
   eyeRestore(...region);
   eye(0,p.blink,p.gaze[0],p.gaze[1]);eye(1,p.blink,p.gaze[2],p.gaze[3]);
   if(tile){
    brush.save();
    brush.globalCompositeOperation='multiply';brush.drawImage(light.gain,rx,ry);
    brush.globalCompositeOperation='lighter';brush.drawImage(light.floor,rx,ry);
    brush.restore();
    lastEyes={blink:p.blink,gaze:p.gaze.slice()};
   }
  }
  if(tile)ctx.drawImage(tile,rx,ry);
 }
 function draw(t,override,fabric=true){
  const p=Object.assign(pose(t),override);
  drawEyes(p);
  if(fabric){
   chest(p.breath,p.breath,p.hair);palm(p.wrist,p.wrist,p.curl);tips(p.hair,p.hair);
   leftLocks(p.hair,p.hair);rightLocks(p.hair,p.hair);
   leftCuff(p.sleeve,p.sleeve);rightCuff(p.sleeve,p.sleeve);
  }
  puff(p.cloud,p.cloud);
  if(p.cloudBlink>0){cloudEye(575.2,192.8,p.cloud,p.cloudBlink);cloudEye(605.5,199.2,p.cloud,p.cloudBlink)}
  return p;
 }
 function reset(){
  from=to=[0,0,0,0];target='up';forced=cloudForced=-1e6;
  restore(476,410,276,152);restore(485,610,351,314);restore(852,482,124,98);restore(528,133,154,111);
  restore(427,561,114,193);restore(252,580,166,234);restore(840,590,136,222);
  restore(270,754,214,287);restore(714,924,202,122);
 }
 return {direction:name=>eyes.flatMap(e=>[e.dx[names.indexOf(name)],e.dy[names.indexOf(name)]]),look,draw,reset,pose,blink:t=>{forced=t},cloudBlink:t=>{cloudForced=t},
  active:t=>t-change<200||pose(t).blink>0||pose(t).cloudBlink>0};
})