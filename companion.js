(function createCompanion(actor){
 'use strict';
 // All times are supplied by the caller. No timer, DOM access or message data.
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const screen=actor?.direction('screen')||[-6,3.1,4.2,3.3];
 const up=[0,0,0,0],down=actor?.direction('input')||[-3,9.5,4.8,10];
 const windowView=[-6,.4,-1.2,.6];
 let from=screen,to=screen,start=0,duration=1,mode='read',last=0;
 let typing,hello,returning,away,looked,point,fade,stars,busy;
 function reset(t){
  hello=typing=returning=away=fade=stars=-Infinity;
  busy=looked=false;point=null;last=t;
 }
 reset(0);
 function wake(t){last=t;looked=false;away=-Infinity;point=null}
 function greet(t){wake(t);hello=t}
 function input(t,composition=false){
  wake(t);hello=returning=-Infinity;
  typing=t+(composition?12000:1750);
 }
 function pointer(t,x,y){
  const distance=Math.hypot(x,y);
  if(distance>1.15){point=null;return}
  wake(t);hello=-Infinity;
  const scale=1/Math.max(.48,distance);
  point={x:x*scale*8,y:y*scale*6,until:t+1900};
 }
 function signal(t,on,confirmed=false){
  if(on===busy)return;
  wake(t);busy=on;hello=typing=fade=stars=returning=-Infinity;
  if(!on){returning=t;fade=t;if(confirmed)stars=t}
 }
 function sample(t,{interactive=true,still=false,focused=true}={}){
  let goal=screen,next='read',ms=420;
  if(still||!interactive||!focused){
   next='quiet';const active=busy;reset(t);busy=active;ms=300;
  }else if(point&&t<point.until&&t>=typing&&t-returning>=620){
   // A brief glance can coexist with the independent busy ring.
   next='follow';ms=110;
   goal=screen.map((v,i)=>v+(i%2?point.y:point.x));
  }else if(busy){
   next='think';goal=up;ms=340;last=t;
  }else if(t<typing){
   next='input';goal=down;ms=290;last=t;
  }else if(t-returning<620){
   next='return';ms=520;
  }else if(t-hello<1570){
   next='hello';goal=t-hello<200?screen:up;ms=390;
  }else{
   if(!looked&&t-last>=90000){looked=true;away=t}
   if(t-away<2900){next='window';goal=windowView;ms=740}
   else if(mode==='window')ms=660;
  }
  // A moving target changes every frame. Ease linearly in time at the start
  // of each retarget so rapid pointer events do not stall both irises.
  const mix=mode==='follow'?1-Math.pow(1-Math.min(1,Math.max(0,(t-start)/duration)),2):smooth((t-start)/duration);
  let gaze=from.map((v,i)=>v+(to[i]-v)*mix);
  if(still||!interactive){from=to=gaze=up;start=t}
  else if(goal.some((v,i)=>v!==to[i])){
   from=gaze;to=goal;start=t;duration=ms;
  }
  mode=next;
  const burst=(t-stars)/900;
  return {mode,gaze,quick:t-start<duration||t-fade<430||burst<1,
   alpha:busy?1:1-smooth((t-fade)/(burst<1?190:410)),burst};
 }
 let collapse=null;
 function fold(start){collapse=start}
 function paint(status,p,t,dark=false){
  const k=collapse==null?0:Math.min(1,(performance.now()-collapse)/205);
  if(k>0)p={...p,alpha:1-smooth(k),burst:2};
  const x=804,y=94;
  status.clearRect(x-76,y-76,152,152);
  if(p.alpha>0){
   status.save();status.translate(x,y);status.scale(1-k*.82,1-k*.82);
   status.strokeStyle=dark?'#1b2441':'#f4f6ff';status.globalAlpha=p.alpha*(dark?.78:.82);status.lineWidth=19;
   status.beginPath();status.arc(0,0,23.5,0,Math.PI*2);status.stroke();
   status.rotate(t*.0028);status.lineCap='round';status.lineWidth=6.5;
   for(let i=0;i<12;i++){
    status.rotate(Math.PI/6);
    status.strokeStyle=dark?(i<6?'#a1d9ff':'#d1c2ff'):(i<6?'#3577ae':'#6b53a5');
    status.globalAlpha=p.alpha*((dark?.36:.29)+.052*i);
    status.beginPath();status.moveTo(0,-19);status.lineTo(0,-28);status.stroke();
   }status.restore();
  }
  const u=p.burst;
  if(u>=0&&u<1)for(let i=0;i<7;i++){
   const a=i*Math.PI*2/7,r=4.6*(1-u),d=22+40*(1-(1-u)**2);
   status.save();status.translate(x+Math.cos(a)*d,y+Math.sin(a)*d);
   status.globalAlpha=.94*(1-u)*smooth(u*9);status.fillStyle=dark?'#e2eeff':'#49348c';status.beginPath();
   for(let j=0;j<8;j++){const b=j*Math.PI/4,k=j%2?r*.26:r;status.lineTo(Math.cos(b)*k,Math.sin(b)*k*1.24)}
   status.closePath();status.strokeStyle=dark?'#25203f':'#fffaff';status.lineWidth=1.8;status.lineJoin='round';status.stroke();status.fill();status.restore();
  }
 }
 return {fold,reset,wake,greet,input,pointer,leave:()=>{point=null},signal,sample,paint};
})
