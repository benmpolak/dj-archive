/* A listener can keep one mood or choose two endpoints. Every step stays
   in its filed mood. Audio readings only rank records and possible detours. */
const moodOrder=['Ambient','Deep & Mellow','Chill','Soulful','Dark & Moody',
  'Instrumental Journey','Groover','Feel Good','Sunshine','Peak Time'];

function moodCrate(i){
  return (DATA[i].c||[]).find(c=>c&&!/^uncategori[zs]ed$/i.test(c));
}
function moodRare(i){return DATA[i].pc>0&&DATA[i].pc<=5}

// Pick a third mood near the middle of the two filed groups. Use measured
// values only and let an actual song-to-song connection decide between ties.
function moodDetours(lib,from,to){
  if(!lib.centres){
    lib.centres=new Map();
    for(const group of lib.moods){
      const centre=['e','d','v'].map(key=>{
        let n=0,sum=0;
        for(const i of group.ids){
          const v=DATA[i][key];
          if(v>0&&v<=1){n++;sum+=v}
        }
        return n?sum/n:null;
      });
      lib.centres.set(group,centre);
    }
  }
  const a=lib.centres.get(from),b=lib.centres.get(to);
  function gap(group){
    const c=lib.centres.get(group);
    return c.reduce((sum,v,k)=>sum+(v==null||a[k]==null||b[k]==null ? .25 : (v-(a[k]+b[k])/2)**2),0);
  }
  return lib.moods.filter(x=>x!==from&&x!==to).sort((x,y)=>gap(x)-gap(y)).slice(0,3);
}

function moodSequence(lib,from,to,seed,offset,omit,rare){
  const model=wikiSelector(),rec=model.records;
  const blocked=new Set([...omit].map(i=>rec[i].song));
  const pools=new Map();
  function pool(group){
    if(!pools.has(group))pools.set(group,group.ids.filter(i=>isSp(DATA[i])&&moodCrate(i)&&
      (!rare||moodRare(i))&&!blocked.has(rec[i].song)));
    return pools.get(group);
  }
  const openers=pool(from);
  const anchor=lib.moodPicks.get(from.name)?.items[0];
  const start=from.ids.includes(seed)?seed:!offset&&openers.includes(anchor)?anchor:
    openers.slice().sort((a,b)=>(DATA[b].pc||0)-(DATA[a].pc||0)||a-b)[0];
  const empty={items:[],why:[]};
  if(start==null)return empty;
  const bpm=t=>(t.tq?'~':'')+Math.round(t.tp);
  const moods=to?moodDetours(lib,from,to):[from];
  // Retain a few alternatives so the strongest first match does not force
  // the next four songs back into one genre. All notes refer to this pair.
  let paths=[{items:[start],why:[from.ids.includes(seed)?'Your starting record':'Start with '+primary(DATA[start])+'.'],
    score:0,cues:[],via:from}];
  for(let n=1;n<6;n++){
    const next=[];
    for(const path of paths){
      const prev=path.items.at(-1),a=DATA[prev],links=model.links(prev);
      const leads=new Set(path.items.map(j=>rec[j].lead)),titles=new Set(path.items.map(j=>normTitle(DATA[j].t)));
      const crates=new Set(path.items.map(moodCrate));
      const left=[...lib.byTrack[prev]].filter(x=>x.k==='g'||x.k==='t'&&x.ids.length<=1200||
        x.k==='p'&&x.ids.length<=500&&!/ \d{4}$/.test(x.name)).sort((x,y)=>x.ids.length-y.ids.length);
      for(const group of n===2?moods:[n===1?from:n>=4&&to?to:path.via]){
        const shortlist=[];
        for(const i of pool(group)){
          const b=DATA[i],crate=moodCrate(i);
          if(leads.has(rec[i].lead)||titles.has(normTitle(b.t)))continue;
          const credit=links.get(i);
          let why='',cue='',weight=0;
          if(credit&&(credit.kind==='song'||credit.kind==='person'&&credit.weight>=2.5)){
            cue='credit-'+credit.label;why=credit.label+' · '+credit.note;weight=14;
          }
          for(const x of left){
            if(!lib.byTrack[i].has(x))continue;
            const w=(x.k==='p'?8:x.k==='g'?7:5)+Math.max(0,4-Math.log2(x.ids.length)/3);
            if(w>weight){
              cue=x.key;weight=w;
              why=(x.k==='p'?'Together on ':x.k==='t'?'Both tagged ':'Shared genre · ')+x.name;
            }
          }
          const gap=a.tp&&b.tp?Math.min(Math.abs(a.tp-b.tp),Math.abs(a.tp*2-b.tp),Math.abs(b.tp*2-a.tp)):Infinity;
          const pace=gap<=4?4-gap*.7:0;
          if(!weight&&pace){
            cue='pulse';why=bpm(a)+' → '+bpm(b)+' BPM';weight=4;
          }
          if(!why)why=(a.vb===b.vb?'Stay with '+b.vb:'Change to '+b.vb)+' · '+(moodCrate(prev)||primary(a))+' → '+crate;
          const fresh=crates.has(crate)?(crate===moodCrate(prev)?-6:0):10;
          const value=fresh+weight+pace+model.sound(prev,i)*3-(cue&&path.cues.includes(cue)?6:0);
          if(shortlist.length===4&&value<=shortlist[3].value)continue;
          shortlist.push({i,value,cue,why});
          shortlist.sort((x,y)=>y.value-x.value||x.i-y.i);
          if(shortlist.length>4)shortlist.pop();
        }
        for(const hit of shortlist)next.push({items:[...path.items,hit.i],why:[...path.why,hit.why],
          score:path.score+hit.value,cues:[...path.cues,hit.cue],via:n===2?group:path.via});
      }
    }
    if(!next.length)return empty;
    paths=next.sort((a,b)=>b.score-a.score).slice(0,4);
  }
  const {items,why}=paths[0];
  return {items,why};
}
