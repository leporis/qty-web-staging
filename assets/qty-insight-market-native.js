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
 let active='summary',selectedQuote=null,publication=null,briefEpoch=0;
 const tabs=[['summary','시장 요약'],['temperature','🌡️ 시장 온도'],['weather','🌤️ 매크로 날씨'],['road','🛣️ 노면 상태'],['briefing','브리핑·모멘텀']];
 function marketAction(action) {
  if (action !== 'legacy') { select(action); return; }
  const detail = native.querySelector('[data-native-legacy]');
  if (detail) { detail.open = !detail.open; detail.scrollIntoView({block:'nearest'}); }
 }
 const append = (parent, nodes) => window.QTYInsightMarketNodes.append(parent, nodes, marketAction);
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
 function quotes(){const p=publication,box=E('section','home-panel qty-native-quotes'),h=E('h2','','주요 시장 현황');box.append(h);const strip=E('div','qty-native-quote-strip'),body=E('div','qty-native-quote-body');let k=p.quotes.some(q=>q.key===selectedQuote)?selectedQuote:p.initial_quote;
 function choose(q){selectedQuote=q.key;for(const b of strip.children)b.setAttribute('aria-pressed',String(b.dataset.key===q.key));body.replaceChildren();quoteBody(body,q);body.dataset.sourceDate=q.asof||'';body.dataset.nativeStatus=q.status}
 for(const q of p.quotes){const b=E('button','qty-native-quote-button');b.type='button';b.dataset.key=q.key;b.setAttribute('aria-label',q.label+' 상세 차트');quoteCard(b,q);b.onclick=()=>choose(q);strip.append(b)}box.append(strip,body);choose(p.quotes.find(q=>q.key===k));return box}
 async function brief(host,full){const ticket=++briefEpoch;host.append(E('h2','','시장 브리핑'),E('p','home-note','공개 브리핑 확인 중'));try{const r=await fetch('../briefings/posts.json',{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error();const data=await r.json();if(ticket!==briefEpoch||!host.isConnected)return;if(!Array.isArray(data))throw Error();const names=['장전','장중','섹터 모멘텀','장마감','야간'];const list=data.filter(x=>typeof x?.title==='string'&&typeof x?.body==='string'&&typeof x?.id==='string'&&names.includes(x.category)).sort((a,b)=>b.title.localeCompare(a.title));host.replaceChildren(E('h2','','시장 브리핑'));const bar=E('div','qty-native-tabs'),content=E('div','qty-native-brief-content');function choose(kind){for(const b of bar.children)b.setAttribute('aria-pressed',String(b.dataset.kind===kind));content.replaceChildren();const rows=list.filter(x=>x.category===kind).slice(0,full?12:1);if(!rows.length){content.append(E('p','home-note','공개 발행 자료 없음'));return}for(const p of rows){const block=E('article','qty-native-brief-item');block.append(E('strong','',p.title),E('p','',p.body.split(/\n\s*\n/).slice(0,3).join('\n\n')));const a=E('a','','브리핑 원문 보기');a.href='briefing-detail.html#'+encodeURIComponent(p.id);block.append(a);content.append(block)}}for(const k of names){const b=E('button','',k==='섹터 모멘텀'?'장중 모멘텀':k);b.type='button';b.dataset.kind=k;b.onclick=()=>choose(k);bar.append(b)}host.append(bar,content);choose(list[0]?.category||names[0]);}catch(_){if(ticket===briefEpoch&&host.isConnected)host.replaceChildren(E('h2','','시장 브리핑'),E('p','home-note','공개 브리핑 자료를 확인할 수 없습니다.'))}}
 function select(k){if(!publication)return;active=k;briefEpoch++;native.replaceChildren();const bar=E('div','qty-native-tabs');bar.setAttribute('role','tablist');bar.setAttribute('aria-label','시장 상세');for(const [key,label] of tabs){const b=E('button','',label);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(k===key||(k==='sentiment'&&key==='summary')));b.onclick=()=>select(key);bar.append(b)}native.append(bar);const pane=E('div','qty-native-pane');pane.setAttribute('role','tabpanel');native.append(pane);
 if(k==='summary'){pane.append(quotes());const b=E('section','home-panel');pane.append(b);void brief(b,false);append(pane,publication.views.summary);if(publication.views.legacy.length){const d=E('details','home-panel');d.dataset.nativeLegacy='';d.append(E('summary','','시장 원문·표 보기'));append(d,publication.views.legacy);pane.append(d)}const l=E('a','qty-native-calendar-link','증시 캘린더 보기');l.href='calendar.html';pane.append(l)}else if(k==='briefing'){const b=E('section','home-panel');pane.append(b);void brief(b,true);const a=E('a','','전체 브리핑 게시판');a.href='../briefings/';pane.append(a)}else{const v=publication.views[k];if(v?.length)append(pane,v);else pane.append(E('p','home-note','해당 QTY 상세 자료 미발행'));const back=E('button','','시장 요약으로');back.type='button';back.onclick=()=>select('summary');pane.append(back)}if(publication.limitations.length){const d=E('details','home-note qty-native-limits');d.append(E('summary','','발행 범위와 자료 제한'));for(const t of publication.limitations)d.append(E('p','',t));native.append(d)}}
 function render(p){try{C.validateProjection(p);publication=p;root.hidden=true;native.hidden=false;select(active);return true}catch(_){native.hidden=true;root.hidden=false;return false}}
 function reset(){if(!publication){native.hidden=true;root.hidden=false;return}native.hidden=false;root.hidden=true}
 window.QTYInsightNativeMarket=Object.freeze({render,reset,hasPublication:()=>!!publication});
})();
