'use strict';
function vehicle(o,project,braking,t){
  const [shine,body,red,shade]=o.id===3?['#ffffff','#ebede4','#bcc1cc','#656980']:cars[o.index].paint;
  const sin=Math.sin(o.yaw),cos=Math.cos(o.yaw);
  const height=o.index===1?1.7:o.index===2?1.32:1.52;
  const tail=o.index===1?-1.85:-1.45;
  function point(a,b,h){
    const p=project(o.x+a*cos+b*sin,o.z+b*cos-a*sin,h);
    return [p.x,p.y];
  }
  function face(color,...points){poly(color,...points.flatMap(q=>point(...q)))}
  function level(c,x1,z1,x2,z2,y){
    face(c,[x1,z1,y],[x2,z1,y],[x2,z2,y],[x1,z2,y]);
  }
  if(o.v>7){
    const alpha=ctx.globalAlpha;
    for(let i=0;i<32;i++){
      const life=(t*2.7+noise(i))%1;
      const [x,y]=point((i%2?1:-1)*(.78+life*noise(i+9)),-2-life*o.v*.21,life*.46);
      ctx.globalAlpha=alpha*(1-life)*.65;
      box(x,y,2+life*6,2+life*3,i%2?'#ffd496':'#81482d');
    }
    ctx.globalAlpha=alpha;
  }
  level('#321d30aa',-1.21,-2.27,1.22,2.1,0);
  const side=sin>=0?1:-1;
  const end=cos>=0?-1:1;
  function flank(c,a,b,h,h2){
    face(c,[side,a,h],[side,b,h],[side,b,h2],[side,a,h2]);
  }
  flank(shade,-2.1,2.1,.19,.91);flank(body,-2.1,2.1,.58,.94);
  flank(cream,-2,2,.53,.64);
  flank(cream,-.47,.38,.28,.9);
  if(o.id===7){
    flank(ink,-.24,.19,.68,.77);flank(ink,.04,.19,.42,.71);
  }else flank(red,-.23,.17,.41,.76);
  for(const z of [-1.34,1.34]){
    for(const [radius,color] of [[.45,ink],[.26,'#d4d3c7'],[.11,ink]]){
      const rim=[];
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5;
        rim.push([side*1.04,z+Math.sin(a)*radius,.39+Math.cos(a)*radius]);
      }
      face(color,...rim);
    }
  }
  function panel(c,a,b,h,h2){
    face(c,[a,end*2.1,h],[b,end*2.1,h],[b,end*2.1,h2],[a,end*2.1,h2]);
  }
  panel(shade,-1,1,.17,.96);panel(red,-1,1,.42,.96);panel(ink,-1,1,.54,.82);
  panel(cream,-.32,.32,.4,.59);
  for(const sign of [-1,1]){
    panel(end===1?'#fffbd8':braking?'#fff67b':'#ff4245',sign*.54,sign*.94,.59,.79);
    panel('#ffad38',sign*.86,sign*.94,.6,.77);
  }
  level(body,-1,-2.1,1,2.1,.95);
  for(const a of [-.65,.43])level(cream,a,-2.1,a+.21,2.1,.97);
  level(ink,-.4,1.37,.4,1.62,.99);
  // Side glazing and sloped front and rear windows.
  face('#232746',[side,tail,.96],[side,1.18,.96],[side*.79,.42,height],[side*.79,-1,height]);
  face('#709dd4',[side*.98,-.38,1],[side*.98,1.06,1],[side*.8,.33,height-.04],[side*.8,-.38,height-.04]);
  face('#5474a9',[side*.98,tail+.16,1],[side*.98,-.5,1],[side*.8,-.5,height-.04],[side*.8,-.93,height-.04]);
  const top=end===1?.42:-1, base=end===1?1.18:tail;
  face(ink,[-1,base,.96],[1,base,.96],[.79,top,height],[-.79,top,height]);
  face('#48669d',[-.88,base,1],[.88,base,1],[.71,top,height-.04],[-.71,top,height-.04]);
  face('#85b7df',[-.82,base,1],[-.39,base,1],[.1,top,height-.04],[-.71,top,height-.04]);
  level(shine,-.81,-1,.81,.42,height);
  level(body,-.78,-.97,.78,.36,height+.01);
  for(const a of [-.57,.35])level(cream,a,-.98,a+.2,.4,height+.03);
  level(red,-.28,-.38,.28,.06,height+.09);
  if(end===-1){
    level(ink,-1.06,-2.11,1.06,-1.86,1.14);
    level(body,-1.06,-2.09,1.06,-1.87,1.21);
  }
}
