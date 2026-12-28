'use strict';
// Run with: node test.js
const assert=require('node:assert');
Object.assign(globalThis,require('./race.js'));
const {accepts,award}=require('./net.js');

// Against the computer, nothing about placing changes.
let r=race(0,0,false);
while(r.state!=='finish')tick(r,{gas:true},1/120);
assert.equal(r.place,1+r.bots.filter(b=>b.d>r.d).length);

// Online: a remote car follows its messages, then stops when they do.
r=race(0,0,false);
r.multi=1;r.state='run';
const bot={id:1,d:0,x:2,v:0,yaw:0,net:{d:30,x:-2,v:10,yaw:0,age:0}};
r.bots=[bot];
for(let i=0;i<120*5;i++)tick(r,{},1/120);
assert(Math.abs(bot.d-40)<.5&&Math.abs(bot.x+2)<.01&&bot.v===0);
assert.equal(r.place,2);

// Finished cars rank by time, whichever message arrives first.
r.state='finish';r.d=routes[0].length;r.time=40;
assert.equal(standings(r)[0],r);
bot.time=39.9;assert.equal(standings(r)[0],bot);
bot.time=40.1;assert.equal(standings(r)[0],r);

// Points go by finish time; a player still driving gets none.
const players=[0,1,2].map(id=>({id,score:5,gain:0}));
award(players,new Map([[0,50],[1,null],[2,45]]));
assert.deepEqual(players.map(p=>[p.gain,p.score]),[[6,11],[0,5],[10,15]]);

// Malformed or out-of-role messages are dropped.
const pos={type:'pos',race:1,d:1,x:0,v:3,yaw:0};
assert(accepts(pos,true)&&accepts(pos,false));
for(const bad of [null,5,{},{type:'constructor'},{...pos,d:null},{...pos,time:'1'},{type:'me',car:3,name:''},{type:'me',car:0},{type:'start'}])
  assert(!accepts(bad,true),JSON.stringify(bad));
assert(!accepts({type:'room',me:0,race:0,track:9,players:[]},false));
console.log('ok');
