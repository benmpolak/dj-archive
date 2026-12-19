/* A north-up orthographic globe. All coordinates, including hit testing,
   are measured in CSS pixels. Only the backing stores use device pixels. */
function wikiSphere(canvas, pins, selectedKey, choose) {
  const ctx=canvas.getContext('2d'), surface=document.createElement('canvas'), g=surface.getContext('2d');
  const PI=Math.PI, TAU=2*PI, D=PI/180;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const wrap=x=>x-TAU*Math.floor((x+PI)/TAU);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController(), listen=(el,k,fn)=>el.addEventListener(k,fn,{signal:events.signal});
  const oldStyle=[canvas.style.touchAction,canvas.style.cursor], oldTab=canvas.getAttribute('tabindex');
  canvas.style.touchAction='none'; canvas.style.cursor='grab';
  if (oldTab===null) canvas.tabIndex=0;
  const vec=(lon,lat)=>{
    const c=Math.cos(lat*D);
    return [c*Math.sin(lon*D),Math.sin(lat*D),c*Math.cos(lon*D)];
  };
  // Convert once, never during a drag. The area normal gives the winding
  // for a ring whose unseen half crosses the antipode.
  function ring(points) {
    const a=new Float64Array(points.length*3);
    let x=0,y=0,z=0,nx=0,ny=0,nz=0;
    points.forEach(([lng,phi],j)=>{
      const v=vec(lng,phi);a.set(v,j*3);x+=v[0];y+=v[1];z+=v[2];
    });
    for(let i=0,j=a.length-3;i<a.length;j=i,i+=3){
      nx+=a[j+1]*a[i+2]-a[j+2]*a[i+1];
      ny+=a[j+2]*a[i]-a[j]*a[i+2];
      nz+=a[j]*a[i+1]-a[j+1]*a[i];
    }
    return {a,wind:Math.sign(-(nx*x+ny*y+nz*z))};
  }
  const land=wikiLand.filter(p=>p.length>=3).map(ring);
  const grid=[[],[],[]];
  function line(angle,parallel){
    const path=[];
    for(let i=-90;i<=90;i++) path.push(parallel?vec(i*2,angle):vec(angle,i));
    grid[angle===0&&parallel?2:angle%30?0:1].push(path);
  }
  for(let v=-180;v<180;v+=15) line(v,false);
  for(let v=-75;v<=75;v+=15) line(v,true);
  let items,selection,lon=0,lat=0,co,so,ca,sa,w,h,r,cx,cy,ratio;
  let hit=[],hover=null,drag=null,flight=null,velocity=null,raf=0,dirty=true,gone=false;
  function prepare(list,key) {
    selection=key;
    items=list.filter(p=>Number.isFinite(p.lon)&&Number.isFinite(p.lat)).map(p=>({...p,v:vec(p.lon,p.lat)}));
    items.sort((a,b)=>Number(b.key===key)-Number(a.key===key)||(b.count||0)-(a.count||0));
    hover=null;
  }
  prepare(pins,selectedKey);
  const first=items.find(p=>p.key===selection);
  lon=(first?first.lon:-14)*D;lat=(first?first.lat:23)*D;
  function project(v) {
    const z=v[0]*so+v[2]*co;
    return [cx+r*(v[0]*co-v[2]*so),cy+r*(sa*z-ca*v[1]),ca*z+sa*v[1]];
  }
  // Walk only the near faces. An equator crossing is an intersection with
  // z=0, not an arbitrary line drawn across the ocean between visible points.
  function coast(path,{a,wind}) {
    let start=-1,cut=false;
    for(let j=0;j<a.length;j+=3) {
      if(ca*(a[j]*so+a[j+2]*co)+sa*a[j+1]>=0){start=j;break;}
    }
    if(start<0)return;
    let px,py,pz,exit=0,area=0;
    for(let j=0;j<=a.length;j+=3){
      const i=(j+start)%a.length, z0=a[i]*so+a[i+2]*co;
      const x=a[i]*co-a[i+2]*so,y=sa*z0-ca*a[i+1],z=ca*z0+sa*a[i+1];
      if(!j) path.moveTo(x,y);
      else {
        if((z>=0)!==(pz>=0)){
          cut=true;
          const f=pz/(pz-z), angle=Math.atan2(py+f*(y-py),px+f*(x-px));
          const ax=Math.cos(angle),ay=Math.sin(angle);
          if(z<0){
            path.lineTo(ax,ay);area+=px*ay-py*ax;exit=angle;
          } else {
            const turn=wrap(angle-exit);
            path.arc(0,0,1,exit,exit+turn,turn<0);
            area+=turn;px=ax;py=ay;
          }
        }
        if(z>=0){path.lineTo(x,y);area+=px*y-py*x;}
      }
      px=x;py=y;pz=z;
    }
    path.closePath();
    if(cut && wind*area<-.001){
      path.moveTo(1,0);path.arc(0,0,1,0,wind*TAU,wind<0);path.closePath();
    }
  }
  function radial(x,y,s,t,stops){
    const p=g.createRadialGradient(x,y,s,0,0,t);
    for(const [at,col] of stops)p.addColorStop(at,col);
    return p;
  }
  function disc(c,x,y,size,fill){
    c.beginPath();c.arc(x,y,size,0,TAU);c.fillStyle=fill;c.fill();
  }
  function outline(radius,colour,width) {
    g.beginPath();g.arc(0,0,radius,0,TAU);g.strokeStyle=colour;g.lineWidth=width/r;g.stroke();
  }
  let randSeed=17417;
  function random(){randSeed=randSeed*16807%2147483647;return randSeed/2147483647;}
  const stars=Array.from({length:260},()=>[random(),random(),.2+.72*random(),.12+.55*random()]);
  const grain=document.createElement('canvas');grain.width=grain.height=128;
  const ink=grain.getContext('2d');
  for(let j=0;j<3100;j++){
    ink.fillStyle=random()>.5?'#f7eaca18':'#172e2118';
    ink.fillRect(Math.floor(128*random()),Math.floor(128*random()),1,1);
  }
  const texture=g.createPattern(grain,'repeat');
  // Finer graticules for country and city scales. Limit the new lines to
  // the viewport's spherical cap rather than subdividing the entire earth.
  function detailGrid(step,alpha){
    const radius=Math.asin(Math.min(1,Math.hypot(cx,cy)/r));
    const span=Math.abs(lat)+radius>=PI/2?PI:Math.asin(Math.sin(radius)/Math.cos(lat));
    const west=Math.floor((wrap(lon)-span)/D),east=Math.ceil((wrap(lon)+span)/D);
    const south=Math.max(-90,Math.floor((lat-radius)/D)),north=Math.min(90,Math.ceil((lat+radius)/D));
    function trace(angle,start,end,parallel){
      if(angle%step===0&&angle%(step===1?5:15)!==0){
        let pen=false;
        for(let i=start;i<=end;i++){
          const [x,y,z]=project(parallel?vec(i,angle):vec(angle,i));
          if(z<0){pen=false;continue;}
          if(pen)g.lineTo(x,y);else g.moveTo(x,y);
          pen=true;
        }
      }
    }
    g.save();g.setTransform(ratio,0,0,ratio,0,0);g.beginPath();
    for(let i=west;i<=east;i++)trace(i,south,north,false);
    for(let j=south;j<=north;j++)trace(j,west,east,true);
    g.globalAlpha=alpha;g.strokeStyle='#172f3a';g.lineWidth=1;g.stroke();
    g.strokeStyle='#eff2d5';g.lineWidth=.6;g.stroke();
    g.restore();
  }
  function globe() {
    g.setTransform(ratio,0,0,ratio,0,0);
    g.clearRect(0,0,w,h);
    for(const [x,y,size,alpha] of stars){
      if((x*w-cx)**2+(y*h-cy)**2<r*r)continue;
      g.globalAlpha=alpha;disc(g,x*w,y*h,size,'#d8e8df');
    }
    g.globalAlpha=1;
    g.translate(cx,cy); g.scale(r,r);
    disc(g,0,0,1.135,radial(0,0,.995,1.135,[[0,'#86e3d256'],[.25,'#5db9b524'],[1,'#17617200']]));
    outline(1.055,'#a6bfad40',.7);
    g.beginPath();
    for(let i=0;i<144;i++){
      const t=i*TAU/144, x=Math.cos(t),y=Math.sin(t),out=1.055+(i%12===0?.027:i%3===0?.016:.008);
      g.moveTo(x*1.055,y*1.055);g.lineTo(x*out,y*out);
    }
    g.strokeStyle='#c6d1ba66';g.lineWidth=.75/r;g.stroke();
    g.save();
    g.beginPath();g.arc(0,0,1,0,TAU);g.clip();
    disc(g,0,0,1,radial(-.28,-.32,0,1.3,[[0,'#286073'],[.49,'#134455'],[.84,'#0c2937'],[1,'#061b2b']]));
    const path=new Path2D();
    for(const polygon of land)coast(path,polygon);
    g.lineJoin='round';g.strokeStyle='#80d1c026';g.lineWidth=4/r;g.stroke(path);
    g.strokeStyle='#aee2c94d';g.lineWidth=1.8/r;g.stroke(path);
    g.fillStyle=radial(-.26,-.37,0,1.37,[[0,'#e7dec0'],[.48,'#c5c69b'],[.8,'#93a789'],[1,'#648776']]);
    g.fill(path);
    g.strokeStyle='#f8ebc4b0';g.lineWidth=.55/r;g.stroke(path);
    g.save();
    g.clip(path);g.scale(.86/r,.86/r);
    g.fillStyle=texture;g.fillRect(-r*1.2,-r*1.2,2.4*r,2.4*r);g.restore();
    for(let i=0;i<grid.length;i++){
      g.beginPath();
      for(const points of grid[i]){
        let pen=false;
        for(const v of points){
          const z=v[0]*so+v[2]*co;
          if(ca*z+sa*v[1]<0){pen=false;continue;}
          const x=v[0]*co-v[2]*so,y=sa*z-ca*v[1];
          if(!pen)g.moveTo(x,y);else g.lineTo(x,y);pen=true;
        }
      }
      g.lineWidth=(i===2?.9:.55)/r;g.strokeStyle=['#d1e6cd25','#e7f3d241','#fff1ce80'][i];g.stroke();
    }
    if(scale>2.5)detailGrid(5,.21*Math.min(1,scale-2.5));
    if(scale>8)detailGrid(1,.14*Math.min(1,(scale-8)/4));
    // At the limb the ocean and the land share the same atmosphere.
    disc(g,0,0,1,radial(-.13,-.16,.25,1.03,[[0,'#00192000'],[.6,'#00122013'],[.88,'#0013224a'],[1,'#00121e94']]));
    disc(g,0,0,1,radial(0,0,.86,1,[[0,'#a3e4e300'],[.83,'#84dde129'],[1,'#ade9ec88']]));
    g.restore();outline(1,'#b6e2dbbc',.9);
  }
  let scale=1;
  function drawPins(){
    hit=[];
    for(const p of items){
      const [x,y,z]=project(p.v);
      if(z<.006||x<1||x>w-1||y<1||y>h-1)continue;
      const active=p.key===selection,size=active?7:clamp(2.5+Math.log2(1+(p.count||0))*.34,3,5.7);
      // Larger collections declutter by projected distance. Zooming reveals
      // smaller towns. The selected point is always painted first.
      if(!active&&scale<6&&hit.some(a=>(a.x-x)**2+(a.y-y)**2<(w<410?18:14)**2))continue;
      let u=x,v=y;
      // In dense regions fan out the dots, retaining a leader to each origin.
      for(let i=1;i<72;i++){
        if(u>size&&u<w-size&&v>size&&v<h-size&&!hit.some(a=>(a.u-u)**2+(a.v-v)**2<(a.size+size+4)**2))break;
        const t=i*2.4,d=6*Math.sqrt(i);
        u=x+d*Math.cos(t);v=y+d*Math.sin(t);
      }
      if(!active&&hit.some(a=>(a.u-u)**2+(a.v-v)**2<(a.size+size+3)**2))continue;
      hit.push({p,x,y,u,v,z,size,active});
    }
    ctx.beginPath();
    for(const a of hit)if(a.u!==a.x){ctx.moveTo(a.x,a.y);ctx.lineTo(a.u,a.v);}
    ctx.strokeStyle='#102625aa';ctx.lineWidth=1;ctx.stroke();
    for(let i=hit.length-1;i>=0;i--){
      const {u,v,p,size,active}=hit[i], over=p.key===hover;
      if(active||over){
        const glow=ctx.createRadialGradient(u,v,0,u,v,24);
        glow.addColorStop(0,'#ff9638cc');glow.addColorStop(1,'#ff8a1d00');
        disc(ctx,u,v,24,glow);
        ctx.beginPath();ctx.arc(u,v,size+4,0,TAU);
        ctx.strokeStyle='#fff3c9';ctx.lineWidth=1.2;ctx.stroke();
      }
      disc(ctx,u,v,size+1.6,'#122021');
      disc(ctx,u,v,size,active||over?'#ff872f':p.personal?'#ffd07d':'#fffbea');
      if(active)disc(ctx,u,v,2.2,'#fff5d4');
    }
    let labels=[];
    const limit=w<420?3:6;
    const mobile=w<420;
    // Keep labels fixed under the pointer. Only reveal a new one for an
    // otherwise unlabelled pin, without displacing existing click targets.
    const hot=hit.find(a=>a.p.key===hover);
    for(const a of hot?hit.concat(hot):hit){
      const special=a.active||a===hot&&a.tried;
      a.tried=true;
      if(a.label||(!special&&labels.length>=limit))continue;
      if(!special&&a.z<.28)continue;
      const fs=(mobile?11:12)+(special?1:0);
      ctx.font='600 '+fs+'px -apple-system, BlinkMacSystemFont, sans-serif';
      const txt=a.p.name,tw=Math.min(w-18,Math.ceil(ctx.measureText(txt).width))+14,th=fs+10;
      let best=null;
      search: for(const space of special?[0,12,24,36,48,60,72,84,96]:[0]) for(const [dx,dy] of [[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1]]){
        const gap=a.size+(special?8:4)+space;
        const left=clamp(a.u+dx*(gap+tw/2)-tw/2,1,w-tw-1),top=a.v+dy*(gap+th/2)-th/2;
        if(left<1||top<1||left+tw>w-1||top+th>h-1)continue;
        if(labels.some(b=>b.left<left+tw+3&&b.right>left-3&&b.bottom>top-3&&b.top<top+th+3))continue;
        let cost=0;
        for(const b of hit){
          const pad=b.size+2;
          if(b.u>left-pad&&b.u<left+tw+pad&&b.v>top-pad&&b.v<top+th+pad)cost+=b.active?100:1;
        }
        if(!cost){best={left,top,right:left+tw,bottom:top+th,space};break search;}
      }
      if(!best)continue;
      labels.push(best);a.label=best;
      const {left,top}=best;
      if(best.space){
        const dx=left+tw/2-a.u,dy=top+th/2-a.v,d=Math.hypot(dx,dy);
        ctx.beginPath();ctx.moveTo(a.u+dx*12/d,a.v+dy*12/d);
        ctx.lineTo(left+tw/2,top+th/2);ctx.lineWidth=1;
        ctx.strokeStyle='#69381cc0';ctx.stroke();
      }
      ctx.beginPath();ctx.roundRect(left,top,tw,th,5);
      ctx.fillStyle=special?'#ffb061':'#0e1c21e6';ctx.fill();
      ctx.fillStyle=special?'#271b10':'#fffae6';ctx.textBaseline='middle';
      ctx.fillText(txt,left+7,top+th/2+.5,tw-14);
    }
  }
  function schedule(){
    if(!gone&&!raf)raf=requestAnimationFrame(frame);
  }
  function frame(now){
    raf=0;
    if(!r||gone)return;
    if(flight){
      const f=flight,t=motion.matches?1:clamp((now-f.time)/f.ms,0,1),k=t*t*(3-2*t);
      lon=f.lon+k*f.dx;lat=f.lat+k*f.dy;dirty=true;
      if(t>=1)flight=null;
    } else if(velocity){
      const a=velocity,dt=clamp(now-a.time,0,36);
      a.time=now;lon+=a.dx*dt;lat=clamp(lat+a.dy*dt,-PI/2,PI/2);
      const damp=Math.exp(-dt/115);a.dx*=damp;a.dy*=damp;
      if(motion.matches||Math.hypot(a.dx,a.dy)*r<.015)velocity=null;
      dirty=true;
    }
    if(dirty){
      so=Math.sin(lon);co=Math.cos(lon);sa=Math.sin(lat);ca=Math.cos(lat);
      globe();dirty=false;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);ctx.drawImage(surface,0,0,w,h);drawPins();
    if(flight||velocity)schedule();
  }
  function resize(){
    const box=canvas.getBoundingClientRect();
    w=box.width;h=box.height;cx=w/2;cy=h/2;r=Math.min(w,h)*.445*scale;
    if(!r)return;
    ratio=clamp(window.devicePixelRatio||1,1,2.5);
    canvas.width=surface.width=Math.round(w*ratio);
    canvas.height=surface.height=Math.round(h*ratio);
    dirty=true;schedule();
  }
  function focus(key){
    const p=items.find(a=>a.key===key);
    if(!p||gone)return;
    if(fingers.size||trackpad)stopGesture();
    if(selection!==key)prepare(items,key);
    velocity=null;
    const dx=wrap(p.lon*D-lon),dy=p.lat*D-lat;
    flight={dx,dy,lon,lat,time:performance.now(),ms:240+Math.min(290,Math.hypot(dx,dy)*110)};
    schedule();
  }
  function target(x,y,touch){
    let match=null,dist=touch?18:10;
    for(const a of hit){
      const b=a.label;
      if(b&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)return a.p.key;
      const d=Math.hypot(x-a.u,y-a.v);
      if(d<dist){match=a.p.key;dist=d;}
    }
    return match;
  }
  function at(e){
    const b=canvas.getBoundingClientRect();
    return target(e.clientX-b.left,e.clientY-b.top,e.pointerType==='touch');
  }
  function select(key){
    if(key!=null){focus(key);choose(key);}
  }
  const fingers=new Map();
  let pinch=null,lastTap=null,trackpad=null,tapZoom=-Infinity;
  function stopGesture(){
    for(const id of fingers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    drag=pinch=trackpad=lastTap=velocity=null;
    fingers.clear();canvas.style.cursor='grab';
  }
  function setZoom(n){
    if(gone||!Number.isFinite(n))return;
    stopGesture();
    changeScale(n);
  }
  function zoom(factor){setZoom(scale*factor);}
  function changeScale(n){
    scale=clamp(n,1,24);
    r=Math.min(w,h)*.445*scale;
    velocity=null;dirty=true;schedule();
  }
  // Recover the geographic point under the cursor, then solve the same
  // projection at the new scale so it stays under the fingers.
  function anchor(x,y){
    const b=canvas.getBoundingClientRect();
    const u=(x-b.left-cx)/r,v=(y-b.top-cy)/r;
    if(!r||u*u+v*v>=1)return null;
    const z=Math.sqrt(1-u*u-v*v),c=Math.cos(lat),s=Math.sin(lat);
    const az=Math.atan2(u,c*z+s*v);
    return {x,y,phi:Math.asin(clamp(s*z-c*v,-1,1)),lng:lon+az,far:Math.abs(az)>PI/2};
  }
  function magnify(n,a){
    flight=velocity=hover=null;
    changeScale(n);
    if(!a||!r)return;
    const b=canvas.getBoundingClientRect();
    const u=(a.x-b.left-cx)/r,v=(a.y-b.top-cy)/r,c=Math.cos(a.phi);
    if(u*u+v*v>=1||Math.abs(u)>=c)return;
    const az=Math.asin(u/c),theta=a.far?PI-az:az;
    const angle=Math.atan2(Math.sin(a.phi),c*Math.cos(theta));
    const beta=Math.asin(v/Math.sqrt(1-u*u));
    const newLat=wrap(angle+beta);
    if(Math.abs(newLat)<=PI/2){lat=newLat;lon=wrap(a.lng-theta);}
  }
  function distance(a,b){return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));}
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0||fingers.size>=2||!r)return;
    flight=velocity=hover=null;
    const point={x:e.clientX,y:e.clientY};
    fingers.set(e.pointerId,point);
    // Synthetic pointer events have no native capture target.
    try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    if(fingers.size===2){
      const [a,b]=fingers.values();
      pinch={base:scale,dist:distance(a,b),anchor:anchor((a.x+b.x)/2,(a.y+b.y)/2)};
      drag=lastTap=null;
    }else{
      drag={id:e.pointerId,...point,time:e.timeStamp,moved:false};
    }
    canvas.style.cursor='grabbing';
  });
  listen(canvas,'pointermove',e=>{
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch){
      if(fingers.size===2)magnify(pinch.base*distance(...fingers.values())/pinch.dist,pinch.anchor);
      return;
    }
    if(!drag){
      const key=at(e);canvas.style.cursor=key==null?'grab':'pointer';
      if(hover!==key){hover=key;schedule();}
      return;
    }
    if(drag.id!==e.pointerId)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<4)return;
    lastTap=null;
    const dt=Math.max(12,e.timeStamp-drag.time);
    const dx=-x/(r*Math.max(.4,Math.cos(lat))),dy=y/r;
    lon+=dx;lat=clamp(lat+dy,-PI/2,PI/2);
    Object.assign(drag,{dx:clamp(dx/dt,-.006,.006),dy:clamp(dy/dt,-.006,.006),x:e.clientX,y:e.clientY,time:e.timeStamp,moved:true});
    dirty=true;schedule();
  });
  function finish(e){
    if(!fingers.delete(e.pointerId))return;
    if(pinch){
      // Keep the last finger inert until lifted. A pinch must not coast,
      // select a marker or turn into a one-finger pan during release.
      if(!fingers.size){pinch=null;canvas.style.cursor='grab';}
      return;
    }
    if(!drag||e.pointerId!==drag.id)return;
    const a=drag;drag=null;canvas.style.cursor='grab';
    if(e.type==='pointerup'){
      if(!a.moved){
        const tap={x:e.clientX,y:e.clientY,time:e.timeStamp};
        if(lastTap&&tap.time-lastTap.time<335&&distance(tap,lastTap)<10){
          lastTap=null;tapZoom=performance.now();
          magnify(scale*2,anchor(tap.x,tap.y));
        }else{
          lastTap=tap;select(at(e));
        }
      }else if(!motion.matches&&e.timeStamp-a.time<65)velocity={dx:a.dx,dy:a.dy,time:performance.now()};
    }
    schedule();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,name,finish);
  listen(canvas,'pointerleave',()=>{if(hover!=null){hover=null;schedule();}});
  listen(canvas,'dblclick',e=>{
    if(fingers.size||performance.now()-tapZoom<350)return;
    e.preventDefault();lastTap=null;
    magnify(scale*2,anchor(e.clientX,e.clientY));
  });
  canvas.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&!e.metaKey)return;
    e.preventDefault();
    if(fingers.size||trackpad)return;
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?h:1);
    magnify(scale*Math.exp(clamp(-delta*.009,-.55,.55)),anchor(e.clientX,e.clientY));
  },{signal:events.signal,passive:false});
  // Safari on macOS reports trackpad pinches as GestureEvents.
  listen(canvas,'gesturestart',e=>{
    e.preventDefault();
    if(!fingers.size)trackpad={base:scale,anchor:anchor(e.clientX,e.clientY)};
  });
  listen(canvas,'gesturechange',e=>{
    e.preventDefault();
    if(trackpad&&!fingers.size&&e.scale>0)magnify(trackpad.base*e.scale,trackpad.anchor);
  });
  listen(canvas,'gestureend',e=>{e.preventDefault();trackpad=null;});
  listen(canvas,'keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    switch(e.key){
      case 'ArrowRight':lon+=.18/scale;break;
      case 'ArrowLeft':lon-=.18/scale;break;
      case 'ArrowUp':lat=Math.min(PI/2,lat+.18/scale);break;
      case 'ArrowDown':lat=Math.max(-PI/2,lat-.18/scale);break;
      case '+':case '=':e.preventDefault();zoom(1.5);return;
      case '-':e.preventDefault();zoom(1/1.5);return;
      case 'Enter':{
        e.preventDefault();
        const a=hit.slice().sort((a,b)=>b.z-a.z)[0];
        if(a)select(a.p.key);return;
      }
      default:return;
    }
    e.preventDefault();flight=velocity=null;dirty=true;schedule();
  });
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);listen(window,'resize',resize);resize();
  return {focus,zoom,setZoom,getZoom:()=>scale,
    set(list,key){
      const changed=selection!==key;prepare(list,key);
      if(changed){flight=velocity=null;focus(key);}
      schedule();
    },
    destroy(){
      gone=true;observer.disconnect();events.abort();cancelAnimationFrame(raf);
      stopGesture();
      [canvas.style.touchAction,canvas.style.cursor]=oldStyle;
      if(oldTab===null)canvas.removeAttribute('tabindex');
      surface.width=surface.height=0;
    }
  };
}
