// 화면 흐름 시험(jsdom 필요: npm i jsdom). 자동 손으로 5종목과 대회를 끝까지 돌려요. 실행: node flow_test_jsdom.js
const fs=require('fs'), {JSDOM}=require('jsdom');
const D='/home/claude/nonsul-homerun/summer-olympics/';
let html=fs.readFileSync(D+'index.html','utf8');
const inl=(src,file)=>{const n=src.split('?')[0].replace(/[.\/]/g,'\\$&');html=html.replace(new RegExp('<script src="'+n+'\\?v=[0-9.]+"[^>]*></script>'),()=>'<script>'+fs.readFileSync(file,'utf8')+'</script>');};
html=html.replace(/<script src="https:\/\/knsupolo[^>]*><\/script>/,'');
inl('../board-games/avatars.js','/home/claude/nonsul-homerun/board-games/avatars.js');
inl('friends.js',D+'friends.js'); inl('events.js',D+'events.js'); inl('play.js',D+'play.js'); inl('rank.js',D+'rank.js');
const errs=[];
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://knsupolo.github.io/nonsul-homerun/summer-olympics/',
 beforeParse(w){
  w.localStorage.setItem('summerOlympics_v1',JSON.stringify({v:1,cur:'kA',kids:{},family:{}}));w.localStorage.setItem('boardGames_v1',JSON.stringify({v:1,cur:'kA',kids:[{id:'kA',name:'가나',avatar:'rabbit',age:'low',stars:{total:0,day:'',got:0,spent:0}},{id:'kB',name:'다라',avatar:'bear',age:'high',stars:{total:5,day:'',got:0,spent:0}}]}));
  w.HTMLCanvasElement.prototype.getContext=function(){return new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:10}):(k in t?t[k]:()=>{}),set:(t,k,v)=>{t[k]=v;return true}});};
  w.ResizeObserver=class{observe(){}disconnect(){}};
  w.matchMedia=q=>({matches:/reduce/.test(q),addEventListener(){}});
  w.confirm=()=>true; w.alert=()=>{};
  w.PointerEvent=class extends w.MouseEvent{constructor(t,o){super(t,o);this.pointerId=(o&&o.pointerId)||1;}};
  w.HTMLElement.prototype.setPointerCapture=()=>{}; w.HTMLElement.prototype.getBoundingClientRect=function(){return {left:0,top:0,width:1000,height:700,right:1000,bottom:700};};
  w.addEventListener('error',e=>errs.push('ERR '+e.message));
  w.console.error=(...a)=>errs.push('CE '+a.join(' '));
 }});
const w=dom.window, doc=w.document, sleep=ms=>new Promise(r=>setTimeout(r,ms));
const q=s=>doc.querySelector(s);
const click=el=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const pdown=el=>{el.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true}));el.dispatchEvent(new w.PointerEvent('pointerup',{bubbles:true}));};
let rng=12345; const rnd=()=>{rng=(rng*1103515245+12345)&0x7fffffff;return rng/0x7fffffff;};
// 자동 손: 화면 종류마다 알맞게 조작
let tapSide=0, log=[];
const bot=setInterval(()=>{
  const ho=q('#hoGo'); if(ho){click(ho);return;}
  const wg=q('#wGo'); if(wg){ if(rnd()<0.5) click(q('#wPlus')); click(wg); return;}
  const cd0=q('#cDone'); if(cd0){ log.push('CEREMONY '+q('.sheet').textContent.replace(/\s+/g,' ').slice(0,300)); click(cd0); return;}
  const P=w.eval('PLAY'); if(!P||!P.stage.scene) return; const sc=P.stage.scene, W=P.stage.W||1000, H=P.stage.H||700;
  if(sc.kind==='archery' && sc.done && !sc.start){ sc.down({x:W/2,y:H/2}); sc.move({x:W/2,y:H/2+H*0.25}); sc.move({x:W/2+ (rnd()-0.5)*40,y:H/2+H*0.25+(rnd()-0.5)*40}); sc.up({}); }
  else if(sc.kind==='shooting' && sc.done && !sc.aim){ if(rnd()<0.5){const b=q('.breath'); b&&click(b);} sc.down({x:W/2,y:H*0.47+90}); sc.up({}); }
  else if(sc.kind==='lift' && sc.done){ const p=sc.needle(); if(Math.abs(p-0.5)<sc.zone()/2*0.8 || rnd()<0.02) sc.down(); }
  else if(sc.kind==='sprint'||sc.kind==='jump'){
    if(sc.phase==='go'){ const feet=[...doc.querySelectorAll('#ctl .foot')]; feet.forEach((f,i)=>{ if(i%2===tapSide%2) pdown(f); }); tapSide++;
      if(sc.kind==='sprint'){ doc.querySelectorAll('#ctl .lean').forEach(b=>{ if(!b.disabled) b.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true})); }); }
      if(sc.kind==='jump'){ const u=sc.runners.find(r=>r.human===0), leap=q('#ctl .leap'); if(u&&leap&&!sc.jumpSt&&u.x>26.5){ leap.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true})); setTimeout(()=>leap.dispatchEvent(new w.PointerEvent('pointerup',{bubbles:true})),300);} }
    }
  }
  const rd=q('#rDone'); if(rd){ log.push(q('.sheet').textContent.replace(/\s+/g,' ').slice(0,260)); click(rd); }
  const cd=q('#cDone'); if(cd){ log.push('CEREMONY cere='+q('.ov').classList.contains('cere')+' '+q('.sheet').textContent.replace(/\s+/g,' ').slice(0,300)); click(cd); }
},60);
async function until(f,ms){const t=Date.now();while(!f()){if(Date.now()-t>ms) throw new Error('timeout');await sleep(100);}}
(async()=>{
  try{
  await sleep(300);
  console.log('home?', !!q('.evgrid'), 'cards', doc.querySelectorAll('.ev').length, 'on', doc.querySelectorAll('.ev.on').length, 'side', [...doc.querySelectorAll('.side .btn')].map(b=>b.textContent).join('/'));
  click(doc.querySelectorAll('.ev')[2]); console.log('sel after tap', q('.ev.on b').textContent);
  for(const [ev,mode,arg] of (process.argv[2]==='tour'?[]:[['archery','solo'],['archery','ai',4],['shooting','solo'],['sprint','ai',3],['jump','solo'],['lift','pvp','kB']])){
    const t0=Date.now(); w.eval(`quick('${ev}','${mode}',${typeof arg==='string'?"'"+arg+"'":arg})`);
    await sleep(300); await until(()=>!w.eval('PLAY') && !q('.ov'),240000);
    console.log('done',ev,mode,((Date.now()-t0)/1000).toFixed(1)+'s', '| '+log[log.length-1]);
  }
  // 대회: 두 아이 + 컴퓨터 1명, 3종목
  w.eval("TOURSET={kids:['kA','kB'],ai:[2],ev:['archery','sprint','lift']}; tournament()");
  await sleep(300);
  const dbg=setInterval(()=>{const P=w.eval('PLAY');console.log('T', P&&P.stage.scene&&P.stage.scene.kind, P&&P.stage.scene&&P.stage.scene.phase, (q('.ov')&&q('.ov').textContent.slice(0,80))||'', q('#hudMid')&&q('#hudMid').textContent);},15000);
  await until(()=>!w.eval('PLAY') && !q('.ov'),400000); clearInterval(dbg);
  console.log('tour log:'); log.slice(-5).forEach(l=>console.log(' -',l));
  console.log('OLY',w.localStorage.getItem('summerOlympics_v1'));
  const bg=JSON.parse(w.localStorage.getItem('boardGames_v1')); console.log('stars',bg.kids.map(k=>k.name+':'+JSON.stringify(k.stars)).join(' '));
  w.eval("go('board')"); console.log('rank tabs', doc.querySelectorAll('.tabs .btn').length, 'rows', doc.querySelectorAll('.rkrow').length, '|', q('.rklist').textContent.replace(/\s+/g,' ').slice(0,160));
  click([...doc.querySelectorAll('.tabs .btn')][3]); console.log('sprint tab', q('.rklist').textContent.replace(/\s+/g,' ').slice(0,160));
  const O2=JSON.parse(w.localStorage.getItem('summerOlympics_v1')); console.log('oly stars', Object.entries(O2.kids).map(([k,v])=>k+':'+JSON.stringify(v.stars)).join(' '));
  }catch(e){console.log('FAIL',e.message);}
  console.log('errors',errs.slice(0,10)); clearInterval(bot); process.exit(0);
})();
