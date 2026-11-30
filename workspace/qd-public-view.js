'use strict';
// Read-only QD paper-account projection. Never treats historical model fills as observed executions.
window.QTYQDView=(()=>{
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
 const mark=(d,p)=>p.mark_asof===d.market&&Number.isFinite(p.market_price)&&p.market_price>0?p.market_price:null;
 function summary(d,a){
  const prices=a.positions.map(p=>mark(d,p)),stock=prices.every(Number.isFinite)?prices.reduce((s,x,i)=>s+x*a.positions[i].quantity,0):null;
  const cost=a.positions.reduce((s,p)=>s+p.cost,0),nav=Number.isFinite(a.nav)&&Number.isFinite(stock)&&Math.abs(a.nav-(a.cash+stock))<0.01?a.nav:null;
  return {stock:nav===null?null:stock,nav,cost,pnl:nav===null?null:stock-cost,realized:a.realized_pnl};
 }
 const posHeaders=['종목명 · 코드','보유수량','평균매입가 (비용 포함)','평가단가','매입원가','진입 근거','청산 조건','청산 조건 충족 여부','비고'];
 const tradeHeaders=['거래일시 (KST)','종목명 · 코드','구분','수량','매수가 / 매도가','거래금액','모의 비용','진입 근거','청산 조건','청산 조건 충족 여부','비고'];
 const posRows=(d,a)=>a.positions.map(p=>[p.name+' · '+p.code,fmt(p.quantity),fmt(p.average_entry),fmt(mark(d,p)),fmt(p.cost),p.entry_basis,p.exit_condition,status(p.exit_status),p.note||'—']);
 const tradeRows=(a,filter='',side='')=>a.transactions.filter(t=>(!side||t.side===side)&&(!filter||(t.name+' '+t.code).includes(filter))).map(t=>[t.executed_at.slice(0,19).replace('T',' '),t.name+' · '+t.code,t.side==='BUY'?'매수':'매도',fmt(t.quantity),fmt(t.price),fmt(t.amount),fmt(t.fee),t.entry_basis||'—',t.exit_condition||'—',status(t.exit_status),[t.note,t.execution_model].filter(Boolean).join(' · ')||'—']);
 const origin=d=>d?.retrospective?.prospective_performance_eligible===false?'큐디 운영 원장 · 소급 모의거래':'큐디 운영 모의원장';
 const stamp=d=>String(d.recorded_at||d.last_cycle||d.market||'').slice(0,19).replace('T',' ');
 function note(d,a){
  const b=summary(d,a);
  let s='조회용 원장 스냅샷 · '+stamp(d)+' KST · 실제 주문 없음';
  if(b.nav===null)s+=' · QTY 정본 평가가격 미확인';
  if(d.retrospective?.prospective_performance_eligible===false){
   s+=' · 개장 시가 소급 모의매수 (실제 개장 체결·개장 전 발행 미검증, 전향 성과 검증 제외)';
   if(Number.isFinite(a.reference_pnl))s+=' · '+d.retrospective.reference_asof+' 외부 종가 기준 참고 평가손익 '+(a.reference_pnl>0?'+':'')+fmt(a.reference_pnl)+'원 (정본 평가손익 아님)';
  }return s;
 }
 return {account,summary,mark,fmt,status,posHeaders,tradeHeaders,posRows,tradeRows,origin,stamp,note};
})();
