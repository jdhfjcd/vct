/* VCT Analyst — 画面まわり（計算は model.js） */
{
const TABS=["overview","maps","edge","flow","situ","players","history","settings"];
const ST={a:"Paper Rex",b:"Fnatic",la:[],lb:[],bo:3,tab:"overview",who:0,scope:"plan",lev:{},vfix:[],vfirst:0,situ:"all"};
let CTX=null,TIDN={},ELOH={};
const sgn=(x,d=1)=>(x>=0?"+":"")+x.toFixed(d);
const p0=x=>x==null||isNaN(x)?"—":Math.round(x*100)+"%";
const p1=x=>x==null||isNaN(x)?"—":(x*100).toFixed(1)+"%";
const nm=t=>esc(t);
const toast=t=>{const e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),1800)};

/* ---------- 状態とURL ---------- */
function readHash(){
  const h=decodeURIComponent(location.hash.slice(1)),[tab,q]=h.split("?");
  if(TABS.includes(tab))ST.tab=tab;
  if(q){const u=new URLSearchParams(q);
    if(D.teams[u.get("a")])ST.a=u.get("a");if(D.teams[u.get("b")])ST.b=u.get("b");
    if(["1","3","5"].includes(u.get("bo")))ST.bo=+u.get("bo");
    const la=(u.get("la")||"").split(",").filter(Boolean),lb=(u.get("lb")||"").split(",").filter(Boolean);
    if(la.length===5&&D.teams[u.get("a")])ST.la=la;if(lb.length===5&&D.teams[u.get("b")])ST.lb=lb;}
}
function writeHash(){
  const u=new URLSearchParams({a:ST.a,b:ST.b,bo:ST.bo,la:ST.la.join(","),lb:ST.lb.join(",")});
  history.replaceState(null,"","#"+ST.tab+"?"+u.toString());
  save("vct3.state",{a:ST.a,b:ST.b,bo:ST.bo,la:ST.la,lb:ST.lb});
}

/* ---------- 選手まわりの補助 ---------- */
function lastTeam(pid){const r=(D.byPlayer[pid]||[])[0];if(!r)return null;const m=D.maps[r[0]];return{team:TIDN[m[3+r[2]]]||"",date:m[1]}}
function pFull(pid){
  const rows=(D.byPlayer[pid]||[]).slice(0,SET.pmax),s=playerStat(pid);
  let w=0,acs=0,kast=0,adr=0;const ag={},mp={};
  for(const x of rows){const rd=x[14]||1;w+=rd;acs+=x[5]*rd;kast+=x[8]*rd;adr+=x[9]*rd;(ag[x[3]]??=[0,0]);ag[x[3]][0]++;ag[x[3]][1]+=x[4];const mn=D.maps[x[0]][2];(mp[mn]??=[0,0,0]);mp[mn][0]++;mp[mn][1]+=x[4];}
  const trend=(D.byPlayer[pid]||[]).slice(0,20).map(x=>x[4]).reverse();
  const X=s.x||[0,0,0,0,0,0,0];
  return{...s,acs:w?acs/w:null,kast:w?kast/w:null,adr:w?adr/w:null,agents:Object.entries(ag).sort((a,b)=>b[1][0]-a[1][0]),maps:mp,trend,
    wpa:s.rounds?X[6]/s.rounds*100:0,fkW:X[0]?X[1]/X[0]:null,fdW:X[2]?X[3]/X[2]:null,trd:X[4]?X[5]/X[4]:null,fkN:(s.xr||X)[0],fdN:(s.xr||X)[2]};
}
function chipHtml(pid,side,i){const s=playerStat(pid),miss=!s.n;
  return `<button class="chip${miss?" warn":""}" type="button" data-side="${side}" data-i="${i}" title="${miss?"取得範囲に出場記録なし":"クリックで選手を変更"}"><span class="rl" title="${RN[s.role]}">${s.role==="?"?"–":s.role}</span>${esc(pname(pid))}<span class="rt">${s.r!=null?s.r.toFixed(2):"—"}</span></button>`}

/* ---------- 対戦カード ---------- */
function teamOptions(){return Object.entries(REGION).map(([r,ts])=>`<optgroup label="${r}">${ts.filter(t=>D.teams[t]).map(t=>`<option value="${esc(t)}">${esc(t)}${D.teams[t].inactive?"（活動停止）":""}</option>`).join("")}</optgroup>`).join("")}
function drawMatchup(){
  $("teamA").value=ST.a;$("teamB").value=ST.b;
  $("eloA").textContent="Elo "+Math.round(ELO[ST.a]);$("eloB").textContent="Elo "+Math.round(ELO[ST.b]);
  $("lineA").innerHTML=ST.la.map((p,i)=>chipHtml(p,"a",i)).join("");
  $("lineB").innerHTML=ST.lb.map((p,i)=>chipHtml(p,"b",i)).join("");
  document.querySelectorAll("#boSeg button").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.bo===ST.bo));
  $("nSeries").value=SET.ns;$("kMatch").value=SET.k;$("hlSel").value=SET.hl;
  $("muShort").textContent=`${ST.a} vs ${ST.b}・BO${ST.bo}`;
}
function openPicker(side,i){
  const team=side==="a"?ST.a:ST.b,line=side==="a"?ST.la:ST.lb,cur=line[i],T=D.teams[team];
  const ro=T.roster,subs=T.subs||[],recent=teamPlayers(team).filter(p=>!ro.includes(p)&&!subs.includes(p));
  $("pkTitle").textContent=`${team}：${i+1}人目を選ぶ`;$("pkSearch").value="";
  const item=p=>{const s=playerStat(p),lt=lastTeam(p),used=line.includes(p)&&p!==cur;
    return `<button class="pk-i${p===cur?" cur":""}" data-p="${esc(p)}" type="button"${used?" disabled style='opacity:.4'":""}><span class="rl" title="${RN[s.role]}">${s.role==="?"?"–":s.role}</span><span>${esc(pname(p))}<small>${lt?esc(lt.team)+"・"+esc(lt.date):"出場記録なし"}・${s.n}マップ</small></span><span class="r">${s.r!=null?s.r.toFixed(2):"—"}</span></button>`};
  const draw=q=>{q=q.trim().toLowerCase();
    if(q){$("pkList").innerHTML=ALLP.filter(p=>pname(p).toLowerCase().includes(q)).slice(0,60).map(item).join("")||`<p class="small" style="padding:8px">見つかりません</p>`;return}
    const g=(l,ids)=>ids.length?`<div class="pk-g">${l}</div>`+ids.map(item).join(""):"";
    $("pkList").innerHTML=g("現ロスター",ro)+g("控え",subs)+g("最近このチームで出場",recent.slice(0,15))+`<p class="small" style="padding:8px">他チームの選手は名前で検索できます。</p>`;};
  draw("");
  $("pkSearch").oninput=e=>draw(e.target.value);
  $("pkList").onclick=e=>{const b=e.target.closest(".pk-i");if(!b||b.disabled)return;line[i]=b.dataset.p;$("picker").close();update()};
  $("picker").showModal();setTimeout(()=>$("pkSearch").focus(),30);
}

/* ---------- 計算 ---------- */
function compute(){
  LINEUP[1]=ST.la;LINEUP[2]=ST.lb;PSTAT={};
  const M=model(ST.a,ST.b,SET.pool,ST.la,ST.lb),MI={};
  for(const m of SET.pool)MI[m]=mapInfo(M.probs[m]);
  const HA=vetoHistory(ST.a),HB=vetoHistory(ST.b);
  let opt=null,optFree=null;
  if(SET.pool.length===7){opt=solveVeto(SET.pool,MI,ST.bo,ST.vfix,ST.vfirst);optFree=ST.vfix.some(Boolean)?solveVeto(SET.pool,MI,ST.bo,[],ST.vfirst):opt}
  const plan=opt?vetoValue(opt.steps,MI,ST.bo):null;
  const hist=SET.pool.length===7?historicalVeto(SET.pool,ST.bo,HA,HB,MI,ST.vfirst):null;
  const histV=hist?vetoValue(hist,MI,ST.bo):null;
  CTX={M,MI,HA,HB,opt,optFree,plan,hist,histV};
}
function planProbs(Mx,isA,lever,x){
  // 計画どおりのマップ・攻守で、視点チーム（Aなら isA=true）のマップ勝率を並べる
  return CTX.plan.plays.map(pl=>{const pr=lever?applyLever(Mx.probs[pl.map],lever,x):Mx.probs[pl.map];
    if(pl.by===-1)return(mapDP(pr,true).win+mapDP(pr,false).win)/2;
    const aAtk=pl.side==="atk";return mapDP(pr,isA?aAtk:!aAtk).win});
}
function evalPlan(Mx,isA,lever,x){return seriesWin(planProbs(Mx,isA,lever,x),(ST.bo+1)/2)}
function evalMap(Mx,map,lever,x){const pr=lever?applyLever(Mx.probs[map],lever,x):Mx.probs[map];return(mapDP(pr,true).win+mapDP(pr,false).win)/2}
function leverRank(Mx,isA,scope){
  const f=(L,x)=>scope==="plan"?evalPlan(Mx,isA,L,x):evalMap(Mx,scope,L,x),base=f(null,0);
  const maps=scope==="plan"?CTX.plan.plays.map(p=>p.map):[scope],mu={};
  for(const k of Object.keys(Mx.probs[maps[0]].mu))mu[k]=maps.reduce((s,m)=>s+Mx.probs[m].mu[k],0)/maps.length;
  return{base,rows:LEVERS.map(L=>{const g=x=>f(L,x),d5=g(0.05)-base,v=L.val(mu);let be=null,kind=base<0.5?"up":"down";
    if(kind==="up"){if(g(0.4)>=0.5)be=bisect(g,0,0.4)}else if(g(-0.4)<0.5)be=bisect(g,-0.4,0);
    return{L,d5,v,be,kind}}).sort((a,b)=>b.d5-a.d5)};
}
let MB_CACHE=null;
function modelB(){return MB_CACHE??=model(ST.b,ST.a,SET.pool,ST.lb,ST.la)}

/* ---------- 更新 ---------- */
function update(opts={}){
  MB_CACHE=null;compute();drawMatchup();writeHash();render();
}
function render(){
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("on",v.id==="v-"+ST.tab));
  document.querySelectorAll("#tabs a").forEach(a=>a.dataset.v===ST.tab?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  ({overview:vOverview,maps:vMaps,edge:vEdge,flow:vFlow,situ:vSitu,players:vPlayers,history:vHistory,settings:vSettings})[ST.tab]();
}

/* ---------- 共通の部品 ---------- */
const dual=(p,l,r)=>`<div class="dual" aria-hidden="true"><i style="width:${(p*100).toFixed(1)}%"></i></div><div class="duall"><span>${l}</span><span>${r}</span></div>`;
const hbar=(l,v,max,col,txt)=>`<div class="hbar"><span class="l">${l}</span><span class="t"><i style="width:${(v/max*100).toFixed(1)}%;background:${col}"></i></span><span class="v">${txt}</span></div>`;
function warnings(){
  const M=CTX.M,w=[];
  for(const [L,t] of [[M.L1,ST.a],[M.L2,ST.b]])if(L.missing.length)w.push(`${nm(t)} の ${L.missing.map(p=>esc(p.name)).join("・")} は出場記録が取得範囲にないため、選手系の数字は残りの選手で計算しています。`);
  for(const [T,t] of [[M.T1,ST.a],[M.T2,ST.b]])if(T.nF<8)w.push(`${nm(t)} は選んだ5人（${SET.k}人以上一致）での試合が${T.nF}マップしかないため、チーム全体の成績に寄せています。`);
  for(const t of[ST.a,ST.b]){const T=D.teams[t];if(T.inactive)w.push(`${nm(t)} は vlr.gg 上で活動停止中のチームです。`)}
  if(ST.la.some(p=>ST.lb.includes(p)))w.push("同じ選手が両チームに入っています。");
  if(SET.pool.length!==7)w.push("マッププールが7マップでないため、BAN/PICKの最適化は使えません（設定で7マップにしてください）。");
  return w.length?`<div class="warnbox"><ul style="margin:0;padding-left:1.1em">${w.map(x=>`<li>${x}</li>`).join("")}</ul></div>`:"";
}
function factorList(M){
  const avg=k=>CTX.plan?CTX.plan.plays.reduce((s,p)=>s+M.probs[p.map][k],0)/CTX.plan.plays.length:0.5;
  return [
    ["Elo","チーム全体の勝敗",M.elo,Math.round(M.e1),Math.round(M.e2)],
    ["マップ勝率","予想マップでの勝率",avg("mapc")],
    ["攻守ラウンド","攻撃・防衛別のラウンド率",avg("rnd")],
    ["選手力","5人の平均Rating",M.ply,M.L1.r.toFixed(2),M.L2.r.toFixed(2)],
    ["初動","ファーストキル率",M.open,p0(M.L1.open),p0(M.L2.open)],
    ["クラッチ","人数不利の取り切り",M.clutch,(M.L1.cl*100).toFixed(1),(M.L2.cl*100).toFixed(1)],
    ["対面","同ロール同士の撃ち合い",M.duel]];
}
function factorsHtml(M){return `<div class="fac">${factorList(M).map(([n,s,p,a,b])=>`<div class="f"><div class="fn">${n}<small>${s}</small></div><div>${dual(p,`${p1(p)}${a!=null?` <span class="small">(${a})</span>`:""}`,`${b!=null?`<span class="small">(${b})</span> `:""}${p1(1-p)}`)}</div></div>`).join("")}</div>`}
function lvTxt(v){return p0(v)}
function lvShift(v,x){return p0(clamp(v+x,0,1))}
const sideTag=L=>L.side==="both"?`<span class="tag">共通</span>`:`<span class="tag ${L.side==="a"?"atk":"def"}">${SIDE_LABEL[L.side]}</span>`;
const lnameH=L=>`${L.n} ${sideTag(L)}`;
function wcItems(R,team){return R.rows.slice(0,3).map(r=>{
  const t=r.kind==="up"?(r.be!=null?`いま ${lvTxt(r.v)} → <b>${lvShift(r.v,r.be)}</b> まで上げれば五分`:`いま ${lvTxt(r.v)}。ここだけでは五分に届かない`)
    :(r.be!=null?`いま ${lvTxt(r.v)}。<b>${lvShift(r.v,r.be)}</b> まで落ちると負け越し`:`いま ${lvTxt(r.v)}。崩れても優位は保てる`);
  return `<li><span class="n">${R.rows.indexOf(r)+1}</span><span><b>${lnameH(r.L)}</b> <span class="small">+5ptで ${sgn(r.d5*100)}pt</span><br><span class="small">${t}</span></span></li>`}).join("")}

/* ---------- Claude の見立て（統計から自動で書く所見） ---------- */
function claudeRead(){
  const {M,plan,MI}=CTX,A=ST.a,B=ST.b,p=plan?plan.v:0.5,fav=p>=0.5?A:B,dog=p>=0.5?B:A,pf=Math.max(p,1-p);
  const lvl=pf<0.55?"ほぼ互角":pf<0.62?"やや有利":pf<0.72?"有利":"大きく有利";
  const fs=factorList(M).map(([n,,v])=>({n,v})).sort((a,b)=>Math.abs(b.v-0.5)-Math.abs(a.v-0.5));
  const why=fs.slice(0,2).map(f=>`<b>${f.n}</b>（${nm(f.v>=0.5?A:B)} 側に ${p0(Math.max(f.v,1-f.v))}）`).join("と");
  const ps=[`<b>${nm(fav)} が ${p1(pf)} で${lvl}</b>と見ます。差を生んでいる一番の要素は ${why} です。`];
  if(plan){
    const dec=plan.plays.find(x=>x.by===-1),best=[...SET.pool].sort((x,y)=>MI[y].avg-MI[x].avg);
    const pick=plan.plays.filter(x=>x.by>=0).map(x=>`${nm(x.by===0?A:B)} の ${esc(x.map)}`).join("、");
    ps.push(`BAN/PICKは両チームが最善を尽くすと ${pick}${dec?`、デサイダー ${esc(dec.map)}`:""} の流れが本線。${nm(A)} が最も取りたいのは <b>${esc(best[0])}</b>（勝率 ${p0(MI[best[0]].avg)}）、${nm(B)} は <b>${esc(best[best.length-1])}</b>（${nm(A)} の勝率 ${p0(MI[best[best.length-1]].avg)}）。${dec?`勝負の分かれ目はデサイダーの ${esc(dec.map)}（${p0(dec.p)}）になりやすい。`:""}`);
    const RA=leverRank(M,true,"plan"),RB=leverRank(modelB(),false,"plan");
    const Rd=p>=0.5?RB:RA,Rf=p>=0.5?RA:RB,d=Rd.rows[0],f=Rf.rows.find(r=>r.be!=null)||Rf.rows[0];
    ps.push(`<b>${nm(dog)} が勝つなら</b>、一番効くのは「${lname(d.L)}」（${d.L.d}）。${d.be!=null?`いまの ${lvTxt(d.v)} を ${lvShift(d.v,d.be)} まで引き上げられれば五分に持ち込めます。`:`ここを上げるのが最短ルートですが、これ単独では五分に届きません。`} 一方 <b>${nm(fav)}</b> は「${lname(f.L)}」が生命線で、${f.be!=null?`${lvShift(f.v,f.be)} を割り込むと逆転される計算です。`:`多少崩れても優位は揺らぎません。`}`);
  }
  const ka=keyMen(M,A,B,ST.la,ST.lb),xa=ka.find(k=>k.team===A),xb=ka.find(k=>k.team===B);
  const pr=[...M.pairs].sort((x,y)=>Math.abs(y.share-0.5)-Math.abs(x.share-0.5))[0];
  if(xa&&xb)ps.push(`キーマンは ${nm(A)} の <b>${esc(xa.name)}</b>（勝率貢献 ${sgn(xa.wpa)}pt/R）と ${nm(B)} の <b>${esc(xb.name)}</b>（${sgn(xb.wpa)}pt/R）。${pr?`対面では ${esc(pr.p.name)} vs ${esc(pr.q.name)}（${RN[pr.p.role]}）が最も差のつく組み合わせで、${esc(pr.share>=0.5?pr.p.name:pr.q.name)} 側に ${p0(Math.max(pr.share,1-pr.share))}。`:""}`);
  const thin=[[M.T1,A],[M.T2,B]].filter(([T])=>T.nF<8).map(([,t])=>nm(t));
  if(thin.length)ps.push(`<span class="small">注意：${thin.join("・")} は今の5人での試合がまだ少なく、チーム全体の成績で補っています。ロスター変更直後は実力が数字に出るまで時間がかかります。</span>`);
  return ps.map(x=>`<p>${x}</p>`).join("");
}

/* ---------- 概要 ---------- */
function vOverview(){
  const {M,plan,MI}=CTX,A=ST.a,B=ST.b;
  const p=plan?plan.v:0.5,need=(ST.bo+1)/2;
  const dist=plan?seriesDist(plan.plays.map(x=>x.p),need):{};
  const top=Object.entries(dist).sort((a,b)=>b[1]-a[1])[0];
  const scn=plan?plan.plays.map((x,i)=>{const pr=M.probs[x.map];const fin=x.by===-1?MI[x.map].fin:mapDP(pr,x.side==="atk").fin;
    const sc=Object.entries(fin).sort((a,b)=>b[1]-a[1])[0];
    const lab=x.by===-1?`<span class="tag">デサイダー</span>`:`<span class="tag ${x.by===0?"a":"b"}">${nm(x.by===0?A:B)} PICK</span>`;
    const side=x.by===-1?"":`<small>${nm(A)} ${x.side==="atk"?"攻撃":"防衛"}スタート</small>`;
    return `<div class="scn"><span class="mp">${esc(x.map)}</span><span>${lab}${side}</span><span class="sc" style="color:${x.p>=0.5?"#ff4655":"#3ec7d6"}">${p0(x.p)}<small>${sc?esc(sc[0]):""}</small></span></div>`}).join(""):"";
  const RA=plan?leverRank(M,true,"plan"):null,RB=plan?leverRank(modelB(),false,"plan"):null;
  const pairs=[...M.pairs].sort((x,y)=>Math.abs(y.share-0.5)-Math.abs(x.share-0.5)).slice(0,3);
  $("v-overview").innerHTML=warnings()+`
  <div class="verdict">
    <div class="vd-l">
      <div class="vd-teams"><div><div class="vd-t">${nm(A)}</div><div class="vd-p a">${p1(p)}</div></div><div class="vd-vs">VS</div><div><div class="vd-t b">${nm(B)}</div><div class="vd-p b">${p1(1-p)}</div></div></div>
      <div class="vd-bar"><i style="width:${(p*100).toFixed(1)}%"></i></div>
      <div class="vd-meta"><span>形式 <b>BO${ST.bo}</b></span><span>最も多いスコア <b>${top?esc(top[0]):"—"}</b>（${top?p0(top[1]):""}）</span><span>Elo <b>${Math.round(M.e1)}</b> / <b>${Math.round(M.e2)}</b></span></div>
    </div>
    <div class="vd-r"><h3>本線のシナリオ（両チーム最善のBAN/PICK）・${nm(A)} の勝率と最頻スコア</h3>${scn||`<p class="small">マッププールを7マップにすると表示されます。</p>`}</div>
  </div>
  <div class="grid g2 sec">
    <div class="card read"><div class="card-h"><h2>Claude の見立て</h2><span class="small">データから自動で書いた所見</span></div>${claudeRead()}</div>
    <div class="card"><div class="card-h"><h2>どこで差がつくか</h2><span class="small">${nm(A)}（赤）の有利度</span></div>${factorsHtml(M)}</div>
  </div>
  ${RA?`<div class="grid g2 sec">
    <div class="card"><div class="card-h"><h2 class="ca">${nm(A)} の勝ち筋</h2><span class="small">いま ${p1(RA.base)}</span></div><ol class="wc a">${wcItems(RA,A)}</ol></div>
    <div class="card"><div class="card-h"><h2 class="cb">${nm(B)} の勝ち筋</h2><span class="small">いま ${p1(RB.base)}</span></div><ol class="wc b">${wcItems(RB,B)}</ol></div>
  </div>`:""}
  <div class="card sec"><div class="card-h"><h2>注目の対面</h2><a href="#players" data-go="players" class="small">選手の詳細へ →</a></div>${duelRows(pairs)}</div>`;
}
function duelRows(pairs){return pairs.map(x=>{const st=p=>p.n?`Rating ${p.r.toFixed(2)}・FK ${p0(p.fkpr/(p.fkpr+p.fdpr||1))}・${p.n}マップ`:"出場記録なし";
  return `<div class="duel"><div class="p1"><div class="st">${RN[x.p.role]} ${esc(x.p.ag.join("/"))}</div><div class="nm">${esc(x.p.name)}</div><div class="st">${st(x.p)}</div></div>
  <div class="c">${x.ka+x.kb?`<b>${x.ka} - ${x.kb}</b>対面キル`:`<b>—</b>対戦なし`}<br>初動 ${x.fa}-${x.fb}<br>有利度 ${p0(x.share)}</div>
  <div class="p2"><div class="st">${RN[x.q.role]} ${esc(x.q.ag.join("/"))}</div><div class="nm">${esc(x.q.name)}</div><div class="st">${st(x.q)}</div></div></div>`}).join("")}

/* ---------- マップとBAN ---------- */
function vMaps(){
  const {M,MI,HA,HB,opt,optFree,plan,hist,histV}=CTX,A=ST.a,B=ST.b,nmT=w=>w===0?A:B;
  let board="";
  if(opt){
    const seq=VETO_SEQ[ST.bo];let rem=[...SET.pool];
    board=`<div class="veto">${opt.steps.map((s,i)=>{
      const opts=rem;const html=`<div class="vs ${s.act}${ST.vfix[i]?" fixed":""}"><span class="who ${s.who===0?"ca":s.who===1?"cb":""}">${s.who>=0?nm(nmT(s.who)):"残り"}</span><span class="act">${s.act==="decider"?"Decider":s.act}</span>
        ${s.act==="decider"?`<b class="chakra" style="font-size:15px">${esc(s.map)}</b>`:`<select data-step="${i}" aria-label="${i+1}手目">${opts.map(m=>`<option${m===s.map?" selected":""}>${esc(m)}</option>`).join("")}</select>`}
        <span class="w">${nm(A)} ${p0(MI[s.map].avg)}</span></div>`;
      rem=rem.filter(m=>m!==s.map);return html}).join("")}</div>`;
  }
  const plays=plan?plan.plays.map(x=>{const pr=M.probs[x.map],fin=x.by===-1?MI[x.map].fin:mapDP(pr,x.side==="atk").fin;
    const tops=Object.entries(fin).sort((a,b)=>b[1]-a[1]).slice(0,4),mx=tops[0][1];
    return `<div class="card" style="padding:12px 14px"><div class="card-h" style="margin-bottom:6px"><h3 style="margin:0">${esc(x.map)} ${x.by===-1?`<span class="tag">デサイダー</span>`:`<span class="tag ${x.by===0?"a":"b"}">${nm(nmT(x.by))} PICK</span>`}</h3><b class="chakra" style="font-size:20px;color:${x.p>=0.5?"var(--a)":"var(--b)"}">${p1(x.p)}</b></div>
      <div class="small" style="margin-bottom:6px">${x.by===-1?"先攻は抽選扱い（攻守の平均）":`${nm(x.by===0?B:A)} がサイドを選択 → ${nm(A)} は${x.side==="atk"?"攻撃":"防衛"}スタート`}・攻撃スタートなら ${p0(MI[x.map].atk)} / 防衛スタートなら ${p0(MI[x.map].def)}</div>
      <div class="bars">${tops.map(([k,v])=>{const [a,b]=k.split("-").map(Number);return hbar(esc(k),v,mx,a>b?"var(--a)":"var(--b)",p0(v))}).join("")}</div></div>`}).join(""):"";
  const hv=(H,m)=>`${H.pick[m]||0}<small>P</small> ${H.ban[m]||0}<small>B</small>`;
  const rows=[...SET.pool].sort((x,y)=>MI[y].avg-MI[x].avg).map(m=>{const a=M.T1.get(m),b=M.T2.get(m),pr=M.probs[m];
    const fin=Object.entries(MI[m].fin).sort((x,y)=>y[1]-x[1])[0];
    const heat=v=>`style="background:color-mix(in srgb,${v>=0.5?"var(--a)":"var(--b)"} ${Math.round(Math.abs(v-0.5)*120)}%,transparent)"`;
    return `<tr><td><b>${esc(m)}</b></td><td class="heat" ${heat(MI[m].avg)}>${p1(MI[m].avg)}</td><td>${p0(MI[m].atk)} / ${p0(MI[m].def)}</td><td>${fin?esc(fin[0]):""}</td>
      <td class="${a.mw>b.mw+0.05?"ga":""}">${p0(a.mw)} <small>${a.gf}/${a.ga}</small></td><td>${p0(a.atk)} / ${p0(a.def)}</td>
      <td class="${b.mw>a.mw+0.05?"gb":""}">${p0(b.mw)} <small>${b.gf}/${b.ga}</small></td><td>${p0(b.atk)} / ${p0(b.def)}</td>
      <td>${hv(HA,m)}</td><td>${hv(HB,m)}</td></tr>`}).join("");
  const dv=optFree&&plan?plan.v-optFree.v:0;
  $("v-maps").innerHTML=warnings()+`
  <div class="card"><div class="card-h"><div><h2>BAN/PICK シミュレーター</h2><p class="small">初期状態は両チームが最善を尽くした場合（全通りを読んだゲーム理論の解）。どの手でも変えると、残りの手は両チームの最善で組み直されます。</p></div>
    <div style="text-align:right"><div class="small">${nm(A)} のシリーズ勝率</div><div class="big ${plan&&plan.v>=0.5?"ca":"cb"}">${plan?p1(plan.v):"—"}</div>${ST.vfix.some(Boolean)?`<div class="small ${dv>=0?"up":"dn"}">最善手から ${sgn(dv*100)}pt</div>`:""}</div></div>
    ${board||`<p class="small">マッププールを7マップにすると使えます。</p>`}
    <div class="btns sec"><button class="btn" id="vReset" type="button">最善手に戻す</button><button class="btn" id="vHist" type="button">過去の傾向どおりに並べる${histV?`（${p1(histV.v)}）`:""}</button><button class="btn" id="vFirst" type="button">先行を入れ替え（いま ${nm(ST.vfirst===0?A:B)}）</button></div>
  </div>
  <div class="grid g3 sec">${plays}</div>
  <div class="card sec"><div class="card-h"><h2>マップ一覧</h2><span class="small">${nm(A)} 視点の勝率が高い順</span></div>
    <div class="scroll"><table><thead><tr><th>マップ</th><th>${nm(A)} 勝率</th><th>攻撃先攻 / 防衛先攻</th><th>最頻スコア</th><th>${nm(A)} マップ勝率</th><th>攻撃 / 防衛ラウンド</th><th>${nm(B)} マップ勝率</th><th>攻撃 / 防衛ラウンド</th><th>${nm(A)} 過去のPICK・BAN</th><th>${nm(B)} 過去のPICK・BAN</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">マップ勝率の小さい数字は「選んだメンバーで戦った試合数 / 直近の全試合数」。過去のPICK・BANは直近${SET.ns}シリーズの回数（${nm(A)} ${HA.n}件・${nm(B)} ${HB.n}件の記録）。</p></div>`;
  document.querySelectorAll("#v-maps select[data-step]").forEach(s=>s.onchange=()=>{const i=+s.dataset.step;ST.vfix=ST.vfix.slice(0,i);ST.vfix[i]=s.value;update()});
  $("vReset").onclick=()=>{ST.vfix=[];update()};
  $("vHist").onclick=()=>{if(hist){ST.vfix=hist.filter(s=>s.act!=="decider").map(s=>s.map);update()}};
  $("vFirst").onclick=()=>{ST.vfirst=1-ST.vfirst;ST.vfix=[];update()};
}

/* ---------- 勝ち筋 ---------- */
function comboPr(pr,levs){let q={...pr};for(const L of LEVERS){const x=(levs[L.k]||0)/100;if(x){const mu=pr.mu;L.ap(q,mu,x)}}for(const k of["atk","def","pis","pisA","pisD","conv","brk"])q[k]=clamp(q[k],0.02,0.98);return q}
function evalCombo(Mx,isA,scope,levs){
  if(scope!=="plan"){const q=comboPr(Mx.probs[scope],levs);return(mapDP(q,true).win+mapDP(q,false).win)/2}
  return seriesWin(CTX.plan.plays.map(pl=>{const q=comboPr(Mx.probs[pl.map],levs);if(pl.by===-1)return(mapDP(q,true).win+mapDP(q,false).win)/2;const aAtk=pl.side==="atk";return mapDP(q,isA?aAtk:!aAtk).win}),(ST.bo+1)/2);
}
function vEdge(){
  if(!CTX.plan&&ST.scope==="plan")ST.scope=SET.pool[0];
  const isA=ST.who===0,X=isA?ST.a:ST.b,Y=isA?ST.b:ST.a,Mx=isA?CTX.M:modelB(),scope=ST.scope,rs=ST.rankSide||"all";
  const R=leverRank(Mx,isA,scope),base=R.base,now=evalCombo(Mx,isA,scope,ST.lev),d=now-base;
  const maps=scope==="plan"?CTX.plan.plays.map(p=>p.map):[scope],mu={};
  for(const k of Object.keys(Mx.probs[maps[0]].mu))mu[k]=maps.reduce((s,m)=>s+Mx.probs[m].mu[k],0)/maps.length;
  // 攻撃と防衛、どちらを伸ばすべきか
  const ev=(L,x)=>scope==="plan"?evalPlan(Mx,isA,L,x):evalMap(Mx,scope,L,x);
  const bestSide=R.rows.find(r=>r.L.side!=="both");
  const rows=R.rows.filter(r=>rs==="all"||r.L.side===rs||r.L.side==="both"),mx=Math.max(...R.rows.map(r=>r.d5),0.001);
  const byK=Object.fromEntries(R.rows.map(r=>[r.L.k,r]));
  const cell=L=>{if(!L)return `<div class="lc empty">—</div>`;const v=L.val(mu),x=ST.lev[L.k]||0,r=byK[L.k];
    return `<div class="lc ${L.side}"><div class="lc-top"><span class="lc-now" data-now="${L.k}">${x?`${p0(v)} → <b>${lvShift(v,x/100)}</b>`:`いま <b>${p0(v)}</b>`}</span><span class="lc-x ${x>0?"up":x<0?"dn":""}" data-x="${L.k}">${x>0?"+":""}${x}pt</span></div>
      <input type="range" min="-15" max="15" step="1" value="${x}" data-k="${L.k}" data-v="${v}" aria-label="${lname(L)}">
      <div class="lc-eff">+5ptで <b>${sgn(r.d5*100)}pt</b></div></div>`};
  const grid=LEVER_GROUPS.map(([g,n,desc])=>{const Ls=LEVERS.filter(L=>L.g===g),La=Ls.find(L=>L.side==="a"),Ld=Ls.find(L=>L.side==="d"),Lb=Ls.find(L=>L.side==="both");
    return `<div class="lg-name"><b>${n}</b><small>${desc}</small></div>${Lb?`<div class="lc-span">${cell(Lb)}</div>`:cell(La)+cell(Ld)}`}).join("");
  $("v-edge").innerHTML=warnings()+`
  <div class="edge-top">
    <div class="btns"><div class="seg" id="whoSeg" role="group" aria-label="分析するチーム"><button data-w="0" aria-pressed="${isA}">${nm(ST.a)}</button><button data-w="1" aria-pressed="${!isA}">${nm(ST.b)}</button></div>
      <select class="sel" id="scopeSel" aria-label="範囲"><option value="plan">シリーズ全体（本線のBAN/PICK）</option>${SET.pool.map(m=>`<option${m===scope?" selected":""}>${esc(m)}</option>`).join("")}</select></div>
    <div class="edge-score" aria-live="polite"><span class="small">${nm(X)} の${scope==="plan"?"シリーズ":esc(scope)+" の"}勝率</span><span class="big ${isA?"ca":"cb"}" id="edgeNow">${p1(now)}</span><span class="delta ${d>0.0005?"up":d<-0.0005?"dn":"mute"}" id="edgeDelta">${sgn(d*100)}pt</span><span class="small">基準 ${p1(base)}</span></div>
  </div>
  <div class="grid edge-main sec">
    <div class="card"><div class="card-h"><div><h2>勝ち筋シミュレーター</h2><p class="small">「このマッチアップでの勝率」を局面・サイドごとに動かすと、上の勝率がその場で変わります。</p></div><div class="btns"><button class="btn" id="levBest" type="button">効く上位3つを+5pt</button><button class="btn" id="levReset" type="button">リセット</button></div></div>
      <div class="lvg"><div class="lg-h"></div><div class="lg-h atk">攻撃</div><div class="lg-h def">防衛</div>${grid}</div>
      <p class="note">値は ${nm(X)} の数字と ${nm(Y)} の逆側の数字を合わせたもの。複数の局面は互いに関係するので（初動が良くなれば有利展開も増える）、組み合わせると効果が大きめに出ることがあります。</p></div>
    <div style="display:grid;gap:16px;align-content:start">
      <div class="card"><h2>サイドごとの課題</h2><p class="small" style="margin:2px 0 12px">それぞれのサイドで、いちばん勝率に効く局面</p>
        <div class="sidecmp">${["a","d"].map(sd=>{const top=R.rows.find(r=>r.L.side===sd),rw=maps.reduce((t,m)=>t+Mx.probs[m][sd==="a"?"atk":"def"],0)/maps.length,lg=sd==="a"?LGR.win_a:LGR.win_d;
          return `<div class="${top===bestSide?"win":""}"><span class="tag ${sd==="a"?"atk":"def"}">${SIDE_LABEL[sd]}</span><span class="small">ラウンド勝率 <b style="color:var(--ink)">${p0(rw)}</b>（リーグ平均 ${p0(lg)}）</span><b class="chakra" style="font-size:16px">${top.L.n}</b><span class="small">いま ${p0(top.v)}・+5ptで <b style="color:var(--ink)">${sgn(top.d5*100)}pt</b></span></div>`}).join("")}</div>
        <p class="note">${bestSide?`まず手をつけるなら <b>${SIDE_LABEL[bestSide.L.side]}側の「${bestSide.L.n}」</b>。`:""}サイド全体の底上げは攻守どちらも同じ12ラウンド分なので効果はほぼ同じです。差がつくのは、どの局面を伸ばすかです。</p></div>
      <div class="card"><div class="card-h"><h2>効く順</h2><div class="seg" id="rankSeg" role="group" aria-label="サイドで絞り込み"><button data-s="all" aria-pressed="${rs==="all"}">すべて</button><button data-s="a" aria-pressed="${rs==="a"}">攻撃</button><button data-s="d" aria-pressed="${rs==="d"}">防衛</button></div></div>
        ${rows.map((r,i)=>`<div class="lv"><div><b>${i+1}. ${lnameH(r.L)}</b><div class="small">いま ${p0(r.v)}・${r.be==null?(r.kind==="up"?"単独では五分に届かない":"崩れても優位は保てる"):r.kind==="up"?`五分になる値 <b>${lvShift(r.v,r.be)}</b>`:`負け越す値 <b>${lvShift(r.v,r.be)}</b>`}</div></div><span class="t"><i style="width:${(r.d5/mx*100).toFixed(1)}%;background:${r.L.side==="a"?"var(--atk)":r.L.side==="d"?"var(--def)":"var(--mute)"}"></i></span><b class="chakra" style="text-align:right">${sgn(r.d5*100)}</b></div>`).join("")}
        <p class="note">+5ptしたときの勝率の伸び。五分になる値／負け越す値は、その局面だけを動かしたときの分岐点です。</p></div>
    </div>
  </div>
  <div class="grid g2 sec">
    <div class="card"><div class="card-h"><h2>人数状況ごとの勝率</h2><span class="small">縦＝自分の生存人数、横＝相手</span></div><div class="sgw">${stateGrid(CTX.M.S1,scope==="plan"?null:scope,ST.a)}${stateGrid(CTX.M.S2,scope==="plan"?null:scope,ST.b)}</div>
      <p class="note">その状況になったラウンドを最終的に取った割合。▲▼はリーグ平均より5pt以上高い／低い。</p></div>
    <div class="card"><div class="card-h"><h2>局面の連鎖</h2><span class="small">${nm(X)} 視点・${scope==="plan"?"予想マップ平均":esc(scope)}</span></div>${chainHtml(mu,X)}</div>
  </div>`;
  document.querySelectorAll("#whoSeg button").forEach(b=>b.onclick=()=>{ST.who=+b.dataset.w;ST.lev={};render()});
  document.querySelectorAll("#rankSeg button").forEach(b=>b.onclick=()=>{ST.rankSide=b.dataset.s;render()});
  $("scopeSel").value=scope;$("scopeSel").onchange=e=>{ST.scope=e.target.value;ST.lev={};render()};
  document.querySelectorAll("#v-edge input[type=range]").forEach(r=>{
    r.oninput=()=>{const k=r.dataset.k,x=+r.value,v=+r.dataset.v;ST.lev[k]=x;
      const n=evalCombo(Mx,isA,scope,ST.lev),dd=n-base;$("edgeNow").textContent=p1(n);$("edgeDelta").textContent=sgn(dd*100)+"pt";$("edgeDelta").className="delta "+(dd>0.0005?"up":dd<-0.0005?"dn":"mute");
      const nowEl=document.querySelector(`[data-now="${k}"]`),xEl=document.querySelector(`[data-x="${k}"]`);
      nowEl.innerHTML=x?`${p0(v)} → <b>${lvShift(v,x/100)}</b>`:`いま <b>${p0(v)}</b>`;xEl.textContent=(x>0?"+":"")+x+"pt";xEl.className="lc-x "+(x>0?"up":x<0?"dn":"")}});
  $("levReset").onclick=()=>{ST.lev={};render()};
  $("levBest").onclick=()=>{ST.lev={};R.rows.slice(0,3).forEach(r=>ST.lev[r.L.k]=5);render()};
}
function stateGrid(S,map,team){
  const g=S.get(map);let h=`<div><div class="small" style="font-weight:700;color:var(--ink);margin-bottom:4px">${nm(team)}</div><table class="sg"><tr><th></th>${[5,4,3,2,1].map(t=>`<th>${t}</th>`).join("")}</tr>`;
  for(const u of[5,4,3,2,1]){h+=`<tr><th>${u}</th>`;for(const t of[5,4,3,2,1]){const v=g.r("st"+u+t),lg=LGR["st"+u+t]??0.5,dd=v-lg;
    h+=`<td style="background:color-mix(in srgb,${v>=0.5?"var(--a)":"var(--b)"} ${Math.round(Math.abs(v-0.5)*150)}%,transparent)" title="${u}v${t}：リーグ平均 ${p0(lg)}（${sgn(dd*100)}pt）">${Math.round(v*100)}${Math.abs(dd)>=0.05?`<small>${dd>0?"▲":"▼"}</small>`:""}</td>`}h+="</tr>"}
  return h+"</table></div>";
}
function chainHtml(u,X){
  // ラウンドの流れを分岐で見せる：初動 → 有利/不利 → 勝ち
  let col="var(--atk)";
  const row=(l,v,sub)=>`<div class="hbar" style="grid-template-columns:9.5em minmax(0,1fr) 3.6em"><span style="font-size:12.5px">${l}${sub?`<small class="mute" style="display:block;font-size:11px">${sub}</small>`:""}</span><span class="t"><i style="width:${(v*100).toFixed(1)}%;background:${col}"></i></span><span class="v">${p0(v)}</span></div>`;
  const atk=`<h3 style="color:var(--atk)">攻撃ラウンド</h3><div class="bars">${row("初動を取る",u.f_a)}${row("→ 取ったら勝つ",u.a_a,"5v4から")}${row("→ 落ちても勝つ",u.b_a,"4v5から")}${row("設置できる",u.pl)}${row("→ 設置後に勝つ",u.pp,"ポストプラント")}</div>`;col="var(--def)";
  const def=`<h3 class="sec" style="color:var(--def)">防衛ラウンド</h3><div class="bars">${row("初動を取る",u.f_d)}${row("→ 取ったら勝つ",u.a_d,"5v4から")}${row("→ 落ちても勝つ",u.b_d,"4v5から")}${row("設置される",u.opl)}${row("→ 設置後に取り返す",u.rt,"リテイク")}</div>`;col="var(--mute)";
  return atk+def+`<h3 class="sec">ピストルと経済</h3><div class="bars">${row("ピストル",u.pis)}${row("→ 勝った後の連取",u.conv)}${row("→ 負けた後の奪取",u.brk)}${row("フルバイ同士",u.ff)}</div>`;
}

/* ---------- 試合展開 ---------- */
function htFrom(pr,startAtk,a0,n0,pw0){
  // n0 ラウンド終了時点（Aが a0 本、直前の勝敗 pw0）から、前半12ラウンド終了時のA取得数の分布
  let st={[a0+","+(pw0?1:0)]:1};
  for(let n=n0+1;n<=12;n++){const nx={};for(const k in st){const [a,pw]=k.split(",").map(Number),p=rp(CTX._pr,n,startAtk,pw===1),v=st[k];nx[(a+1)+",1"]=(nx[(a+1)+",1"]||0)+v*p;nx[a+",0"]=(nx[a+",0"]||0)+v*(1-p)}st=nx}
  const d=Array(13).fill(0);for(const k in st)d[+k.split(",")[0]]+=st[k];return d;
}
function vFlow(){
  const {M,plan}=CTX,A=ST.a,B=ST.b;
  const pl=plan?plan.plays:[];
  if(!ST.fmap||!SET.pool.includes(ST.fmap))ST.fmap=pl[0]?.map||SET.pool[0];
  const play=pl.find(x=>x.map===ST.fmap);
  if(!ST.fstart)ST.fstart=play&&play.side?play.side:"atk";
  const pr=M.probs[ST.fmap],sa=ST.fstart==="atk";CTX._pr=pr;
  const f=winFromFn(pr,sa),reach=reachFn(pr,sa),base=f(0,0,false);
  // ピストル（R1 は先攻サイド、R13 は後攻サイド）
  const r1w=f(1,0,true),r1l=f(0,1,false);
  const dW=htFrom(pr,sa,1,1,true),dL=htFrom(pr,sa,0,1,false),dAll=halfDist(pr,sa);
  const r13=(d,won)=>d.reduce((s,p,k)=>s+p*(won?f(k+1,12-k,true):f(k,13-k,false)),0);
  const r13w=r13(dAll,true),r13l=r13(dAll,false),both=r13(dW,true),none=r13(dL,false);
  const atkW=sa?r1w:r13w,atkL=sa?r1l:r13l,defW=sa?r13w:r1w,defL=sa?r13l:r1l;
  // 前半の取得数と勝率
  const half=dAll.map((p,k)=>({k,p,w:f(k,12-k,false)}));
  const need=half.find(h=>h.w>=0.5);
  const firstSide=sa?"攻撃":"防衛",secondSide=sa?"防衛":"攻撃";
  // 勝負どころ
  const cells=[];for(let a=0;a<=12;a++)for(let b=0;b<=12;b++){if(a===12&&b===12)continue;const r=reach[a+","+b]||0;if(r<0.001)continue;const w1=f(a+1,b,true),w0=f(a,b+1,false);cells.push({a,b,r,w1,w0,lev:w1-w0})}
  const hot=[...cells].sort((x,y)=>y.lev*y.r-x.lev*x.r).slice(0,6);
  const sel=ST.fsel||[0,0],[sa_,sb_]=sel,nNext=sa_+sb_+1,atkNext=nNext<=12?sa:!sa;
  const pNext=rp(pr,nNext,atkNext,false),wIf=f(sa_+1,sb_,true),lIf=f(sa_,sb_+1,false),now=f(sa_,sb_,false);
  const kind=nNext===1||nNext===13?"ピストル":nNext===2||nNext===14?"ピストル直後":nNext>24?"延長":atkNext?"攻撃":"防衛";
  // シリーズの流れ
  const ps=pl.map(x=>x.p),needS=(ST.bo+1)/2;
  const grid=()=>{let h=`<table class="sg score"><tr><th class="corner">${nm(A)}＼${nm(B)}</th>${Array.from({length:13},(_,b)=>`<th>${b}</th>`).join("")}</tr>`;
    for(let a=0;a<=12;a++){h+=`<tr><th>${a}</th>`;for(let b=0;b<=12;b++){const v=a===12&&b===12?f(12,12,false):f(a,b,false),r=reach[a+","+b]||0,isSel=a===sa_&&b===sb_;
      h+=`<td data-a="${a}" data-b="${b}" class="${isSel?"sel":""}${r<0.002?" rare":""}" style="background:color-mix(in srgb,${v>=0.5?"var(--a)":"var(--b)"} ${Math.round(Math.abs(v-0.5)*170)}%,transparent)" title="${a}-${b}：勝率 ${p0(v)}（この場面になる確率 ${p1(r)}）">${Math.round(v*100)}</td>`}h+="</tr>"}return h+"</table>"};
  $("v-flow").innerHTML=warnings()+`
  <div class="edge-top">
    <div class="btns"><select class="sel" id="fMap" aria-label="マップ">${SET.pool.map(m=>`<option${m===ST.fmap?" selected":""}>${esc(m)}</option>`).join("")}</select>
      <div class="seg" id="fStart" role="group" aria-label="${nm(A)} の先攻サイド"><button data-s="atk" aria-pressed="${sa}">${nm(A)} 攻撃スタート</button><button data-s="def" aria-pressed="${!sa}">防衛スタート</button></div>
      ${play&&play.side?`<span class="small">本線では ${nm(A)} が${play.side==="atk"?"攻撃":"防衛"}スタート</span>`:""}</div>
    <div class="edge-score"><span class="small">${esc(ST.fmap)} の ${nm(A)} 勝率</span><span class="big ${base>=0.5?"ca":"cb"}">${p1(base)}</span></div>
  </div>
  <div class="grid g3 sec">
    <div class="card pist"><div class="card-h"><h2><span class="tag atk">攻撃</span> ピストル</h2><span class="small">${sa?"1":"13"}ラウンド目</span></div>
      <div class="pw"><span>取ると</span><b class="up">${p1(atkW)}</b><span class="small">${sgn((atkW-base)*100)}pt</span></div><div class="pw"><span>落とすと</span><b class="dn">${p1(atkL)}</b><span class="small">${sgn((atkL-base)*100)}pt</span></div>
      <p class="note">このピストルを取れる確率 <b>${p0(pr.pisA)}</b>（取るか落とすかの差 ${((atkW-atkL)*100).toFixed(1)}pt）。</p></div>
    <div class="card pist"><div class="card-h"><h2><span class="tag def">防衛</span> ピストル</h2><span class="small">${sa?"13":"1"}ラウンド目</span></div>
      <div class="pw"><span>取ると</span><b class="up">${p1(defW)}</b><span class="small">${sgn((defW-base)*100)}pt</span></div><div class="pw"><span>落とすと</span><b class="dn">${p1(defL)}</b><span class="small">${sgn((defL-base)*100)}pt</span></div>
      <p class="note">このピストルを取れる確率 <b>${p0(pr.pisD)}</b>（差 ${((defW-defL)*100).toFixed(1)}pt）。1本目でも13本目でも、取ったときの価値は同じ（どちらも後に連取ラウンドが続く同じ形のため）。違いは取れる確率。</p></div>
    <div class="card pist"><div class="card-h"><h2>ピストル2本</h2><span class="small">1・13ラウンド目</span></div>
      <div class="pw"><span>両方取ると</span><b class="up">${p1(both)}</b><span class="small">${sgn((both-base)*100)}pt</span></div><div class="pw"><span>両方落とすと</span><b class="dn">${p1(none)}</b><span class="small">${sgn((none-base)*100)}pt</span></div>
      <p class="note">ピストル直後の2・14ラウンド目は連取／奪い返しの確率で計算（連取 ${p0(pr.conv)}・奪い返し ${p0(pr.brk)}）。</p></div>
  </div>
  <div class="grid g2 sec">
    <div class="card"><div class="card-h"><div><h2>前半（${firstSide}）で何ラウンド取れば勝てるか</h2><p class="small">前半12ラウンドを終えたときの ${nm(A)} の取得数ごとの勝率</p></div></div>
      ${need?`<div class="callout">前半の${firstSide}で <b>${need.k}ラウンド</b> 取れれば勝率 ${p0(need.w)}。後半の${secondSide}は <b>${13-need.k}ラウンド</b> 取れば勝ち。</div>`:""}
      <div class="bars">${[...half].reverse().map(h=>`<div class="hbar half${need&&h.k===need.k?" th":""}" style="grid-template-columns:5.6em minmax(0,1fr) 3.6em 5.4em"><span class="l">${h.k}-${12-h.k}</span><span class="t"><i style="width:${(h.w*100).toFixed(1)}%;background:${h.w>=0.5?"var(--a)":"var(--b)"}"></i></span><span class="v">${p0(h.w)}</span><span class="small" style="text-align:right">起こる ${p0(h.p)}</span></div>`).join("")}</div>
      <p class="note">「起こる」はこのスコアで前半を終える確率。いちばん起こりやすいのは ${half.reduce((x,y)=>y.p>x.p?y:x).k}-${12-half.reduce((x,y)=>y.p>x.p?y:x).k}。</p></div>
    <div class="card"><div class="card-h"><div><h2>このラウンドを取るとどうなるか</h2><p class="small">表のマスをクリックすると、その場面の分かれ道が出ます</p></div></div>
      <div class="detail"><div><span class="small">スコア</span><b class="chakra" style="font-size:26px">${sa_}-${sb_}</b><span class="small">次は ${nNext}ラウンド目（${kind}）</span></div>
        <div><span class="small">いまの勝率</span><b class="chakra" style="font-size:26px">${p1(now)}</b><span class="small">このラウンドの勝率 ${p0(pNext)}</span></div>
        <div><span class="small">取れば</span><b class="chakra up" style="font-size:26px">${p1(wIf)}</b><span class="small">落とせば <b class="dn">${p1(lIf)}</b></span></div>
        <div><span class="small">このラウンドの重さ</span><b class="chakra" style="font-size:26px">${((wIf-lIf)*100).toFixed(1)}pt</b><span class="small">取るか落とすかの差</span></div></div>
      <div class="scroll sec">${grid()}</div>
      <p class="note">縦が ${nm(A)}、横が ${nm(B)} の取得ラウンド数。マスの数字はその場面からの ${nm(A)} のマップ勝率。薄いマスはほとんど起こらない場面。</p></div>
  </div>
  <div class="grid g2 sec">
    <div class="card"><div class="card-h"><h2>勝負どころ</h2><span class="small">起こりやすさ × 取るか落とすかの差 が大きい場面</span></div>
      ${hot.map(c=>{const n=c.a+c.b+1,at=n<=12?sa:!sa;return `<div class="lv" style="grid-template-columns:minmax(0,1fr) 9em 5em"><div><b class="chakra" style="font-size:16px">${c.a}-${c.b}</b> <span class="small">${n}ラウンド目・${n===1||n===13?"ピストル":at?"攻撃":"防衛"}</span><div class="small">取れば ${p0(c.w1)}／落とせば ${p0(c.w0)}・起こる ${p0(c.r)}</div></div><span class="t"><i style="width:${Math.min(100,c.lev*200).toFixed(1)}%"></i></span><b class="chakra" style="text-align:right">${(c.lev*100).toFixed(0)}pt</b></div>`}).join("")}
      <p class="note">終盤の競った場面ほど1ラウンドの重さは大きく、序盤のピストルは「起こる確率100%」のぶん上位に来ます。</p></div>
    <div class="card"><div class="card-h"><h2>シリーズの流れ</h2><span class="small">本線のBAN/PICKで</span></div>
      ${pl.length?`${pl.map((x,i)=>`<div class="scn2"><span class="mp chakra">MAP${i+1}　${esc(x.map)}</span><span class="small">${nm(A)} ${p0(x.p)}</span></div>`).join("")}
      ${pl.length>1?`<div class="callout sec">1マップ目（${esc(pl[0].map)}）を取ると、シリーズ勝率 <b>${p1(seriesFrom(ps,1,0,needS))}</b>。落とすと <b>${p1(seriesFrom(ps,0,1,needS))}</b>。</div>`:""}
      ${needS===3&&pl.length>2?`<div class="callout">2マップ目まで 1-1 なら <b>${p1(seriesFrom(ps,1,1,needS))}</b>、2-0 なら <b>${p1(seriesFrom(ps,2,0,needS))}</b>。</div>`:""}`:`<p class="small">マッププールを7マップにすると表示されます。</p>`}</div>
  </div>`;
  $("fMap").onchange=e=>{ST.fmap=e.target.value;ST.fstart=null;ST.fsel=null;render()};
  document.querySelectorAll("#fStart button").forEach(b=>b.onclick=()=>{ST.fstart=b.dataset.s;render()});
  document.querySelector("#v-flow table.score").onclick=e=>{const td=e.target.closest("td[data-a]");if(!td)return;ST.fsel=[+td.dataset.a,+td.dataset.b];render()};
}

/* ---------- 局面 ---------- */
const SIT=[["ラウンド","ラウンド勝率（攻撃）","win_a"],["","ラウンド勝率（防衛）","win_d"],
  ["ピストル","ピストル勝率","pis"],["","ピストル勝利後の連取","conv"],["","ピストル敗戦後の奪い返し","brk"],
  ["初動","初動勝率（攻撃）","fk_a"],["","初動勝率（防衛）","fk_d"],["","ファーストキル後の勝率（攻撃）","wfk_a"],["","ファーストキル後の勝率（防衛）","wfk_d"],["","先に落ちた後の勝率（攻撃）","wfd_a"],["","先に落ちた後の勝率（防衛）","wfd_d"],
  ["スパイク","設置率","pl"],["","ポストプラント勝率","pp"],["","未設置ラウンドの勝率（攻撃）","np"],["","相手の設置率（防衛）","opl",1],["","リテイク成功率","rt"],["","設置させずに守った率","hd"],
  ["撃ち合い","トレード率（5秒以内に取り返す）","trd"],["","フルバイ同士の勝率","ff"],["","エコでの勝率","eco"],["","アンチエコ勝率","ae"]];
function vSitu(){
  const map=ST.situ==="all"?null:ST.situ,a=CTX.M.S1.get(map),b=CTX.M.S2.get(map),A=ST.a,B=ST.b;
  const rows=SIT.map(([g,l,k,inv])=>{const va=a.r(k),vb=b.r(k),dd=(va-vb)*(inv?-1:1),n=Math.round(a.rawS(k)[1]),nb=Math.round(b.rawS(k)[1]);
    return `${g?`<tr><td colspan="6" style="padding-top:14px;font-weight:700;color:var(--mute);font-size:12px">${g}</td></tr>`:""}<tr><td>${l}</td><td class="${dd>0.03?"ga":""}">${p1(va)} <small>${n}</small></td><td class="${dd<-0.03?"gb":""}">${p1(vb)} <small>${nb}</small></td><td>${p1(LGR[k])}</td><td>${sgn(dd*100)}pt</td><td style="min-width:120px">${dual(clamp(0.5+dd*2.5,0,1),"","")}</td></tr>`}).join("");
  const BT=["エコ","ハーフ","フル"];
  const eco=(S,t)=>`<div><div class="small" style="font-weight:700;color:var(--ink);margin-bottom:4px">${nm(t)}（自分＼相手）</div><table class="sg"><tr><th></th>${BT.map(x=>`<th>${x}</th>`).join("")}</tr>${[2,1,0].map(u=>`<tr><th style="text-align:right">${BT[u]}</th>${[2,1,0].map(t=>{const v=S.r("bx"+u+t),n=S.rawS("bx"+u+t)[1];return `<td style="background:color-mix(in srgb,${v>=0.5?"var(--a)":"var(--b)"} ${Math.round(Math.abs(v-0.5)*150)}%,transparent)" title="${n}ラウンド">${Math.round(v*100)}</td>`}).join("")}</tr>`).join("")}</table></div>`;
  $("v-situ").innerHTML=`
  <div class="card"><div class="card-h"><div><h2>局面別スタッツ</h2><p class="small">直近${SET.ns}シリーズのラウンドログから。少ないサンプルはリーグ平均 → チーム全体 → メンバー一致 → マップの順に寄せて補正した値。小さい数字は元のラウンド数。</p></div>
    <select class="sel" id="situSel"><option value="all">全マップ</option>${SET.pool.map(m=>`<option${m===ST.situ?" selected":""}>${esc(m)}</option>`).join("")}</select></div>
    <div class="scroll"><table><thead><tr><th>局面</th><th class="ca">${nm(A)}</th><th class="cb">${nm(B)}</th><th>リーグ平均</th><th>差</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">「差」は ${nm(A)} から見て有利ならプラス（相手の設置率は低いほど有利として計算）。</p></div>
  <div class="grid g2 sec">
    <div class="card"><div class="card-h"><h2>経済状況別の勝率</h2><span class="small">ピストル除く</span></div><div class="sgw">${eco(a,A)}${eco(b,B)}</div>
      <p class="note">フル＝ライフル系4丁以上、エコ＝ライフル1丁以下かつ購入2,500以下、ハーフ＝その間（フォース・セミバイ）。購入状況はラウンドログの装備から判定。</p></div>
    <div class="card"><div class="card-h"><h2>人数状況ごとの勝率</h2></div><div class="sgw">${stateGrid(CTX.M.S1,map,A)}${stateGrid(CTX.M.S2,map,B)}</div></div>
  </div>
  ${map?`<div class="card sec"><div class="card-h"><h2>${esc(map)} のサイト別</h2></div>${siteHtml(map)}</div>`:`<p class="note">マップを選ぶとサイト別（A/B/C）の設置傾向と勝ち切り率が出ます。</p>`}`;
  $("situSel").onchange=e=>{ST.situ=e.target.value;render()};
}
function siteHtml(m){
  const a=CTX.M.S1.get(m),b=CTX.M.S2.get(m),A=ST.a,B=ST.b;
  const sites=["A","B","C"].filter(s=>a.rawS("ps_"+s)[1]+b.rawS("ps_"+s)[1]+a.rawS("os_"+s)[1]+b.rawS("os_"+s)[1]>0);
  const share=(S,s)=>{const t=sites.reduce((x,y)=>x+S.rawS("ps_"+y)[1],0);return t?S.rawS("ps_"+s)[1]/t:null};
  const blk=(X,Y,SX,SY,col)=>{const r=sites.map(s=>({s,sh:share(SX,s),v:(SX.r("pp_"+s)+1-SY.r("rt_"+s))/2})),best=[...r].sort((p,q)=>q.v-p.v)[0];
    return `<div><h3>${nm(X)} の攻撃 → 設置後に勝ち切る確率</h3><div class="bars">${r.map(o=>hbar(o.s+"サイト",o.v,1,col,p0(o.v))+`<div class="small" style="margin:-2px 0 4px 5.4em">${nm(X)} がここに設置した割合 ${p0(o.sh)}</div>`).join("")}</div>${best?`<p class="note">${nm(X)} は <b>${best.s}サイト</b> に設置できたときの期待値が最も高い（${p0(best.v)}）。</p>`:""}</div>`};
  return `<div class="grid g2">${blk(A,B,a,b,"var(--a)")}${blk(B,A,b,a,"var(--b)")}</div><p class="note">サイト別は件数が少ないので、全体の値に強めに寄せています。</p>`;
}

/* ---------- 選手 ---------- */
function keyMen(M,X,Y,lx,ly){
  return [...lx.map(p=>[p,X]),...ly.map(p=>[p,Y])].map(([pid,team])=>{const s=playerStat(pid),x=s.x||[0,0,0,0,0,0,0];
    return{pid,team,name:pname(pid),role:s.role,r:s.rounds,wpa:s.rounds?x[6]/s.rounds*100:0,fkW:x[0]?x[1]/x[0]:null,fdW:x[2]?x[3]/x[2]:null}}).filter(k=>k.r>0).sort((a,b)=>b.wpa-a.wpa);
}
function spark(vals){if(vals.length<2)return"";const w=280,h=42,mn=Math.min(...vals,0.6),mx=Math.max(...vals,1.4),y=v=>h-4-(v-mn)/(mx-mn)*(h-8),x=i=>i/(vals.length-1)*w;
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="直近${vals.length}マップのRating推移"><line x1="0" x2="${w}" y1="${y(1)}" y2="${y(1)}" stroke="var(--line)" stroke-dasharray="3 3"/><polyline fill="none" stroke="currentColor" stroke-width="2" points="${vals.map((v,i)=>x(i).toFixed(1)+","+y(v).toFixed(1)).join(" ")}"/></svg>`}
function pcard(pid,side){
  const f=pFull(pid),lt=lastTeam(pid);
  if(!f.n)return `<div class="pc ${side}"><div class="pc-h"><b>${esc(pname(pid))}</b></div><p class="small">取得範囲に出場記録がありません。</p></div>`;
  const pool=SET.pool.map(m=>f.maps[m]?`<span class="tag">${esc(m)} ${(f.maps[m][1]/f.maps[m][0]).toFixed(2)}<small style="opacity:.7"> ×${f.maps[m][0]}</small></span>`:"").join("");
  return `<div class="pc ${side}"><div class="pc-h"><b>${esc(pname(pid))}</b><span class="small">${RN[f.role]}・${f.n}マップ</span></div>
    <div class="agents">${f.agents.slice(0,4).map(([a,v])=>`<span class="tag">${esc(a)} ${v[0]}</span>`).join("")}</div>
    <div class="kv"><div><span>Rating</span><b>${f.r.toFixed(2)}</b></div><div><span>ACS</span><b>${Math.round(f.acs)}</b></div><div><span>KAST</span><b>${Math.round(f.kast)}%</b></div><div><span>ADR</span><b>${Math.round(f.adr)}</b></div>
      <div><span>勝率貢献</span><b>${sgn(f.wpa)}</b></div><div><span>FK-FD</span><b>${f.fkN}-${f.fdN}</b></div><div><span>FK時勝率</span><b>${p0(f.fkW)}</b></div><div><span>先落ち時</span><b>${p0(f.fdW)}</b></div>
      <div><span>K/D</span><b>${f.kd?f.kd.toFixed(2):"—"}</b></div><div><span>クラッチ</span><b>${(f.clpr*100).toFixed(1)}</b></div><div><span>被トレード</span><b>${p0(f.trd)}</b></div><div><span>最終出場</span><b>${esc((f.last||"").slice(5))}</b></div></div>
    <div class="${side==="a"?"ca":"cb"}">${spark(f.trend)}</div><div class="small">直近${f.trend.length}マップのRating推移（点線＝1.00）${lt?"・最新所属 "+esc(lt.team):""}</div>
    <div class="agents">${pool}</div></div>`;
}
function vPlayers(){
  const M=CTX.M,A=ST.a,B=ST.b,KM=keyMen(M,A,B,ST.la,ST.lb);
  $("v-players").innerHTML=warnings()+`
  <div class="card"><div class="card-h"><h2>対面マッチアップ</h2><span class="small">同じロール同士を組み合わせ。取得範囲内の直接対決の記録</span></div>${duelRows(M.pairs)}
    <p class="note">対面キル＝お互いを倒した回数、初動＝ラウンド最初のキルでお互いを倒した回数。有利度は対面キルにRating差からの期待値を足して出した値。</p></div>
  <div class="card sec"><div class="card-h"><h2>キーマン（勝率貢献順）</h2></div><div class="scroll"><table><thead><tr><th>選手</th><th>チーム</th><th>ロール</th><th>勝率貢献/R</th><th>FK時の勝率</th><th>先に倒れた時の勝率</th></tr></thead><tbody>${KM.map(k=>`<tr><td><b class="${k.team===A?"ca":"cb"}">${esc(k.name)}</b></td><td>${nm(k.team)}</td><td>${RN[k.role]}</td><td><b>${sgn(k.wpa)}pt</b></td><td>${p0(k.fkW)}</td><td>${p0(k.fdW)}</td></tr>`).join("")}</tbody></table></div>
    <p class="note">勝率貢献（WPA）：キルのたびに人数状況から見たラウンド勝率がどれだけ動いたかを、倒した選手に足し、倒された選手から引いて、1ラウンドあたりにした値。</p></div>
  <h2 class="sec ca">${nm(A)}</h2><div class="pcards">${ST.la.map(p=>pcard(p,"a")).join("")}</div>
  <h2 class="sec cb">${nm(B)}</h2><div class="pcards">${ST.lb.map(p=>pcard(p,"b")).join("")}</div>
  <p class="note">勝率貢献＝1ラウンドあたりのWPA（pt）、クラッチ＝100ラウンドあたりのクラッチ点、被トレード＝倒されたときに5秒以内に味方が取り返した割合。選手の数字は直近${SET.pmax}マップ（チームをまたいで集計）。マップのタグは各マップでの平均Ratingと出場数。</p>`;
}

/* ---------- 試合履歴 ---------- */
function eloChart(){
  const w=900,h=200,ser=[[ST.a,"var(--a)"],[ST.b,"var(--b)"]].map(([t,c])=>({t,c,pts:ELOH[D.teams[t].tid]||[]}));
  const all=ser.flatMap(s=>s.pts);if(!all.length)return"";
  const ts=all.map(p=>Date.parse(p[0])),t0=Math.min(...ts),t1=Math.max(...ts),es=all.map(p=>p[1]),e0=Math.min(...es)-20,e1=Math.max(...es)+20;
  const X=d=>(Date.parse(d)-t0)/(t1-t0||1)*(w-40)+30,Y=e=>h-20-(e-e0)/(e1-e0)*(h-34);
  const yr=[...new Set(all.map(p=>p[0].slice(0,7)))].filter((m,i,a)=>i%3===0);
  return `<svg class="elo-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="Elo の推移">${[e0+20,(e0+e1)/2,e1-20].map(e=>`<line x1="30" x2="${w}" y1="${Y(e)}" y2="${Y(e)}" stroke="var(--line)"/><text x="0" y="${Y(e)+4}" font-size="11" fill="var(--mute)">${Math.round(e)}</text>`).join("")}
    ${yr.map(m=>`<text x="${X(m+"-01")}" y="${h-4}" font-size="10" fill="var(--mute)">${m}</text>`).join("")}
    ${ser.map(s=>`<polyline fill="none" stroke="${s.c}" stroke-width="2" points="${s.pts.map(p=>X(p[0]).toFixed(1)+","+Y(p[1]).toFixed(1)).join(" ")}"/>`).join("")}</svg>`;
}
function histList(team,line){
  const T=D.teams[team],tid=T.tid,set=new Set(line);
  return T.series.map((mid,i)=>{const m=D.matches[mid],me=m[1]===tid?0:1,opp=me===0?(TIDN[m[2]]||m[7]):(TIDN[m[1]]||m[6]),w=me===0?m[3]>m[4]:m[4]>m[3];
    const maps=(D.mapsOf[mid]||[]).map(j=>{const x=D.maps[j],hit=(PMAP[j]||[]).filter(r=>r[2]===me&&set.has(r[1])).length;return{s:`${x[2]} ${me===0?x[5]+"-"+x[6]:x[6]+"-"+x[5]}`,hit}});
    const hit=Math.max(0,...maps.map(x=>x.hit));
    return `<div class="hm ${w?"w":"l"}${i>=SET.ns?" out":""}"><span class="small">${esc(m[0])}</span><span><b>${esc(opp)}</b> <span class="small">${esc(m[5])}</span><div class="mp">${maps.map(x=>esc(x.s)).join("・")}</div></span><span style="text-align:right"><span class="sc">${me===0?m[3]+"-"+m[4]:m[4]+"-"+m[3]}</span><br><span class="tag${hit>=SET.k?" g":""}">一致${hit}人</span></span></div>`}).join("");
}
function vHistory(){
  $("v-history").innerHTML=`
  <div class="card"><div class="card-h"><h2>Elo の推移</h2><span class="small"><span class="ca">━ ${nm(ST.a)}</span>　<span class="cb">━ ${nm(ST.b)}</span></span></div>${eloChart()}</div>
  <div class="grid g2 sec">
    <div class="card"><div class="card-h"><h2 class="ca">${nm(ST.a)} の直近シリーズ</h2><span class="small">薄い行は集計範囲（直近${SET.ns}）の外</span></div><div class="hist">${histList(ST.a,ST.la)}</div></div>
    <div class="card"><div class="card-h"><h2 class="cb">${nm(ST.b)} の直近シリーズ</h2></div><div class="hist">${histList(ST.b,ST.lb)}</div></div>
  </div><p class="note">「一致○人」は、選んだ5人のうちその試合に出ていた人数（金色は集計に使う基準以上）。</p>`;
}

/* ---------- 設定と手法 ---------- */
function vSettings(){
  const f=[["hl","最近の試合の重み：半減期（日・0で重みなし）"],["welo","Elo（チーム全体の勝ち負け）"],["wmap","マップ勝率"],["wrnd","攻守サイド別ラウンド率"],["wply","選手力（Rating）"],["wloc","局所戦（初動・クラッチ・対面）"],["inf","マイルド補正（0〜1）"],["pmax","選手成績に使う最大マップ数"]];
  $("v-settings").innerHTML=`
  <div class="grid g2">
    <div class="card"><h2>モデル設定</h2><p class="small">重みは合計が自動で1になるよう正規化します。変更はすぐ全画面に反映され、このブラウザに保存されます。</p>
      <div class="form">${f.map(([k,l])=>`<label for="f-${k}">${l}</label><input type="number" id="f-${k}" data-k="${k}" step="${k==="pmax"?5:k==="hl"?30:0.05}" min="0" max="${k==="pmax"?100:k==="hl"?730:1}" value="${SET[k]}">`).join("")}</div>
      <h3 class="sec">マッププール（BAN/PICK最適化は7マップのとき）</h3><div class="pool">${ALL_MAPS.map(m=>`<label><input type="checkbox" value="${m}"${SET.pool.includes(m)?" checked":""}>${m}</label>`).join("")}</div>
      <div class="btns sec"><button class="btn" id="setReset" type="button">初期値に戻す</button></div></div>
    <div class="card"><h2>データ</h2><p class="small" id="dataLong"></p>
      <details class="method" open><summary>このツールの考え方</summary>
        <p>1本の勝率を出すだけでなく「どこで差がつき、どこを変えれば結果が変わるか」まで分解することを目標にしています。そのために、チームの勝敗（Elo）、マップ・攻守ごとの成績、選んだ5人の個人成績、ラウンドの局面（初動・設置・人数状況・経済）を同じモデルにまとめ、ラウンド単位で積み上げてマップとシリーズの勝率を厳密に計算しています。</p></details>
      <details class="method"><summary>勝率の計算</summary><ul>
        <li>マップごとに7要素（Elo・マップ勝率・攻守ラウンド率・選手力・初動・クラッチ・対面）を重みづけして合成し、<code>0.5 + (合成 − 0.5) × 補正</code> でラウンド勝率の土台を出します。</li>
        <li>攻撃・防衛で別の確率、1・13ラウンド目はピストル勝率、2・14ラウンド目はピストル後の連取／奪取の確率を使います。</li>
        <li>12ラウンドで攻守交代、12-12以降は2点差がつくまで延長として、全スコアの確率を動的計画法で厳密に計算します（モンテカルロを無限回まわした値と同じ）。</li></ul></details>
      <details class="method"><summary>BAN/PICK の最適化</summary><ul>
        <li>公式フォーマット（BO3：BAN・BAN・PICK・PICK・BAN・BAN・デサイダー、BO5：BAN・BAN・PICK×4・デサイダー、BO1：BAN×6）の全通りを読み、両チームが自分のシリーズ勝率を最大にする手を選んだ場合の解（ミニマックス）を出します。</li>
        <li>PICKされたマップは、相手チームが自分に有利な先攻サイドを選ぶとして計算します。</li></ul></details>
      <details class="method"><summary>局面と勝ち筋</summary><ul>
        <li>ラウンドログ（キル順と秒数・設置・解除・装備）から、初動、ファーストキル後／ファーストデス後の勝率、設置率、ポストプラント、リテイク、トレード、経済状況別の勝率、人数状況ごとの勝率を数えます。</li>
        <li>少ないサンプルはリーグ平均 → チーム全体 → メンバー一致 → マップの順に寄せて補正します。</li>
        <li>勝ち筋は、各局面の値を動かしたときのシリーズ勝率の変化と、勝率がちょうど50%になる値（分岐点）です。</li></ul></details>
      <details class="method"><summary>最近の試合を重く見る</summary><ul>
        <li>試合の日付から「半減期」で重みをつけます。半減期180日なら、半年前の試合は今週の試合の半分、1年前は4分の1の重みです。</li>
        <li>チームのマップ成績、ラウンドログの局面、選手の個人成績のすべてに効きます。Elo はもともと新しい結果ほど効く仕組みなので、そのままです。</li></ul></details>
      <details class="method"><summary>試合展開</summary><ul>
        <li>スコアごと（例：10-11）に「そこから先のマップ勝率」を厳密に計算し、次のラウンドを取った場合・落とした場合の差を「そのラウンドの重さ」として出します。</li>
        <li>前半に取ったラウンド数ごとの勝率、ピストルを取った・落としたときの勝率、1マップ目の勝敗によるシリーズ勝率の変化も同じ計算から出しています。</li></ul></details>
      <details class="method"><summary>弱点</summary><ul>
        <li>重みは経験則で、過去の試合への当てはめ検証（バックテスト）はまだしていません。</li>
        <li>対戦相手の強さによる補正はしていません。</li><li>ラウンドは互いに独立とみなしています（ピストル直後の連取だけは例外）。勢いや経済の持ち越しは、その分だけしか入っていません。</li>
        <li>ロスター変更直後のチームは、新しい5人での試合が少なく、チーム全体の成績で補う割合が大きくなります。</li></ul></details>
    </div>
  </div>`;
  $("dataLong").textContent=`${D.updated} に vlr.gg から取得。シリーズ ${Object.keys(D.matches).length} 試合・マップ ${D.maps.length} 本・ラウンド ${D.rounds.length.toLocaleString()}・選手 ${Object.keys(D.byPlayer).length} 人。各チームの直近2年以内のシリーズ最大30試合と、移籍選手の個人の試合履歴から集めています。`;
  document.querySelectorAll("#v-settings input[type=number]").forEach(i=>i.onchange=()=>{const k=i.dataset.k;let v=+i.value;if(!isFinite(v))v=DEF[k];SET[k]=k==="pmax"?clamp(Math.round(v),5,100):k==="hl"?clamp(Math.round(v),0,730):clamp(v,0,1);save("vct2.set",SET);update();toast("設定を反映しました")});
  document.querySelectorAll("#v-settings .pool input").forEach(c=>c.onchange=()=>{const p=[...document.querySelectorAll("#v-settings .pool input:checked")].map(x=>x.value);if(p.length<5){c.checked=true;toast("5マップ以上必要です");return}SET.pool=p;ST.vfix=[];save("vct2.set",SET);update()});
  $("setReset").onclick=()=>{SET={...DEF,pool:[...DEF.pool]};save("vct2.set",SET);update();toast("初期値に戻しました")};
}

/* ---------- 起動 ---------- */
async function boot(){
  try{const res=await fetch("data.json");const total=+res.headers.get("content-length")||0,rd=res.body.getReader(),parts=[];let got=0;
    for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;$("prog").textContent=(got/1048576).toFixed(1)+" MB"+(total?` / ${(total/1048576).toFixed(1)} MB`:"")}
    const buf=new Uint8Array(got);let o=0;for(const p of parts){buf.set(p,o);o+=p.length}D=JSON.parse(new TextDecoder().decode(buf));
  }catch(e){$("loading").innerHTML=`<p>データを読み込めませんでした：${esc(e.message)}</p>`;return}
  prepare();
  for(const [n,t] of Object.entries(D.teams))TIDN[t.tid]=n;
  // Elo の推移
  {const e={},ms=Object.values(D.matches).sort((a,b)=>a[0]<b[0]?-1:1);
    for(const [d,a,b,sa,sb] of ms){const ra=e[a]??1500,rb=e[b]??1500,ex=1/(1+10**((rb-ra)/400)),s=sa>sb?1:0;e[a]=ra+32*(s-ex);e[b]=rb+32*(ex-s);(ELOH[a]??=[]).push([d,e[a]]);(ELOH[b]??=[]).push([d,e[b]])}}
  ALLP=Object.keys(D.byPlayer).sort((a,b)=>pname(a).localeCompare(pname(b)));
  const sv=load("vct3.state",null);if(sv){if(sv.bo)ST.bo=sv.bo;if(D.teams[sv.a]){ST.a=sv.a;if(sv.la?.length===5)ST.la=sv.la}if(D.teams[sv.b]){ST.b=sv.b;if(sv.lb?.length===5)ST.lb=sv.lb}}
  readHash();
  if(ST.la.length!==5)ST.la=defaultLineup(ST.a);if(ST.lb.length!==5)ST.lb=defaultLineup(ST.b);
  $("teamA").innerHTML=$("teamB").innerHTML=teamOptions();
  $("nSeries").innerHTML=[5,10,15,20,25,30].map(n=>`<option value="${n}">${n}試合</option>`).join("");
  $("dataInfo").textContent=`データ ${D.updated}・${Object.keys(D.matches).length}シリーズ・${D.rounds.length.toLocaleString()}ラウンド`;
  $("loading").remove();
  bind();update();
}
function bind(){
  $("teamA").onchange=e=>{ST.a=e.target.value;ST.la=defaultLineup(ST.a);ST.vfix=[];ST.lev={};update()};
  $("teamB").onchange=e=>{ST.b=e.target.value;ST.lb=defaultLineup(ST.b);ST.vfix=[];ST.lev={};update()};
  $("swapBtn").onclick=()=>{[ST.a,ST.b]=[ST.b,ST.a];[ST.la,ST.lb]=[ST.lb,ST.la];ST.vfix=[];ST.lev={};update()};
  document.querySelectorAll("#boSeg button").forEach(b=>b.onclick=()=>{ST.bo=+b.dataset.bo;ST.vfix=[];update()});
  $("nSeries").onchange=e=>{SET.ns=+e.target.value;save("vct2.set",SET);update()};
  $("kMatch").onchange=e=>{SET.k=+e.target.value;save("vct2.set",SET);update()};
  $("hlSel").onchange=e=>{SET.hl=+e.target.value;save("vct2.set",SET);update();toast(SET.hl?`半減期${SET.hl}日で、最近の試合を重く見ます`:"すべての試合を同じ重みで見ます")};
  for(const id of["lineA","lineB"])$(id).onclick=e=>{const c=e.target.closest(".chip");if(c)openPicker(c.dataset.side,+c.dataset.i)};
  $("tabs").onclick=e=>{const a=e.target.closest("a");if(!a)return;e.preventDefault();ST.tab=a.dataset.v;writeHash();render();window.scrollTo({top:0})};
  $("main").addEventListener("click",e=>{const a=e.target.closest("[data-go]");if(a){e.preventDefault();ST.tab=a.dataset.go;writeHash();render();window.scrollTo({top:0})}});
  $("muToggle").onclick=()=>{const m=$("matchup"),o=!m.classList.contains("open");m.classList.toggle("open",o);$("muToggle").setAttribute("aria-expanded",o)};
  $("shareBtn").onclick=()=>navigator.clipboard.writeText(location.href).then(()=>toast("この対戦のリンクをコピーしました"),()=>toast("コピーできませんでした"));
  addEventListener("hashchange",()=>{const t=ST.tab;readHash();if(t!==ST.tab)render()});
  const fix=()=>{const h=$("matchup").offsetHeight;document.querySelector(".tabs").style.top=h+"px";document.documentElement.style.setProperty("--stick",(h+document.querySelector(".tabs").offsetHeight)+"px")};new ResizeObserver(fix).observe($("matchup"));fix();
}
boot();
}
