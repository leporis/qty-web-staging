'use strict';
/* Display-only consumer of QRO SINGLE_ACCOUNT_R1; publication approval is owned by QTY.
 * No API fetch, collector, persistence, account mutation or orders. */
window.QTYQROView=(()=>{
 const code=x=>typeof x==='string'&&/^\d{6}$/.test(x),num=x=>typeof x==='number'&&Number.isFinite(x),qty=x=>Number.isSafeInteger(x)&&x>=0,day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x,stamp=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(x)&&day(x.slice(0,10))&&Number.isFinite(Date.parse(x)),record=x=>x&&typeof x==='object'&&!Array.isArray(x),fmt=x=>num(x)?x.toLocaleString('ko-KR'):'—';
 const ts=x=>stamp(x)?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(x)):day(x)?x:'—';
 function project(p,origin){
  if(!record(p?.books)||Object.keys(p.books).length!==1||!Object.hasOwn(p.books,'owned')||!stamp(p.checked)||!day(p.today))return null;
  const b=p.books.owned,s=b?.state;if(!record(s)||typeof b.active!=='boolean'||typeof s.started!=='boolean'||!qty(s.cash)||!record(s.hold)||!record(s.marks)||!record(p.marks)||!Array.isArray(b.events)||!Array.isArray(b.legacy))return null;
  if(s.marked!=null&&!stamp(s.marked))return null;
  if(Object.entries(s.hold).some(([c,q])=>!code(c)||!qty(q)||q===0))return null;
  if(Object.entries(s.marks).some(([c,v])=>!code(c)||!num(v)||v<=0))return null;
  if(Object.entries(p.marks).some(([c,v])=>!code(c)||!record(v)||!num(v.price)||v.price<=0||!stamp(v.at)||Date.parse(v.at)>Date.parse(p.checked)))return null;
  const hold=s.hold,marks={};
  // Reuse the existing QRO menu's newer-quote / stored-mark selection; preserve observation time.
  for(const c of Object.keys(hold)){const q=p.marks[c],newer=q&&(!s.marked||Date.parse(q.at)>=Date.parse(s.marked));const price=newer?q.price:s.marks[c],at=newer?q.at:s.marked;marks[c]={price:num(price)&&price>0&&stamp(at)?price:null,at:stamp(at)?at:null,status:p.quote_status?.[c]||''};}
  const ids=new Set(),fills=[],signals=[];
  for(const e of b.events){if(!record(e)||!Number.isSafeInteger(e.id)||e.id<=0||ids.has(e.id)||!stamp(e.decided)||!record(e.result)||!stamp(e.result.at)||!Array.isArray(e.result.fills)||typeof e.result.status!=='string')return null;ids.add(e.id);
   const r=e.result;signals.push({day:ts(e.decided).slice(0,10),row:[ts(e.decided),e.evidence?.KOSPI?.label??'—',e.evidence?.KOSDAQ?.label??'—',r.status,ts(r.at)]});
   for(const f of r.fills){if(!record(f)||!code(f.code)||!['BUY','SELL'].includes(f.side)||!qty(f.filled))return null;if(!f.filled)continue;if(!num(f.price)||f.price<=0||!qty(f.fee)||!stamp(f.quote_at))return null;
    const amount=Array.isArray(f.levels)&&f.levels.length&&f.levels.every(l=>Array.isArray(l)&&l.length===2&&num(l[0])&&l[0]>0&&qty(l[1]))?f.levels.reduce((n,l)=>n+l[0]*l[1],0):null;
    fills.push({code:f.code,side:f.side,filled:f.filled,price:f.price,amount,fee:f.fee,executed_at:r.at,decided:e.decided,quote_at:f.quote_at,reason:[f.reason,f.expired>0?'부분 체결 '+f.filled+'/'+f.requested:null].filter(Boolean).join(' · '),legacy:false});
   }
  }
  for(const f of b.legacy){if(!record(f)||!day(f.day)||!code(f.code)||!['BUY','SELL'].includes(f.side)||!qty(f.qty_done))return null;if(!f.qty_done)continue;if(!num(f.price)||f.price<=0||!qty(f.fee))return null;fills.push({code:f.code,side:f.side,filled:f.qty_done,price:f.price,amount:f.qty_done*f.price,fee:f.fee,executed_at:f.day,decided:null,quote_at:null,reason:f.note||'',legacy:true});}
  fills.sort((a,b)=>b.executed_at.localeCompare(a.executed_at));signals.sort((a,b)=>b.row[0].localeCompare(a.row[0]));
  const priced=s.started&&Object.keys(hold).every(c=>num(marks[c].price));const stock=priced?Object.entries(hold).reduce((v,[c,q])=>v+q*marks[c].price,0):null,nav=stock===null?null:s.cash+stock;
  return {name:'큐로',origin,day:ts(p.checked)+' KST',checked:p.checked,cash:s.started?s.cash:null,hold:s.started?hold:null,marks,fills:s.started?fills:[],signals,stock,nav,started:s.started,active:b.active,status:p.status||'',scope:'QTY API 조회 범위: 최근 판단 150건 및 과거 종가 모형 최근 150일. 가격의 기준시각은 이전 관측일일 수 있습니다.'};
 }
 function published(qro){const x=qro?.current;if(!record(x)||x.schema!=='QTY_INSIGHT_QRO_SINGLE_ACCOUNT_V1'||x.publication_approved!==true||x.account_revision!=='SINGLE_ACCOUNT_R1'||x.order_execution!==false||!stamp(x.published_at)||!stamp(x.payload?.checked)||Date.parse(x.published_at)<Date.parse(x.payload.checked))return null;return project(x.payload,'큐로 통합계좌 원장 · 공개 승인');}
 function local(p){return project(p,'이 브라우저에서 연 큐로 원장 · 외부 발행 없음');}
 const nameFor=c=>({'122630':'KODEX 레버리지','233740':'KODEX 코스닥150레버리지'}[c]||'종목명 미확인');
 const posHeaders=['종목명','보유수량','평가단가','평가금액','평가손익','평가수익률','가격 기준시각 (KST)','호가 상태'];
 const posRows=a=>Object.entries(a?.hold||{}).map(([c,q])=>[nameFor(c),fmt(q),fmt(a.marks[c]?.price),num(a.marks[c]?.price)?fmt(q*a.marks[c].price):'—','—','—',ts(a.marks[c]?.at),a.marks[c]?.status||'—']);
 const tradeHeaders=['거래일시 (KST)','종목명','구분','수량','매매가격','거래금액','매매비용','실현손익','실현수익률','판단시각 (KST)','호가 기준시각 (KST)','비고'];
 const tradeRows=(a,filter='',side='')=>(a?.fills||[]).filter(f=>(!side||f.side===side)&&(!filter||(nameFor(f.code)+' '+f.code).includes(filter))).map(f=>[ts(f.executed_at),nameFor(f.code),f.side==='BUY'?'매수':'매도',fmt(f.filled),fmt(f.price),fmt(f.amount),fmt(f.fee),'—','—',ts(f.decided),ts(f.quote_at),[f.legacy?'종가 모형':null,f.reason].filter(Boolean).join(' · ')||'—']);
 const signalHeaders=['판단시각 (KST)','KOSPI','KOSDAQ','판단·주문 상태','결과시각 (KST)'];
 function table(headers,records){const t=document.createElement('table'),h=t.createTHead().insertRow();for(const n of headers){const th=document.createElement('th');th.scope='col';th.textContent=n;h.append(th);}const b=t.createTBody();for(const row of records){const r=b.insertRow();for(const v of row)r.insertCell().textContent=String(v??'—');}return t;}
 function archive(parent,qro,open=false){parent.replaceChildren();const p=qro?.ledger_proof;if(!record(p?.account)||!Array.isArray(p.new_fills)||!stamp(qro.finished_at))return false;
  const details=document.createElement('details');details.dataset.qroArchive='';details.open=open;const title=document.createElement('summary');title.textContent='이전 분리계좌 기록 · 현재 계좌에 합산하지 않음';details.append(title);const note=document.createElement('p');note.textContent='과거 영수증 '+ts(qro.finished_at)+' KST · 통합 전 기록만 표시';details.append(note);
  const records=[];for(const mode of ['owned','inverse']){const a=p.account[mode];if(!record(a))continue;const hold=record(a.hold)?Object.entries(a.hold).filter(([c,q])=>code(c)&&qty(q)).map(([c,q])=>nameFor(c)+' '+fmt(q)+'주').join(', '):'—';records.push([mode==='owned'?'기존 owned':'기존 inverse',fmt(a.cash),hold||'보유 없음']);}details.append(table(['이전 모드','기록 현금','기록 잔고'],records));
  const trades=p.new_fills.filter(f=>['owned','inverse'].includes(f?.mode)&&code(f.code)&&qty(f.filled)&&f.filled>0).map(f=>[f.mode,ts(f.executed_at),nameFor(f.code),f.side==='BUY'?'매수':f.side==='SELL'?'매도':'—',fmt(f.filled),fmt(f.price)]);details.append(table(['이전 모드','거래일시 (KST)','종목명','구분','수량','매매가격'],trades));parent.append(details);return true;
 }
 function signals(parent,a){parent.replaceChildren();if(!a)return;const d=document.createElement('details');d.dataset.qroSignals='';const s=document.createElement('summary');s.textContent='판단·주문 기록 ('+a.signals.length+'건 · API 조회 범위)';d.append(s,table(signalHeaders,a.signals.map(x=>x.row)));parent.append(d);}
 const missing=()=>({name:'큐로',origin:'통합계좌 공개 원장 미연결',day:'—',cash:null,unavailable:true});
 return Object.freeze({published,local,missing,nameFor,posHeaders,posRows,tradeHeaders,tradeRows,archive,signals});
})();
