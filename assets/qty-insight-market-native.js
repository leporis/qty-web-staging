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
 function quoteBody(body,q){
  const grid=q.body.length===1?q.body[0]:null;
  const [chart,aside]=grid?.children||[];
  if(grid?.tag!=='div'||grid.attrs.layout!=='grid'||grid.attrs.cols!=='2'||grid.children.length!==2||chart?.tag!=='div'||aside?.tag!=='div'||chart.children[0]?.tag!=='strong'||chart.children[1]?.tag!=='svg'||!chart.children.slice(2).every(n=>n?.tag==='small')||!aside.children.every(n=>['strong','p','small'].includes(n?.tag)))return append(body,q.body);
  const detail=[...chart.children.slice(2),...aside.children].map(nodeText).join('\n');
  append(body,[{...chart,children:chart.children.slice(0,2)}]);
  const panel=body.lastElementChild;panel.classList.add('qty-native-quote-chart');panel.title=detail;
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
