const REGION={Pacific:["Paper Rex","Gen.G","KIWOOM DRX","T1","ZETA DIVISION","TALON","Rex Regum Qeon","Bleed Esports","Global Esports","DetonatioN FocusMe","Sin Prisa Gaming"],EMEA:["Fnatic","Team Heretics","Team Liquid","Natus Vincere","FUT Esports","Karmine Corp","Team Vitality","GIANTX","BBL Esports"],Americas:["Sentinels","Leviatán","LOUD","G2 Esports","Cloud9","NRG","KRÜ Esports","Evil Geniuses","100 Thieves","FURIA","MIBR"],China:["EDward Gaming","FunPlus Phoenix","Trace Esports","Bilibili Gaming","Dragon Ranger Gaming","Tyloo","Wolves Esports","Nova Esports"]};
const ROLE={Jett:"D",Raze:"D",Reyna:"D",Phoenix:"D",Yoru:"D",Neon:"D",Iso:"D",Waylay:"D",Hush:"D",Kayo:"I",Miks:"C",Sova:"I",Breach:"I",Skye:"I","KAY/O":"I",Fade:"I",Gekko:"I",Tejo:"I",Brimstone:"C",Viper:"C",Omen:"C",Astra:"C",Harbor:"C",Clove:"C",Killjoy:"S",Cypher:"S",Sage:"S",Chamber:"S",Deadlock:"S",Vyse:"S",Veto:"S"};
const RN={D:"デュエリスト",I:"イニシエーター",C:"コントローラー",S:"センチネル","?":"不明"};
const RS={D:"デュエ",I:"イニシ",C:"コントロ",S:"センチ","?":"—"};
const RORD=["D","I","C","S","?"];
const ALL_MAPS=["Abyss","Ascent","Bind","Breeze","Corrode","Fracture","Haven","Icebox","Lotus","Pearl","Split","Summit","Sunset"];
const DEF={pool:["Abyss","Bind","Corrode","Haven","Lotus","Sunset","Summit"],welo:0.25,wmap:0.25,wrnd:0.10,wply:0.20,wloc:0.20,inf:0.6,n:10000,pmax:40,ns:30,k:4,hl:180};
// 最近の試合ほど重くする：半減期 SET.hl 日（0 なら重みなし）
const recW=date=>{if(!SET.hl||!D)return 1;const days=(Date.parse(D.updated)-Date.parse(date))/864e5;return Math.pow(0.5,Math.max(0,days)/SET.hl)};

const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pc=(x,d=1)=>(x*100).toFixed(d)+"%";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const load=(k,f)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):f}catch(e){return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let SET={...DEF,...load("vct2.set",{})};
let D=null,ELO={},PMAP={},TEAMS=[],LINEUP={1:[],2:[]},PSTAT={};

/* ---------- データ準備 ---------- */
function prepare(){
  TEAMS=Object.values(REGION).flat().filter(t=>D.teams[t]);
  // マップ記録 -> 選手行
  PMAP={};for(const r of D.pm)(PMAP[r[0]]??=[]).push(r);
  // 選手ごとの出場（新しい順）
  D.byPlayer={};D.pm.forEach(r=>(D.byPlayer[r[1]]??=[]).push(r));
  for(const k in D.byPlayer)D.byPlayer[k].sort((a,b)=>D.maps[b[0]][1]<D.maps[a[0]][1]?-1:1);
  // シリーズ -> マップ番号
  D.mapsOf={};D.maps.forEach((m,i)=>(D.mapsOf[m[0]]??=[]).push(i));
  // ラウンド（マップごと・ラウンド順）。x[13] = 直前ラウンドの勝者
  D.roundsOf={};for(const x of D.rounds||[])(D.roundsOf[x[0]]??=[]).push(x);
  for(const k in D.roundsOf){const a=D.roundsOf[k].sort((p,q)=>p[1]-q[1]);a.forEach((x,i)=>x[13]=i>0&&a[i-1][1]===x[1]-1?a[i-1][3]:-1)}
  league();
  // Elo（古い順に再計算）
  const e={},ms=Object.values(D.matches).sort((a,b)=>a[0]<b[0]?-1:1);
  for(const [d,a,b,sa,sb] of ms){const ra=e[a]??1500,rb=e[b]??1500,ex=1/(1+10**((rb-ra)/400)),s=sa>sb?1:0;e[a]=ra+32*(s-ex);e[b]=rb+32*(ex-s)}
  ELO={};for(const t of TEAMS)ELO[t]=e[D.teams[t].tid]??1500;
}
const pname=p=>D.players[p]||("#"+p);
function playerStat(pid){
  const key=pid+"|"+SET.pmax+"|"+SET.hl;if(PSTAT[key])return PSTAT[key];
  const rows=(D.byPlayer[pid]||[]).slice(0,SET.pmax);
  let w=0,r=0,fk=0,fd=0,cl=0,cln=0,k=0,d=0;const roles={},ags={},X=[0,0,0,0,0,0,0],XR=[0,0,0,0,0,0,0];
  for(const x of rows){const wt=recW(D.maps[x[0]][1]),rd=(x[14]||1)*wt;w+=rd;r+=x[4]*rd;k+=x[6]*wt;d+=x[7]*wt;fk+=x[10]*wt;fd+=x[11]*wt;cl+=x[12]*wt;cln+=x[13];for(let j=0;j<7;j++){X[j]+=(x[15+j]||0)*wt;XR[j]+=x[15+j]||0}const ro=ROLE[x[3]]||"?";roles[ro]=(roles[ro]||0)+1;ags[x[3]]=(ags[x[3]]||0)+1}
  const role=Object.keys(roles).sort((a,b)=>roles[b]-roles[a])[0]||"?";
  const ag=Object.keys(ags).sort((a,b)=>ags[b]-ags[a]).slice(0,2);
  const st={x:X,xr:XR,n:rows.length,rounds:w,r:w?r/w:null,kd:d?k/d:null,fkpr:w?fk/w:0,fdpr:w?fd/w:0,fk,fd,clpr:w?cl/w:0,cln,role,ag,last:rows[0]?D.maps[rows[0][0]][1]:null};
  return PSTAT[key]=st;
}
// チームの直近Nシリーズで、選んだ選手がk人以上出たマップ
function teamRecords(team,lineup){
  const t=D.teams[team],tid=t.tid,set=new Set(lineup),out=[];
  for(const mid of t.series.slice(0,SET.ns)){
    for(const i of D.mapsOf[mid]||[]){
      const m=D.maps[i],side=m[3]===tid?0:m[4]===tid?1:-1;if(side<0)continue;
      const mine=(PMAP[i]||[]).filter(r=>r[2]===side).map(r=>r[1]);
      const hit=mine.filter(p=>set.has(p)).length;
      const o=1-side,S=[[m[5],m[7],m[8],m[9]],[m[6],m[10],m[11],m[12]]];
      out.push({i,side,wt:recW(m[1]),map:m[2],date:m[1],win:S[side][0]>S[o][0],aw:S[side][1],al:S[o][2],dw:S[side][2],dl:S[o][1],hit});
    }
  }
  return out;
}
function agg(recs){const a={g:0,n:0,w:0,aw:0,al:0,dw:0,dl:0};for(const r of recs){const t=r.wt??1;a.n++;a.g+=t;a.w+=r.win?t:0;a.aw+=r.aw*t;a.al+=r.al*t;a.dw+=r.dw*t;a.dl+=r.dl*t}return a}
// 事前分布 prior に k 試合分寄せる（ベイズ縮小）
function shrink(a,prior,k){return{
  mw:(a.w+k*prior.mw)/(a.g+k),
  atk:(a.aw+k*12*prior.atk)/(a.aw+a.al+k*12),
  def:(a.dw+k*12*prior.def)/(a.dw+a.dl+k*12),g:a.g}}
function teamModel(team,lineup){
  const recs=teamRecords(team,lineup),all=agg(recs);
  const base={mw:0.5,atk:0.5,def:0.5};
  const allS=shrink(all,base,4);
  const filt=recs.filter(r=>r.hit>=SET.k),fa=agg(filt);
  const teamS=shrink(fa,allS,6);
  const per={};
  for(const m of new Set(recs.map(r=>r.map))){
    const fm=agg(filt.filter(r=>r.map===m)),am=agg(recs.filter(r=>r.map===m));
    const prior=shrink(am,teamS,3); // 全体でのそのマップ成績 → 絞り込み
    per[m]={...shrink(fm,prior,3),gf:fm.n,ga:am.n};
  }
  return{recs,nAll:all.n,nF:filt.length,series:Math.min(SET.ns,D.teams[team].series.length),teamS,per,get(m){return per[m]||{...teamS,gf:0,ga:0}}};
}
function lineupModel(ids){
  const ps=ids.map(p=>({pid:p,name:pname(p),...playerStat(p)}));
  const known=ps.filter(p=>p.r!=null);
  const r=known.length?known.reduce((s,p)=>s+p.r,0)/known.length:1;
  const fk=ps.reduce((s,p)=>s+p.fkpr,0),fd=ps.reduce((s,p)=>s+p.fdpr,0);
  const cl=ps.reduce((s,p)=>s+p.clpr,0);
  return{ps,r,open:fk+fd?fk/(fk+fd):0.5,cl,missing:ps.filter(p=>p.n===0)};
}
function pairUp(A,B){
  const ord=p=>RORD.indexOf(p.role);const a=[...A].sort((x,y)=>ord(x)-ord(y)),b=[...B].sort((x,y)=>ord(x)-ord(y));
  const pairs=[],used=new Set();
  for(const p of a){let j=b.findIndex((q,i)=>!used.has(i)&&q.role===p.role);if(j<0)j=b.findIndex((q,i)=>!used.has(i));if(j>=0){used.add(j);pairs.push([p,b[j]])}}
  return pairs.map(([p,q])=>{
    const key=p.pid<q.pid?p.pid+"|"+q.pid:q.pid+"|"+p.pid,v=D.h2h[key]||[0,0,0,0],fl=p.pid>q.pid;
    const ka=fl?v[1]:v[0],kb=fl?v[0]:v[1],fa=fl?v[3]:v[2],fb=fl?v[2]:v[3];
    const e=clamp(0.5+((p.r??1)-(q.r??1))*0.8,0.2,0.8);
    return{p,q,ka,kb,fa,fb,share:(ka+8*e)/(ka+kb+8),e};
  });
}
function model(t1,t2,maps,l1=LINEUP[1],l2=LINEUP[2]){
  const L1=lineupModel(l1),L2=lineupModel(l2);
  const T1=teamModel(t1,l1),T2=teamModel(t2,l2);
  const S1=sitStats(T1),S2=sitStats(T2);
  const e1=ELO[t1],e2=ELO[t2],elo=1/(1+10**((e2-e1)/400));
  const ply=1/(1+Math.exp(-(L1.r-L2.r)*5));
  const open=(L1.open+1-L2.open)/2;
  const clutch=L1.cl+L2.cl?0.5+(L1.cl/(L1.cl+L2.cl)-0.5)*0.5:0.5;
  const pairs=pairUp(L1.ps,L2.ps),duel=pairs.reduce((s,x)=>s+x.share,0)/(pairs.length||1);
  const loc=(open+clutch+duel)/3;
  const W=SET.welo+SET.wmap+SET.wrnd+SET.wply+SET.wloc||1;
  const probs={};
  for(const m of maps){
    const a=T1.get(m),b=T2.get(m);
    const mapc=(a.mw+1-b.mw)/2,pA=(a.atk+1-b.def)/2,pD=(a.def+1-b.atk)/2,rnd=(pA+pD)/2;
    const raw=(SET.welo*elo+SET.wmap*mapc+SET.wrnd*rnd+SET.wply*ply+SET.wloc*loc)/W;
    const p=0.5+(raw-0.5)*SET.inf;
    const mu=micro(S1.get(m),S2.get(m));
    probs[m]={p,mapc,rnd,pA,pD,raw,atk:clamp(p+(pA-rnd)*SET.inf,0.03,0.97),def:clamp(p+(pD-rnd)*SET.inf,0.03,0.97),pis:mu.pis,pisA:mu.pisA,pisD:mu.pisD,conv:mu.conv,brk:mu.brk,mu,ga:a.ga,gb:b.ga,gfa:a.gf,gfb:b.gf};
  }
  return{L1,L2,T1,T2,S1,S2,e1,e2,elo,ply,open,clutch,duel,loc,pairs,probs};
}
// 攻守を入れ替えながら1ラウンドずつ。12ラウンドで交代、12-12以降は1ラウンドごとに交代し2点差で決着
function rp(pr,n,atk,prev){return n===1||n===13?(atk?pr.pisA??pr.pis:pr.pisD??pr.pis):n===2||n===14?(prev?pr.conv:pr.brk):atk?pr.atk:pr.def}
function playMap(pr){
  let r1=0,r2=0,atk=Math.random()<0.5,n=0,prev=false;
  for(;;){
    const p=rp(pr,n+1,atk,prev);prev=Math.random()<p;prev?r1++:r2++;n++;
    if((r1>=13||r2>=13)&&Math.abs(r1-r2)>=2)return[r1,r2];
    if(n===12||n>=24)atk=!atk;
  }
}
function series(t1,t2,bo){
  const M=model(t1,t2,SET.pool),pr=M.probs;
  const {sorted,bans,picks}=pickMaps(pr,bo);
  const need=(bo+1)/2,res={},rec={},played={};
  for(const m of picks){rec[m]={};played[m]=0}
  let w1=0;
  for(let i=0;i<SET.n;i++){let a=0,b=0;
    for(const m of picks){const [x,y]=playMap(pr[m]),k=x+"-"+y;rec[m][k]=(rec[m][k]||0)+1;played[m]++;x>y?a++:b++;
      if(a===need||b===need){const key=a+"-"+b;res[key]=(res[key]||0)+1;if(a===need)w1++;break}}}
  return{...M,sorted,bans,picks,res,rec,played,need,w1};
}
const topScores=(rec,n)=>Object.entries(rec).sort((a,b)=>b[1]-a[1]).slice(0,n);

/* ---------- 局面データ（ラウンドログ） ---------- */
const KK=k=>/^pis/.test(k)||k==="conv"||k==="brk"?12:/^st|^bx|^(pp|rt|ps|os)_[ABC]$/.test(k)?15:30;
function countRound(x,t,add,addN){
  const rn=x[1],isA=x[2]===t,s=isA?"a":"d",win=x[3]===t,seq=x[4],plant=x[5];
  const us=t===0?x[7]:x[8],th=t===0?x[8]:x[7];
  add("win_"+s,win);
  if(seq){const got=seq[0]!==String(t);add("fk_"+s,got);add((got?"wfk_":"wfd_")+s,win)}
  if(rn===1||rn===13){add("pis",win);add("pis_"+s,win)}
  else if((rn===2||rn===14)&&x[13]>=0)add(x[13]===t?"conv":"brk",win);
  if(isA){add("pl",!!plant);add(plant?"pp":"np",win);if(plant&&plant!=="?")add("pp_"+plant,win)}
  else{add("opl",!!plant);add(plant?"rt":"hd",win);if(plant&&plant!=="?")add("rt_"+plant,win)}
  if(plant&&plant!=="?")add((isA?"ps_":"os_")+plant,true);
  addN("trd",t===0?x[9]:x[11],t===0?x[10]:x[12]);
  if(rn!==1&&rn!==13&&us>=0&&th>=0)add("bx"+us+th,win);
  if(rn!==1&&rn!==13&&us>=0){add("ffs",us===2&&th===2);if(us===2&&th===2)add("ff",win);if(us===0)add("eco",win);if(us===2&&th===0)add("ae",win)}
  let a=5,b=5;const seen=new Set(["55"]);
  for(const ch of seq){ch==="0"?a--:b--;const u=t===0?a:b,v=t===0?b:a;if(u>0&&v>0)seen.add(""+u+v)}
  for(const k of seen)add("st"+k,win);
}
function counts(recs){
  let t=1;const c={},add=(k,v)=>{const a=c[k]??=[0,0];a[0]+=v?t:0;a[1]+=t},addN=(k,w,n)=>{const a=c[k]??=[0,0];a[0]+=w*t;a[1]+=n*t};
  for(const r of recs){t=r.wt??1;for(const x of D.roundsOf[r.i]||[])countRound(x,r.side,add,addN)}
  return c;
}
let LGR={};
function league(){const c={},add=(k,v)=>{const a=c[k]??=[0,0];a[0]+=v?1:0;a[1]++},addN=(k,w,n)=>{const a=c[k]??=[0,0];a[0]+=w;a[1]+=n};
  for(const x of D.rounds)for(const t of[0,1])countRound(x,t,add,addN);
  LGR={};for(const k in c)LGR[k]=c[k][1]?c[k][0]/c[k][1]:0.5;LGR.n=c;}
function chain(list,key){let v=LGR[key]??0.5;const k=KK(key);for(const c of list){const a=c[key]||[0,0];v=(a[0]+k*v)/(a[1]+k)}return v}
function sitStats(T){
  const all=counts(T.recs),filt=counts(T.recs.filter(r=>r.hit>=SET.k)),cache={};
  const n=(all.win_a?.[1]||0)+(all.win_d?.[1]||0),nf=(filt.win_a?.[1]||0)+(filt.win_d?.[1]||0);
  return{n,nf,get(m){if(!m)return cache._??=mk([all,filt]);
    return cache[m]??=mk([all,filt,counts(T.recs.filter(r=>r.map===m)),counts(T.recs.filter(r=>r.map===m&&r.hit>=SET.k))])}};
  function mk(list){const o={},raw=list[list.length-1];return{r:k=>o[k]??=chain(list,k),raw:k=>raw[k]||[0,0],rawAll:k=>list[0][k]||[0,0],rawS:k=>(list.length>2?list[2]:list[0])[k]||[0,0]}}
}
function micro(A,B){
  const r=(X,k)=>X.r(k),h=(x,y)=>(x+1-y)/2;
  return{pis:h(r(A,"pis"),r(B,"pis")),pisA:h(r(A,"pis_a"),r(B,"pis_d")),pisD:h(r(A,"pis_d"),r(B,"pis_a")),conv:h(r(A,"conv"),r(B,"brk")),brk:h(r(A,"brk"),r(B,"conv")),
    f_a:h(r(A,"fk_a"),r(B,"fk_d")),a_a:h(r(A,"wfk_a"),r(B,"wfd_d")),b_a:h(r(A,"wfd_a"),r(B,"wfk_d")),
    f_d:h(r(A,"fk_d"),r(B,"fk_a")),a_d:h(r(A,"wfk_d"),r(B,"wfd_a")),b_d:h(r(A,"wfd_d"),r(B,"wfk_a")),
    pl:(r(A,"pl")+r(B,"opl"))/2,pp:h(r(A,"pp"),r(B,"rt")),opl:(r(A,"opl")+r(B,"pl"))/2,rt:h(r(A,"rt"),r(B,"pp")),
    ffs:(r(A,"ffs")+r(B,"ffs"))/2,ff:h(r(A,"ff"),r(B,"ff"))};
}
/* ---------- 解析的なマップ／シリーズ勝率（動的計画法） ---------- */
function mapWin(pr){
  let tot=0;
  for(const st of[true,false]){
    let cur=new Map([["0,0,0",1]]),win=0;
    for(let n=1;n<=24;n++){
      const atk=n<=12?st:!st,nx=new Map();
      for(const [k,pv] of cur){const [r1,r2,pw]=k.split(",").map(Number),p=rp(pr,n,atk,pw===1);
        for(const [w,q] of [[1,p],[0,1-p]]){const a=r1+w,b=r2+1-w,v=pv*q;if(a===13){win+=v;continue}if(b===13)continue;const kk=a+","+b+","+w;nx.set(kk,(nx.get(kk)||0)+v)}}
      cur=nx;
    }
    const pa=pr.atk,pd=pr.def,ot=pa*pd/(pa*pd+(1-pa)*(1-pd));
    for(const [,pv] of cur)win+=pv*ot;
    tot+=win/2;
  }
  return tot;
}
function seriesWin(ps,need){let st={"0,0":1},w=0;for(const p of ps){const nx={};for(const k in st){const [a,b]=k.split(",").map(Number),v=st[k];if(a+1===need)w+=v*p;else nx[(a+1)+","+b]=(nx[(a+1)+","+b]||0)+v*p;if(b+1<need)nx[a+","+(b+1)]=(nx[a+","+(b+1)]||0)+v*(1-p)}st=nx}return w}
function pickMaps(pr,bo){
  const sorted=[...SET.pool].sort((a,b)=>pr[b].p-pr[a].p);let bans,picks;
  if(bo===1){const rest=[...sorted];bans=[];let turn=2;while(rest.length>1){const m=turn===2?rest.shift():rest.pop();bans.push([turn,m]);turn=3-turn}picks=rest}
  else{bans=[[2,sorted[0]],[1,sorted[sorted.length-1]]];picks=sorted.slice(1,-1).slice(0,bo)}
  return{sorted,bans,picks};
}
// 勝ち筋の局面。side: a=攻撃 / d=防衛 / both=共通。g は画面で同じ行にまとめる局面
const LEVERS=[
  {k:"open_a",g:"open",side:"a",n:"初動",d:"ラウンド最初の撃ち合い",val:u=>u.f_a,ap:(q,u,x)=>{q.atk+=x*(u.a_a-u.b_a)}},
  {k:"open_d",g:"open",side:"d",n:"初動",d:"ラウンド最初の撃ち合い",val:u=>u.f_d,ap:(q,u,x)=>{q.def+=x*(u.a_d-u.b_d)}},
  {k:"adv_a",g:"adv",side:"a",n:"有利展開の取り切り",d:"ファーストキル後に勝ち切る",val:u=>u.a_a,ap:(q,u,x)=>{q.atk+=u.f_a*x}},
  {k:"adv_d",g:"adv",side:"d",n:"有利展開の取り切り",d:"ファーストキル後に勝ち切る",val:u=>u.a_d,ap:(q,u,x)=>{q.def+=u.f_d*x}},
  {k:"back_a",g:"back",side:"a",n:"不利からの逆転",d:"先に1人落ちたラウンドを取り返す",val:u=>u.b_a,ap:(q,u,x)=>{q.atk+=(1-u.f_a)*x}},
  {k:"back_d",g:"back",side:"d",n:"不利からの逆転",d:"先に1人落ちたラウンドを取り返す",val:u=>u.b_d,ap:(q,u,x)=>{q.def+=(1-u.f_d)*x}},
  {k:"pp",g:"spike",side:"a",n:"ポストプラント",d:"設置後に守り切る",val:u=>u.pp,ap:(q,u,x)=>{q.atk+=u.pl*x}},
  {k:"rt",g:"spike",side:"d",n:"リテイク",d:"設置された後に取り返す",val:u=>u.rt,ap:(q,u,x)=>{q.def+=u.opl*x}},
  {k:"ff_a",g:"ff",side:"a",n:"フルバイの撃ち合い",d:"お互いフルバイのラウンド",val:u=>u.ff,ap:(q,u,x)=>{q.atk+=u.ffs*x}},
  {k:"ff_d",g:"ff",side:"d",n:"フルバイの撃ち合い",d:"お互いフルバイのラウンド",val:u=>u.ff,ap:(q,u,x)=>{q.def+=u.ffs*x}},
  {k:"pis_a",g:"pis",side:"a",n:"ピストル",d:"攻撃側のピストル",val:u=>u.pisA,ap:(q,u,x)=>{q.pisA+=x}},
  {k:"pis_d",g:"pis",side:"d",n:"ピストル",d:"防衛側のピストル",val:u=>u.pisD,ap:(q,u,x)=>{q.pisD+=x}},
  {k:"conv",g:"conv",side:"both",n:"ピストル後の連取",d:"ピストル勝利後の2・14ラウンド目",val:u=>u.conv,ap:(q,u,x)=>{q.conv+=x}},
];
const LEVER_GROUPS=[["open","初動","ラウンド最初の撃ち合い（ファーストキル）"],["adv","有利展開の取り切り","ファーストキルを取ったラウンドを勝ち切る"],["back","不利からの逆転","先に1人落ちたラウンドを取り返す"],["spike","スパイク","攻撃＝ポストプラント／防衛＝リテイク"],["ff","フルバイの撃ち合い","お互いフルバイのラウンドの勝率"],["pis","ピストル","1・13ラウンド目"],["conv","ピストル後の連取","2・14ラウンド目（攻守共通）"]];
const SIDE_LABEL={a:"攻撃",d:"防衛",both:"共通"};
const lname=L=>L.side==="both"?L.n:`${L.n}（${SIDE_LABEL[L.side]}）`;
// 攻撃／防衛のラウンド勝率そのものを動かす（どちらのサイドを伸ばすべきかの比較用）
const SIDE_LEVERS={a:{k:"side_a",side:"a",n:"攻撃ラウンド全体",ap:(q,u,x)=>{q.atk+=x}},d:{k:"side_d",side:"d",n:"防衛ラウンド全体",ap:(q,u,x)=>{q.def+=x}}};
function applyLever(pr,L,x){const q={...pr};L.ap(q,pr.mu,x);for(const k of["atk","def","pis","pisA","pisD","conv","brk"])q[k]=clamp(q[k],0.02,0.98);return q}
function edgeEval(M,scope,bo,L,x){
  if(scope!=="series"){const q=L?applyLever(M.probs[scope],L,x):M.probs[scope];return mapWin(q)}
  const ps=(M.picks||pickMaps(M.probs,bo).picks).map(m=>mapWin(L?applyLever(M.probs[m],L,x):M.probs[m]));
  return seriesWin(ps,(bo+1)/2);
}
function bisect(f,lo,hi){for(let i=0;i<30;i++){const mid=(lo+hi)/2;f(mid)<0.5?lo=mid:hi=mid}return(lo+hi)/2}

/* ===== ここから新サイト用の追加ロジック ===== */
// 先攻サイドを固定したマップ勝率と最終スコア分布（動的計画法・延長は2点差まで厳密）
function mapDP(pr,startAtk){
  let cur=new Map([["0,0,0",1]]);const fin={};let win=0;
  for(let n=1;n<=24;n++){
    const atk=n<=12?startAtk:!startAtk,nx=new Map();
    for(const [k,pv] of cur){const [r1,r2,pw]=k.split(",").map(Number),p=rp(pr,n,atk,pw===1);
      for(const [w,q] of [[1,p],[0,1-p]]){const a=r1+w,b=r2+1-w,v=pv*q;
        if(a===13){win+=v;fin[a+"-"+b]=(fin[a+"-"+b]||0)+v;continue}
        if(b===13){fin[a+"-"+b]=(fin[a+"-"+b]||0)+v;continue}
        const kk=a+","+b+","+w;nx.set(kk,(nx.get(kk)||0)+v)}}
    cur=nx;
  }
  let tie=0;for(const [,pv] of cur)tie+=pv;
  // 延長：2ラウンドごとに攻守1回ずつ。両取りで勝ち、両落としで負け、分けで継続
  const pa=pr.atk,pd=pr.def,ww=pa*pd,ll=(1-pa)*(1-pd),cont=1-ww-ll;
  let m=tie;for(let k=0;k<8&&m>1e-6;k++){fin[(14+k)+"-"+(12+k)]=(fin[(14+k)+"-"+(12+k)]||0)+m*ww;fin[(12+k)+"-"+(14+k)]=(fin[(12+k)+"-"+(14+k)]||0)+m*ll;win+=m*ww;m*=cont}
  win+=m*(ww/(ww+ll||1));
  return{win,fin};
}
function mapInfo(pr){const a=mapDP(pr,true),d=mapDP(pr,false),fin={};for(const k of new Set([...Object.keys(a.fin),...Object.keys(d.fin)]))fin[k]=((a.fin[k]||0)+(d.fin[k]||0))/2;return{atk:a.win,def:d.win,avg:(a.win+d.win)/2,fin}}
// 公式フォーマットのBAN/PICK手順（A=チーム1が先行）
const VETO_SEQ={1:["ban","ban","ban","ban","ban","ban"],3:["ban","ban","pick","pick","ban","ban"],5:["ban","ban","pick","pick","pick","pick"]};
// 手順を進めたときのシリーズ勝率。picker の相手が先攻サイドを選ぶ。デサイダーは攻守平均
function vetoValue(steps,MI,bo){
  const need=(bo+1)/2,ps=[],plays=[];
  for(const s of steps)if(s.act==="pick"){const mi=MI[s.map];const w=s.who===0?Math.min(mi.atk,mi.def):Math.max(mi.atk,mi.def);ps.push(w);plays.push({map:s.map,by:s.who,side:s.who===0?(mi.atk<mi.def?"atk":"def"):(mi.atk>mi.def?"atk":"def"),p:w})}
  const dec=steps.find(s=>s.act==="decider");if(dec){ps.push(MI[dec.map].avg);plays.push({map:dec.map,by:-1,p:MI[dec.map].avg})}
  return{v:seriesWin(ps,need),plays};
}
// ゲーム理論（ミニマックス）で両チーム最善のBAN/PICKを求める。fixed は利用者が指定した手
function solveVeto(pool,MI,bo,fixed=[],first=0){
  const seq=VETO_SEQ[bo],memo=new Map();
  function rec(i,rem,steps){
    if(i===seq.length||rem.length===1){
      const all=[...steps];if(rem.length===1)all.push({who:-1,act:"decider",map:rem[0]});
      return{v:vetoValue(all,MI,bo).v,steps:all};
    }
    const who=(i%2===0)?first:1-first,key=i+"|"+rem.join(",");
    if(fixed[i]&&rem.includes(fixed[i])){const m=fixed[i];return rec(i+1,rem.filter(x=>x!==m),[...steps,{who,act:seq[i],map:m}])}
    let best=null;
    for(const m of rem){const r=rec(i+1,rem.filter(x=>x!==m),[...steps,{who,act:seq[i],map:m}]);
      if(!best||(who===0?r.v>best.v:r.v<best.v))best=r}
    return best;
  }
  if(pool.length!==7)return null;
  return rec(0,[...pool],[]);
}
// 過去のBAN/PICK傾向（直近Nシリーズ）
function vetoHistory(team){
  const t=D.teams[team],tid=t.tid,out={ban:{},pick:{},first:{},n:0};
  for(const mid of t.series.slice(0,SET.ns)){const m=D.matches[mid],v=m&&m[8];if(!v||!v.length)continue;
    const me=m[1]===tid?0:m[2]===tid?1:-1;if(me<0)continue;out.n++;let firstBan=true;
    for(const [who,act,map] of v){if(who!==me)continue;if(act==="ban"){out.ban[map]=(out.ban[map]||0)+1;if(firstBan){out.first[map]=(out.first[map]||0)+1;firstBan=false}}else if(act==="pick")out.pick[map]=(out.pick[map]||0)+1}}
  return out;
}
// 過去の傾向どおりに進めた場合のBAN/PICK
function historicalVeto(pool,bo,HA,HB,MI,first=0){
  const seq=VETO_SEQ[bo];let rem=[...pool];const steps=[];
  for(let i=0;i<seq.length&&rem.length>1;i++){const who=i%2===0?first:1-first,H=who===0?HA:HB,act=seq[i];
    const score=m=>(H[act][m]||0)*10+(act==="pick"?(who===0?MI[m].avg:1-MI[m].avg):(who===0?1-MI[m].avg:MI[m].avg));
    const m=[...rem].sort((x,y)=>score(y)-score(x))[0];steps.push({who,act,map:m});rem=rem.filter(x=>x!==m)}
  if(rem.length===1)steps.push({who:-1,act:"decider",map:rem[0]});
  return steps;
}
// シリーズのスコア分布
function seriesDist(ps,need){let st={"0,0":1};const out={};for(const p of ps){const nx={};for(const k in st){const [a,b]=k.split(",").map(Number),v=st[k];
  for(const [w,q] of [[1,p],[0,1-p]]){const x=a+w,y=b+1-w,kk=x+"-"+y;if(x===need||y===need)out[kk]=(out[kk]||0)+v*q;else nx[x+","+y]=(nx[x+","+y]||0)+v*q}}st=nx}return out}
function teamPlayers(team){
  const t=D.teams[team],tid=t.tid,cnt={};
  for(const mid of t.series.slice(0,30))for(const i of D.mapsOf[mid]||[]){const m=D.maps[i],side=m[3]===tid?0:1;for(const r of PMAP[i]||[])if(r[2]===side)cnt[r[1]]=(cnt[r[1]]||0)+1}
  return Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]);
}
function defaultLineup(team){
  const T=D.teams[team],ro=T.roster.filter(p=>D.byPlayer[p]),subs=(T.subs||[]).filter(p=>D.byPlayer[p]);
  const rest=teamPlayers(team).filter(p=>!ro.includes(p)&&!subs.includes(p)),extra=T.roster.filter(p=>!D.byPlayer[p]);
  return [...new Set([...ro,...subs,...rest,...extra])].slice(0,5);
}
let ALLP=[];

/* ===== 試合展開（スコアごとの勝率） ===== */
// スコア a-b（チームA視点）・直前のラウンドを取ったか pw から、マップを取る確率。startAtk = Aが攻撃スタートか
function winFromFn(pr,startAtk){
  const memo=new Map(),pa=pr.atk,pd=pr.def,ot=pa*pd/(pa*pd+(1-pa)*(1-pd));
  const f=(a,b,pw)=>{
    if(a>=13&&a-b>=2)return 1;if(b>=13&&b-a>=2)return 0;if(a>=12&&b>=12)return ot;
    const key=a*100+b*2+(pw?1:0);if(memo.has(key))return memo.get(key);
    const n=a+b,atk=n<12?startAtk:!startAtk,p=rp(pr,n+1,atk,pw);
    const v=p*f(a+1,b,true)+(1-p)*f(a,b+1,false);memo.set(key,v);return v;
  };
  return f;
}
// 各スコアに到達する確率（前向き）。直前ラウンドの勝敗は合算
function reachFn(pr,startAtk){
  const R={"0,0,0":1},out={};
  for(let n=0;n<24;n++){for(const k of Object.keys(R)){const [a,b,pw]=k.split(",").map(Number);if(a+b!==n)continue;const v=R[k];out[a+","+b]=(out[a+","+b]||0)+v;
    if(a===13||b===13)continue;const atk=n<12?startAtk:!startAtk,p=rp(pr,n+1,atk,pw===1);
    const k1=(a+1)+","+b+",1",k0=a+","+(b+1)+",0";R[k1]=(R[k1]||0)+v*p;R[k0]=(R[k0]||0)+v*(1-p)}}
  return out;
}
// 前半12ラウンドの取得数の分布（チームA）
function halfDist(pr,startAtk){let st={"0,0":1};for(let n=1;n<=12;n++){const nx={};for(const k in st){const [a,pw]=k.split(",").map(Number),p=rp(pr,n,startAtk,pw===1),v=st[k];nx[(a+1)+",1"]=(nx[(a+1)+",1"]||0)+v*p;nx[a+",0"]=(nx[a+",0"]||0)+v*(1-p)}st=nx}
  const d=Array(13).fill(0);for(const k in st)d[+k.split(",")[0]]+=st[k];return d}
// シリーズ途中（a-b）からの勝率
function seriesFrom(ps,a,b,need){let st={[a+","+b]:1},w=0;for(const p of ps.slice(a+b)){const nx={};for(const k in st){const [x,y]=k.split(",").map(Number),v=st[k];if(x+1===need)w+=v*p;else nx[(x+1)+","+y]=(nx[(x+1)+","+y]||0)+v*p;if(y+1<need)nx[x+","+(y+1)]=(nx[x+","+(y+1)]||0)+v*(1-p)}st=nx}return w}
