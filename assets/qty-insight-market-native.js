/* Render the node vocabulary accepted by QTYMarketPublication. */
(() => {
  'use strict';
  const styles = {tone:'color', bg:'backgroundColor', border:'borderColor', size:'fontSize', weight:'fontWeight', align:'textAlign'};
  function build(node, onAction, inSvg) {
    if (typeof node === 'string') return document.createTextNode(node);
    const svg = inSvg || node.tag === 'svg';
    const element = svg ? document.createElementNS('http://www.w3.org/2000/svg', node.tag) : document.createElement(node.tag);
    for (const [key, value] of Object.entries(node.attrs)) {
      if (!svg && ['layout', 'cols', 'card'].includes(key)) {
        element.dataset[key] = value;
      } else if (!svg && Object.hasOwn(styles, key)) {
        element.style[styles[key]] = key === 'size' ? value + 'px' : value;
      } else if (!svg && key === 'action') {
        element.type = 'button';
        if (onAction) element.addEventListener('click', () => onAction(value));
        else element.disabled = true;
      } else {
        element.setAttribute(key, value);
      }
    }
    for (const child of node.children) element.append(build(child, onAction, svg));
    return element;
  }
  window.QTYInsightMarketNodes = Object.freeze({
    append(parent, nodes, onAction) {
      for (const node of nodes) parent.append(build(node, onAction, false));
      return parent;
    }
  });
})();

/* Render only validated, non-executable QTY native view nodes. Market calculations stay in QTY. */
(()=>{'use strict';
 const C=window.QTYMarketPublication,root=document.getElementById('market-view');if(!root||!C)return;
 const E=(tag,cls,s)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(s!==undefined)e.textContent=s;return e};
 const native=E('section','qty-native-market');native.hidden=true;native.id='qty-native-market';root.after(native);
 let selectedQuote=null,publication=null;
 const append = (parent, nodes) => window.QTYInsightMarketNodes.append(parent, nodes, null);
 // Compact only the reviewed quote shapes. Preserve other shapes and unavailable-state explanations.
 const nodeText=n=>typeof n==='string'?n:(n?.children||[]).map(nodeText).join('');
 function quoteCard(button,q){
  const nodes=q.card, label=nodes[0], i=nodes.findIndex(n=>n?.tag==='svg');
  if(!q.asof||label?.tag!=='span'||nodeText(label)!==q.label||i<2||!nodes.slice(i+1).every(n=>n?.tag==='small'))return append(button,nodes);
  const head=E('span','qty-native-quote-head'),date=E('time','qty-native-quote-date',q.asof.slice(5));
  date.dateTime=q.asof;date.title=q.asof;
  append(head,[{...label,attrs:{...label.attrs,size:'13'}}]);head.append(date);button.append(head);
  append(button,nodes.slice(1,i+1));
  button.title=[q.label+' · '+q.asof,...nodes.slice(i+1).map(nodeText)].join('\n');
  button.setAttribute('aria-label',q.label+' '+q.asof+' 상세 차트');
  return button;
 }
 // Expose the observations already published in SVG titles. No financial calculations.
 function observationRows(svg){
  const days=new Map();
  const vb=svg.viewBox.baseVal;
  for(const title of svg.querySelectorAll('title')){
   const match=/^(\d{4}-\d{2}-\d{2})(?:\s|$)/.exec(title.textContent);
   if(!match)continue;
   const date=match[1],shape=title.parentElement,tag=shape.localName;
   let center=null;
   if(tag==='rect'&&shape.hasAttribute('x')&&shape.hasAttribute('width'))center=Number(shape.getAttribute('x'))+Number(shape.getAttribute('width'))/2;
   else if(tag==='line'&&shape.hasAttribute('x1')&&shape.getAttribute('x1')===shape.getAttribute('x2'))center=Number(shape.getAttribute('x1'));
   if(!days.has(date))days.set(date,{date,labels:[],shapes:[],position:null});
   const row=days.get(date);
   if(!row.labels.includes(title.textContent))row.labels.push(title.textContent);
   row.shapes.push(shape);
   if(row.position===null&&center!==null&&Number.isFinite(center)&&vb.width>0&&center>=vb.x&&center<=vb.x+vb.width)row.position=(center-vb.x)/vb.width*100;
  }
  return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
 }
 function addObservationInfo(panel,svg,q){
  const rows=observationRows(svg);if(!rows.length)return;
  const control=E('div','qty-detail-observation'),label=E('label','','관측일'),select=E('select','qty-detail-day'),readout=E('div','qty-detail-readout');
  label.htmlFor='qty-market-observation-day';select.id=label.htmlFor;
  for(const row of rows){const option=E('option','',row.date);option.value=row.date;select.append(option)}
  const hasAmount=rows.some(r=>r.labels.some(t=>t.includes(' 거래대금 ')));
  function choose(row){
   select.value=row.date;readout.replaceChildren(...row.labels.map(t=>E('span','',t)));
   if(hasAmount&&!row.labels.some(t=>t.includes(' 거래대금 ')))readout.append(E('small','home-note','해당 날짜 거래대금은 발행 자료에 없음'));
  }
  select.onchange=()=>{const row=rows.find(r=>r.date===select.value);if(row)choose(row)};
  for(const row of rows)for(const shape of row.shapes){shape.addEventListener('pointerenter',()=>choose(row));shape.addEventListener('click',()=>choose(row));}
  control.append(label,select,readout);svg.before(control);choose(rows.find(r=>r.date===q.asof)||rows.at(-1));
  // The date marks use the exact published glyph positions, not inferred trading dates.
  const axis=E('div','qty-detail-date-axis');axis.setAttribute('aria-hidden','true');
  for(const i of new Set([0,Math.floor((rows.length-1)/2),rows.length-1])){
   const row=rows[i];if(row.position===null)continue;const tick=E('span','',row.date.slice(5));tick.style.left=row.position+'%';tick.style.transform=row.position<10?'none':row.position>90?'translateX(-100%)':'translateX(-50%)';axis.append(tick);
  }
  if(axis.children.length)svg.after(axis);
  const raw=E('details','qty-detail-daily');raw.append(E('summary','','일별 관측값 보기 · '+rows.length+'개 날짜'));
  const table=E('table','qty-detail-table'),thead=table.createTHead(),head=thead.insertRow();
  for(const h of ['관측일','QTY 발행 관측값']){const th=E('th','',h);th.scope='col';head.append(th)}
  const tbody=table.createTBody();for(const row of [...rows].reverse()){const tr=tbody.insertRow();tr.insertCell().textContent=row.date;const td=tr.insertCell();for(const t of row.labels)td.append(E('div','',t));}
  raw.append(table);panel.append(raw);
 }
 function quoteBody(body,q){
  const grid=q.body.length===1?q.body[0]:null;
  const [chart,aside]=grid?.children||[];
  if(grid?.tag!=='div'||grid.attrs.layout!=='grid'||grid.attrs.cols!=='2'||grid.children.length!==2||chart?.tag!=='div'||aside?.tag!=='div'||chart.children[0]?.tag!=='strong'||chart.children[1]?.tag!=='svg'||!chart.children.slice(2).every(n=>n?.tag==='small')||!aside.children.every(n=>['strong','p','small'].includes(n?.tag)))return append(body,q.body);
  append(body,[{...chart,children:chart.children.slice(0,2)}]);
  const panel=body.lastElementChild;panel.classList.add('qty-native-quote-chart');
  if(q.card[1]?.tag==='strong'&&q.card[2]?.tag==='span'){
   const headline=E('div','qty-detail-current');append(headline,q.card.slice(1,3));if(q.asof)headline.append(E('time','home-note',q.asof));panel.children[0].after(headline);
  }
  const info=E('div','qty-detail-meta');
  for(const item of aside.children){if(item.tag==='strong'&&(nodeText(item)==='시장 현황'||nodeText(item)===nodeText(q.card[1])))continue;append(info,[item]);}
  for(const item of chart.children.slice(2))append(info,[item]);
  panel.append(info);
  const svg=panel.querySelector('svg');if(svg)addObservationInfo(panel,svg,q);
  return body;
 }
 // Static, reviewed destinations. Never accept URLs from publication data.
 const external=Object.freeze({
  KOSPI:['TradingView','https://kr.tradingview.com/symbols/KRX-KOSPI/'],
  KOSDAQ:['TradingView','https://kr.tradingview.com/symbols/KRX-KOSDAQ/'],
  KOSPI200_FUTURES:['Investing.com','https://kr.investing.com/indices/korea-200-futures-chart','외부 연속선물은 QTY 근월물의 전환 기준과 다를 수 있습니다.'],
  CREDIT_FINANCING:['금융투자협회','https://freesis.kofia.or.kr/stat/FreeSIS.do?parentDivId=MSIS10000000000000&serviceId=STATSCU0100000140','신용공여 잔고 추이에서 조회','통계'],
  MARKET_TURNOVER:['KRX','https://data.krx.co.kr/','쉽게 보는 통계 → 주요 통계 → 주식 → 주요통계 추이','통계'],
  SP500:['FRED','https://fred.stlouisfed.org/series/SP500'],
  NASDAQCOM:['FRED','https://fred.stlouisfed.org/series/NASDAQCOM'],
  DJIA:['FRED','https://fred.stlouisfed.org/series/DJIA'],
  NASDAQSOX:['TradingView','https://kr.tradingview.com/symbols/NASDAQ-SOX/']
 });
 const groups=[['국내 증시',['KOSPI','KOSDAQ','KOSPI200_FUTURES','CREDIT_FINANCING','MARKET_TURNOVER']],['미국 증시',['SP500','NASDAQCOM','DJIA','NASDAQSOX']]];
 function quotes(){
  const p=publication,box=E('section','home-panel qty-native-quotes'),h=E('h2','','주요 시장 현황');box.append(h);
  const board=E('div','qty-native-quote-groups'),body=E('div','qty-native-quote-body');
  const k=p.quotes.some(q=>q.key===selectedQuote)?selectedQuote:p.initial_quote;
  function choose(q){
   selectedQuote=q.key;
   for(const b of board.querySelectorAll('.qty-native-quote-button'))b.setAttribute('aria-pressed',String(b.dataset.key===q.key));
   body.replaceChildren();quoteBody(body,q);body.dataset.sourceDate=q.asof||'';body.dataset.nativeStatus=q.status;
   const dest=Object.hasOwn(external,q.key)?external[q.key]:null;
   if(dest){
    const foot=E('div','qty-native-history-footer'),a=E('a','qty-native-history-link',(dest[3]==='통계'?'장기 통계':'장기 차트')+' ↗ · '+dest[0]);
    a.href=dest[1];a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',q.label+' '+a.textContent+' (새 탭)');
    if(dest[2])foot.append(E('small','home-note',dest[2]));foot.append(a);body.append(foot);
   }
  }
  const claimed=new Set(groups.flatMap(g=>g[1]));
  for(const [label,keys] of [...groups,['기타 시장 지표',p.quotes.filter(q=>!claimed.has(q.key)).map(q=>q.key)]]){
   const rows=keys.map(key=>p.quotes.find(q=>q.key===key)).filter(Boolean);if(!rows.length)continue;
   const group=E('section','qty-native-quote-group'),strip=E('div','qty-native-quote-strip');group.append(E('h3','',label),strip);
   for(const q of rows){const b=E('button','qty-native-quote-button');b.type='button';b.dataset.key=q.key;b.setAttribute('aria-label',q.label+' 상세 차트');quoteCard(b,q);b.onclick=()=>choose(q);strip.append(b)}
   board.append(group);
  }
  box.append(board,body);choose(p.quotes.find(q=>q.key===k));return box;
 }
 function render(p){try{C.validateProjection(p);publication=p;root.hidden=true;native.hidden=false;native.replaceChildren(quotes());if(p.limitations.length){const d=E('details','home-note qty-native-limits');d.append(E('summary','','발행 범위와 자료 제한'));for(const t of p.limitations)d.append(E('p','',t));native.append(d)}return true}catch(_){native.hidden=true;root.hidden=false;return false}}
 function reset(){if(!publication){native.hidden=true;root.hidden=false;return}native.hidden=false;root.hidden=true}
 window.QTYInsightNativeMarket=Object.freeze({render,reset,hasPublication:()=>!!publication});
})();
