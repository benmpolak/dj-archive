/* A photo stays in this view. Only the shared wall files and pressing credits
   are read from the site. Choosing a result passes a track index or a barcode. */
function wikiScanner(host, X, onSelect, onText) {
  const root = document.createElement('section');
  root.className = 'wsc';
  root.innerHTML = `
    <button type="button" class="wk-button wsc-toggle" aria-expanded="false">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6" aria-hidden="true"><path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="5.3"/><circle cx="12" cy="12" r="1.3"/></svg>
      Scan a sleeve <span aria-hidden="true">+</span>
    </button>
    <div class="wsc-panel" hidden>
      <div class="wsc-top">
        <div class="wsc-intro"><strong>Start with the front cover.</strong>
          <span>Compare a straight-on photo with your vinyl shelf, or scan a barcode. The photo stays on this device.</span></div>
        <div class="wsc-actions">
          <input hidden type="file" accept="image/*" capture="environment" aria-label="Take a photo">
          <button type="button" class="wk-button primary wsc-camera">Take photo</button>
          <input hidden type="file" accept="image/*" aria-label="Choose an image file">
          <button type="button" class="wk-button wsc-file">Choose photo</button>
          <button type="button" class="wk-button wsc-clear" hidden>Clear</button>
        </div>
      </div>
      <div class="wsc-alert" role="status"></div>
      <div class="wsc-desk" hidden>
        <div class="wsc-crop">
          <div class="wsc-stage">
            <canvas aria-label="Your photo"></canvas>
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path fill-rule="evenodd" fill="#0009"/><polygon fill="none" stroke="#ffe3a6" stroke-width="2" vector-effect="non-scaling-stroke"/>
            </svg>
            ${['Top left','Top right','Bottom right','Bottom left'].map((label,i)=>
              '<button type="button" data-corner="'+i+'" aria-label="'+label+' corner. Use arrow keys to adjust."></button>').join('')}
          </div>
          <div class="wsc-tools"><span>Drag the dots to the four corners.</span>
            <button type="button" class="wk-button wsc-turn" aria-label="Rotate photo clockwise">↻ Turn</button>
            <button type="button" class="wk-button wsc-reset">Reset</button>
          </div>
        </div>
        <div class="wsc-output">
          <button type="button" class="wk-button primary wsc-code" hidden></button>
          <div class="wk-kicker wsc-label">Possible matches</div>
          <div class="wsc-message" role="status"></div>
          <div class="wsc-hits"></div>
        </div>
      </div>
    </div>`;
  host.appendChild(root);
  const get = sel => root.querySelector(sel);
  const toggle=get('.wsc-toggle'), panel=get('.wsc-panel'), desk=get('.wsc-desk');
  const stage=get('.wsc-stage'), photo=get('canvas'), clear=get('.wsc-clear'), code=get('.wsc-code');
  const corners=Array.from(stage.querySelectorAll('button')), hits=get('.wsc-hits'), status=get('.wsc-message');
  let token=0, pendingURL='', timer, points, preview, drag, catalogue, codeValue='';

  // Read the atlas in one canvas pass. Descriptors use the colour layout in
  // an 8x8 grid, with relative brightness to tolerate shadows and exposure.
  function describe(rgb, width, x0, y0, step) {
    const v=new Float32Array(192);
    let l=0,u=0,w=0,k=0;
    for(let y=0;y<8;y++) for(let x=0;x<8;x++) {
      let r=0,g=0,b=0;
      for(let j=0;j<step;j++) {
        let i=((y0+y*step+j)*width+x0+x*step)*4;
        for(let a=0;a<step;a++,i+=4) {r+=rgb[i];g+=rgb[i+1];b+=rgb[i+2];}
      }
      const n=step*step;
      l+=(v[k++]=(r*.25+g*.625+b*.125)/n);
      u+=(v[k++]=(r-g)/n);
      w+=(v[k++]=(b-g)/n);
    }
    l/=64;u/=64;w/=64;
    let power=0;
    for(let i=0;i<v.length;i+=3) {
      v[i]-=l;v[i+1]=(v[i+1]-u)*.65;v[i+2]=(v[i+2]-w)*.65;
      power+=v[i]*v[i]+v[i+1]*v[i+1]+v[i+2]*v[i+2];
    }
    const sd=Math.sqrt(power/64);
    for(let i=0;i<v.length;i++) v[i]/=Math.max(7,sd);
    return {v,l,u,w,sd};
  }
  function canvas(w,h) {
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c;
  }
  async function library() {
    const [atlas]=await Promise.all([wallAtlasLoad(),loadShelfCredits()]);
    const image=new Image();
    image.src=atlas.url;
    await image.decode();
    const {cols,rows,ids,tile}=atlas, step=4, size=step*8;
    if(image.naturalWidth!==cols*tile || image.naturalHeight!==rows*tile) throw Error('Missing tiles');
    const sheet=canvas(cols*size,rows*size), g=sheet.getContext('2d');
    g.imageSmoothingQuality='high';
    g.drawImage(image,0,0,sheet.width,sheet.height);
    const rgb=g.getImageData(0,0,sheet.width,sheet.height).data, byId=didIndex();
    const records=[];
    ids.forEach((did,j)=>{
      const list=byId[did];
      if(!list?.length) return;
      const {artist,album}=shelfCredit(did,DATA[list[0]]);
      const i=list.find(k=>norm(DATA[k].al||'')===norm(album)) ?? list[0];
      const x=j%cols,y=Math.floor(j/cols);
      records.push({i,artist,album,x:x*tile,y:y*tile,d:describe(rgb,sheet.width,x*size,y*size,step)});
    });
    if(!records.length) throw Error('Empty shelf');
    return {image,tile,records};
  }
  function match(lib, crop) {
    // Search a few camera angles and borders automatically. Weight position
    // more than absolute colour, which shifts under indoor lighting.
    const c=canvas(32,32),g=c.getContext('2d',{willReadFrequently:true});
    const ranks=lib.records.map(r=>({r,score:Infinity}));
    let signal=0;
    for(const zoom of [1,1.12,1.29,1.5]) for(const angle of [0,-.13,.13]) {
      // Keep the rotated corners inside this crop, never the previous sample.
      const edge=c.width*Math.max(zoom,Math.cos(angle)+Math.abs(Math.sin(angle)));
      g.setTransform(1,0,0,1,16,16);
      g.rotate(angle);
      g.drawImage(crop,-edge/2,-edge/2,edge,edge);
      const q=describe(g.getImageData(0,0,32,32).data,32,0,0,4);
      if(zoom===1 && !angle) signal=q.sd;
      for(const row of ranks) {
        const d=row.r.d;
        let sum=0;
        for(let j=0;j<192;j++) {
          const diff=q.v[j]-d.v[j];
          sum+=Math.min(9,diff*diff);
        }
        const score=sum/64+((q.l-d.l)/165)**2+((q.u-d.u)/110)**2+((q.w-d.w)/110)**2+
          ((q.sd-d.sd)/115)**2+(zoom-1)*.23+Math.abs(angle)*.28;
        if(score<row.score) row.score=score;
      }
    }
    ranks.sort((a,b)=>a.score-b.score);
    return signal<4 ? [] : ranks.slice(0,4);
  }

  // EAN-13 (also UPC-A with leading zero). Read bars directly for browsers
  // without BarcodeDetector. Require parity, check digit and repeat scanlines.
  function barcode(img) {
    const {width:w,height:h,data}=img;
    const patterns=['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'];
    const parity=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
    function parse(r,i) {
      const unit=(r[i]+r[i+1]+r[i+2]+r[i+56]+r[i+57]+r[i+58])/6;
      if(unit<1 || [0,1,2,27,28,29,30,31,56,57,58].some(j=>Math.abs(r[i+j]-unit)>.65*unit)) return;
      let digits='', side='';
      for(let a=0;a<12;a++) {
        const p=i+3+a*4+(a<6?0:5);
        const m=(r[p]+r[p+1]+r[p+2]+r[p+3])/7;
        if(Math.abs(m-unit)>unit*.45) return;
        let f='',b='';
        for(let j=0;j<4;j++) { const n=Math.round(r[p+j]/m); f+=n;b=n+b; }
        let d=patterns.indexOf(f);
        if(a<6) {
          side+=d<0?'G':'L';
          if(d<0) d=patterns.indexOf(b);
        }
        if(d<0) return;
        digits+=d;
      }
      const first=parity.indexOf(side);
      if(first<0) return;
      digits=first+digits;
      let sum=0;
      for(let n=0;n<13;n++) sum+=Number(digits[n])*(n%2?3:1);
      if(sum%10===0) return digits;
    }
    const counts=new Set(), line=new Uint8Array(w);
    for(let y=1;y<h;y+=Math.max(1,Math.floor(h/100))) {
      let lo=255,hi=0;
      for(let x=0;x<w;x++) {
        const j=(y*w+x)*4, v=line[x]=(data[j]+2*data[j+1]+data[j+2])>>2;
        lo=Math.min(lo,v);hi=Math.max(hi,v);
      }
      if(hi-lo<54) continue;
      const mid=(lo+hi)*.5, runs=[];
      let dark=false,start=0;
      for(let x=0;x<w;x++) if((line[x]<mid)!==dark) {
        runs.push(x-start);start=x;dark=!dark;
      }
      runs.push(w-start);
      if(dark) runs.push(0);
      let found;
      for(let j=0;j<2&&!found;j++) {
        if(j) runs.reverse();
        for(let i=1;i+58<runs.length&&!found;i+=2) found=parse(runs,i);
      }
      if(found) {
        if(counts.has(found)) return found;
        counts.add(found);
      }
    }
    return '';
  }

  // Map the square back into the photograph through its four corners.
  // This also straightens a label or barcode seen in perspective.
  function rectify(img,p) {
    const [a,b,c,d]=p;
    const dx=b.x-c.x,dy=b.y-c.y,ex=d.x-c.x,ey=d.y-c.y;
    const kx=a.x-b.x+c.x-d.x,ky=a.y-b.y+c.y-d.y,det=dx*ey-dy*ex;
    const g=(kx*ey-ky*ex)/det,h=(dx*ky-dy*kx)/det;
    const size=512, out=canvas(size,size),ctx=out.getContext('2d');
    const buf=ctx.createImageData(size,size);
    let j=0;
    for(let y=0;y<size;y++) for(let x=0;x<size;x++,j+=4) {
      const u=(x+.5)/size,v=(y+.5)/size,t=1/(g*u+h*v+1);
      const ix=Math.floor((a.x+(b.x*(1+g)-a.x)*u+(d.x*(1+h)-a.x)*v)*t*img.width);
      const iy=Math.floor((a.y+(b.y*(1+g)-a.y)*u+(d.y*(1+h)-a.y)*v)*t*img.height);
      const i=(iy*img.width+ix)*4;
      buf.data[j]=img.data[i];buf.data[j+1]=img.data[i+1];buf.data[j+2]=img.data[i+2];buf.data[j+3]=255;
    }
    ctx.putImageData(buf,0,0);
    return {out,buf};
  }
  function showCode(text) {
    get('.wsc-label').textContent=text?'Barcode found':'Possible matches';
    codeValue=text;
    code.hidden=!text;
    code.textContent=text?'Search barcode '+text+' →':'';
  }
  async function compare(run) {
    if(run!==token) return;
    const {out,buf}=rectify(preview,points);
    showCode(barcode(preview)||barcode(buf));
    try {
      if(!catalogue) catalogue=library();
      const lib=await catalogue;
      if(run!==token) return;
      const list=match(lib,out);
      if(codeValue) {
        status.textContent='Check the digits against the sleeve. To compare artwork, try the front cover.';
        return;
      }
      if(!list.length) {
        status.textContent='Too little detail. Try another photo in even light.';
        return;
      }
      const strong=list[0].score<.85;
      status.textContent=strong?'Closest of '+lib.records.length+' sleeves. Check the artwork before choosing.':
        'No close match. Try adjusting the corners or search by artist and title.';
      for(const {r} of list) {
        const el=document.createElement('button');
        el.type='button';el.className='wsc-hit';el.dataset.scanIndex=r.i;
        const thumb=canvas(104,104),copy=document.createElement('span');
        thumb.getContext('2d').drawImage(lib.image,r.x,r.y,lib.tile,lib.tile,0,0,104,104);
        thumb.setAttribute('aria-hidden','true');
        const name=document.createElement('strong'),by=document.createElement('span');
        name.textContent=r.album;by.textContent=r.artist;
        copy.append(name,by);el.append(thumb,copy);hits.appendChild(el);
      }
    } catch(_) {
      catalogue=null;
      if(run===token) status.textContent='Couldn’t load the sleeve wall. Try again when online, or search by title.';
    }
  }
  function redraw() {
    const line=points.map(p=>p.x*100+','+p.y*100);
    get('polygon').setAttribute('points',line.join(' '));
    get('path[fill-rule]').setAttribute('d','M0,0H100V100H0Z M'+line.join('L')+'Z');
    corners.forEach((button,i)=>{
      button.style.left=points[i].x*100+'%';
      button.style.top=points[i].y*100+'%';
    });
  }
  function schedule() {
    const run=++token;
    clearTimeout(timer);
    // Preserve the layout while moving handles, including on screens
    // where the scrollbar would otherwise move the corner under the finger.
    if(hits.children.length) hits.style.minHeight=hits.offsetHeight+'px';
    hits.replaceChildren();
    showCode('');
    status.textContent='Comparing artwork…';
    timer=setTimeout(async()=>{
      try {await compare(run);}
      finally {if(run===token) hits.style.minHeight='';}
    },110);
  }
  function reset() {
    const x=Math.min(1,photo.height/photo.width)*.5, y=Math.min(1,photo.width/photo.height)*.5;
    points=[{x:.5-x,y:.5-y},{x:.5+x,y:.5-y},{x:.5+x,y:.5+y},{x:.5-x,y:.5+y}];
    redraw();schedule();
  }
  function setImage(image,turn=false) {
    const w=image.naturalWidth||image.width, h=image.naturalHeight||image.height;
    const scale=Math.min(1,1440/Math.max(w,h));
    photo.width=Math.round((turn?h:w)*scale); photo.height=Math.round((turn?w:h)*scale);
    const ctx=photo.getContext('2d',{willReadFrequently:true});
    ctx.save();
    ctx.imageSmoothingQuality='high';
    if(turn) {ctx.translate(photo.width,0);ctx.rotate(Math.PI/2);}
    ctx.drawImage(image,0,0,Math.round(w*scale),Math.round(h*scale));
    ctx.restore();
    preview=ctx.getImageData(0,0,photo.width,photo.height);
    stage.style.maxWidth=Math.min(400,380*photo.width/photo.height)+'px';
    desk.hidden=false;
    reset();
  }
  function release() {
    ++token;clearTimeout(timer);
    if(pendingURL) URL.revokeObjectURL(pendingURL);
    pendingURL='';preview=null;drag=null;points=null;
    desk.hidden=clear.hidden=true;
    photo.width=photo.height=1;
    get('.wsc-alert').textContent='';
    hits.style.minHeight='';
    hits.replaceChildren();
    showCode('');
  }
  async function selectFile(file) {
    if(!file) return;
    release();
    const run=token, alert=get('.wsc-alert');
    // Reject active content, even if renamed. Render pixels only.
    if(!/^image\/(jpe?g|pjpeg|png|webp|avif|heic|heif|gif|bmp)$/i.test(file.type) || file.size>40*1024*1024) {
      alert.textContent='Choose an image under 40 MB. JPEG or PNG works best.';
      return;
    }
    clear.hidden=false;
    alert.textContent='Opening photo…';
    try {
      const image=new Image();
      pendingURL=URL.createObjectURL(file);
      image.src=pendingURL;
      await image.decode();
      if(run!==token) return;
      if(image.naturalWidth<48||image.naturalHeight<48) throw Error('Small photo');
      alert.textContent='';
      setImage(image);
    } catch(_) {
      if(run===token) alert.textContent='Couldn’t read this photo. Try a larger JPEG or PNG.';
    } finally {
      if(run===token && pendingURL) { URL.revokeObjectURL(pendingURL);pendingURL=''; }
    }
  }
  function move(n,x,y) {
    const clamp=v=>Math.min(1,Math.max(0,v));
    const p=points.slice();
    p[n]={x:clamp(x),y:clamp(y)};
    // Reject crossed edges and degenerate crops.
    for(let i=0;i<4;i++) {
      const a=p[i],b=p[(i+1)%4],c=p[(i+2)%4];
      if((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)<.01) return;
    }
    points=p;
    redraw();schedule();
  }
  corners.forEach((button,n)=>{
    button.onpointerdown=e=>{
      if(drag || e.button!==0) return;
      const rect=stage.getBoundingClientRect();
      drag={id:e.pointerId,rect,x:e.clientX,y:e.clientY,point:points[n]};
      button.setPointerCapture(e.pointerId);
    };
    button.onpointermove=e=>{
      if(!drag || drag.id!==e.pointerId) return;
      move(n,drag.point.x+(e.clientX-drag.x)/drag.rect.width,drag.point.y+(e.clientY-drag.y)/drag.rect.height);
    };
    button.onlostpointercapture=()=>{drag=null;};
    button.onkeydown=e=>{
      const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(!delta) return;
      e.preventDefault();e.stopPropagation();
      const step=e.shiftKey ? .04 : .01;
      move(n,points[n].x+delta[0]*step,points[n].y+delta[1]*step);
    };
  });
  toggle.onclick=()=>{
    panel.hidden=!panel.hidden;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    get('.wsc-toggle span').textContent=panel.hidden?'+':'−';
    if(panel.hidden) release();
  };
  root.querySelectorAll('input').forEach(input=>{
    input.nextElementSibling.onclick=()=>input.click();
    input.onchange=()=>{
      const file=input.files[0];input.value='';
      selectFile(file);
    };
  });
  panel.ondragover=e=>{
    if(!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect='copy';
  };
  panel.ondrop=e=>{e.preventDefault(); selectFile(e.dataTransfer.files[0]);};
  clear.onclick=()=>{release();get('.wsc-file').focus();};
  get('.wsc-reset').onclick=reset;
  get('.wsc-turn').onclick=()=>{
    const c=canvas(photo.width,photo.height);
    c.getContext('2d').drawImage(photo,0,0);
    setImage(c,true);
  };
  code.onclick=()=>{if(codeValue) onText(codeValue);};
  hits.onclick=e=>{
    const choice=e.target.closest('[data-scan-index]');
    if(choice) onSelect(Number(choice.dataset.scanIndex));
  };
  return ()=>{release();catalogue=null;root.remove();};
}
