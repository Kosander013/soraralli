'use strict';
// World axes are east (x), north (z) and up (h), in metres. Only the car rotates.
let course;
const texels=10;
function onRoad(d,lateral=0){
  const n=clamp(d,0,course.length);
  const a=course.path[Math.floor(n)],b=course.path[Math.ceil(n)];
  const f=n%1, yaw=direction(course.track,n);
  return {x:a.x+(b.x-a.x)*f+Math.cos(yaw)*lateral,
    z:a.z+(b.z-a.z)*f-Math.sin(yaw)*lateral+(d-n),yaw};
}
function buildCourse(track){
  const length=routes[track].length;
  const path=[{x:0,z:0}];
  for(let i=1;i<=length;i++){
    const a=direction(track,i-.5), p=path[i-1];
    path.push({x:p.x+Math.sin(a),z:p.z+Math.cos(a)});
  }
  const left=Math.floor(Math.min(...path.map(p=>p.x)))-65;
  const right=Math.ceil(Math.max(...path.map(p=>p.x)))+65;
  const map=document.createElement('canvas'), g=map.getContext('2d');
  map.width=(right-left)*texels;
  map.height=Math.ceil(path[length].z+120)*texels;
  const objects=[];
  course={track,length,path,left,map,objects};
  g.scale(texels,texels);g.translate(-left,50);
  const palette=[
    ['#648849','#789447','#ca784b','#ecac64','#ad5d40','#407e99'],
    ['#30624b','#43724a','#b37a55','#edb675','#94533b','#336787'],
    ['#887395','#b68c98','#945871','#e5a181','#824762','#565789']
  ][track];
  const [field,meadow,soil,edge,rut,water]=palette;
  g.fillStyle=field;g.fillRect(left,-50,right-left,map.height/texels);
  for(let i=0;i<460;i++){
    const x=left+noise(i)*map.width/texels,z=noise(i+128)*map.height/texels-50;
    g.fillStyle=i%13===0?water:meadow;
    g.beginPath();g.ellipse(x,z,3+noise(i*8)*10,3+noise(i*9)*7,i,0,7);g.fill();
  }
  function line(lateral,width,color){
    g.beginPath();
    for(let d=-18;d<=length+22;d++){
      const p=onRoad(d,lateral);
      g.lineTo(p.x,p.z);
    }
    g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.stroke();
  }
  line(0,18,meadow);line(0,10.7,rut);line(0,10.2,edge);line(0,9.65,soil);
  for(const a of [-3.4,-1.7,1.7,3.4])line(a,.44,rut);
  for(let i=0;i<length*50;i++){
    const w=noise(i*13)*18-9;
    const p=onRoad(noise(i*17)*length,w);
    g.fillStyle=Math.abs(w)>5?(i%4?field:'#fad970'):(i%3?rut:edge);
    g.fillRect(p.x,p.z,.08+noise(i)*.18,.13);
  }
  // Bake grain once so gravel stays attached to the ground during motion.
  const pixels=g.getImageData(0,0,map.width,map.height);
  let seed=79;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0;
    const v=(seed>>26)*.65;
    for(let j=0;j<3;j++)pixels.data[i+j]+=v;
  }
  g.putImageData(pixels,0,0);
  for(const d of [0,length]){
    for(let j=-10;j<10;j++)for(let row=0;row<2;row++){
      g.fillStyle=(j+row)%2?ink:cream;
      g.fillRect(onRoad(d).x+j*.5,onRoad(d).z+row*.5,.5,.5);
    }
  }
  function add(type,d,lane,size=1){
    const pos=onRoad(d,lane);
    if(type==='pine'||type==='cabin'){
      const radius=type==='pine'?8:10;
      if(!clearsRoad(pos,path,radius))return;
      const pixel=4*(Math.floor((pos.z+50)*texels)*map.width+Math.floor((pos.x-left)*texels));
      if(pixels.data[pixel+2]>pixels.data[pixel+1])return;
    }
    objects.push({...pos,type,size,id:objects.length});
  }
  for(const side of [-1,1]){
    for(let d=-12;d<length+12;d++){
      if(d%2===0)add('pine',d,side*(10+noise(d+52*side)*12),3+noise(d+side)*5);
      if(d%8===0)add('post',d,side*5.25);
      if(d%56===8)add('flag',d,side*6.8,side);
      if(d%91===26)add('cabin',d,side*13,5);
      if(d%39<8&&d>=0&&d%2===1)add('fan',d,side*(7+noise(d+side)));
      if(d%11===5&&side*curvature(track,d)<-.034)add('board',d,side*5.9,-side);
    }
  }
}
function elevation(z){
  return (1.3+course.track*.4)*Math.sin(z/13)+.58*Math.sin(z/6);
}
function spectator(x,y,k,id,t){
  const shirt=['#ff5639','#3075da','#fff2c4','#d53670','#ffba22'][id%5];
  ctx.save();ctx.translate(x,y);ctx.scale(k/12,k/12);
  box(-4,-9,3,9,ink);box(1,-9,3,9,ink);box(-5,-17,10,10,shirt);
  box(-3,-22,6,6,'#ffb37c');box(-4,-23,8,3,ink);
  for(const a of [-1,1]){
    const h=Math.sin(t*5+id)*5;
    box(a*6-1,-16+h,3,7,shirt);box(a*6-1,-18+h,3,3,'#ffba88');
  }
  ctx.restore();
}
function drawStage(r,t,brake){
  if(course?.track!==r.track)buildCourse(r.track);
  const {map,left,objects,track}=course;
  const car=onRoad(r.d,r.x);
  const zoom=clamp(W/32,7.6,16);
  const cx=mid-Math.sin(car.yaw)*Math.min(W*.12,58);
  const ground=elevation(car.z);
  function project(x,z,h=0){
    const dz=z-car.z, k=zoom/(1+dz*.012);
    return {x:cx+(x-car.x)*k,y:212-(dz*.56+(elevation(z)-ground+h)*.83)*k,k};
  }
  box(0,0,W,H,skies[track][7]);
  // Scan the height field along the fixed camera axis, far to near.
  let lastY=Math.max(0,Math.round(project(car.x,car.z+60).y));
  for(let j=240;j>=-120;j--){
    const z=car.z+j/4, p=project(car.x,z);
    if(p.y<0)continue;
    const y=Math.round(p.y);
    if(lastY<y){
      const size=W/p.k;
      ctx.drawImage(map,(car.x-cx/p.k-left)*texels,(z+50)*texels,
        size*texels,2.5,0,lastY,W,y-lastY+1);
    }
    lastY=y;
    if(y>H)break;
  }
  const visible=[];
  function queue(item){
    if(item.z<car.z-26||item.z>car.z+55)return;
    const p=project(item.x,item.z);
    if(p.x<-p.k*8||p.x>W+p.k*8||p.y<0)return;
    visible.push({...item,p});
  }
  objects.forEach(queue);
  r.bots.forEach((bot,i)=>{
    if(bot.d<course.length+14){
      const pos=onRoad(bot.d,bot.x);
      queue({...pos,type:'car',yaw:pos.yaw+(bot.yaw??0),index:bot.car??(r.car+i+1)%3,id:bot.net?0:i+1,v:bot.v,name:bot.name});
    }
  });
  queue({...car,type:'car',yaw:car.yaw+r.yaw,index:r.car,id:7,v:r.v});
  for(const o of visible.sort((a,b)=>b.z-a.z)){
    const {x,y,k}=o.p;
    const h=k*o.size;
    ctx.globalAlpha=clamp((y-1)/65,0,1);
    if(o.type!=='car'&&o.z<car.z&&Math.abs(cx-x)<k*5&&y-8*k<212)ctx.globalAlpha*=.12;
    switch(o.type){
      case 'pine':pine(x,y,h,track,o.id);break;
      case 'cabin':cabin(x,y,h);break;
      case 'flag':flag(x,y,k*3.8,o.size,t);break;
      case 'fan':spectator(x,y,k,o.id,t);break;
      case 'board':board(x,y,k*2,o.size);break;
      case 'post':box(x,y-k,k*.15,k,cream);box(x,y-k*.9,k*.15,k*.29,ink);break;
      case 'car':
        vehicle(o,project,o.id===7&&brake,t);
        if(o.name){
          ctx.font='bold 11px Arial';ctx.textAlign='center';
          ctx.lineWidth=3;ctx.strokeStyle=ink;ctx.strokeText(o.name,x,y-k*2.6);
          ctx.fillStyle=cream;ctx.fillText(o.name,x,y-k*2.6);
        }
        break;
    }
  }
  ctx.globalAlpha=1;
  const fog=ctx.createLinearGradient(0,0,0,100);
  fog.addColorStop(clamp(project(car.x,car.z+60).y/100,0,.9),skies[track][7]);fog.addColorStop(1,'#14183300');
  box(0,0,W,100,fog);
}
