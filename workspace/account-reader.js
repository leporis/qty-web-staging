'use strict';
// The Stitch export supplies every component and text-node position.
// Both the design sample and the QTY adapter use these same nodes.
(async function(){
 const keyList=['qb','qro','qd-short','qd-medium','qd-long'];
 const detail='account-detail.html',QD=window.QTYQDView,QRO=window.QTYQROView,P=window.QTYPaperReturns;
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
 const nodes=[],blocks=new Map(),walker=document.createTreeWalker(document.body,NodeFilter.SHOW_COMMENT);
 while(walker.nextNode()){
  const comment=walker.currentNode,key=comment.data.trim();
  if(key.startsWith('qty-field-'))nodes[Number(key.slice(10))]=comment.nextSibling;
  else if(comment.nextElementSibling)blocks.set(key,comment.nextElementSibling);
 }
 const spacing=nodes.map(n=>[n.nodeValue.match(/^\s*/)[0],n.nodeValue.match(/\s*$/)[0]]);
 const original=nodes.map(n=>n.textContent.trim());
 const parent=i=>nodes[i].parentElement;
 function block(prefix){return [...blocks].find(([name])=>name.startsWith(prefix))?.[1]}
 function apply(values){nodes.forEach((node,i)=>{node.nodeValue=spacing[i][0]+(values[i]??'—')+spacing[i][1]})}
 function click(el,fn){if(!el)return;el.onclick=e=>{e.preventDefault();fn()};if(!el.matches('a,button,input,select')){el.tabIndex=0;el.setAttribute('role','button');el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}}}}
 function action(i,fn){click(parent(i).closest('button,a')||parent(i),fn)}
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'—';
 const dateOf=p=>p.title.slice(0,10),clock=p=>p?.title?.slice(11,16)||'—';
 const lines=p=>(p?.body||'').split(/\n+|(?<=다\.)\s+/).map(s=>s.trim()).filter(s=>s&&!/^\[|^관측시각|^기준시각/.test(s));
 const gotoDetail=()=>location.assign(detail+location.hash);
 const data=()=>original.map((v,i)=>parent(i).closest('.material-symbols-outlined')?v:'');
 function put(arr,start,...values){values.forEach((v,i)=>arr[start+i]=String(v??'—'))}
 function copy(arr,...indices){for(const i of indices)arr[i]=original[i]}
 async function fetchJSON(path){const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(r.status);return r.json()}
 const sample=new URLSearchParams(location.search).get('input')==='stitch';
 if(sample){apply(original);document.title='스티치 디자인 예시 · QTY';document.documentElement.removeAttribute('data-pending');return}
 function common(arr){
  put(arr,0,'QTY','Insight','마켓 브리핑','가상계좌 관리','브리핑 원문','원장 상세','QTY 가상매매',original[7],'조회 전용','QTY','KST','발행 자료');
  put(arr,15,'워크스페이스');put(arr,18,'종합 시황 브리핑');put(arr,20,'브리핑 원문');put(arr,22,'원장 상세');put(arr,24,'가상계좌 관리');put(arr,25,'QTY 가상계좌');
  for(const [j,n] of ['큐비','큐로','큐디'].entries()){put(arr,27+j*4,n,P.terms.account,'','');click(parent(27+j*4),()=>location.assign('accounts.html?owner='+j))}
  disableDecoration(document.querySelector('aside [class*="94%"]'));put(arr,39,'데이터 출처','QTY');for(const a of document.querySelectorAll('[data-path]'))a.href=({'market-briefing':'index.html','virtual-accounts':'accounts.html','quotes-chart':'briefing-detail.html','quick-order':'account-detail.html'})[a.dataset.path];
  for(const i of [6,12,13])action(i,gotoDetail);
 }
 function disableDecoration(el){if(el)el.style.visibility='hidden'}
 function showRows(key,count,max){for(let j=1;j<=max;j++){const el=block(key+j);if(el)el.hidden=j>count;if(el)el.style.display=j>count?'none':''}}
 function chooseRows(posts){return posts.filter(p=>typeof p.body==='string'&&typeof p.title==='string'&&typeof p.category==='string').sort((a,b)=>b.title.slice(0,16).localeCompare(a.title.slice(0,16)))}
 async function accounts(){
  const s=await fetchJSON('paper-snapshot.json'),qb=qbPublished(s.qb),qro=QRO.published(s.qro),oldRoute=/^#qro-(owned|inverse)$/.test(location.hash);
  const owner=Number(new URLSearchParams(location.search).get('owner'));
  const initial=keyList.indexOf(oldRoute?'qro':location.hash.slice(1));
  let active=initial>=0?initial:([0,1,2][owner]??0),search='',side='';
  const perf=s.display_performance;
  const qbRef=qb?P.ref(perf,'qb',qb.account.positions,qb.account.cash):null;
  const qdRef=(period,a)=>{const r=P.ref(perf,'qd-'+period,a.positions,a.cash);return r&&s.qd.market<=r.asof?r:null};
  const accounts=[(qb?{name:'큐비',qbLedger:qb,cash:qb.account.cash,hold:Object.fromEntries(qb.account.positions.map(p=>[p.code,p.quantity])),marks:Object.fromEntries(qb.account.positions.map(p=>[p.code,{price:P.mark(qbRef,p)}])),fills:qb.transactions.map(t=>({...t,side:t.side==='매수'?'BUY':'SELL',filled:t.quantity,executed_at:''})),origin:'큐비 · Google Drive 원장',day:qb.trade_date}:{name:'큐비',cash:s.qb.cash,count:s.qb.transactions,origin:'큐비 운영 영수증',day:'2026-11-30'}),{...(qro||QRO.missing()),qro:true},...['단기','중기','장기'].map(period=>{const qa=QD.account(s.qd,period);return qa?{name:'큐디 · '+period,qdAccount:qa,cash:qa.cash,hold:Object.fromEntries(qa.positions.map(p=>[p.code,p.quantity])),fills:qa.transactions.map(t=>({...t,filled:t.quantity})),origin:QD.origin(s.qd),day:QD.stamp(s.qd)}:{name:'큐디 · '+period,candidates:(s.qd?.rows||[]).filter(r=>r.period===period),origin:'큐디 사전검증 후보',day:s.qd?.market||'—'}})];
  // Preserve the original five Stitch cards; QRO is one account.
  const group=block('Virtual Account Multi');group.dataset.qtyiAccountCount='5';
  const ledger=block('Execution-Grade');
  const cleanTable=document.createElement('div');cleanTable.className='qty-account-table';ledger.after(cleanTable);ledger.style.display='none';
  const originalFills=block('Execution 1').closest('table'),qdFills=document.createElement('div');qdFills.className='qty-account-table candidate-table qd-ledger-table';originalFills.after(qdFills);qdFills.hidden=true;
  const qdNote=document.createElement('p');qdNote.className='qd-snapshot-note';block('Title Row').after(qdNote);qdNote.hidden=true;
  const qroArchive=document.createElement('div'),qroSignals=document.createElement('div');qroArchive.className=qroSignals.className='qty-account-table candidate-table';qdFills.after(qroSignals,qroArchive);qroArchive.hidden=qroSignals.hidden=true;QRO.archive(qroArchive,s.qro,oldRoute);QRO.signals(qroSignals,qro);
  function rows(columns,records,empty,dest=cleanTable){
   dest.replaceChildren();
   if(!records.length){const message=document.createElement('p');message.textContent=empty;dest.append(message);return}
   const table=document.createElement('table'),headers=table.createTHead().insertRow();
   for(const name of columns){const th=document.createElement('th');th.textContent=name;headers.append(th)}
   const body=table.createTBody();for(const record of records){const tr=body.insertRow();for(const value of record)tr.insertCell().textContent=value}
   dest.append(table)
  }
  function visible(node,on){node.style.display=on?'':'none'}
  group.classList.add('qty-six-accounts');
  function render(){
   const v=data();common(v);
   history.replaceState(null,'','#'+keyList[active]);
   document.querySelectorAll('a[href="account-detail.html"]').forEach(a=>a.href=detail+location.hash);
   const a=accounts[active],qa=a.qdAccount,qr=qa?qdRef(['단기','중기','장기'][active-2],qa):null,qs=qa?QD.summary(s.qd,qa,qr):null,bs=a.qbLedger?P.summary(a.qbLedger.account.positions,a.cash,p=>P.mark(qbRef,p),a.qbLedger.account.initial_capital):null,br=a.qbLedger?P.qbRealized(a.qbLedger,perf):null,holds=Object.entries(a.hold||{}),known=!!a.hold,marks=qa?Object.fromEntries(qa.positions.map(p=>[p.code,{price:QD.mark(s.qd,p,qr)??undefined}])):(a.qro||a.qbLedger)? a.marks||{}:s.marks,values=holds.map(([code,q])=>Number.isFinite(marks[code]?.price)?q*marks[code].price:null),stock=qa?qs.stock:known&&values.every(Number.isFinite)?values.reduce((x,y)=>x+y,0):null;
   const total=qa?qs.nav:bs?bs.nav:Number.isFinite(stock)&&Number.isFinite(a.cash)?a.cash+stock:null,weight=total?100*stock/total:null;
   const result=qs||bs,initialCapital=a.qbLedger?.account.initial_capital??qr?.initial??null,valuationDate=qa?(qs.asof+(qr?' 참고 종가':' 원장 평가일')):a.qbLedger?(qbRef?qbRef.asof+' 참고 종가':'종가 미확인'):'원장 가격 기준';
   const displayName=code=>(qa?.positions||a.qbLedger?.account.positions||[]).find(p=>p.code===code)?.name||QRO.nameFor(code);
   const ordered=holds.map(([code],j)=>({name:displayName(code),value:values[j]})).filter(x=>Number.isFinite(x.value)).sort((x,y)=>y.value-x.value);
   const legendPositions=ordered.length<=4?ordered:[...ordered.slice(0,3),{name:'기타 보유종목',value:ordered.slice(3).reduce((n,x)=>n+x.value,0)}];
   qdNote.hidden=!qa&&!a.qro&&!a.qbLedger;qdNote.textContent=qa?QD.note(s.qd,qa,qr):a.qbLedger?('Google Drive 직접 수신 · '+a.day+' 원장 · 실제 주문 없음 · '+(qbRef?valuationDate+' 평가 (운영 정본 미확정, 비용 전)':'정규장 종가 미확정 · 평가손익 유보')+' · 매도는 원장 모의체결 기록 기준 (접수시각 미입증)'):a.qro?(qro?(qro.started?qro.scope:'계좌 시작 전')+' · '+qro.day+' · '+qro.status:'QTY 시장 판단 엔진과 연동되는 통합계좌의 공개 원장 미연결. 이전 분리계좌 영수증은 과거 기록에서만 조회합니다.'):'';qroArchive.hidden=qroSignals.hidden=!a.qro;
   put(v,41,'QTY 가상매매',original[42],a.origin,'원장 유형',a.candidates?'사전검증':P.terms.account,'기준일',a.day);
   accounts.forEach((x,j)=>{const value=fmt(x.cash),desc=x.unavailable?'원장 미연결':x.candidates?'후보 '+x.candidates.length+'건':'현금 잔고';const el=block('Account '+(j+1));put(v,[50,55,60,65,70][j],x.name,x.qro?'롱·숏 통합계좌':x.candidates?'사전검증':P.terms.account,value,desc);el.style.outline=j===active?'2px solid #334155':'';el.setAttribute('aria-pressed',String(j===active));click(el,()=>{active=j;side='';search='';render()})});
   v[48]=active===0?'선택':'';put(v,75,'원장 상세');action(75,gotoDetail);action(76,gotoDetail);put(v,77,'QTY 가상매매 원장',a.name,a.day,'출처',a.origin);
   put(v,82,P.terms.assets+(qr||qbRef&&a.qbLedger?' (참고)':''),fmt(total),'원','평가 기준',valuationDate,P.terms.cumulative+(a.qbLedger?(s.qb?.history?.some(h=>h.transactions.some(t=>Number.isFinite(t.fee)&&t.fee>0))?' (기록 비용 반영)':' (비용 전)'):''),P.signed(result?.cumulative),P.pct(result?.cumulativeRate),a.qbLedger?'당일 실현손익 (비용 전)':'누적 실현손익',P.signed(br?.pnl??qs?.realized),P.terms.cash,fmt(a.cash),'원',P.terms.stock,fmt(stock));
   const weightBar=block('Ledger Financial').querySelector('[class*="72.67%"]');if(weightBar)weightBar.style.width=(weight??0)+'%';
   put(v,97,'투자원금',fmt(initialCapital),'체결 건수',a.count??a.fills?.length??'—','보유종목',known?holds.length+'종목':'—','주식 비중',weight===null?'—':weight.toFixed(2)+'%');
   for(const [i,t] of [[106,'큐비'],[108,'큐로'],[110,'큐디'],[112,'원장 상세']]){v[i]=t;action(i,i===112?gotoDetail:()=>{active={106:0,108:1,110:2}[i];render()})}
   put(v,113,P.terms.allocation,a.day);legendPositions.forEach((p,j)=>{v[115+j]=total?p.name+' '+(100*p.value/total).toFixed(2)+'%':''});v[119]=total?'현금 '+(100*a.cash/total).toFixed(2)+'%':'비중 미제공';
   put(v,120,'누적 자산 추이','시계열 미제공','',a.origin);disableDecoration(block('Yield Trajectory').querySelector('svg'));
   const meter=block('Inline Visual').firstElementChild;if(meter){[...meter.children].forEach((el,j)=>{el.style.width=total?((j===4?a.cash:legendPositions[j]?.value||0)*100/total)+'%':'0%'})}
   put(v,125,a.candidates?'진입 후보 · 청산 조건':P.terms.holdings,a.candidates?a.candidates.length+'개 후보':known?holds.length+'종목':'상세 미수신',a.candidates?a.day:valuationDate);action(128,()=>location.reload());
   for(let i=129;i<=136;i++)v[i]=original[i];v[137]='원장 유형';if(a.candidates)put(v,129,'종목명 / 코드','기간','진입 근거','청산 조건','판정','','','','상태');
   const positions=a.candidates||holds;
   for(let j=0;j<Math.max(1,positions.length)&&j<4;j++){const i=138+16*j;if(a.candidates&&positions[j]){const r=positions[j];put(v,i,r.name,r.code,r.period,'',r.entry_basis,'',r.exit_condition,'',r.note);v[i+14]='검증 전'}else if(qa&&positions[j]){const p=qa.positions[j];put(v,i,p.name,p.code,p.quantity,'주',QD.fmt(p.average_entry),'원',QD.fmt(QD.mark(s.qd,p)),'원',fmt(values[j]),'원','—','','—','—','모의','')}else if(positions[j]){const [code,q]=positions[j];put(v,i,code,'ETF',q,'주','—','',fmt(s.marks[code]?.price),'원',fmt(values[j]),'원','—','','—',total?(100*values[j]/total).toFixed(2)+'%':'—','모의','')}else put(v,i,known?'보유 없음':a.candidates?'후보 없음':'개별 잔고 미수신')}
   showRows('Row ',Math.max(1,positions.length),4);put(v,202,'보유 합계','매입원가',fmt(result?.cost),'평가금액',fmt(stock),'평가손익',P.signed(result?.pnl),'평가수익률',P.pct(result?.rate));
   put(v,212,P.terms.ledger,'기준일','','','','상세 조회');action(217,gotoDetail);const fills=a.fills||[],filtered=fills.filter(f=>(!side||f.side===side)&&(!search||((qa||a.qbLedger)?(f.name+' '+f.code).includes(search):f.code.includes(search))));
   put(v,219,a.unavailable?'전체 미연결':'전체 '+(a.count??fills.length),a.count||a.unavailable?'매수 미확인':'매수 '+fills.filter(f=>f.side==='BUY').length,a.count||a.unavailable?'매도 미확인':'매도 '+fills.filter(f=>f.side==='SELL').length,'');for(const [j,x] of ['','BUY','SELL'].entries())action(219+j,()=>{side=x;render()});
   for(let i=224;i<=231;i++)v[i]=original[i];filtered.slice(0,4).forEach((f,j)=>{put(v,232+j*13,f.executed_at.slice(11,19),'',qa?f.name:f.code,qa?f.code:'ETF',f.side==='BUY'?'매수':'매도',f.filled,'주',fmt(f.price),'원',fmt(qa?f.amount:f.price*f.filled),'원','—',qa?'모의':'체결')});
   if(!filtered.length)v[232]=a.unavailable?'현재 통합계좌 원장 미연결':a.count?'영수증에 개별 체결 미수록':'해당 체결 없음';showRows('Execution ',Math.max(1,filtered.length),4);put(v,286,a.origin+' · '+a.day,a.qro?'조회 범위 체결':'영수증 체결',a.unavailable?'—':a.count??fills.length,'','');
   const input=document.querySelector('main input');if(input){input.placeholder='종목명 검색';input.setAttribute('aria-label','종목명 검색');input.value=search;input.oninput=()=>{search=input.value.trim();render()}}
   for(const el of document.querySelectorAll('tbody button'))el.disabled=true;
   apply(v);
   const summary=block('Title Row');
   summary.setAttribute('aria-live','polite');
   for(const i of [214,215,216,222]){const b=parent(i).closest('button');if(b)b.hidden=true;if(b)b.style.display='none'}
   if(a.candidates){nodes[82].nodeValue='진입 후보';nodes[83].nodeValue=String(a.candidates.length);nodes[84].nodeValue='종목';nodes[85].nodeValue='선별 기준일';nodes[86].nodeValue=a.day;
    nodes[87].nodeValue='청산 판정';nodes[88].nodeValue='대기';nodes[90].nodeValue='체결 상태';nodes[91].nodeValue='미체결'}
   const candidates=Array.isArray(a.candidates);
   rows(candidates?['종목명','진입 근거','청산 조건','상태']:['종목명','보유수량','평가단가','평가금액','비중'],
     candidates?a.candidates.map(r=>[r.name,r.entry_basis,r.exit_condition,r.note]):
     holds.map(([code,q],j)=>[displayName(code),fmt(q)+'주',fmt(marks[code]?.price)+'원',fmt(values[j])+'원',total?(100*values[j]/total).toFixed(2)+'%':'—']),
     candidates?'이 기간에 선별된 후보가 없습니다.':known?'기준 시점에 보유한 종목이 없습니다.':'큐비 영수증에는 개별 보유종목이 수록되지 않았습니다.');
   if(qa)rows(QD.posHeaders,QD.posRows(s.qd,qa,qr),'해당 계좌 보유종목 없음');
   if(a.qbLedger)rows(P.qbHeaders,P.qbPositions(a.qbLedger,qbRef),'해당 계좌 보유종목 없음');
   if(a.qro)rows(QRO.posHeaders,QRO.posRows(qro),qro?(qro.started?'보유종목 없음':'계좌 시작 전'):'통합계좌 잔고 미연결');
   cleanTable.classList.toggle('candidate-table',candidates||!!qa||a.qro===true);cleanTable.classList.toggle('qd-ledger-table',!!qa||a.qro===true);
   originalFills.style.display=qa||a.qro||a.qbLedger?'none':'';qdFills.hidden=!qa&&!a.qro&&!a.qbLedger;qdFills.replaceChildren();if(qa)rows(QD.tradeHeaders,QD.tradeRows(qa,search,side),'해당 거래 없음',qdFills);if(a.qro)rows(QRO.tradeHeaders,QRO.tradeRows(qro,search,side),qro?'조회 범위 내 해당 거래 없음':'통합계좌 거래 원장 미연결',qdFills);
   if(a.qbLedger)rows(P.qbTradeHeaders,P.qbTrades(a.qbLedger,perf,search,side),'해당 거래 없음',qdFills);
   visible(block('Yield Trajectory'),false);
   visible(block('Portfolio Asset'),!!total);
   visible(block('Holdings Aggregate'),known&&holds.length>0);
   visible(block('Ledger Financial'),!candidates&&known);
   visible(block('Interactive Quick'),false);
   visible(block('Principal &'),!candidates);
   visible(block('Total Evaluated'),known||candidates);
   visible(block('Total Evaluation'),candidates||!!qa||!!a.qbLedger);
   const board=block('Primary Asset');board.style.gridColumn=total?'':'1 / -1';
   const cashCard=block('Principal &');cashCard.style.gridColumn=known?'':'1 / -1';
   if(!known&&!candidates){nodes[95].nodeValue=a.qro?'조회 범위 체결':'영수증 체결 건수';nodes[96].nodeValue=a.qro?(qro?String(qro.fills.length)+'건':'미연결'):String(a.count)+'건'}
   const legend=block('Legend Indicators');for(const item of legend.children)visible(item,!!item.textContent.trim());
   const fillsBlock=block('Execution Logs &');visible(fillsBlock,!candidates);
   if(!filtered.length){const tr=block('Execution 1');for(const [j,td] of [...tr.cells].entries())visible(td,j===0);tr.cells[0].colSpan=tr.cells.length;tr.cells[0].classList.add('qty-empty-fill')}
   else{const tr=block('Execution 1');for(const td of tr.cells)visible(td,true);tr.cells[0].colSpan=1;tr.cells[0].classList.remove('qty-empty-fill')}
   block('Account 1').style.borderColor=active===0?'':'#dce3eb';block('Account 1').style.borderWidth=active===0?'2px':'1px';
  }render()
 }
 try{await accounts()}catch(e){document.body.replaceChildren();const link=document.createElement('a');link.href=detail;link.textContent='QTY 자료를 불러올 수 없습니다. 상세 화면 열기';document.body.append(link);console.error(e)}finally{document.documentElement.removeAttribute('data-pending')}
})();
