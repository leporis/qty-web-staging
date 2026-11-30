'use strict';
const by=id=>document.getElementById(id);
function put(id,text){by(id).textContent=text}
function element(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function button(title,fn,active=false){const b=element('button',title);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',String(active));return b}
function money(n){return Number.isFinite(n)?n.toLocaleString('ko-KR')+'원':'자료 없음'}
async function jsonAt(path){const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);return r.json()}
const hosted=location.hostname.endsWith('github.io'),QD=window.QTYQDView;
function table(id,cols,rows,empty){
 const dest=by(id);dest.replaceChildren();
 const t=document.createElement('table'),head=t.createTHead().insertRow();cols.forEach(c=>head.append(element('th',c)));const body=t.createTBody();
 if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=cols.length;cell.textContent=empty}rows.forEach(r=>{const tr=body.insertRow();r.forEach(v=>tr.append(element('td',String(v??'—'))))});dest.append(t)
}
async function accounts(){
 let source={},qb=null,qd=null,proof=null,marks={},stamp='',active='큐비',filter='';
 const keyList=['qb','qro-owned','qro-inverse','qd-short','qd-medium','qd-long'];
 const names=['큐비','큐로 · owned','큐로 · inverse','큐디 · 단기','큐디 · 중기','큐디 · 장기'];
 active=names[keyList.indexOf(location.hash.slice(1))]||names[0];
 function render(){
  window.history.replaceState(null,'','#'+keyList[names.indexOf(active)]);
  document.querySelectorAll('a[href^="accounts.html"]').forEach(a=>a.href='accounts.html'+location.hash);
  const qa=active.startsWith('큐디')?QD.account(qd,active.split(' · ')[1]):null,qs=qa?QD.summary(qd,qa):null;
  by('tabs').replaceChildren(...names.map(n=>{
   const b=button(n,()=>{active=n;filter='';render()},n===active);
   const label=n==='큐비'?money(qb?.account?.cash??source.qb?.cash):n.startsWith('큐로')?money(proof?.account?.[n.split(' · ')[1]]?.cash):(QD.account(qd,n.split(' · ')[1])?money(QD.account(qd,n.split(' · ')[1]).cash):qd?'사전검증 · 후보 '+(qd.rows||[]).filter(r=>r.period===n.split(' · ')[1]).length+'건':'자료 미수신');
   b.append(element('small',label));return b
  }));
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
   const period=active.split(' · ')[1];if(qa){cash=qa.cash;origin=QD.origin(qd);time=QD.stamp(qd);note='해당 계좌 보유종목 없음';history='해당 거래 없음';detail=QD.note(qd,qa);hold=qa.positions.map(p=>[p.name,p.code,p.quantity,p.average_entry,QD.mark(qd,p),p.cost]);fills=QD.tradeRows(qa)}else{origin=qd?'큐디 R3 사전검증 후보 원장':'운영 원장 미수신';time=qd?.market||'';note=qd?.message||'운영 원장 미수신';history=note;detail=qd?'해당 기간 진입 후보 '+(qd.rows||[]).filter(r=>r.period===period).length+'건 · 운영 전':'';}
  }
  put('side',origin);put('meta',active);put('asof',time);put('status',origin+(time?' · '+time:''));put('metrics',active.startsWith('큐디')&&!qa?'자동 체결 전':'현금 '+money(cash));put('breakdown',detail);put('allocation',(allocation?allocation+' · ':'')+'검증된 누적 성과 시계열 미수신');
  const complete=qa?true:active.startsWith('큐로')?!!proof?.account?.[active.split(' · ')[1]]:active==='큐비'&&!!qb?.account;
  const priced=complete&&hold.every(h=>Number.isFinite(h[4])&&Number.isFinite(h[2]));
  const stock=qa?qs.stock:priced?hold.reduce((v,h)=>v+h[2]*h[4],0):null;
  const total=qa?qs.nav:priced&&Number.isFinite(cash)?stock+cash:null;
  const profit=qa?qs.pnl:priced&&hold.every(h=>Number.isFinite(h[5]))?stock-hold.reduce((v,h)=>v+h[5],0):null;
  const num=n=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'—';
  put('value-total',num(total));put('value-cash',num(cash));put('value-stock',stock===null?'—':money(stock));put('value-count',complete?hold.length+'종목':'—');put('value-pnl',profit===null?'—':money(profit));
  by('alloc-box').hidden=!(total>0);by('alloc-bar').style.width=total>0?(100*stock/total)+'%':'0';
  table('holdings',['종목명','코드','수량','평균매입가','평가단가','매입원가'],hold,note);put('total',hold.length?'원문 보유 '+hold.length+'종목':'');
  if(qa){by('asof').parentElement.querySelector('h2').textContent='보유종목 · 진입 근거 · 청산 조건';table('holdings',QD.posHeaders,QD.posRows(qd,qa),note);}else if(active.startsWith('큐디')&&qd){
   const rows=qd.rows.filter(r=>r.period===active.split(' · ')[1]);
   by('asof').parentElement.querySelector('h2').textContent='진입 후보 · 청산 조건';
   table('holdings',['종목','코드','진입 근거','청산 조건','판정'],rows.map(r=>[r.name,r.code,r.entry_basis,r.exit_condition,r.note]),'이 기간의 검증 원장에 등록된 후보가 없습니다.');
  }else by('asof').parentElement.querySelector('h2').textContent='보유종목 잔고 평가';
  const control=document.createElement('input');control.type='search';control.placeholder='종목명 또는 코드';control.setAttribute('aria-label',control.placeholder);control.value=filter;by('filter').replaceChildren(control);
  function update(){if(qa)table('trades',QD.tradeHeaders,QD.tradeRows(qa,filter),history);else table('trades',['종목명','코드','구분','수량','체결가','체결금액','비고'],fills.filter(row=>row.join(' ').includes(filter)),history)}
  control.oninput=()=>{filter=control.value;update()};update();put('log',detail);
  if(hosted&&!qb&&!proof&&!qd){
   put('status','공개 화면 · 계좌 상세는 소유자 화면에서 확인하거나 원장 JSON을 여세요.');
   const a=element('a','내 가상계좌 보기 · ChatGPT 로그인');a.href='https://qty-insight-market-workspace.yang-changmo.chatgpt.site/accounts.html';by('metrics').replaceChildren(a);
   put('allocation','원장 연결 후 표시');put('breakdown','선택한 JSON은 이 브라우저에서만 읽습니다.')
  }
 }
 {try{source=await jsonAt('paper-snapshot.json');proof=source.qro.ledger_proof;marks=source.marks;stamp=source.qro.finished_at;qd=source.qd}catch{}}
 by('import').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());const dates=Object.keys(d).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort();const v=d[dates.at(-1)]||d;
 if(v.account&&Array.isArray(v.account.positions)&&Array.isArray(v.transactions)&&v.trade_date){qb=v;active='큐비'}
 else if(d.ledger_proof?.account?.owned&&d.ledger_proof?.account?.inverse&&Array.isArray(d.ledger_proof.new_fills)){proof=d.ledger_proof;marks=d.state?.marks||{};stamp=d.finished_at;active=names[1]}
 else if((d.operational===false&&d.accounts&&Array.isArray(d.rows))||['단기','중기','장기'].every(p=>QD.account(d,p))){qd=d;active=names[3]}else throw Error();render()}catch{put('status','선택한 파일의 원장 형식을 확인할 수 없습니다.')}};render()
}
accounts();
