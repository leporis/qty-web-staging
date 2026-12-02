'use strict';
const by=id=>document.getElementById(id);
function put(id,text){by(id).textContent=text}
function element(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function button(title,fn,active=false){const b=element('button',title);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',String(active));return b}
function money(n){return Number.isFinite(n)?n.toLocaleString('ko-KR')+'원':'자료 없음'}
async function jsonAt(path){const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);return r.json()}
const hosted=location.hostname.endsWith('github.io'),QD=window.QTYQDView,QRO=window.QTYQROView,P=window.QTYPaperReturns;
function qbPublished(q){
 const d=q?.ledger,a=d?.account;
 const int=n=>Number.isSafeInteger(n)&&n>=0, code=x=>typeof x==='string'&&/^[0-9A-Za-z]{6}$/.test(x), str=x=>typeof x==='string', price=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
 if(d?.source!=='GOOGLE_DRIVE_DIRECT'||!str(d.trade_date)||!/^\d{4}-\d{2}-\d{2}$/.test(d.trade_date)||!str(d.status)||!a||!int(a.cash)||a.cash!==q.cash||!int(a.initial_capital)||!int(a.opening_cash)||!int(a.sale_proceeds)||!int(a.purchase_amount)||!int(a.position_cost)||!Array.isArray(a.positions)||!Array.isArray(d.transactions)||d.transactions.length!==q.transactions||!str(a.valuation_status))return null;
 const codes=new Set();
 for(const p of a.positions){if(!code(p.code)||codes.has(p.code)||!str(p.name)||!int(p.quantity)||!p.quantity||!int(p.cost)||!price(p.average_entry)||!(p.market_price===null||price(p.market_price))||!str(p.decision)||!str(p.note))return null;codes.add(p.code)}
 for(const t of d.transactions){if(!code(t.code)||!str(t.name)||!['매수','매도'].includes(t.side)||!int(t.quantity)||!t.quantity||!price(t.price)||!int(t.amount)||t.amount!==t.quantity*t.price||!str(t.note))return null}
 if(!int(a.booked_costs??0)||d.transactions.some(t=>t.fee!=null&&!int(t.fee))||d.transactions.reduce((sum,t)=>sum+(t.fee??0),0)!==(a.booked_costs??0))return null;
 if(a.positions.reduce((s,p)=>s+p.cost,0)!==a.position_cost||d.transactions.filter(t=>t.side==='매도').reduce((s,t)=>s+t.amount,0)!==a.sale_proceeds||d.transactions.filter(t=>t.side==='매수').reduce((s,t)=>s+t.amount,0)!==a.purchase_amount||a.opening_cash+a.sale_proceeds-a.purchase_amount-(a.booked_costs??0)!==a.cash)return null;
 return d;
}
function table(id,cols,rows,empty){
 const dest=by(id);dest.replaceChildren();
 const t=document.createElement('table'),head=t.createTHead().insertRow();cols.forEach(c=>head.append(element('th',c)));const body=t.createTBody();
 if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=cols.length;cell.textContent=empty}rows.forEach(r=>{const tr=body.insertRow();r.forEach(v=>tr.append(element('td',String(v??'—'))))});dest.append(t)
}
async function accounts(){
 let source={},qb=null,qd=null,qro=null,legacySource=null,active='큐비',filter='';
 const keyList=['qb','qro','qd-short','qd-medium','qd-long'];
 const names=['큐비','큐로','큐디 · 단기','큐디 · 중기','큐디 · 장기'];
 let oldRoute=/^#qro-(owned|inverse)$/.test(location.hash);active=names[keyList.indexOf(oldRoute?'qro':location.hash.slice(1))]||names[0];
 const archive=document.createElement('div'),signals=document.createElement('div');archive.className=signals.className='qty-account-table';by('log').parentElement.after(signals,archive);
 function render(){
  window.history.replaceState(null,'','#'+keyList[names.indexOf(active)]);
  document.querySelectorAll('a[href^="accounts.html"]').forEach(a=>a.href='accounts.html'+location.hash);
  const period=active.split(' · ')[1],qa=active.startsWith('큐디')?QD.account(qd,period):null;
  const pr=qa?P.ref(source.display_performance,'qd-'+period,qa.positions,qa.cash):null,qr=pr&&qd.market<=pr.asof?pr:null;
  const qs=qa?QD.summary(qd,qa,qr):null,br=active==='큐비'&&qb?P.ref(source.display_performance,'qb',qb.account.positions,qb.account.cash):null,bs=active==='큐비'&&qb?P.summary(qb.account.positions,qb.account.cash,p=>P.mark(br,p),qb.account.initial_capital):null,real=active==='큐비'&&qb?P.qbRealized(qb,source.display_performance):null;
  by('tabs').replaceChildren(...names.map(n=>{
   const b=button(n,()=>{active=n;filter='';render()},n===active);
   const label=n==='큐비'?money(qb?.account?.cash??source.qb?.cash):n==='큐로'?(qro?money(qro.cash):'통합계좌 원장 미연결'):(QD.account(qd,n.split(' · ')[1])?money(QD.account(qd,n.split(' · ')[1]).cash):qd?'사전검증 · 후보 '+(qd.rows||[]).filter(r=>r.period===n.split(' · ')[1]).length+'건':'자료 미수신');
   b.append(element('small',label));return b
  }));
  let cash=null,hold=[],fills=[],time='',origin='',note='',detail='',history='',allocation='';
  if(active==='큐비'){
   const d=qb;cash=d?.account?.cash??source.qb?.cash;origin=d?(d.source==='GOOGLE_DRIVE_DIRECT'?'큐비 · Google Drive 원장':'QTY 큐비 일별 원장'):source.qb?'큐비 계좌 적용 결과 영수증':'운영 원장 미수신';
   time=d?.trade_date||(source.qb?'2026-11-30 · 실행 영수증':'');detail=d?'거래내역 '+(d===source.qb?.ledger?P.qbHistoryRows(source.qb,source.display_performance).length:(d.transactions?.length??'미제공'))+'건'+(d.source==='GOOGLE_DRIVE_DIRECT'?' · '+(br?br.asof+' 정규장 참고 종가 · 운영 정본 미확정 · 비용 전':'정규장 종가 미확정 · 평가손익 유보'):''):source.qb?'영수증 집계 '+source.qb.transactions+'건 · 개별 거래 미수록':'';
   hold=(d?.account?.positions||[]).map(p=>[p.name,p.code,p.quantity,p.average_entry,P.mark(br,p),p.cost]);
   fills=(d?.transactions||[]).map(t=>[t.name,t.code,t.side,t.quantity,t.price,t.amount,t.note]);
   note=d?.account?'원장에 기록된 보유종목이 없습니다.':'잔고 상세 미수신';history=d?.transactions?'해당 거래 없음':'개별 체결내역 미수신';
  }else if(active==='큐로'){
   cash=qro?.cash;origin=qro?.origin||'통합계좌 공개 원장 미연결';time=qro?.day||'';
   hold=Object.entries(qro?.hold||{}).map(([code,q])=>['—',code,q,null,qro.marks[code]?.price,null]);fills=qro?.fills||[];
   note=qro?(qro.started?'해당 계좌 보유종목 없음':'계좌 시작 전'):'통합계좌 잔고 미연결';history=qro?'조회 범위 내 해당 거래 없음':'통합계좌 거래 원장 미연결';detail=qro?qro.scope+' · '+qro.status:'이전 분리계좌 영수증은 현재 계좌와 별도 보존합니다.';
   if(qro?.nav>0)allocation='주식 '+(qro.stock/qro.nav*100).toFixed(2)+'% · 현금 '+(qro.cash/qro.nav*100).toFixed(2)+'%';
  }else{
   const period=active.split(' · ')[1];if(qa){cash=qa.cash;origin=QD.origin(qd);time=QD.stamp(qd);note='해당 계좌 보유종목 없음';history='해당 거래 없음';detail=QD.note(qd,qa,qr);hold=qa.positions.map(p=>[p.name,p.code,p.quantity,p.average_entry,QD.mark(qd,p,qr),p.cost]);fills=QD.tradeRows(qa)}else{origin=qd?'큐디 R3 사전검증 후보 원장':'운영 원장 미수신';time=qd?.market||'';note=qd?.message||'운영 원장 미수신';history=note;detail=qd?'해당 기간 진입 후보 '+(qd.rows||[]).filter(r=>r.period===period).length+'건 · 운영 전':'';}
  }
  put('side',origin);put('meta',active);put('asof',time);put('status',origin+(time?' · '+time:''));put('metrics',active.startsWith('큐디')&&!qa?'자동 체결 전':'현금 '+money(cash));put('breakdown',detail);put('allocation',(allocation?allocation+' · ':'')+'검증된 누적 성과 시계열 미수신');
  const complete=qa?true:active==='큐로'?!!qro?.hold:active==='큐비'&&!!qb?.account;
  const priced=complete&&hold.every(h=>Number.isFinite(h[4])&&Number.isFinite(h[2]));
  const stock=qa?qs.stock:bs?bs.stock:priced?hold.reduce((v,h)=>v+h[2]*h[4],0):null;
  const total=qa?qs.nav:bs?bs.nav:priced&&Number.isFinite(cash)?stock+cash:null;
  const profit=qa?qs.pnl:bs?bs.pnl:null,result=qs||bs;
  const num=n=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'—';
  put('value-total-label',P.terms.assets+(br||qr?' (참고)':''));put('value-evaluation-label',P.terms.evaluation+(bs?' (비용 전)':''));put('value-total',num(total));put('value-cash',num(cash));put('value-stock',stock===null?'—':money(stock));put('value-count',complete?hold.length+'종목':'—');put('value-pnl',profit===null?'—':P.signed(profit)+'원');
  put('value-rate',P.pct(result?.rate));put('value-date',br?br.asof+' 참고 종가':qa?(qs.asof+(qr?' 참고 종가':' 원장 평가일')):'종가/원가 미확인');
  put('value-cumulative',P.signed(result?.cumulative)+(Number.isFinite(result?.cumulative)?'원':'')+' / '+P.pct(result?.cumulativeRate)+(bs?(source.qb?.history?.some(h=>h.transactions.some(t=>Number.isFinite(t.fee)&&t.fee>0))?' (기록 비용 반영)':' (비용 전)'):''));
  put('value-realized',P.signed(real?.pnl??qs?.realized)+(Number.isFinite(real?.pnl??qs?.realized)?'원':'')+(real?' / '+P.pct(real.rate)+' (당일 · 비용 전)':qa?' / — (누적)':''));
  by('alloc-box').hidden=!(total>0);by('alloc-bar').style.width=total>0?(100*stock/total)+'%':'0';
  put('allocation',Number.isFinite(stock)&&Number.isFinite(cash)&&total>0?'주식 '+(100*stock/total).toFixed(2)+'% · 현금 '+(100*cash/total).toFixed(2)+'%':'자산 비중 미확인');
  table('holdings',['종목명','수량','평균매입가','평가단가','매입원가'],hold.map(h=>[h[0],...h.slice(2)]),note);put('total',hold.length?'보유종목 '+hold.length+'종목':'');
  if(active==='큐로'){by('asof').parentElement.querySelector('h2').textContent=P.terms.holdings;table('holdings',QRO.posHeaders,QRO.posRows(qro),note);}else if(qa){by('asof').parentElement.querySelector('h2').textContent=P.terms.holdings;table('holdings',QD.posHeaders,QD.posRows(qd,qa,qr),note);}else if(active.startsWith('큐디')&&qd){
   const rows=qd.rows.filter(r=>r.period===active.split(' · ')[1]);
   by('asof').parentElement.querySelector('h2').textContent='진입 후보 · 청산 조건';
   table('holdings',['종목명','진입 근거','청산 조건','판정'],rows.map(r=>[r.name,r.entry_basis,r.exit_condition,r.note]),'이 기간의 검증 원장에 등록된 후보가 없습니다.');
  }else {by('asof').parentElement.querySelector('h2').textContent=P.terms.holdings;if(active==='큐비'&&qb)table('holdings',P.qbHeaders,P.qbPositions(qb,br),note);}
  const control=document.createElement('input');control.type='search';control.placeholder='종목명 검색';control.setAttribute('aria-label',control.placeholder);control.value=filter;by('filter').replaceChildren(control);
  function update(){if(active==='큐로')table('trades',QRO.tradeHeaders,QRO.tradeRows(qro,filter),history);else if(qa)table('trades',QD.tradeHeaders,QD.tradeRows(qa,filter),history);else if(active==='큐비'&&qb)table('trades',P.qbTradeHeaders,(qb===source.qb?.ledger?P.qbHistoryRows(source.qb,source.display_performance,filter):P.qbTrades(qb,source.display_performance,filter)),history);else table('trades',['종목명','구분','수량',P.terms.price,P.terms.amount,'비고'],fills.filter(row=>row.join(' ').includes(filter)).map(row=>[row[0],...row.slice(2)]),history)}
  control.oninput=()=>{filter=control.value;update()};update();put('log',detail);
  archive.hidden=signals.hidden=active!=='큐로';if(active==='큐로'){QRO.archive(archive,legacySource,oldRoute);QRO.signals(signals,qro);oldRoute=false;}
  if(hosted&&!qb&&!qro&&!legacySource&&!qd){
   put('status','공개 화면 · 계좌 상세는 소유자 화면에서 확인하거나 원장 JSON을 여세요.');
   const a=element('a','내 가상계좌 보기 · ChatGPT 로그인');a.href='https://qty-insight-market-workspace.yang-changmo.chatgpt.site/accounts.html';by('metrics').replaceChildren(a);
   put('allocation','원장 연결 후 표시');put('breakdown','선택한 JSON은 이 브라우저에서만 읽습니다.')
  }
 }
 {try{source=await jsonAt('paper-snapshot.json');legacySource=source.qro;qro=QRO.published(source.qro);qd=source.qd;qb=qbPublished(source.qb)}catch{}}
 by('import').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());const dates=Object.keys(d).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort();const v=d[dates.at(-1)]||d;
 if(v.account&&Array.isArray(v.account.positions)&&Array.isArray(v.transactions)&&v.trade_date){source.display_performance=null;qb=v;active='큐비'}
 else if(QRO.local(d)){qro=QRO.local(d);active=names[1]}
 else if(d.ledger_proof?.account?.owned&&d.ledger_proof?.account?.inverse&&Array.isArray(d.ledger_proof.new_fills)){legacySource=d;oldRoute=true;active=names[1]}
 else if((d.operational===false&&d.accounts&&Array.isArray(d.rows))||['단기','중기','장기'].every(p=>QD.account(d,p))){source.display_performance=null;qd=d;active=names[2]}else throw Error();render()}catch{put('status','선택한 파일의 원장 형식을 확인할 수 없습니다.')}};render()
}
accounts();
