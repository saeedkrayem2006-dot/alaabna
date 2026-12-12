/* ألعابنا — shared camera eye for the movement games.
   Finds up to 4 people, gives each one a fixed colour, and keeps that colour on the same person:
   it matches people frame to frame by where they are, where they were heading, and their shirt colour,
   and it can pick a player up again after they step out of the picture for a moment. */
(function(){
const MP='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
const COLS=[{n:'الأحمر',c:'#ff4d4d'},{n:'الأزرق',c:'#3b8bff'},{n:'الأخضر',c:'#2fd27a'},{n:'البنفسجي',c:'#b06bff'}];
const MW=160,MH=120,SW=64,SH=36;
const vis=p=>p&&(p.visibility==null||p.visibility>.45);
const avg=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

const Cam={COLS,MAXP:4,vid:null,facing:'user',stream:null,det:null,masks:false,
  people:[],players:[],view:{s:1,ox:0,oy:0},W:0,H:0,lastDet:0,stableN:0,stableT:0};

Cam.open=async function(vid){
  this.vid=vid;if(this.stream)this.stream.getTracks().forEach(t=>t.stop());
  this.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:this.facing,width:{ideal:960},height:{ideal:540}},audio:false});
  vid.srcObject=this.stream;await vid.play();
};
Cam.stop=function(){if(this.stream)this.stream.getTracks().forEach(t=>t.stop());this.stream=null};
Cam.flip=async function(){this.facing=this.facing==='user'?'environment':'user';try{await this.open(this.vid)}catch(e){this.facing='user';await this.open(this.vid).catch(()=>{})}};
Cam.load=async function(opts){
  opts=opts||{};this.masks=!!opts.masks;
  if(this.det)return;
  if(window.__mockDet){this.det=window.__mockDet;return}
  const m=await import(MP+'/vision_bundle.mjs');
  const fs=await m.FilesetResolver.forVisionTasks(MP+'/wasm');
  const make=delegate=>m.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MODEL,delegate},runningMode:'VIDEO',numPoses:this.MAXP,outputSegmentationMasks:this.masks,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5});
  try{this.det=await make('GPU')}catch(e){this.det=await make('CPU')}
};

/* ---- drawing the camera picture (mirrored for the front camera, cropped to fill) ---- */
Cam.drawVideo=function(ctx,W,H){
  const v=this.vid,vw=v.videoWidth||16,vh=v.videoHeight||9,s=Math.max(W/vw,H/vh);
  this.W=W;this.H=H;this.view={s,ox:(W-vw*s)/2,oy:(H-vh*s)/2};
  ctx.save();if(this.facing==='user'){ctx.translate(W,0);ctx.scale(-1,1)}
  ctx.drawImage(v,this.view.ox,this.view.oy,vw*s,vh*s);ctx.restore();
};
Cam.toScreen=function(nx,ny){const v=this.vid;let x=this.view.ox+nx*v.videoWidth*this.view.s;const y=this.view.oy+ny*v.videoHeight*this.view.s;if(this.facing==='user')x=this.W-x;return {x,y}};
Cam.toNorm=function(sx,sy){const v=this.vid,x=this.facing==='user'?this.W-sx:sx;return {x:(x-this.view.ox)/(v.videoWidth*this.view.s),y:(sy-this.view.oy)/(v.videoHeight*this.view.s)}};
/* a landmark of a person/player in screen pixels, or null when it is not seen */
Cam.pt=function(p,k){const l=p&&p.lm&&p.lm[k];return vis(l)?this.toScreen(l.x,l.y):null};
Cam.scale=function(p){// shoulder width in screen pixels
  const a=this.pt(p,11),b=this.pt(p,12);return a&&b?Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)):60};

/* ---- shirt colour: average colour of the chest area, used to tell people apart ---- */
let sc=null,sx=null;
function sample(){if(!sc){sc=document.createElement('canvas');sc.width=SW;sc.height=SH;sx=sc.getContext('2d',{willReadFrequently:true})}
  try{sx.drawImage(Cam.vid,0,0,SW,SH);return sx.getImageData(0,0,SW,SH).data}catch(e){return null}}
function shirt(lm,px){
  if(!px)return null;const a=lm[11],b=lm[12];if(!vis(a)||!vis(b))return null;
  const sh=avg(a,b),w=Math.hypot(a.x-b.x,a.y-b.y);
  const hp=vis(lm[23])&&vis(lm[24])?avg(lm[23],lm[24]):{x:sh.x,y:sh.y+w*1.3};
  let r=0,g=0,bl=0,n=0;
  for(let i=1;i<=4;i++)for(let j=1;j<=4;j++){
    const fy=.15+.6*j/5,fx=-.3+.6*i/5;
    const x=sh.x+(hp.x-sh.x)*fy+fx*w,y=sh.y+(hp.y-sh.y)*fy;
    const X=Math.floor(x*SW),Y=Math.floor(y*SH);if(X<0||Y<0||X>=SW||Y>=SH)continue;
    const o=(Y*SW+X)*4;r+=px[o];g+=px[o+1];bl+=px[o+2];n++;
  }
  if(!n)return null;r/=n;g/=n;bl/=n;const s=r+g+bl+1;
  return [r/s,g/s,bl/s,s/765];
}
function cdist(a,b){if(!a||!b)return .35;return Math.hypot((a[0]-b[0])*3,(a[1]-b[1])*3,(a[2]-b[2])*3,(a[3]-b[3])*1.2)}

function shrink(m){const w=m.width,h=m.height,a=m.getAsFloat32Array(),o=new Uint8Array(MW*MH);
  for(let y=0;y<MH;y++){const r=Math.floor((y+.5)/MH*h)*w;for(let x=0;x<MW;x++)o[y*MW+x]=a[r+Math.floor((x+.5)/MW*w)]>.5?1:0}return o}

/* ---- run the eye on the newest camera frame ---- */
Cam.detect=function(now,gap){
  gap=gap||33;const v=this.vid;
  if(!this.det||!v||v.readyState<2||now-this.lastDet<gap)return false;
  this.lastDet=now;
  let r;try{r=this.det.detectForVideo(v,now)}catch(e){return false}
  const px=sample(),ms=r.segmentationMasks||[];
  this.people=(r.landmarks||[]).map((lm,i)=>{
    const a=lm[11],b=lm[12],ok=vis(a)&&vis(b);
    const c=ok?avg(a,b):{x:lm[0].x,y:lm[0].y+.08};
    return {lm,cx:c.x,cy:c.y,shW:ok?Math.hypot(a.x-b.x,a.y-b.y):.1,sig:shirt(lm,px),mask:ms[i]?shrink(ms[i]):null};
  });
  if(r.close)r.close();
  this.track(now);
  return true;
};

/* lock the players: colours go left to right as they stand on screen */
Cam.lock=function(now){
  const list=this.people.slice(0,this.MAXP).map(q=>({...q,sxp:this.toScreen(q.cx,q.cy).x})).sort((a,b)=>a.sxp-b.sxp);
  let saved=[];try{saved=JSON.parse(localStorage.getItem('camNames')||'[]')}catch(e){}
  this.players=list.map((q,i)=>({id:i,col:COLS[i].c,cname:COLS[i].n,name:saved[i]||COLS[i].n,photo:null,lm:q.lm,cx:q.cx,cy:q.cy,vx:0,vy:0,shW:q.shW,sig:q.sig,mask:q.mask,seen:now,t:now}));
  return this.players;
};
/* follow every player into the new frame */
Cam.track=function(now){
  const P=this.players;if(!P.length)return;
  const cand=[];
  this.people.forEach((q,qi)=>P.forEach(p=>{
    const dt=Math.min(.5,(now-p.t)/1000),lost=now-p.seen;
    const px=p.cx+p.vx*dt,py=p.cy+p.vy*dt;
    const d=Math.hypot(q.cx-px,(q.cy-py)*.7)/Math.max(.06,p.shW*2.2);
    const c=cdist(p.sig,q.sig);
    let cost=d+c*2.5;
    // far away + different shirt = not this player (unless the player was lost and the shirt matches well)
    if(d>2.5&&!(lost>400&&c<.12))return;
    if(lost>400&&d>2.5)cost=1.5+c*4;
    cand.push({p,qi,cost});
  }));
  cand.sort((a,b)=>a.cost-b.cost);
  const usedP=new Set(),usedQ=new Set();
  cand.forEach(({p,qi})=>{
    if(usedP.has(p)||usedQ.has(qi))return;usedP.add(p);usedQ.add(qi);
    const q=this.people[qi],dt=Math.max(.016,(now-p.t)/1000);
    if(now-p.seen<400){p.vx=p.vx*.6+((q.cx-p.cx)/dt)*.4;p.vy=p.vy*.6+((q.cy-p.cy)/dt)*.4}else{p.vx=0;p.vy=0}
    p.cx=q.cx;p.cy=q.cy;p.lm=q.lm;p.mask=q.mask;p.shW=p.shW*.8+q.shW*.2;
    if(q.sig&&p.sig)p.sig=p.sig.map((v,i)=>v*.93+q.sig[i]*.07);else if(q.sig)p.sig=q.sig;
    p.seen=now;p.t=now;
  });
  P.forEach(p=>{if(!usedP.has(p)){p.t=now;p.vx*=.8;p.vy*=.8}});
};
Cam.visible=function(p,now,ms){return now-p.seen<(ms||900)};
Cam.maskAt=function(p,sx,sy){
  if(!p.mask)return 0;const n=this.toNorm(sx,sy);if(n.x<0||n.y<0||n.x>=1||n.y>=1)return 0;
  return p.mask[Math.floor(n.y*MH)*MW+Math.floor(n.x*MW)];
};

/* ---- a head-and-shoulders photo of a player, cut from the camera picture ---- */
Cam.snap=function(p){
  const v=this.vid,lm=p.lm;if(!lm||!v.videoWidth)return false;
  const n=lm[0],a=lm[11],b=lm[12];if(!vis(n))return false;
  const sw=vis(a)&&vis(b)?Math.hypot(a.x-b.x,a.y-b.y)*v.videoWidth:v.videoWidth*.12;
  const size=Math.max(40,sw*1.25),cx=n.x*v.videoWidth,cy=n.y*v.videoHeight-size*.12;
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  if(this.facing==='user'){x.translate(128,0);x.scale(-1,1)}
  try{x.drawImage(v,cx-size/2,cy-size/2,size,size,0,0,128,128)}catch(e){return false}
  p.photo=c;return true;
};
Cam.snapAll=function(now){let n=0;this.players.forEach(p=>{if(this.visible(p,now||performance.now(),600)&&this.snap(p))n++});return n};
Cam.saveNames=function(){try{localStorage.setItem('camNames',JSON.stringify(this.players.map(p=>p.name)))}catch(e){}};
/* draw a player's photo as a circle (or their colour with their number) */
Cam.face=function(ctx,p,x,y,r){
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=p.col;ctx.fill();ctx.clip();
  if(p.photo)ctx.drawImage(p.photo,x-r,y-r,r*2,r*2);else{ctx.fillStyle='#fff';ctx.font=`400 ${r*1.2}px Lalezar,Cairo`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.id+1),x,y+2)}
  ctx.restore();ctx.save();ctx.strokeStyle=p.col;ctx.lineWidth=Math.max(3,r*.18);ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke();ctx.restore();
};

/* ---- tags: a coloured badge over each head and a coloured sash across the shoulders ---- */
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
Cam.rr=rr;
Cam.tag=function(ctx,p,label,opt){
  opt=opt||{};const now=performance.now();if(!this.visible(p,now))return;
  const a=this.pt(p,11),b=this.pt(p,12),col=p.col||COLS[p.id||0].c;
  if(a&&b&&!opt.noSash){ctx.save();ctx.strokeStyle=col;ctx.globalAlpha=.85;ctx.lineWidth=Math.max(6,Math.hypot(a.x-b.x,a.y-b.y)*.16);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore()}
  const n=p.lm[0];let top=1;p.lm.forEach(l=>{if(vis(l)&&l.y<top)top=l.y});
  const h=this.toScreen(n.x,Math.max(0,top));const size=opt.size||24,y=Math.max(size+6,h.y-size*1.6);
  const txt=label==null?(p.name||String((p.id||0)+1)):String(label);
  const ph=p.photo||p.name?size*.72:0;// room for the photo circle
  ctx.save();ctx.font=`400 ${size}px Lalezar,Cairo`;const tw=Math.max(size*1.7,ctx.measureText(txt).width+size+ph*2);
  ctx.fillStyle=col;rr(ctx,h.x-tw/2,y-size*.8,tw,size*1.6,size*.8);ctx.fill();
  ctx.beginPath();ctx.moveTo(h.x-7,y+size*.78);ctx.lineTo(h.x+7,y+size*.78);ctx.lineTo(h.x,y+size*.78+9);ctx.fill();
  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,h.x-ph*.9,y+2);ctx.restore();
  if(ph)this.face(ctx,p,h.x+tw/2-size*.8,y,size*.68);
};
Cam.text=function(ctx,t,x,y,size,col){ctx.save();ctx.font=`400 ${size}px Lalezar,Cairo`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=size/7;ctx.strokeStyle='rgba(16,22,46,.9)';ctx.strokeText(t,x,y);ctx.fillStyle=col||'#fff';ctx.fillText(t,x,y);ctx.restore()};

/* ---- the "stand in front of the camera" step shared by all games; returns true once players are locked ---- */
Cam.calibrate=function(ctx,now,W,H,hint){
  ctx.fillStyle='rgba(16,22,46,.3)';ctx.fillRect(0,0,W,H);
  const list=this.people.slice(0,this.MAXP).map(q=>({...q,sxp:this.toScreen(q.cx,q.cy).x})).sort((a,b)=>a.sxp-b.sxp);
  list.forEach((q,i)=>this.tag(ctx,{...q,id:i,col:COLS[i].c,seen:now},i+1));
  const n=list.length;
  this.text(ctx,'وقفوا قدّام الكاميرا كلكم',W/2,H*.18,Math.min(46,W*.05));
  this.text(ctx,hint||'💡 إذا كل واحد لابس لون مختلف، الكاميرا بتفرّق بينكم أحسن',W/2,H*.18+48,Math.min(20,W*.026),'#cfe3ff');
  if(!n){this.text(ctx,'مش شايف حدا… ارجعوا لورا شوي 🙆',W/2,H*.18+92,Math.min(28,W*.035),'#ff8a7a');this.stableN=0;return false}
  if(n!==this.stableN){this.stableN=n;this.stableT=now}
  const left=Math.max(0,3-Math.floor((now-this.stableT)/1000));
  this.text(ctx,`شايف ${n} ${n===1?'لاعب':'لاعبين'}! منبلّش بعد ${left}…`,W/2,H*.18+92,Math.min(30,W*.036),'#ffd23f');
  if(now-this.stableT>3000){this.lock(now);this.stableN=0;return true}
  return false;
};
window.Cam=Cam;
})();
