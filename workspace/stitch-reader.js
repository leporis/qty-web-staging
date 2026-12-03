'use strict';
// The Stitch export supplies every component and text-node position.
// Both the design sample and the QTY adapter use these same nodes.
(async function(){
 const account=location.pathname.endsWith('accounts.html');
 const detail=account?'account-detail.html':'briefing-detail.html';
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
 const dateOf=p=>p.day,clock=p=>p?(p.time||'시각 미기재'):'—';
 const lines=p=>(p?.body||'').split(/\n+|(?<=다\.)\s+/).map(s=>s.trim()).filter(s=>s&&!/^\[|^관측시각|^기준시각/.test(s));
 const gotoDetail=()=>location.assign(detail);
 const data=()=>original.map((v,i)=>parent(i).closest('.material-symbols-outlined')?v:'');
 function put(arr,start,...values){values.forEach((v,i)=>arr[start+i]=String(v??'—'))}
 function copy(arr,...indices){for(const i of indices)arr[i]=original[i]}
 async function fetchJSON(path){const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(r.status);return r.json()}
 const sample=new URLSearchParams(location.search).get('input')==='stitch';
 if(sample){apply(original);document.title='스티치 디자인 예시 · QTY';document.documentElement.removeAttribute('data-pending');return}
 function common(arr){
  put(arr,0,'QTY','Insight','마켓 브리핑','가상계좌 관리','브리핑 원문','원장 상세','QTY 가상매매',original[7],'조회 전용','QTY','KST','발행 자료');
  put(arr,15,'워크스페이스');put(arr,18,'종합 시황 브리핑');put(arr,20,'브리핑 원문');put(arr,22,'원장 상세');put(arr,24,'가상계좌 관리');put(arr,25,'QTY 가상계좌');
  for(const [j,n] of ['큐비','큐로','큐디'].entries()){put(arr,27+j*4,n,'모의계좌','','');click(parent(27+j*4),()=>location.assign('accounts.html?owner='+j))}
  disableDecoration(document.querySelector('aside [class*="94%"]'));put(arr,39,'데이터 출처','QTY');for(const a of document.querySelectorAll('[data-path]'))a.href=({'market-briefing':'index.html','virtual-accounts':'accounts.html','quotes-chart':'briefing-detail.html','quick-order':'account-detail.html'})[a.dataset.path];
  for(const i of [6,12,13])action(i,gotoDetail);
 }
 function disableDecoration(el){if(el)el.style.visibility='hidden'}
 function showRows(key,count,max){for(let j=1;j<=max;j++){const el=block(key+j);if(el)el.hidden=j>count;if(el)el.style.display=j>count?'none':''}}
 function chooseRows(posts){return posts.filter(p=>typeof p.body==='string'&&typeof p.title==='string'&&typeof p.category==='string').sort((a,b)=>b.title.slice(0,16).localeCompare(a.title.slice(0,16)))}
 async function market(){
  let posts;try{posts=await fetchJSON(location.hostname.endsWith('github.io')?'../briefings/posts.json':'https://raw.githubusercontent.com/leporis/qtyinsight/main/briefings/posts.json')}catch{posts=await fetchJSON('posts.json')}
  if(!Array.isArray(posts))throw Error('공개 브리핑 계약 불일치');
  const catalog=QTYInsightBriefings.catalog(posts);
  posts=catalog.posts;
  let selected,feedPage=0,feedFilter='전체';
  const days=[...new Set(posts.map(dateOf))];
  const phases=['장전','장중','섹터 모멘텀','장마감','야간'],categories=['전체',...phases,'사전관찰'];
  const main=document.querySelector('main'),notice=document.createElement('section');
  notice.className='px-6 py-4';notice.style.marginTop='var(--qty-nav-height, 4rem)';notice.setAttribute('role','status');main.before(notice);
  function fromHash(){
   const requested=new URLSearchParams(location.hash.slice(1)).get('post');
   const match=requested===null?posts[0]:posts.find(p=>p.id===requested);
   notice.replaceChildren();notice.hidden=!!match;main.hidden=!match;
   if(!match){
    selected=null;
    const message=document.createElement('p');message.textContent=requested===null?'확인 가능한 회차가 없습니다.':'요청한 회차를 확인할 수 없습니다.';
    notice.append(message);
    if(posts.length){const latest=document.createElement('a');latest.href='#post='+encodeURIComponent(posts[0].id);latest.textContent='최근 브리핑';notice.append(latest,' · ')}
    const board=document.createElement('a');board.href='../briefings/';board.textContent='전체 게시판';notice.append(board);
    return;
   }
   if(selected?.day!==match.day){feedPage=0;feedFilter='전체'}
   selected=match;render();
  }
  function select(p){if(p)location.hash='post='+encodeURIComponent(p.id)}
  const paragraphs=p=>(p?.body||'').split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
  const clip=(s,n=240)=>{const v=Array.from(s||'');return v.length>n?v.slice(0,n).join('')+'…':v.join('')};
  const detailFor=p=>'briefing-detail.html#'+encodeURIComponent(p.id);
  const feedHead=parent(116).parentElement,controls=document.createElement('div');controls.className='qtyi-feed-pagination';controls.setAttribute('aria-label','회차 목록 전체 조회');
  const filter=document.createElement('select');filter.setAttribute('aria-label','브리핑 유형');for(const c of categories){const o=document.createElement('option');o.value=o.textContent=c;filter.append(o)}
  const prevBtn=document.createElement('button'),nextBtn=document.createElement('button'),pageText=document.createElement('span'),allLink=document.createElement('a'),unverified=document.createElement('span');prevBtn.type=nextBtn.type='button';prevBtn.textContent='이전';nextBtn.textContent='다음';pageText.setAttribute('aria-live','polite');allLink.textContent='선택 회차 원문';unverified.className='qtyi-feed-note';controls.append(filter,prevBtn,pageText,nextBtn,allLink,unverified);
  const first=block('Feed Item 1');if(!first)throw Error('기존 브리핑 목록 호스트 없음');first.parentElement.after(controls);
  const flowHost = block('Sentiment & Order Flow Matrix');
  const sampleFlow = block('Fear & Greed Dial').parentElement;
  sampleFlow.style.display = 'none';
  const showFlow = window.QTYInsightBriefingFlow.connect(flowHost);
  const sectorRefs=document.createElement('div'),stockRefs=document.createElement('div');
  sectorRefs.id='briefing-sector-references';stockRefs.id='briefing-stock-references';
  block('Row 1').parentElement.after(sectorRefs);
  block('Stock 1').parentElement.after(stockRefs);
  let pendingReferences;
  function referenceIndex(){
    if(!pendingReferences)pendingReferences=fetchJSON('briefing-references.json').catch(error=>{
      pendingReferences=null;throw error;
    });
    return pendingReferences;
  }
  let referenceRequest=0;
  async function showReferences(post){
    const request=++referenceRequest;
    sectorRefs.replaceChildren();stockRefs.replaceChildren();
    try{
      const index=await referenceIndex(),ref=index[post.id];
      if(!ref||ref.title!==post.title)return;
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(post.body));
      const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
      if(request!==referenceRequest||selected!==post||hash!==ref.sha256)return;
      const paras=paragraphs(post).map(p=>p.replace(/\[[^\]]+\]\([^)]+\)/g,'').trim());
      const sectors=document.createDocumentFragment(),stocks=document.createDocumentFragment();
      for(const [position,names] of ref.sectors){
        const passage=paras[position];
        if(!Number.isInteger(position)||!passage||!Array.isArray(names)||!names.length||
          !names.every(n=>typeof n==='string'&&n.length&&passage.includes(n)))return;
        const item=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('p');
        title.textContent=names.join(' · ');body.textContent=passage.replace(/(?:\s*·\s*)+$/,'').trim();
        item.append(title,body);sectors.append(item);
      }
      for(const [code,name] of ref.stocks){
        if(typeof code!=='string'||!/^[0-9A-Z]{6}$/.test(code)||typeof name!=='string'||!name||!paras.some(p=>p.includes(name)))return;
        const link=document.createElement('a');
        link.href='analysis.html#stock?identifier='+encodeURIComponent(code);link.textContent=name;stocks.append(link);
      }
      if(sectors.childNodes.length){
        showRows('Row ',0,5);nodes[168].nodeValue='공개 원문 발췌';sectorRefs.append(sectors);
      }
      if(stocks.childNodes.length){
        showRows('Stock ',0,5);nodes[195].nodeValue='브리핑 언급 종목';stockRefs.append(stocks);
      }else{
        nodes[199].nodeValue='공개 본문과 대조된 종목 없음';nodes[201].nodeValue='';
      }
    }catch(_){/* Keep the per-issue source-unavailable display. */}
  }
  function render(){
   const v=data();common(v);const day=dateOf(selected),today=posts.filter(p=>dateOf(p)===day),paras=paragraphs(selected);
   const selectedDetail=detailFor(selected);
   for(const i of [6,12,13])action(i,()=>location.assign(selectedDetail));
   for(const link of document.querySelectorAll('[data-path="quotes-chart"]'))link.href=selectedDetail;
   put(v,43,day,new Intl.DateTimeFormat('ko-KR',{weekday:'long',timeZone:'UTC'}).format(new Date(day+'T00:00:00Z')));copy(v,46,47,48,50,54,56);
   put(v,51,'공개 브리핑',QTYInsightBriefings.timeLabel(selected));action(41,()=>select(posts.find(p=>dateOf(p)===days[Math.min(days.length-1,days.indexOf(day)+1)])));action(45,()=>select(posts.find(p=>dateOf(p)===days[Math.max(0,days.indexOf(day)-1)])));action(46,()=>select(posts.find(p=>dateOf(p)<day)));action(47,()=>select(posts[0]));action(48,()=>select(posts.find(p=>Date.parse(day)-Date.parse(dateOf(p))>=7*86400000)));v[50]='증시 캘린더';action(50,()=>location.assign('calendar.html?date='+encodeURIComponent(day)));action(54,()=>print());action(56,()=>location.reload());
   for(let j=0;j<5;j++){
    const p=today.find(p=>p.category===phases[j]),c=block((j+1)+'. '),time=clock(p),desc=p?clip(paragraphs(p)[0],120):'발행 전';
    const specs=[[57,59,60,61],[62,64,66,67],[68,70,72,73],[74,76,77,78],[79,81,82,83]][j];[time,phases[j],p?'발행':'대기',desc].forEach((x,k)=>v[specs[k]]=x);if(j===1)v[63]='QTY';if(j===2)v[69]='MOMENTUM';c.style.outline=p?.id===selected.id?'2px solid #ef4444':'';click(c,()=>select(p));
   }
   // Do not label arbitrary prose as a structured market, theme or stock observation.
   put(v,84,selected.category,'공개 원문',QTYInsightBriefings.timeLabel(selected),'원문 보기',selected.title,clip(paras[0],300));action(87,()=>openText(selected));
   for(let j=0;j<3;j++)put(v,90+2*j,'본문 발췌 '+(j+1),paras[j+1]?clip(paras[j+1]):'추가 문단 없음');
   put(v,96,'투자심리 · 투자자별 수급');
   showFlow(selected);
   // Keep all dated public posts reachable, rather than silently dropping the fifth and later entries.
   const visible=today.filter(p=>feedFilter==='전체'||p.category===feedFilter),totalPages=Math.max(1,Math.ceil(visible.length/4));feedPage=Math.max(0,Math.min(feedPage,totalPages-1));
   put(v,116,'회차별 브리핑',today.length+'건','전체','장전','장중','섹터 모멘텀');for(const [j,c] of ['전체','장전','장중','섹터 모멘텀'].entries()){action(118+j,()=>{feedFilter=c;feedPage=0;render()});parent(118+j).setAttribute('aria-pressed',String(feedFilter===c));}
   const rows=visible.slice(feedPage*4,feedPage*4+4);[122,129,135,141].forEach((i,j)=>{const p=rows[j];if(!p)return;put(v,i,clock(p),p.category,p.title.slice(11));v[[127,133,139,145][j]]=clip(paragraphs(p)[0],140);click(block('Feed Item '+(j+1)),()=>select(p))});showRows('Feed Item ',rows.length,4);
   filter.value=feedFilter;filter.onchange=()=>{feedFilter=filter.value;feedPage=0;render()};prevBtn.disabled=feedPage===0;nextBtn.disabled=feedPage+1>=totalPages;prevBtn.onclick=()=>{feedPage--;render()};nextBtn.onclick=()=>{feedPage++;render()};pageText.textContent=visible.length?`${feedPage*4+1}–${feedPage*4+rows.length} / ${visible.length}건`:'선택 유형의 발행 원문 0건';allLink.href=detailFor(selected);
   unverified.replaceChildren();if(catalog.excluded){unverified.append(document.createTextNode('날짜·시각 또는 식별자 미확인 원문 '+catalog.excluded+'건 · '));const l=document.createElement('a');l.href='../briefings/';l.textContent='전체 게시판';unverified.append(l)}
   const prev=posts.filter(p=>dateOf(p)<day);put(v,148,'이전 브리핑',prev[0]?dateOf(prev[0]):'');for(const [j,idx] of [151,160].entries()){if(prev[j]){put(v,idx,prev[j].category,clock(prev[j]),clip(paragraphs(prev[j])[0],180));click(block(j?'Morning Theme':'US Close'),()=>select(prev[j]))}}
   // Start each issue with its own fallback while checking the published excerpt.
   put(v,167,'업종 · 테마 동향','구조화 자료 미연결');put(v,169,'','구조화 업종·테마 자료 미제공','원문에서 관련 내용을 확인하세요.');showRows('Row ',1,5);
   put(v,195,'종목 동향','원문 보기');action(196,()=>openText(selected));put(v,198,'','구조화 종목 자료 미제공','','원문에서 관련 내용을 확인하세요.');showRows('Stock ',1,5);
   for(const k of ['Row 1','Stock 1'])disableDecoration(block(k)?.querySelector('.absolute'));
   put(v,229,'주요 경제지표 일정','공개 발행 기준');apply(v);showRows('Event ',0,4);void showReferences(selected);
   const cal=block('Economic Calendar');if(window.QTYInsightEconomic)window.QTYInsightEconomic.panel(cal,day);else nodes[230].nodeValue='공개 일정 연결 불가';
  }
  addEventListener('hashchange',fromHash);fromHash()
 }
 function openText(post){const d=document.createElement('dialog'),title=document.createElement('h2'),body=document.createElement('p'),close=document.createElement('button');title.textContent=post.title;body.textContent=post.body;body.style.whiteSpace='pre-wrap';close.textContent='닫기';close.onclick=()=>d.close();d.style.cssText='margin:auto;padding:20px;max-width:min(92vw,740px);max-height:85vh;overflow:auto';d.append(title,body,close);document.body.append(d);d.onclose=()=>d.remove();d.showModal()}
 async function accounts(){
  const s=await fetchJSON('paper-snapshot.json'),proof=s.qro.ledger_proof;
  let chosen=Math.min(2,Math.max(0,Number(new URLSearchParams(location.search).get('owner'))||0)),active=[0,1,3][chosen],search='',side='';
  const accounts=[{name:'큐비',cash:s.qb.cash,count:s.qb.transactions,origin:'큐비 운영 영수증',day:'2026-11-30'},...['owned','inverse'].map(mode=>({name:'큐로 · '+mode,...proof.account[mode],fills:proof.new_fills.filter(f=>f.mode===mode),origin:'큐로 모의체결 영수증',day:s.qro.finished_at.slice(0,10)})),...['단기','중기','장기'].map(period=>({name:'큐디 · '+period,candidates:s.qd.rows.filter(r=>r.period===period),origin:'큐디 사전검증 후보',day:s.qd.market}))];
  // The original switcher grows with the number of QTY accounts.
  const group=block('Virtual Account Multi'),extra=block('Account 5').cloneNode(true);group.append(extra);
  const extraText=[...extra.querySelectorAll('span')].filter(el=>!el.children.length&&!el.classList.contains('material-symbols-outlined'));
  function render(){
   const v=data();common(v);const a=accounts[active],holds=Object.entries(a.hold||{}),known=!!a.hold,values=holds.map(([code,q])=>q*s.marks[code]?.price),stock=known&&values.every(Number.isFinite)?values.reduce((x,y)=>x+y,0):null;
   const total=Number.isFinite(stock)&&Number.isFinite(a.cash)?a.cash+stock:null,weight=total?100*stock/total:null;
   put(v,41,'QTY 가상매매',original[42],a.origin,'원장 유형',a.candidates?'사전검증':'모의계좌','기준일',a.day);
   accounts.forEach((x,j)=>{const value=fmt(x.cash),desc=x.candidates?'후보 '+x.candidates.length+'건':'현금 잔고';const el=j===5?extra:block('Account '+(j+1));if(j===5){[x.name,'사전검증',value,desc].forEach((v,k)=>{if(extraText[k])extraText[k].textContent=v})}else{put(v,[50,55,60,65,70][j],x.name,j<3?'모의계좌':'사전검증',value,desc)}el.style.outline=j===active?'2px solid #334155':'';el.setAttribute('aria-pressed',String(j===active));click(el,()=>{active=j;side='';search='';render()})});
   v[48]=active===0?'선택':'';put(v,75,'원장 상세');action(75,gotoDetail);action(76,gotoDetail);put(v,77,'QTY 모의원장',a.name,a.day,'출처',a.origin);
   put(v,82,'총 평가금액',fmt(total),'원','산정 기준','보유 평가액 + 현금','총 평가손익','—','','실현손익','—','현금 잔고',fmt(a.cash),'원','보유주식 평가액',fmt(stock));
   const weightBar=block('Ledger Financial').querySelector('[class*="72.67%"]');if(weightBar)weightBar.style.width=(weight??0)+'%';
   put(v,97,'투자원금','—','체결 건수',a.count??a.fills?.length??'—','보유 종목',known?holds.length+'종목':'—','주식 자산 비중',weight===null?'—':weight.toFixed(2)+'%');
   for(const [i,t] of [[106,'큐비'],[108,'큐로'],[110,'큐디'],[112,'원장 상세']]){v[i]=t;action(i,i===112?gotoDetail:()=>{active={106:0,108:1,110:3}[i];render()})}
   put(v,113,'포트폴리오 비중 · 성과 추이',a.day);holds.slice(0,4).forEach(([code],j)=>{v[115+j]=code+' '+(100*values[j]/total).toFixed(2)+'%'});v[119]=total?'현금 '+(100*a.cash/total).toFixed(2)+'%':'비중 미제공';
   put(v,120,'누적 자산 추이','시계열 미제공','',a.origin);disableDecoration(block('Yield Trajectory').querySelector('svg'));
   const meter=block('Inline Visual').firstElementChild;if(meter){[...meter.children].forEach((el,j)=>{el.style.width=total?((j===4?a.cash:values[j]||0)*100/total)+'%':'0%'})}
   put(v,125,a.candidates?'진입 후보와 청산 조건':'보유종목 잔고 평가',a.candidates?a.candidates.length+'개 후보':known?holds.length+'종목':'상세 미수신',a.day);action(128,()=>location.reload());
   for(let i=129;i<=136;i++)v[i]=original[i];v[137]='원장 유형';if(a.candidates)put(v,129,'종목명 / 코드','기간','진입 근거','청산 조건','판정','','','','상태');
   const positions=a.candidates||holds;
   for(let j=0;j<Math.max(1,positions.length)&&j<4;j++){const i=138+16*j;if(a.candidates&&positions[j]){const r=positions[j];put(v,i,r.name,r.code,r.period,'',r.entry_basis,'',r.exit_condition,'',r.note);v[i+14]='검증 전'}else if(positions[j]){const [code,q]=positions[j];put(v,i,code,'ETF',q,'주','—','',fmt(s.marks[code]?.price),'원',fmt(values[j]),'원','—','','—',total?(100*values[j]/total).toFixed(2)+'%':'—','모의','')}else put(v,i,known?'보유 없음':a.candidates?'후보 없음':'개별 잔고 미수신')}
   showRows('Row ',Math.max(1,positions.length),4);put(v,202,'보유 합계','매입원가','—','평가액',fmt(stock),'평가손익','—','수익률','—');
   put(v,212,'체결 및 매매내역','기준일','','','','상세 조회');action(217,gotoDetail);const fills=a.fills||[],filtered=fills.filter(f=>(!side||f.side===side)&&(!search||f.code.includes(search)));
   put(v,219,'전체 '+(a.count??fills.length),'매수 '+fills.filter(f=>f.side==='BUY').length,'매도 '+fills.filter(f=>f.side==='SELL').length,'');for(const [j,x] of ['','BUY','SELL'].entries())action(219+j,()=>{side=x;render()});
   for(let i=224;i<=231;i++)v[i]=original[i];filtered.forEach((f,j)=>{put(v,232+j*13,f.executed_at.slice(11,19),'',f.code,'ETF',f.side==='BUY'?'매수':'매도',f.filled,'주',fmt(f.price),'원',fmt(f.price*f.filled),'원','—','체결')});
   if(!filtered.length)v[232]=a.count?'영수증에 개별 체결 미수록':'해당 체결 없음';showRows('Execution ',Math.max(1,filtered.length),4);put(v,286,a.origin+' · '+a.day,'영수증 체결',a.count??fills.length,'','');
   const input=document.querySelector('main input');if(input){input.value=search;input.oninput=()=>{search=input.value.trim();render()}}
   for(const el of document.querySelectorAll('tbody button'))el.disabled=true;
   apply(v);
  }render()
 }
 try{await(account?accounts():market())}catch(e){document.body.replaceChildren();const link=document.createElement('a');link.href=detail;link.textContent='QTY 자료를 불러올 수 없습니다. 상세 화면 열기';document.body.append(link);console.error(e)}finally{document.documentElement.removeAttribute('data-pending')}
})();
