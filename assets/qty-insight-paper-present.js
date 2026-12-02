'use strict';
// Pure presentation layer. No fetch, storage, financial calculation, order,
// account selection or source mutation. Only annotates rendered table cells.
(()=>{
 const root=document.documentElement;
 if(!root.classList.contains('qty-insight-publication')||!root.dataset.qtyiView?.startsWith('paper'))return;
 const main=document.querySelector('main');if(!main)return;
 const norm=s=>s.replace(/\s+/g,' ').trim();
 const operational=new URLSearchParams(location.search).get('input')!=='stitch';
 if(operational){root.dataset.qtyiFold='active';const style=document.createElement('style');style.textContent="\nhtml[data-qtyi-fold=\"active\"] main table[data-qtyi-ledger]{table-layout:auto!important;width:max-content!important;min-width:100%}\nhtml[data-qtyi-fold=\"active\"] main table[data-qtyi-ledger] [data-qtyi-name]{min-width:130px;white-space:nowrap;word-break:normal;overflow-wrap:normal}\nhtml[data-qtyi-fold=\"active\"] main table[data-qtyi-ledger] [data-qtyi-code]{min-width:78px;white-space:nowrap;word-break:normal;overflow-wrap:normal}\nhtml[data-qtyi-fold=\"active\"] main table[data-qtyi-ledger] [data-qtyi-side]{min-width:48px;white-space:nowrap}\nhtml[data-qtyi-fold=\"active\"] main table[data-qtyi-ledger] [data-qtyi-fold-cell]{min-width:152px;max-width:240px;word-break:keep-all}\nhtml[data-qtyi-fold=\"active\"] .qtyi-fold{width:172px;max-width:100%;line-height:1.5}\nhtml[data-qtyi-fold=\"active\"] .qtyi-fold summary{cursor:pointer;white-space:normal;word-break:keep-all;color:inherit}\nhtml[data-qtyi-fold=\"active\"] .qtyi-fold-preview{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}\nhtml[data-qtyi-fold=\"active\"] .qtyi-fold-label{display:block;color:#1d4ed8;font-size:14px;font-weight:600;text-decoration:underline;white-space:nowrap;margin-top:3px}\nhtml[data-qtyi-fold=\"active\"] .qtyi-fold[open] .qtyi-fold-preview{display:none}\nhtml[data-qtyi-fold=\"active\"] .qtyi-fold-full{white-space:pre-wrap;overflow-wrap:anywhere;word-break:keep-all;margin-top:6px}\nhtml[data-qtyi-fold=\"active\"] :is(.qty-account-table,#holdings,#trades){overflow:auto!important;scrollbar-width:auto}\nhtml[data-qtyi-fold=\"active\"] :is(.qty-account-table,#holdings,#trades)::-webkit-scrollbar{display:block!important;width:10px;height:10px}\nhtml[data-qtyi-fold=\"active\"] :is(.qty-account-table,#holdings,#trades)::-webkit-scrollbar-thumb{background:#b7c4d2;border-radius:5px}\nhtml[data-qtyi-fold=\"active\"] .qty-six-accounts{grid-template-columns:repeat(auto-fit,minmax(145px,1fr))!important}\nhtml[data-qtyi-fold=\"active\"] .qty-six-accounts>button>div.items-baseline{flex-direction:column;align-items:flex-start;gap:2px;white-space:nowrap;word-break:normal;overflow-wrap:normal}\nhtml[data-qtyi-fold=\"active\"] .qty-six-accounts>button>div.items-baseline>span{white-space:nowrap!important;word-break:normal!important;overflow-wrap:normal!important}\nhtml[data-qtyi-fold=\"active\"] #tabs small{white-space:nowrap;word-break:normal;overflow-wrap:normal}\n";style.textContent+="\nhtml[data-qtyi-fold=\"active\"] .qtyi-note{position:relative;width:172px;max-width:100%;min-height:1.5em}\nhtml[data-qtyi-fold=\"active\"] .qtyi-note-line{display:block;width:100%;white-space:nowrap;overflow:hidden;text-overflow:clip;word-break:normal}\nhtml[data-qtyi-fold=\"active\"] .qtyi-note>details{display:none}\nhtml[data-qtyi-fold=\"active\"] .qtyi-note[data-qtyi-note-long]>.qtyi-note-line{position:absolute;left:0;top:0;visibility:hidden;pointer-events:none}\nhtml[data-qtyi-fold=\"active\"] .qtyi-note[data-qtyi-note-long]>details{display:block}\nhtml[data-qtyi-fold=\"active\"] .qtyi-note summary{list-style:none;cursor:pointer;color:#1d4ed8;text-decoration:underline;font-size:14px;font-weight:600;white-space:nowrap}\nhtml[data-qtyi-fold=\"active\"] .qtyi-note summary::-webkit-details-marker{display:none}\nhtml[data-qtyi-fold=\"active\"] .qtyi-note-full{white-space:pre-wrap;overflow-wrap:anywhere;word-break:keep-all;margin-top:6px}\n";document.head.append(style);}
 function noteCell(el){
  if(el.children.length)return;const raw=el.textContent;if(!raw.trim())return;
  const wrap=document.createElement('div'),line=document.createElement('span'),d=document.createElement('details'),s=document.createElement('summary'),full=document.createElement('div');
  wrap.className='qtyi-note';line.className='qtyi-note-line';line.textContent=raw;s.textContent='자세히';full.className='qtyi-note-full';full.textContent=raw;d.append(s,full);wrap.append(line,d);d.addEventListener('toggle',()=>{s.textContent=d.open?'접기':'자세히'});el.replaceChildren(wrap);
 }
 function measureNotes(){for(const n of main.querySelectorAll('.qtyi-note')){const l=n.querySelector('.qtyi-note-line');if(!l.clientWidth)continue;const long=/[\r\n]/.test(l.textContent)||l.scrollWidth>l.clientWidth+1;n.toggleAttribute('data-qtyi-note-long',long);const d=n.querySelector('details');if(!long&&d.open)d.open=false;}}
 function fold(el,h){
 if(h==='비고'){noteCell(el);return;}
 if(!/^(진입 근거|청산 조건|판단 근거|매매 근거|비고)$/.test(h)||el.children.length)return;
 const raw=el.textContent;if([...raw.trim()].length<=36)return;
 const d=document.createElement('details');d.className='qtyi-fold';
 const s=document.createElement('summary'),p=document.createElement('span'),label=document.createElement('span'),full=document.createElement('div');
 p.className='qtyi-fold-preview';p.textContent=[...raw.trim()].slice(0,36).join('')+'…';label.className='qtyi-fold-label';label.textContent='자세히 펼치기';
 full.className='qtyi-fold-full';full.textContent=raw;s.append(p,label);d.append(s,full);
 d.addEventListener('toggle',()=>{label.textContent=d.open?'접기':'자세히 펼치기'});el.replaceChildren(d);
}
 const numeric=/^(?:보유수량|수량|평균매입가|평균매수가|매입단가|매입가|평가단가|평가금액|매입원가|거래금액|체결금액|체결가|매수가\s*\/\s*매도가|매수가|매도가|모의 비용|수수료|비용|평가손익|실현손익|평가수익률|실현수익률|매도분 매입원가|전 거래일 종가|손익|수익률|비중)(?:\s*\([^)]*\))?$/;
 const dateHeader=/^(?:거래일시|거래일|체결일시|체결일|일자|날짜|평가일)(?:\s*\([^)]*\))?$/;
 const statusHeader=/^청산 조건 충족 여부$/;
 const status={'충족':'MET','미충족':'NOT_MET','판정 불가':'UNKNOWN','판정 대기':'WAIT'};
 const dateOf=s=>{const m=norm(s).match(/^(\d{4}-\d{2}-\d{2})(?:$|[ T]\d{2}:\d{2}(?::\d{2})?(?:[+-]\d{2}:\d{2})?$)/);if(!m)return null;const d=new Date(m[1]+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===m[1]?m[1]:null;};
 function set(el,key,value){if(value===null||value===false)el.removeAttribute(key);else if(el.getAttribute(key)!==String(value))el.setAttribute(key,String(value));}
 function decorateTable(table){
  const head=table.tHead?.rows[0];if(!head)return;
  const headers=[...head.cells].map(c=>norm(c.textContent));if(!headers.length)return;
  set(table,'data-qtyi-ledger','');
  const dateCol=headers.findIndex(x=>dateHeader.test(x));
  const qroDetail=root.dataset.qtyiView==='paper-detail'&&/^#qro-(owned|inverse)$/.test(location.hash)&&table.closest('#trades')&&headers.at(-1)==='비고';
  const groups=new Map();let prior=null;
  function cell(el,i,isHeader){const h=headers[i]||'';set(el,'data-qtyi-numeric',numeric.test(h)?'':null);set(el,'data-qtyi-date',dateHeader.test(h)?'':null);set(el,'data-qtyi-basis',/^(진입 근거|청산 조건)$/.test(h)?'':null);if(operational){set(el,'data-qtyi-name',/^(종목명|종목|종목명\s*[·/]\s*코드)$/.test(h)?'':null);set(el,'data-qtyi-code',/^(코드|종목코드)$/.test(h)?'':null);set(el,'data-qtyi-side',h==='구분'?'':null);set(el,'data-qtyi-fold-cell',/^(진입 근거|청산 조건|판단 근거|매매 근거|비고)$/.test(h)?'':null);}set(el,'data-qtyi-status',statusHeader.test(h)?(isHeader?'':(status[norm(el.textContent)]||'')):null);}
  [...head.cells].forEach((c,i)=>cell(c,i,true));
  for(const body of table.tBodies)for(const row of body.rows){
   const cells=[...row.cells];let day=null;
   if(cells.length===headers.length&&cells.every(c=>c.colSpan===1)){
    cells.forEach((c,i)=>{cell(c,i,false);if(/^(평가손익|실현손익|평가수익률|실현수익률)(?:\s*\([^)]*\))?$/.test(headers[i]||''))pnl(c);if(operational)fold(c,headers[i]||'');});
    if(dateCol>=0)day=dateOf(cells[dateCol].textContent);
    else if(qroDetail)day=dateOf(cells.at(-1).textContent);
   }else for(const c of cells){for(const k of ['numeric','date','basis','status','name','code','side','fold-cell'])set(c,'data-qtyi-'+k,null)}
   if(day&&!groups.has(day))groups.set(day,groups.size%2);
   set(row,'data-qtyi-day-band',day?groups.get(day):null);
   set(row,'data-qtyi-day-boundary',day&&prior!==null&&day!==prior?'':null);
   prior=day;
  }
 }
 function pnl(el){if(!el)return;let t=norm(el.textContent).replace(/[원%]$/,'').trim();let n=null;if(/^[+\-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(t)){const v=Number(t.replace(/,/g,'').replace('−','-'));if(Number.isFinite(v))n=v}set(el,'data-qtyi-pnl',n===null?'unavailable':n>0?'positive':n<0?'negative':'neutral');}
 function update(){for(const table of main.querySelectorAll('table'))decorateTable(table);pnl(document.getElementById('value-pnl'));pnl(document.getElementById('value-rate'));if(operational)requestAnimationFrame(measureNotes);if(root.dataset.qtyiView==='paper-overview'){
  const walker=document.createTreeWalker(main,NodeFilter.SHOW_COMMENT);while(walker.nextNode()){const c=walker.currentNode;if(['qty-field-88','qty-field-89','qty-field-91','qty-field-208','qty-field-210'].includes(c.data))pnl(c.parentElement)}
 }}
 let pending=false;function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;update()})}
 new MutationObserver(schedule).observe(main,{subtree:true,childList:true,characterData:true});
 addEventListener('hashchange',schedule);addEventListener('resize',schedule);document.fonts?.ready.then(schedule);update();
})();
