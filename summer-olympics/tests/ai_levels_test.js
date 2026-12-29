// 컴퓨터 친구 세기 시험: node ai_levels_test.js 30 → 한 단계 위가 30판 중 몇 판 이기는지
const E=require('../events.js');
const N=+process.argv[2]||30;
for (const [nm,M] of [['양궁',E.Archery],['사격',E.Shooting],['100m',E.Sprint],['멀리뛰기',E.LongJump],['역도',E.Lift]]){
  const row=[];
  for(let lv=1;lv<5;lv++){let w=0;const r=E.rng(1000+lv*77);for(let i=0;i<N;i++){ // 번갈아 자리 바꿔서
     if(i%2===0){ if(M.simMatch(lv+1,lv,r)===0) w++; } else { if(M.simMatch(lv,lv+1,r)===1) w++; } }
   row.push(`${lv+1}대${lv} ${w}/${N}`);}
  console.log(nm, row.join(' | '));
}
const r=E.rng(5);
for(let lv=1;lv<=5;lv++){const t=[];for(let i=0;i<200;i++)t.push(E.Sprint.aiTime(lv,r));t.sort((a,b)=>a-b);
 const j=[];for(let i=0;i<200;i++)j.push(E.LongJump.best([E.LongJump.aiJump(lv,r),E.LongJump.aiJump(lv,r),E.LongJump.aiJump(lv,r)]));j.sort((a,b)=>a-b);
 const L=[];for(let i=0;i<200;i++)L.push(E.Lift.total(E.Lift.aiSession(lv,0,r),E.Lift.aiSession(lv,1,r)));L.sort((a,b)=>a-b);
 const A=[];for(let i=0;i<200;i++){let s=0;for(let k=0;k<3;k++)s+=E.Archery.aiShot(lv,0,r).score;A.push(s)}A.sort((a,b)=>a-b);
 const S=[];for(let i=0;i<200;i++){let s=0;for(let k=0;k<10;k++)s+=E.Shooting.aiShot(lv,r).score;S.push(Math.round(s*10)/10)}S.sort((a,b)=>a-b);
 console.log('lv'+lv,'100m 중간',t[100],'멀리',j[100],'역도합계',L[100],'양궁3발',A[100],'사격10발',S[100]);}
