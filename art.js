'use strict';
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d',{alpha:false});
let W, mid, horizon, focal;
const H=360, ink='#161828', cream='#fff7da';
function resize(){
  W=canvas.width=Math.round(H*innerWidth/innerHeight);
  canvas.height=H;
  mid=W/2;
  ctx.imageSmoothingEnabled=false;
}
resize();
addEventListener('resize',resize);
function box(x,y,w,h,col){
  ctx.fillStyle=col;
  ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function poly(col,...p){
  ctx.fillStyle=col;
  ctx.beginPath();
  for(let i=0;i<p.length;i+=2)ctx.lineTo(Math.round(p[i]),Math.round(p[i+1]));
  ctx.fill();
}
function noise(i){
  let x=Math.imul(i|0,0x45d9f3b);
  x=Math.imul(x^(x>>>16),0x45d9f3b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function disc(x,y,r,color){
  for(let k=-r;k<=r;k++){
    const dx=Math.round(Math.sqrt(r*r-k*k));
    box(x-dx,y+k,2*dx+1,1,color);
  }
}
const skies=[
 ['#2852a1','#8985cf','#ff9680','#ffdc88','#a4648a','#673f70','#373458','#161f38'],
 ['#145387','#3aa2d5','#94dbef','#ffe9b8','#6c93a8','#497c8a','#295665','#173344'],
 ['#151b4e','#403c89','#bc67aa','#ff927d','#805895','#4f417e','#302d57','#141d3b']
];
function landscape(t,shift,track){
  const s=skies[track], y=horizon;
  const grad=ctx.createLinearGradient(0,0,0,y);
  s.slice(0,4).forEach((col,i)=>grad.addColorStop(i/3,col));
  box(0,0,W,H,grad);
  const sun=mid-(W<330?-W*.19:Math.min(W*.36,238))-shift*.17;
  const sy=y-35;
  const glow=ctx.createRadialGradient(sun,sy,19,sun,sy,100);
  glow.addColorStop(0,'#fff093aa');glow.addColorStop(1,'#ffb23500');
  box(0,0,W,y,glow);
  disc(sun,sy,24,'#fffbb3');
  for(let i=0;i<34;i++){
    const x=(noise(i*3+9)*(W+220)+t*(.7+noise(i))-shift*.22+W+220)%(W+220)-110;
    const cy=12+noise(i+136)*(y-31), r=3+noise(i+890)*10;
    const color=track===1?'#fff5de':cy<y*.45?'#ffa6a1':'#ffce94';
    for(let j=0;j<12;j++){
      const n=noise(i*13+j);
      box(x+(j-6)*r,cy-r*n,2*r,Math.ceil(r*n)+1,color);
      box(x+(j-6)*r,cy-r*n+3,2*r,Math.max(1,r*n-2),track===1?'#c2e6ef':cy<y*.45?'#c87ead':'#ff9b80');
    }
    box(x-8*r,cy+4,7*r,1,color);
  }
  for(let l=0;l<3;l++){
    for(let x=0;x<W;x+=2){
      const a=x+shift*(.32+l*.25)+l*171;
      const top=y-20+l*11+9*Math.sin(a/49)+5*Math.sin(a/23)+2*Math.sin(a/8);
      const h=l===2?noise(a|0)*8:noise(a|0)*2;
      box(x,top-h,2,y-top+h+14,s[l+4]);
    }
  }
  box(0,y+7,W,H,track===1?'#5ea4be':'#ae7297');
  for(let i=0;i<245;i++){
    const x=noise(i+42)*W;
    box(x,y+7+noise(86+i)*126,3+noise(i)*21,1,Math.abs(x-sun)<30?'#ffcd90':s[5]);
  }
  for(let i=0;i<6;i++){
    const x=mid-106+i*9+t%70-shift*.3, a=y-53+Math.sin(i)*6-i;
    box(x,a,2,1,ink);box(x+2,a+1,1,1,ink);box(x+3,a,2,1,ink);
  }
}
function pine(x,y,h,track,id){
  if(x+h*.26<0||x-h*.26>W)return;
  if(h<34){
    poly(skies[track][7],x,y-h,x-h*.18,y,x+h*.18,y);
    return;
  }
  const dark=skies[track][7], light=['#493251','#295555','#38315b'][track];
  const w=h*(.12+noise(id)*.12);
  box(x-h*.024,y-h*.85,h*.048,h*.86,dark);
  for(let i=0;i<7;i++){
    const a=y-h+i*h*.1, r=w*(.33+i*.11);
    poly(dark,x,a,x-r,a+h*.26,x,a+h*.225,x+r,a+h*.26);
    poly(light,x,a,x-r,a+h*.26,x-r*.45,a+h*.2,x-r*.43,a+h*.23);
    for(let j=0;j<6;j++){
      const sign=j%2?1:-1;
      box(x+sign*r*(.4+j*.11)-r*.14,a+h*(.12+j*.026),r*.28,h*.03,dark);
    }
  }
}
function cabin(x,y,h){
  const u=h/48;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(u,u);
  box(-29,-29,58,29,'#932e39');
  for(let j=-28;j<28;j+=4)box(j,-27,1,27,'#c44939');
  box(-28,-26,2,26,cream);box(26,-26,2,26,cream);
  box(13,-46,5,13,ink);
  poly('#4a3144',-34,-25,-15,-46,16,-46,34,-25);
  poly('#ef6840',-34,-25,-15,-46,5,-25);
  poly('#9f2d30',-30,-25,-15,-42,0,-25);
  box(-34,-26,68,2,cream);
  box(-23,-19,16,19,ink);box(-16,-19,1,19,'#ffb173');
  for(let i=1;i<20;i+=12){
    box(i,-19,8,10,cream);box(i+1,-18,6,8,'#ff9d39');box(i+3,-18,1,9,ink);
  }
  ctx.restore();
}
function flag(x,y,h,side,t){
  box(x,y-h,h*.026,h,ink);
  for(let j=0;j<12;j++){
    const a=x+side*h*j*.041,b=y-h+Math.sin(t*4-j*.51)*h*.02;
    box(a,b,h*.049,h*.29,j===4||j===5?'#25458b':cream);
    box(a,b+h*.113,h*.049,h*.066,'#25458b');
  }
}
function board(x,y,h,dir){
  box(x-h*.06,y-h,h*.12,h,ink);
  const b=y-h, w=h*.57;
  box(x-w*.5,b,w,w,ink);
  box(x-w*.44,b+w*.06,w*.88,w*.88,'#ffbf2c');
  for(let i=0;i<2;i++){
    const a=x+dir*w*(i*.36-.35);
    poly(ink,a,b+.13*w,a+.21*w*dir,b+.13*w,a+.48*w*dir,b+.5*w,a+.21*w*dir,b+.87*w,a,b+.87*w,a+.26*w*dir,b+.5*w);
  }
}
// Rear sprite coordinates are in pixels relative to the centre of the axle.
function auto(x,y,width,index,turn,brake,number){
  const [shine,body,red,shade]=cars[index].paint;
  const white='#fff2ca', chrome='#a9b1b8', glass='#252c49', blue='#53608b';
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(width/96,width/96);
  box(-50,-4,100,5,'#4e2837');
  box(-43,-19,86,15,ink);
  for(const sign of [-1,1]){
    const a=sign===1?29:-43;
    box(a,-22,14,22,'#100f1c');
    for(let j=1;j<14;j+=4)box(a+j,-8,2,7,'#29202c');
    box(a,-12,14,8,shade);
  }
  ctx.transform(1,0,turn*.11,1,0,0);
  const roof=index===1?-55:index===2?-43:-50;
  box(-1,roof-8,1,10,ink);
  poly(ink,-44,-10,-44,-32,-36,-35,-30,roof,-25,roof-2,25,roof-2,30,roof,36,-35,44,-32,44,-10);
  poly(body,-42,-14,-42,-31,-35,-34,-29,roof+1,29,roof+1,35,-34,42,-31,42,-14);
  poly(glass,-32,-32,-27,roof+4,27,roof+4,32,-32);
  poly(blue,-30,-33,-26,roof+5,9,roof+5,-12,-33);
  poly('#8385a6',-29,-34,-26,roof+6,-16,roof+6,-23,-34);
  for(const a of [-21,9])box(a,-37,12,6,ink);
  for(const side of [-1,1]){
    const a=side*43;
    box(a-5,-37,10,5,ink);box(a-4,-37,8,3,body);
    box(a-3,-37,6,1,shine);
    box(side*29-2,roof,4,8,ink);
  }
  box(-36,roof-2,72,5,ink);box(-35,roof-2,70,2,shine);box(-34,roof,68,1,red);
  box(-39,-32,78,3,shine);
  box(-42,-30,84,17,red);
  box(-39,-30,78,8,body);
  box(-43,-19,86,7,shade);
  box(-42,-17,84,3,red);
  box(-38,-13,76,3,ink);
  for(const a of [-24,18]){
    box(a,-32,6,18,white);box(a,-18,6,4,chrome);
    box(a+7,-32,2,18,white);
  }
  box(-41,-28,82,9,ink);
  for(const a of [-39,20]){
    box(a,-27,19,6,brake?'#fff296':'#ef2535');
    box(a,-27,19,2,brake?'#ffffff':'#ff9471');
    box(a+(a<0?0:14),-27,5,6,'#ff9f28');
    box(a+6,-26,1,5,shade);box(a+12,-26,1,5,shade);
    box(a,-23,18,1,shade);
  }
  box(-12,-27,24,7,white);box(-12,-27,3,7,'#376cca');
  ctx.fillStyle=ink;ctx.font='bold 6px monospace';ctx.textAlign='center';ctx.fillText('FIN-'+number,1,-21);
  box(-4,-31,8,2,ink);box(-2,-31,4,1,white);
  box(-16,-13,32,4,ink);box(25,-11,8,4,chrome);box(26,-10,6,2,ink);
  box(-40,-18,9,2,white);box(31,-18,9,2,white);
  ctx.restore();
}
