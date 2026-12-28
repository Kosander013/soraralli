'use strict';
function drawPreview(r,t){
  const {track,d,x}=r;
  horizon=151;
  focal=Math.min(340,W*.68+75);
  const height=84*10/focal;
  const shift=0;
  landscape(t,shift,track);
  const pitch=(hill(track,d+8)-hill(track,d-8))/16;
  const base=hill(track,d);
  // Integrate the bends from the driver's tangent. Project cross sections in metres.
  const points=[];
  let offset=0, angle=0;
  const start=Math.floor(d);
  for(let i=start-7;i<=start+260;i++){
    const dist=i-d, k=focal/(10+dist);
    if(dist>0){
      angle+=bend(track,i)*.001;
      offset+=angle;
    }
    const y=horizon+k*(height+pitch*dist-(hill(track,i)-base));
    points.push({x:mid+(offset-x)*k,y,k,i});
  }
  const ground=['#ae563d','#64814b','#6d4970'][track];
  const dirt=['#ce714c','#ba835b','#93718b'][track];
  const light=['#ef965f','#dca873','#be8f9b'][track];
  const dark=['#b85c45','#986247','#775374'][track];
  const grass=['#f29a3d','#bfd65c','#c76967'][track];
  const shoulder=['#ffce83','#ffe7a0','#ecafb1'][track];
  function strip(a,b,left,right,col){
    poly(col,a.x+a.k*left,a.y+1,a.x+a.k*right,a.y+1,b.x+b.k*right,b.y-1,b.x+b.k*left,b.y-1);
  }
  const length=routes[track].length;
  for(let n=points.length-2;n>=0;n--){
    const a=points[n], {x:cx,y,k,i}=a;
    // Far sections share a scanline. Skip intermediate detail there.
    if(n>52 && n<points.length-5 && i%4!==0)continue;
    const b=points[Math.min(n+(n>52?4:1),points.length-1)];
    if(y<b.y)continue;
    const h=y-b.y+2;
    const shore=track===0?cx-(7+Math.sin(i*.05)*2+Math.cos(i*.063)*1.5)*k:0;
    box(shore,b.y-1,W+Math.abs(shore),h,ground);
    strip(a,b,-6.5,6.6,i%5===0?ground:grass);
    for(let j=0;j<(n>52?3:20);j++){
      const side=j%2?1:-1;
      const px=cx+side*k*(5.2+noise(i*99+j)*12);
      if(px<shore)continue;
      box(px,y-noise(i+j)*h,k*noise(i*36+j),h*.35+1,[grass,ground,shoulder][j%3]);
    }
    strip(a,b,-5.18,5.18,i%6===0?dark:shoulder);
    strip(a,b,-5,5,dirt);
    for(const lane of [-3.6,-1.55,1.05,3.2]){
      strip(a,b,lane,lane+.6,dark);
    }
    strip(a,b,-.59,.48,light);
    for(let j=0;j<(n>52?4:42);j++){
      const p=noise(i*51+j);
      box(cx+(p*9.9-5)*k,y-h*noise(i*356+j),1+noise(i-j)*k*.36,Math.max(1,h*noise(i*11+j)*.26),[dark,light,dirt,dirt][j%4]);
    }
    if(n<=52 && (i===length||i===length+1||i===4||i===5)){
      for(let j=-10;j<10;j++)strip(a,b,j*.5,j*.5+.5,(i+j)%2?cream:ink);
    }
  }
  // Draw roadside objects and other vehicles back-to-front, clipped at hill crests.
  const crest=[];
  let limit=H;
  for(const p of points){crest.push(limit);limit=Math.min(limit,p.y+1)}
  for(let n=points.length-1;n>=0;n--){
    const {x:cx,y,k,i}=points[n];
    if(y>H+40||i<0||y-15*k>crest[n])continue;
    ctx.save();
    if(y>crest[n]){
      ctx.beginPath();ctx.rect(0,0,W,crest[n]);ctx.clip();
    }
    for(const sign of [-1,1]){
      const seed=i*9+sign;
      if(i%3===0 && (track!==0||sign===1||i%80>39&&i-d>65)){
        const px=cx+sign*k*(10+noise(seed)*14);
        if(px>-100&&px<W+100)pine(px,y,k*(4+noise(seed+1)*9),track,seed);
      }
      if(i%89===17&&sign===1)cabin(cx+k*12,y,k*5);
      if(i%42===11)flag(cx+sign*k*7.7,y,k*4.8,sign,t);
      if(i%10===1){
        const px=cx+sign*k*5.45;
        box(px,y-k*1.3,k*.18,k*1.3,cream);box(px,y-k*1.15,k*.18,k*.34,ink);
        box(px,y-k*1.12,k*.18,k*.12,'#fc3921');
      }
      if(i%9===6 && (Math.abs(bend(track,i))>.39 && sign*bend(track,i)<0 || i===6))
        board(cx+sign*k*6.2,y,k*2,-sign);
    }
    if(i===length){
      box(cx-5.3*k,y-k*5,k*.25,k*5,ink);box(cx+5.05*k,y-k*5,k*.25,k*5,ink);
      box(cx-5.4*k,y-k*5.6,k*10.8,k*1.5,ink);
      ctx.textAlign='center';ctx.fillStyle=cream;ctx.font='bold '+k+'px sans-serif';ctx.fillText('MAALI',cx,y-k*4.5);
    }
    ctx.restore();
  }
  auto(mid,237,Math.min(116,W*.41),r.car,0,false,7);
}
