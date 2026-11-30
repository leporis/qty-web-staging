'use strict';
const by=id=>document.getElementById(id);
function put(id,text){by(id).textContent=text}
function element(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function button(title,fn,active=false){const b=element('button',title);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',String(active));return b}
function money(n){return Number.isFinite(n)?n.toLocaleString('ko-KR')+'원':'자료 없음'}
async function jsonAt(path){const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);return r.json()}
const hosted=location.hostname.endsWith('github.io');
function sourceCard(template,fields,onClick,active){
 const card=by(template).content.firstElementChild.cloneNode(true);
 for(const field of card.querySelectorAll('[data-field]'))field.textContent=fields[field.dataset.field]||'';
 card.onclick=onClick;card.setAttribute('aria-pressed',String(active));return card;
}
function firstNewsLine(post){
 return post?.body.split(/\n+/).map(line=>line.trim()).find(line=>line&&!/^(관측시각|기준시각|\[)/.test(line))?.split(/(?<=다\.)\s+/)[0]||'';
}
async function market(){
 let data=[],date='',phase='',id='',loadID=0;
 function render(){
  const daily=data.filter(p=>p.title.startsWith(date)),phases=['장전','장중','섹터 모멘텀','장마감','야간','사전관찰'];
  by('tabs').replaceChildren(...['전체',...phases].map(c=>{
   const pool=c==='전체'?daily:daily.filter(p=>p.category===c),latest=pool[0];
   return sourceCard('phase-card',{name:c,time:latest?.title.slice(11,16),state:pool.length?pool.length+'건':'미발행',summary:firstNewsLine(latest)},()=>{phase=c==='전체'?'':c;id='';render()},(phase||'전체')===c)
  }));
  const rows=daily.filter(p=>!phase||p.category===phase),current=rows.find(p=>p.id===id)||rows[0];
  const select=p=>{date=p.title.slice(0,10);by('date').value=date;phase=p.category;id=p.id;render()};
  for(const [key,items] of [['timeline',rows],['side',daily],['archive',data.filter(p=>p.title.slice(0,10)<date).slice(0,6)]])by(key).replaceChildren(...items.map(p=>button(p.title,()=>select(p),current?.id===p.id)));
  by('timeline').replaceChildren(...rows.map(p=>sourceCard('feed-card',{time:p.title.slice(11,16),name:p.category,summary:firstNewsLine(p)},()=>select(p),p.id===current?.id)));
  put('meta',current?.title||'선택 회차 미발행');let paras=current?.body.split(/\n\s*\n/).filter(Boolean)||[];
  const sentences=paras.flatMap(p=>p.split(/(?<=다[.!?])\s+/)).filter(t=>t.trim());
  const lead=sentences.find(t=>t.length>22&&!t.startsWith('[')&&!t.startsWith('관측시각'));
  put('headline',lead||current?.title||'선택한 날짜에 발행된 회차가 없습니다.');
  const used=new Set([lead]);
  for(const [k,pattern] of [['flow',/순매수|순매도|투자심리/],['events',/경제지표|발표 예정|예정된|주요 일정/],['sectors',/테마|업종|섹터/],['stocks',/삼성전자|하이닉스|로보틱스|지니언스|엑스게이트/]]){
   const excerpts=sentences.filter(t=>!used.has(t)&&pattern.test(t)&&!t.startsWith('[')).slice(0,3);
   excerpts.forEach(t=>used.add(t));
   by(k).replaceChildren(...(excerpts.length?excerpts:['이 회차에 해당 관측 없음']).map(t=>element('p',t)));
  }
  for(const cell of document.querySelectorAll('[data-investor]')){
   const who=cell.dataset.investor,parts=cell.querySelectorAll('span');
   const match=sentences.map(line=>line.match(new RegExp(who+'(?:은|는|이|가|의)?\\s*(순매수|순매도)(?:액|도|는|가)?\\s*([0-9][0-9,]*(?:\\.[0-9]+)?)억\\s*원'))).find(Boolean);
   parts[1].textContent=match?.[1]||'';parts[2].textContent=match?match[2]+'억원':'—';
   parts[3].textContent=match?'선택 회차 원문':'원문 수치 미제공';
  }
  const full=document.createElement('details');full.append(element('summary','브리핑 원문 전체 보기'));
  paras.forEach(t=>full.append(element('p',t)));
  by('body').replaceChildren(...sentences.filter(t=>!used.has(t)&&!t.startsWith('[')).slice(0,3).map(t=>element('p',t)),full);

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
 const dest=by(id);dest.replaceChildren();
 const t=document.createElement('table'),head=t.createTHead().insertRow();cols.forEach(c=>head.append(element('th',c)));const body=t.createTBody();
 if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=cols.length;cell.textContent=empty}rows.forEach(r=>{const tr=body.insertRow();r.forEach(v=>tr.append(element('td',String(v??'—'))))});dest.append(t)
}
async function accounts(){
 let source={},qb=null,qd=null,proof=null,marks={},stamp='',active='큐비',filter='';
 const names=['큐비','큐로 · owned','큐로 · inverse','큐디 · 단기','큐디 · 중기','큐디 · 장기'];
 function render(){
  by('tabs').replaceChildren(...names.map(n=>{
   const b=button(n,()=>{active=n;filter='';render()},n===active);
   const label=n==='큐비'?money(qb?.account?.cash??source.qb?.cash):n.startsWith('큐로')?money(proof?.account?.[n.split(' · ')[1]]?.cash):(qd?'사전검증 · 후보 '+qd.rows.filter(r=>r.period===n.split(' · ')[1]).length+'건':'자료 미수신');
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
   const period=active.split(' · ')[1];origin=qd?'큐디 R3 사전검증 후보 원장':'운영 원장 미수신';time=qd?.market||'';note=qd?.message||'운영 원장 미수신';history=note;detail=qd?'해당 기간 진입 후보 '+qd.rows.filter(r=>r.period===period).length+'건 · 운영 전':'';
  }
  put('side',origin);put('meta',active);put('asof',time);put('status',origin+(time?' · '+time:''));put('metrics',active.startsWith('큐디')?'자동 체결 전':'현금 '+money(cash));put('breakdown',detail);put('allocation',(allocation?allocation+' · ':'')+'검증된 누적 성과 시계열 미수신');
  const complete=active.startsWith('큐로')?!!proof?.account?.[active.split(' · ')[1]]:active==='큐비'&&!!qb?.account;
  const priced=complete&&hold.every(h=>Number.isFinite(h[4])&&Number.isFinite(h[2]));
  const stock=priced?hold.reduce((v,h)=>v+h[2]*h[4],0):null;
  const total=priced&&Number.isFinite(cash)?stock+cash:null;
  const profit=priced&&hold.every(h=>Number.isFinite(h[5]))?stock-hold.reduce((v,h)=>v+h[5],0):null;
  const num=n=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'—';
  put('value-total',num(total));put('value-cash',num(cash));put('value-stock',stock===null?'—':money(stock));put('value-count',complete?hold.length+'종목':'—');put('value-pnl',profit===null?'—':money(profit));
  by('alloc-box').hidden=!(total>0);by('alloc-bar').style.width=total>0?(100*stock/total)+'%':'0';
  table('holdings',['종목명','코드','수량','평균매입가','평가단가','매입원가'],hold,note);put('total',hold.length?'원문 보유 '+hold.length+'종목':'');
  if(active.startsWith('큐디')&&qd){
   const rows=qd.rows.filter(r=>r.period===active.split(' · ')[1]);
   by('asof').parentElement.querySelector('h2').textContent='진입 후보 · 청산 조건';
   table('holdings',['종목','코드','진입 근거','청산 조건','판정'],rows.map(r=>[r.name,r.code,r.entry_basis,r.exit_condition,r.note]),'이 기간의 검증 원장에 등록된 후보가 없습니다.');
  }else by('asof').parentElement.querySelector('h2').textContent='보유종목 잔고 평가';
  const control=document.createElement('input');control.type='search';control.placeholder='종목명 또는 코드';control.setAttribute('aria-label',control.placeholder);control.value=filter;by('filter').replaceChildren(control);
  function update(){table('trades',['종목명','코드','구분','수량','체결가','체결금액','비고'],fills.filter(row=>row.join(' ').includes(filter)),history)}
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
 else if(d.operational===false&&d.accounts&&Array.isArray(d.rows)){qd=d;active=names[3]}else throw Error();render()}catch{put('status','선택한 파일의 원장 형식을 확인할 수 없습니다.')}};render()
}
if(by('date'))market();else accounts();
