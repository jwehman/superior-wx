// Time-series charts for Stations and Home. WxChart.draw(container, groups, {now, hours})
// group = {title, unit, series:[{name,c,data:[{x,y,hourly}],fmt,mark,dots,w,quiet}], opts}
// opts.bands = {items:[[start,end] epoch seconds],color,label} shades those times
// quiet:true draws the line but leaves it out of the scroll line and its pop-up
window.WxChart=(()=>{
const TZ='America/Denver';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hFmt=new Intl.DateTimeFormat([], {hour:'numeric',timeZone:TZ});
const fullFmt=new Intl.DateTimeFormat([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:TZ});
const compass=d=>['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(d/22.5)%16];
const DEN=new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:TZ});
const hourOf=t=>+DEN.format(new Date(t))%24;
const dayLab=new Intl.DateTimeFormat([], {weekday:'short',month:'numeric',day:'numeric',timeZone:TZ});
function niceStep(span,target){const raw=span/target,mag=10**Math.floor(Math.log10(raw)),n=raw/mag;return (n<1.5?1:n<3?2:n<7?5:10)*mag;}
const decOf=s=>Math.max(0,-Math.floor(Math.log10(s)+1e-9));
// keep the min and max point of each pixel column so spikes survive at long ranges
function decimate(d,X,cols){
  if(d.length<=cols*2) return d;
  const out=[];let col=null,mn=null,mx=null;
  const flush=()=>{if(mn){if(mn===mx) out.push(mn);else out.push(...(mn.x<mx.x?[mn,mx]:[mx,mn]));}};
  for(const p of d){const c=Math.round(X(p.x));if(c!==col){flush();col=c;mn=mx=p;}else{if(p.y<mn.y) mn=p;if(p.y>mx.y) mx=p;}}
  flush();return out;
}
function chart(fig,series,opts){
  const svg=fig.querySelector('svg'),tip=fig.querySelector('.tip');
  series.forEach(s=>{s.map=new Map(s.data.map(p=>[p.x,p.y]));});
  const times=[...new Set(series.filter(s=>!s.quiet).flatMap(s=>s.data.filter(p=>p.y!=null).map(p=>p.x)))].sort((a,b)=>a-b);
  const draw=()=>{
    const W=svg.clientWidth,H=svg.clientHeight;if(!W||!H) return;
    const L=50,R=14,T=14,B=28;
    const x1=opts.now*1000,x0=x1-opts.hours*36e5;
    const pts=series.flatMap(s=>s.data.filter(p=>p.y!=null&&p.x>=x0));
    if(!pts.length){svg.innerHTML='<text x="'+W/2+'" y="'+H/2+'" text-anchor="middle" fill="var(--mute)" font-size="13">No data in this period</text>';return;}
    let lo=Infinity,hi=-Infinity;for(const p of pts){if(p.y<lo) lo=p.y;if(p.y>hi) hi=p.y;}
    let step,y0,y1;
    if(opts.fixed){[y0,y1]=opts.fixed;step=opts.step;}
    else{
      if(opts.zero) lo=Math.min(0,lo);
      if(hi-lo<opts.minSpan){const m=(hi+lo)/2;lo=m-opts.minSpan/2;hi=m+opts.minSpan/2;if(opts.zero&&lo<0){hi-=lo;lo=0;}}
      step=niceStep(hi-lo,Math.max(4,Math.floor((H-T-B)/30)));
      y0=Math.floor(lo/step)*step;y1=Math.ceil(hi/step)*step;if(y1===y0) y1+=step;
      if((y1-hi)/(y1-y0)<.06) y1+=step;if(!opts.zero&&(lo-y0)/(y1-y0)<.06) y0-=step;
    }
    const X=x=>L+(x-x0)/(x1-x0)*(W-L-R),Y=y=>T+(1-(y-y0)/(y1-y0))*(H-T-B);
    const dec=opts.dec!=null?opts.dec:decOf(step);
    let g='';
    (opts.bands?.items||[]).forEach(([a,b])=>{a=Math.max(a*1000,x0);b=Math.min(b*1000,x1);if(b>a) g+='<rect class="band" x="'+X(a).toFixed(1)+'" y="'+T+'" width="'+(X(b)-X(a)).toFixed(2)+'" height="'+(H-T-B)+'" fill="'+opts.bands.color+'"/>';});
    for(let v=y0;v<=y1+step/1e6;v+=step){const y=Y(v).toFixed(1);g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="var(--line)"/><text x="'+(L-6)+'" y="'+(+y+4)+'" text-anchor="end" font-size="11" fill="var(--mute)">'+esc(opts.ylab?opts.ylab(v):v.toFixed(dec))+'</text>';}
    const pxPerH=(W-L-R)/opts.hours,minor=pxPerH>=6?1:pxPerH>=1?6:24;
    const labH=[1,2,3,6,12,24,48,72,120,168,240].find(k=>k*pxPerH>=62)||168;
    for(let t=Math.ceil(x0/36e5)*36e5;t<=x1;t+=36e5){
      const h=hourOf(t);if(h%minor) continue;
      const mid=h===0;let major=labH<24?h%labH===0:mid&&Math.round((t-x0)/864e5)%(labH/24)===0;
      const x=X(t).toFixed(1);
      g+='<line x1="'+x+'" x2="'+x+'" y1="'+T+'" y2="'+(H-B)+'" stroke="var(--line)"'+(mid?' stroke-width="1.6"':major?'':' opacity=".45"')+'/>';
      if(major) g+='<text x="'+x+'" y="'+(H-9)+'" text-anchor="middle" font-size="11" fill="var(--mute)"'+(mid?' font-weight="600"':'')+'>'+esc(mid?dayLab.format(new Date(t)):hFmt.format(new Date(t)))+'</text>';
    }
    const cols=W-L-R,gap=Math.max(40*60e3,opts.hours*36e5/cols*3);
    series.forEach(s=>{
      const all=s.data.filter(p=>p.y!=null&&p.x>=x0),d=decimate(all,X,cols);
      let sg=gap;if(all.length>2){const df=all.slice(1).map((p,i)=>p.x-all[i].x).sort((a,b)=>a-b);sg=Math.max(gap,df[df.length>>1]*2.5);}
      sg=opts.gapH?Math.max(gap,opts.gapH*36e5):Math.max(sg,90*60e3); // never break the line for gaps under 90 minutes (hourly reports)
      if(!s.dots){let path='',dash='',prev=null;const nulls=s.data.filter(p=>p.y==null).map(p=>p.x);
        d.forEach(p=>{const pt=X(p.x).toFixed(1)+' '+Y(p.y).toFixed(1);
          if(prev&&p.x-prev.x<=sg&&!nulls.some(n=>n>prev.x&&n<=p.x)){const seg='M'+X(prev.x).toFixed(1)+' '+Y(prev.y).toFixed(1)+'L'+pt;
            if(p.hourly||prev.hourly) dash+=seg; else path+=seg;}
          prev=p;});
        if(dash) g+='<path d="'+dash+'" fill="none" stroke="'+s.c+'" stroke-width="1.8" stroke-dasharray="6 4"/>';
        g+='<path d="'+path+'" fill="none" stroke="'+s.c+'" stroke-width="'+(s.w||1.8)+'" stroke-linejoin="round" stroke-linecap="round"/>';
        d.forEach((p,i)=>{const a=i>0&&p.x-d[i-1].x<=sg,b=i<d.length-1&&d[i+1].x-p.x<=sg;if(!a&&!b) g+='<circle cx="'+X(p.x).toFixed(1)+'" cy="'+Y(p.y).toFixed(1)+'" r="2.2" fill="'+s.c+'"/>';});}
      else d.forEach(p=>{g+='<circle cx="'+X(p.x).toFixed(1)+'" cy="'+Y(p.y).toFixed(1)+'" r="'+(d.length>cols/2?1.6:2.4)+'" fill="'+s.c+'"'+(s.op?' opacity="'+s.op+'"':'')+'/>';});
      if(s.mark&&all.length){
        let mx=all[0],mn=all[0];for(const p of all){if(p.y>mx.y) mx=p;if(p.y<mn.y) mn=p;}
        [[mx,'High ',-9],[mn,'Low ',17]].forEach(([p,w,dy])=>{const x=X(p.x),py=Y(p.y);if(py+dy<T+10) dy=17;if(py+dy>H-B-4) dy=-9;const anchor=x>W-70?'end':x<L+40?'start':'middle';
          g+='<text x="'+x.toFixed(1)+'" y="'+(py+dy).toFixed(1)+'" text-anchor="'+anchor+'" font-size="11" font-weight="600" fill="'+s.c+'" stroke="var(--card)" stroke-width="3" paint-order="stroke">'+esc(w+s.fmt(p.y))+'</text>';});
      }
    });
    g+='<g class="cross"></g>';
    svg.innerHTML=g;svg._s={X,Y,x0,x1,L,R,T,B,W,H};
  };
  const move=e=>{
    const s=svg._s;if(!s||!times.length) return;
    const r=svg.getBoundingClientRect(),px=e.clientX-r.left;
    if(px<s.L||px>s.W-s.R){leave();return;}
    const t=s.x0+(px-s.L)/(s.W-s.L-s.R)*(s.x1-s.x0);
    let a=0,b=times.length-1;while(b-a>1){const m=(a+b)>>1;if(times[m]<t) a=m;else b=m;}
    const best=Math.abs(times[a]-t)<Math.abs(times[b]-t)?times[a]:times[b];
    if(best<s.x0) return;
    const x=s.X(best);
    let cg='<line x1="'+x+'" x2="'+x+'" y1="'+s.T+'" y2="'+(s.H-s.B)+'" stroke="var(--ink)" opacity=".5"/>';
    const rows=[];
    series.forEach(ser=>{if(ser.quiet) return;const y=ser.map.get(best);if(y!=null){cg+='<circle cx="'+x+'" cy="'+s.Y(y)+'" r="4.5" fill="var(--card)" stroke="'+ser.c+'" stroke-width="2"/>';rows.push('<div><b style="color:'+ser.c+'">'+esc(ser.name)+'</b> '+esc(ser.fmt(y))+'</div>');}});
    svg.querySelector('.cross').innerHTML=cg;
    tip.innerHTML='<div class="k">'+esc(fullFmt.format(new Date(best)))+'</div>'+rows.join('')+((opts.bands?.items||[]).some(([a,b])=>best>=a*1000&&best<=b*1000)?'<div>'+esc(opts.bands.label)+'</div>':'');
    tip.hidden=false;const tw=tip.offsetWidth;tip.style.left=Math.min(Math.max(0,x-tw/2),s.W-tw)+'px';
  };
  const leave=()=>{tip.hidden=true;const c=svg.querySelector('.cross');if(c) c.innerHTML='';};
  svg.addEventListener('pointermove',move);svg.addEventListener('pointerdown',move);svg.addEventListener('pointerleave',leave);
  svg._draw=draw;draw();
}
const ro=new ResizeObserver(es=>es.forEach(e=>{const s=e.target.querySelector('svg');s&&s._draw&&s._draw();}));



function draw(el,groups,common){
  ro.disconnect();
  const x0=(common.now-common.hours*3600)*1000;
  groups=groups.map(g=>({...g,series:g.series.filter(s=>s.data.some(p=>p.y!=null&&p.x>=x0))})).filter(g=>g.series.length);
  el.innerHTML=groups.map(g=>'<div class="card"><div class="legend">'+(g.title?esc(g.title):g.series.map(s=>'<b style="color:'+s.c+'">'+esc(s.name)+'</b>'+(s.dots&&g.series.length>1?' (dots)':'')).join(', '))+' <span>'+esc(g.unit||'')+'</span>'+(g.opts?.bands?'<span class="key"><i style="background:'+g.opts.bands.color+'"></i>'+esc(g.opts.bands.label)+'</span>':'')+'</div><div class="fig"><svg></svg><div class="tip" hidden></div></div></div>').join('')||'<div class="card hint">No data in this period.</div>';
  el.querySelectorAll('.fig').forEach((f,i)=>{chart(f,groups[i].series,{...groups[i].opts,...common});ro.observe(f);});
}
return {draw,esc,fullFmt,compass,TZ};
})();
