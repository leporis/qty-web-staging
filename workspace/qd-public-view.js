'use strict';
// Read-only QD paper-account projection. Never treats historical model fills as observed executions.

/* Read-only reference returns. Exact position identity, explicit as-of and cost basis.
   Never alters operational marks, trading signals, executions or balances. */
window.QTYPaperReturns=(()=>{
 const terms=Object.freeze({account:'가상계좌',ledger:'가상매매 거래 원장',holdings:'보유종목 평가',assets:'총 평가자산',allocation:'자산 비중',cumulative:'누적손익 / 누적수익률',evaluation:'평가손익 / 평가수익률',realized:'실현손익 / 실현수익률',cash:'현금 잔고',stock:'보유주식 평가액',price:'매매가격',amount:'거래금액',fee:'매매비용'});
 const finite=x=>typeof x==='number'&&Number.isFinite(x),positive=x=>finite(x)&&x>0,integer=x=>Number.isSafeInteger(x)&&x>=0;
 const fmt=x=>finite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
 const signed=x=>finite(x)?(x>0?'+':'')+fmt(x):'—';
 const pct=x=>finite(x)?(x>0?'+':'')+x.toFixed(2)+'%':'—';
 const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
 function ref(perf,key,positions,cash){
  if(perf?.schema!=='QTY_INSIGHT_REFERENCE_PERFORMANCE_V1'||perf.kind!=='REFERENCE_CLOSE_NOT_OPERATIONAL_MARK'||!day(perf.asof))return null;
  const v=perf.accounts?.[key];if(!v||v.cash!==cash||!positive(v.initial_capital)||!Array.isArray(positions)||!Array.isArray(v.positions)||positions.length!==v.positions.length)return null;
  const asof=v.asof??perf.asof;if(!day(asof)||asof>perf.asof)return null;
  const marks=new Map(v.positions.map(p=>[p.code,p]));if(marks.size!==v.positions.length||new Set(positions.map(p=>p.code)).size!==positions.length)return null;
  for(const p of positions){const m=marks.get(p.code);if(!m||!integer(p.quantity)||p.quantity===0||!positive(p.cost)||m.quantity!==p.quantity||m.cost!==p.cost||!positive(m.close))return null}
  return {asof,initial:v.initial_capital,marks,reference:true};
 }
 const mark=(r,p)=>r?.marks?.get(p.code)?.close??null;
 function position(p,price){const value=positive(price)&&integer(p.quantity)?price*p.quantity:null;const pnl=finite(value)&&positive(p.cost)?value-p.cost:null;return {value,pnl,rate:finite(pnl)?100*pnl/p.cost:null};}
 function summary(positions,cash,getPrice,initial=null){
  const rows=positions.map(p=>position(p,getPrice(p)));
  const cost=positions.every(p=>positive(p.cost))?positions.reduce((n,p)=>n+p.cost,0):null;
  const stock=rows.every(r=>finite(r.value))?rows.reduce((n,r)=>n+r.value,0):null;
  const pnl=finite(stock)&&finite(cost)?stock-cost:null,nav=finite(stock)&&finite(cash)?stock+cash:null,cumulative=finite(nav)&&positive(initial)?nav-initial:null;
  return {stock,cost,pnl,nav,rate:positive(cost)&&finite(pnl)?100*pnl/cost:null,cumulative,cumulativeRate:finite(cumulative)?100*cumulative/initial:null};
 }
 function qbSale(d,t,perf){if(t.side!=='매도'||perf?.qb_sales?.trade_date!==d.trade_date||!Array.isArray(perf.qb_sales.rows))return null;
  const m=perf.qb_sales.rows.filter(r=>r.code===t.code&&r.quantity===t.quantity&&r.price===t.price&&r.amount===t.amount);if(m.length!==1||!positive(m[0].cost)||!positive(t.amount)||t.amount!==t.quantity*t.price)return null;
  return {cost:m[0].cost,pnl:t.amount-m[0].cost,rate:100*(t.amount-m[0].cost)/m[0].cost};
 }
 function qbRealized(d,perf){const sells=d.transactions.filter(t=>t.side==='매도');if(!sells.length)return {pnl:0,rate:null};const r=sells.map(t=>qbSale(d,t,perf));if(r.some(x=>!x))return null;const cost=r.reduce((n,t)=>n+t.cost,0),pnl=r.reduce((n,t)=>n+t.pnl,0);return {pnl,rate:100*pnl/cost};}
 const qbHeaders=['종목명','보유수량','평균매입가','매입원가','전 거래일 종가 (참고)','평가금액','평가손익 (비용 전)','평가수익률 (비용 전)','평가일','원장 판단','비고'];
 function qbPositions(d,r){return d.account.positions.map(p=>{const price=mark(r,p),v=position(p,price);return [p.name,fmt(p.quantity),fmt(p.average_entry),fmt(p.cost),fmt(price),fmt(v.value),signed(v.pnl),pct(v.rate),r?.asof||'미확인',p.decision||'—',p.note||'—']});}
 const qbTradeHeaders=['거래일','종목명','구분','수량',terms.price,terms.amount,'매도분 매입원가','실현손익 (비용 전)','실현수익률 (비용 전)','비고'];
 function qbTrades(d,perf,search='',side=''){return d.transactions.filter(t=>(!side||(t.side==='매수'?'BUY':'SELL')===side)&&(!search||(t.name+' '+t.code).includes(search))).map(t=>{const v=qbSale(d,t,perf);return [d.trade_date,t.name,t.side,fmt(t.quantity),fmt(t.price),fmt(t.amount),fmt(v?.cost),signed(v?.pnl),pct(v?.rate),t.note||'—']});}
 function qbHistoryRows(q,perf,search=''){
  const d=q?.ledger,h=q?.history;if(!d)return [];
  const fallback=()=>qbTrades(d,perf,search);
  if(!Array.isArray(h)||!h.length||h.at(-1)?.trade_date!==d.trade_date||JSON.stringify(h.at(-1)?.transactions)!==JSON.stringify(d.transactions))return fallback();
  if(!h.every((x,i)=>day(x.trade_date)&&(!i||x.trade_date>h[i-1].trade_date)&&Array.isArray(x.transactions)&&Array.isArray(x.sale_costs)&&x.transactions.every(t=>typeof t.name==='string'&&typeof t.code==='string'&&['매수','매도'].includes(t.side)&&integer(t.quantity)&&t.quantity>0&&positive(t.price)&&t.amount===t.quantity*t.price)))return fallback();
  return h.slice().reverse().flatMap(x=>qbTrades(x,{qb_sales:{trade_date:x.trade_date,rows:x.sale_costs}},search));
 }
 return Object.freeze({terms,fmt,signed,pct,ref,mark,position,summary,qbSale,qbRealized,qbHeaders,qbPositions,qbTradeHeaders,qbTrades,qbHistoryRows});
})();

window.QTYQDView=(()=>{
 const P=window.QTYPaperReturns;
 const periods=['단기','중기','장기'];
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
 const labels={MET:'충족',NOT_MET:'미충족',UNKNOWN:'판정 불가',WAIT:'판정 대기'};
 const codeOK=x=>typeof x==='string'&&/^[0-9A-Za-z]{6}$/.test(x);
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 const textOK=x=>typeof x==='string';
 const status=x=>labels[x]||'판정 불가';
 function account(d,period){
  if(d?.schema!=='QTY_QD_PANEL_V1'||d.operational!==true||d.order_execution!==false||!periods.includes(period))return null;
  const a=d.accounts?.[period];
  if(!a||!integer(a.cash)||!Array.isArray(a.positions)||!Array.isArray(a.transactions)||!Number.isFinite(a.realized_pnl))return null;
  const codes=new Set();
  for(const p of a.positions){if(!codeOK(p.code)||codes.has(p.code)||!integer(p.quantity)||!p.quantity||!Number.isFinite(p.cost)||p.cost<0||!Number.isFinite(p.average_entry)||!textOK(p.name)||!textOK(p.entry_basis)||!textOK(p.exit_condition))return null;codes.add(p.code)}
  for(const t of a.transactions){if(t.actual_order!==false||t.period!==period||!codeOK(t.code)||!['BUY','SELL'].includes(t.side)||!integer(t.quantity)||!t.quantity||!Number.isFinite(t.price)||t.price<=0||!Number.isFinite(t.amount)||!integer(t.fee)||!textOK(t.executed_at)||!textOK(t.name))return null}
  return a;
 }
 const mark=(d,p,r=null)=>r?P.mark(r,p):p.mark_asof===d.market&&Number.isFinite(p.market_price)&&p.market_price>0?p.market_price:null;
 function summary(d,a,r=null){
  if(r)return {...P.summary(a.positions,a.cash,p=>mark(d,p,r),r.initial),realized:a.realized_pnl,asof:r.asof,reference:true};
  const prices=a.positions.map(p=>mark(d,p)),stock=prices.every(Number.isFinite)?prices.reduce((s,x,i)=>s+x*a.positions[i].quantity,0):null;
  const cost=a.positions.reduce((s,p)=>s+p.cost,0),nav=Number.isFinite(a.nav)&&Number.isFinite(stock)&&Math.abs(a.nav-(a.cash+stock))<0.01?a.nav:null;
  return {stock:nav===null?null:stock,nav,cost,pnl:nav===null?null:stock-cost,rate:nav===null||cost<=0?null:100*(stock-cost)/cost,realized:a.realized_pnl,asof:d.market,reference:false};
 }
 const posHeaders=['종목명','보유수량','평균매입가 (비용 포함)','매입원가','평가단가','평가금액','평가손익','평가수익률','평가일','진입 근거','청산 조건','청산 조건 충족 여부','비고'];
 const tradeHeaders=['거래일시 (KST)','종목명','구분','수량',P.terms.price,P.terms.amount,P.terms.fee,'실현손익','실현수익률','진입 근거','청산 조건','청산 조건 충족 여부','비고'];
 const posRows=(d,a,r=null)=>a.positions.map(p=>{const price=mark(d,p,r),v=P.position(p,price);return [p.name,fmt(p.quantity),fmt(p.average_entry),fmt(p.cost),fmt(price),fmt(v.value),P.signed(v.pnl),P.pct(v.rate),r?r.asof+' (참고)':p.mark_asof||'미확인',p.entry_basis,p.exit_condition,status(p.exit_status),p.note||'—']});
 const tradeRows=(a,filter='',side='')=>a.transactions.filter(t=>(!side||t.side===side)&&(!filter||(t.name+' '+t.code).includes(filter))).map(t=>[t.executed_at.slice(0,19).replace('T',' '),t.name,t.side==='BUY'?'매수':'매도',fmt(t.quantity),fmt(t.price),fmt(t.amount),fmt(t.fee),'—','—',t.entry_basis||'—',t.exit_condition||'—',status(t.exit_status),[t.note,t.execution_model].filter(Boolean).join(' · ')||'—']);
 const origin=d=>d?.retrospective?.prospective_performance_eligible===false?'큐디 가상매매 원장 · 소급 모의거래':'큐디 가상매매 원장';
 const stamp=d=>String(d.recorded_at||d.last_cycle||d.market||'').slice(0,19).replace('T',' ');
 function note(d,a,r=null){
  const b=summary(d,a,r);
  let s='조회용 원장 스냅샷 · '+stamp(d)+' KST · 실제 주문 없음';
  if(r)s+=' · '+r.asof+' 정규장 참고 종가 평가 (운영 정본 미확정, 매수비용 포함)';
  else if(b.nav===null)s+=' · QTY 정본 평가가격 미확인';
  else s+=' · 원장 평가일 '+d.market+' (최신 전 거래일 여부 별도 확인)';
  if(d.retrospective?.prospective_performance_eligible===false){
   s+=' · 개장 시가 소급 모의매수 (실제 개장 체결·개장 전 발행 미검증, 전향 성과 검증 제외)';
   if(!r&&Number.isFinite(a.reference_pnl))s+=' · '+d.retrospective.reference_asof+' 외부 종가 기준 참고 평가손익 '+(a.reference_pnl>0?'+':'')+fmt(a.reference_pnl)+'원 (정본 평가손익 아님)';
  }return s;
 }
 return {account,summary,mark,fmt,status,posHeaders,tradeHeaders,posRows,tradeRows,origin,stamp,note};
})();
