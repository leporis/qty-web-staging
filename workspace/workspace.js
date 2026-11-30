'use strict';
const by=id=>document.getElementById(id);
function put(id,text){by(id).textContent=text}
function element(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function button(title,fn,active=false){const b=element('button',title);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',String(active));return b}
function money(n){return Number.isFinite(n)?n.toLocaleString('ko-KR')+'원':'자료 없음'}
async function jsonAt(path){const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);return r.json()}
const hosted=location.hostname.endsWith('github.io');
async function market(){
 let data=[],date='',phase='',id='',loadID=0;
 function render(){
  const daily=data.filter(p=>p.title.startsWith(date)),phases=['장전','장중','섹터 모멘텀','장마감','야간','사전관찰'];
  by('tabs').replaceChildren(...['전체',...phases].map(c=>button(c,()=>{phase=c==='전체'?'':c;id='';render()},(phase||'전체')===c)));
  const rows=daily.filter(p=>!phase||p.category===phase),current=rows.find(p=>p.id===id)||rows[0];
  const select=p=>{date=p.title.slice(0,10);by('date').value=date;phase=p.category;id=p.id;render()};
  for(const [key,items] of [['timeline',rows],['side',daily],['archive',data.filter(p=>p.title.slice(0,10)<date).slice(0,6)]])by(key).replaceChildren(...items.map(p=>button(p.title,()=>select(p),current?.id===p.id)));
  put('meta',current?.title||'선택 회차 미발행');let paras=current?.body.split(/\n\s*\n/).filter(Boolean)||[];
  put('headline',current?current.title.replace(/^\S+\s+\S+\s*/,'')+' 브리핑':'선택한 날짜에 발행된 회차가 없습니다.');
  by('body').replaceChildren(...paras.map(s=>{const p=element('p','');for(const x of s.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\))/g)){const m=x.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);if(m){const a=element('a',m[1]);a.href=m[2];p.append(a)}else p.append(x)}return p}));
  for(const [k,pattern] of [['flow',/순매수|순매도|투자심리/],['sectors',/테마|업종|섹터/],['stocks',/삼성전자|하이닉스|종목/],['events',/경제지표|발표 예정|예정된|주요 일정/]]){
   const excerpts=paras.filter(p=>pattern.test(p)&&!p.startsWith('[')).slice(0,2);
   by(k).replaceChildren(...(excerpts.length?excerpts:['선택한 회차에 관련 원문이 없습니다.']).map(p=>element('p',p)));
  }
 }
 async function load(){
  const seq=++loadID;let v,label;
  try{v=await jsonAt(hosted?'../briefings/posts.json':'https://raw.githubusercontent.com/leporis/qty-web-staging/main/briefings/posts.json');label='QTY 게시 원문'}
  catch{try{v=await jsonAt(hosted?'https://raw.githubusercontent.com/leporis/qty-web-staging/main/briefings/posts.json':'posts.json');label=hosted?'QTY 게시 원문':'배포 시점 보관본'}catch{if(seq===loadID)put('status','브리핑을 불러오지 못했습니다. 새로고침으로 다시 확인하세요.');return}}
  if(seq!==loadID)return;
  if(!Array.isArray(v)||!v.length||!v.every(p=>['id','title','body','category'].every(k=>typeof p[k]==='string'))){put('status','브리핑 원문 형식 확인 필요');return}
  data=v;const dates=[...new Set(data.map(p=>p.title.slice(0,10)))].sort().reverse();date=dates.includes(date)?date:dates[0];
  by('date').replaceChildren(...dates.map(d=>new Option(d,d)));by('date').value=date;put('status',label+' · '+data.length+'건');render()
 }
 by('date').onchange=()=>{date=by('date').value;id='';render()};by('refresh').onclick=load;await load()
}
function table(id,cols,rows,empty){
 const dest=by(id);dest.replaceChildren();if(!rows.length){dest.append(element('p',empty));return}
 const t=document.createElement('table'),head=t.createTHead().insertRow();cols.forEach(c=>head.append(element('th',c)));const body=t.createTBody();
 rows.forEach(r=>{const tr=body.insertRow();r.forEach(v=>tr.append(element('td',String(v??'—'))))});dest.append(t)
}
async function accounts(){
 let source={},qb=null,qd=null,proof=null,marks={},stamp='',active='큐비',filter='';
 const names=['큐비','큐로 · owned','큐로 · inverse','큐디 · 단기','큐디 · 중기','큐디 · 장기'];
 function render(){
  by('tabs').replaceChildren(...names.map(n=>button(n,()=>{active=n;filter='';render()},n===active)));
  let cash=null,hold=[],fills=[],time='',origin='',note='',detail='',history='',allocation='';
  if(active==='큐비'){
   const d=qb;cash=d?.account?.cash??source.qb?.cash;origin=d?'QTY 큐비 일별 원장':source.qb?'큐비 계좌 적용 결과 영수증':'운영 원장 미수신';
   time=d?.trade_date||(source.qb?'2026-11-30 · 실행 영수증':'');detail=d?'거래내역 '+(d.transactions?.length??'미제공')+'건':source.qb?'영수증 집계 '+source.qb.transactions+'건 · 개별 거래 미수록':'';
   hold=(d?.account?.positions||[]).map(p=>[p.name,p.code,p.quantity,p.average_entry,p.market_price,p.cost]);
   fills=(d?.transactions||[]).map(t=>[t.name,t.code,t.side,t.quantity,t.price,t.amount,t.note]);
   note=d?.account?'원장에 기록된 보유종목이 없습니다.':'잔고 상세 미수신';history=d?.transactions?'해당 거래 없음':'개별 체결내역 미수신';
  }else if(active.startsWith('큐로')){
   const mode=active.split(' · ')[1],a=proof?.account?.[mode];
   cash=a?.cash;origin=a?'QRO R16 모의체결 대사 영수증':'운영 원장 미수신';time=a?stamp:'';
   hold=Object.entries(a?.hold||{}).map(([code,q])=>['—',code,q,null,marks[code]?.price,null]);fills=(proof?.new_fills||[]).filter(f=>f.mode===mode).map(f=>['—',f.code,f.side,f.filled,f.price,f.filled*f.price,f.executed_at]);
   note=a?'해당 모드 보유종목 없음':'잔고 상세 미수신';history='영수증에 포함된 신규 체결 없음';detail=a?(a.active?'활성':'비활성')+' · 이번 영수증의 신규 체결만 표시':'';
   if(a&&Number.isFinite(cash)&&hold.every(h=>Number.isFinite(h[4]))){const stock=hold.reduce((s,h)=>s+h[2]*h[4],0);const total=cash+stock;allocation=total?'주식 '+(stock/total*100).toFixed(2)+'% · 현금 '+(cash/total*100).toFixed(2)+'%':''}
  }else{
   const period=active.split(' · ')[1];origin=qd?'큐디 R3 사전검증 후보 원장':'운영 원장 미수신';time=qd?.market||'';note=qd?.message||'운영 원장 미수신';history=note;detail=qd?'해당 기간 진입 후보 '+qd.rows.filter(r=>r.period===period).length+'건 · 운영 전':'';
  }
  put('side',origin);put('meta',active);put('asof',time);put('status',origin+(time?' · '+time:''));put('metrics','현금 '+money(cash));put('breakdown',detail);put('allocation',(allocation?allocation+' · ':'')+'검증된 누적 성과 시계열 미수신');
  table('holdings',['종목명','코드','수량','평균매입가','평가단가','매입원가'],hold,note);put('total',hold.length?'원문 보유 '+hold.length+'종목':'');
  const control=document.createElement('input');control.type='search';control.placeholder='종목명 또는 코드';control.setAttribute('aria-label',control.placeholder);control.value=filter;by('filter').replaceChildren(control);
  function update(){table('trades',['종목명','코드','구분','수량','체결가','체결금액','비고'],fills.filter(row=>row.join(' ').includes(filter)),history)}
  control.oninput=()=>{filter=control.value;update()};update();put('log',detail)
 }
 if(!hosted){try{source=await jsonAt('receipts.json');proof=source.qro.ledger_proof;marks=source.marks;stamp=source.qro.finished_at;qd=source.qd}catch{}}
 by('import').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());const dates=Object.keys(d).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort();const v=d[dates.at(-1)]||d;
 if(v.account&&Array.isArray(v.account.positions)&&Array.isArray(v.transactions)&&v.trade_date){qb=v;active='큐비'}
 else if(d.ledger_proof?.account?.owned&&d.ledger_proof?.account?.inverse&&Array.isArray(d.ledger_proof.new_fills)){proof=d.ledger_proof;marks=d.state?.marks||{};stamp=d.finished_at;active=names[1]}
 else if(d.operational===false&&d.accounts&&Array.isArray(d.rows)){qd=d;active=names[3]}else throw Error();render()}catch{put('status','선택한 파일의 원장 형식을 확인할 수 없습니다.')}};render()
}
if(by('date'))market();else accounts();
