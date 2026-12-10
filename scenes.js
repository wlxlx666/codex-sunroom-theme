(function paintScene(c,original,phase,crop=null){
 // All masks use original artwork coordinates. One canvas feeds every moving patch.
 const w=crop?1122:c.width,h=crop?1402:c.height,g=c.getContext('2d');
 if(crop){g.translate(-crop.x,-crop.y);g.drawImage(original,crop.x,crop.y)}
 else g.drawImage(original,0,0,w,h);
 if(phase==='day')return;
 const night=phase==='night',eve=phase==='sunset';
 const path=d=>new Path2D(d);
 const wash=(color,mode='multiply',opacity=1)=>{
  g.globalCompositeOperation=mode;g.globalAlpha=opacity;g.fillStyle=color;g.fillRect(0,0,w,h)
 };
 const ramp=(grad,...colors)=>{colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));return grad};
 const line=(x,y,X,Y,...colors)=>ramp(g.createLinearGradient(x,y,X,Y),...colors);
 const glow=(x,y,r,color,power)=>wash(ramp(g.createRadialGradient(x,y,0,x,y,r),color,color+'00'),'screen',power);
 const panes=path('M417 0H958V779H251V278Q367 139 417 0Z M159 397L193 352V469L146 457Z M140 493L193 505V589Q140 566 109 605Z M1017 0H1053V142L1017 167Z M1017 211L1053 190V439L1017 453Z M1017 493L1053 481V725L1017 715Z');
 const headOutline='M255 810Q255 749 298 722Q264 763 307 781Q306 733 354 676Q301 688 295 658Q318 687 361 647C316 621 332 552 374 443L355 426 334 387 338 362 333 341 345 315 347 300 365 277 371 251 367 233 370 224Q368 212 344 192Q384 187 410 241L422 274 412 347Q432 300 466 277Q448 228 497 206Q524 196 558 218L543 204Q535 178 561 167Q571 138 608 150Q638 143 648 175Q680 190 657 222L650 233Q700 242 737 282L716 239 711 212Q710 151 775 126Q741 167 771 206L791 221 792 232 813 249 816 274 827 292 820 320 823 343Q879 410 900 457Q913 492 891 517Q944 578 966 530Q963 570 918 560Q994 683 918 700Q1006 786 930 835L1060 1000H120Z';
 const head=path(headOutline);
 const holes=path('M485 264Q500 200 565 231Q517 243 485 264Z M378 479Q341 553 349 588Q355 607 375 605Z M839 391Q895 451 885 504Q926 490 839 391Z M883 542Q977 629 916 676L895 671Z M316 775Q317 731 368 686L353 741Z');
 g.save();
 wash(night?line(220,250,780,1190,'#818fca','#656eaa','#434777'):eve?line(1030,290,240,1110,'#ffdfcf','#e5c7dd','#9685bc'):line(0,220,790,1170,'#ffede5','#e6def7','#a39bd0'));
 // A cool ambient floor preserves the detail in the deepest ink.
 if(night)wash('#253262','screen',.28);
 if(!crop){
 g.save();g.clip(panes);
 const cut=path('M0 0H1122V1402H0Z');cut.addPath(head);cut.addPath(holes);g.clip(cut,'evenodd');
 const sky=night?line(0,0,0,800,'#101c4a','#1e376f','#365999','#7686bf'):
  eve?line(0,0,0,705,'#78599c','#ce829d','#ffb080','#ffda9c'):
  line(0,0,0,716,'#8ac7f8','#dbcbfa','#ffbdcd','#ffdfb4');
 wash(sky,'source-over',night?.91:.78);
 // Recover cloud and leaf detail from the existing view through the glass.
 g.globalCompositeOperation='overlay';g.globalAlpha=night?.21:.38;g.drawImage(original,0,0);
 if(night){
  glow(886,165,250,'#7da6ff',.27);
  let seed=145;const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<126;i++){
   const x=1122*random(),y=637*random(),r=.55+random()*1.5;
   g.globalAlpha=.38+.58*random();g.fillStyle='#e1eeff';g.beginPath();g.arc(x,y,r,0,7);g.fill();
   if(i%6===0){g.fillRect(x-.55,y-r*3,1.1,6*r);g.fillRect(x-r*2,y-.55,4*r,1.1)}
  }
 }else{
  const x=eve?910:291,y=eve?401:495;
  glow(x,y,324,'#ffb458',.96);glow(x,y,104,'#ffdc91',.87);
  g.globalAlpha=.9;g.fillStyle='#fff6cc';g.beginPath();g.arc(x,y,eve?30:23,0,7);g.fill();
 }
 g.restore();
 }
 // Backlight caught on the horns, cloud, strands and wings.
 g.save();g.clip(head);
 if(night){
  // Bring the original catchlights back through a feathered oval.
  const face=document.createElement('canvas');face.width=520;face.height=554;
  const f=face.getContext('2d');
  f.drawImage(original,(crop?.x||0)-350,(crop?.y||0)-104);
  f.globalCompositeOperation='destination-in';
  f.fillStyle=ramp(f.createRadialGradient(256,370,82,256,370,194),'#ffffffa8','#ffffff63','#ffffff00');
  f.fillRect(0,0,520,554);
  g.globalCompositeOperation='source-over';g.globalAlpha=.83;g.drawImage(face,350,104);face.width=face.height=0;
 }
 glow(618,469,night?218:268,night?'#f6c7c6':'#ffe6d9',night?.14:.25);
 glow(590,183,107,'#ceddff',night?.42:.2);
 if(!crop){
 const rim=night?'#a6eaff':eve?'#ffb54f':'#ffd377';
 const side=night||eve;
 g.strokeStyle=line(310,0,915,0,...(side?[rim+'20',rim+'66',rim]:[rim,rim+'77',rim+'18']));
 g.globalCompositeOperation='screen';g.lineJoin='round';
 for(const [blur,width,alpha] of [[15,48,.48],[3,13,.82],[0,4,.94]]){
  g.filter=blur?'blur('+blur+'px)':'none';g.lineWidth=width;g.globalAlpha=alpha;g.stroke(path(headOutline.split('L1060')[0]))
 }
 }
 g.restore();
 if(!crop){
 g.save();g.clip(path('M0 0H419Q357 163 250 278L160 392Q136 516 84 651L0 805Z'));
 wash(line(12,20,255,217,...(night?['#454783','#93bcfa']:eve?['#9879ae','#ffad85']:['#cfbeec','#ffe7be'])),'multiply',.69);
 glow(246,313,320,night?'#7daaff':eve?'#ff9766':'#ffd37d',.62);g.restore();
 // Window bars cast oblique shadows across the sill. Keep them off the face.
 g.save();g.clip(path('M0 835L252 780 264 792 215 851 70 971H0Z M960 773L1084 815 1122 812V989L1034 891 962 834Z'));
 wash(line(0,770,0,925,night?'#87c4ff':eve?'#ffac57':'#ffe29f','#a680d000'),'screen',.74);
 g.globalCompositeOperation='multiply';g.fillStyle=night?'#3c4b83':'#84699f';g.globalAlpha=.52;g.filter='blur(4px)';
 g.fill(path(eve?'M1122 805L790 926H720L1090 805Z M222 786L0 844V863L250 787Z':'M0 804L325 889V928L0 822Z M966 776L1122 830V860L966 786Z'));
 g.restore();
 }
 if(night){
  // Warm light from below the vase, moonlight from the upper right.
  glow(50,881,438,'#ff963e',.78);glow(102,812,157,'#ffde96',.4);
  glow(378,833,325,'#ff9057',.38);glow(1012,371,275,'#75aaff',.35);
  glow(285,1268,463,'#eb7155',.29);
 }else if(eve){
  glow(1026,511,373,'#ff8e33',.7);glow(981,890,351,'#ffb345',.42);
  glow(90,755,211,'#ffad83',.51);
 }else{
  glow(115,584,437,'#ffcb70',.62);glow(239,879,383,'#ffb388',.35);
 }
 g.restore();
 if(crop)return;
 // At eye level the scene consists of multiply, screen and a masked mix
 // with the source. These are affine per channel. Sample both endpoints
 // once, so moving eyes need only two tiny composites, not a full relight.
 return function eyeLight(x,y,width,height){
  function endpoint(color){
   const tile=document.createElement('canvas');tile.width=width;tile.height=height;
   const brush=tile.getContext('2d',{willReadFrequently:true});
   brush.fillStyle=color;brush.fillRect(0,0,width,height);
   const out=document.createElement('canvas');out.width=width;out.height=height;
   paintScene(out,tile,phase,{x,y});
   return out;
  }
  const floor=endpoint('#000'),gain=endpoint('#fff');
  const k=gain.getContext('2d');
  k.setTransform(1,0,0,1,0,0);k.globalCompositeOperation='difference';k.drawImage(floor,0,0);
  return {gain,floor};
 };
})
