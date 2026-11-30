'use strict';
// Pure presentation layer. No fetch, storage, financial calculation, order,
// account selection or source mutation. Only annotates rendered table cells.
(()=>{
 const root=document.documentElement;
 if(!root.classList.contains('qty-insight-publication')||!root.dataset.qtyiView?.startsWith('paper'))return;
 const main=document.querySelector('main');if(!main)return;
 const norm=s=>s.replace(/\s+/g,' ').trim();
 const numeric=/^(?:보유수량|수량|평균매입가|평균매수가|매입단가|매입가|평가단가|평가금액|매입원가|거래금액|체결금액|체결가|매수가\s*\/\s*매도가|매수가|매도가|모의 비용|수수료|비용|평가손익|실현손익|손익|수익률|비중)(?:\s*\([^)]*\))?$/;
 const dateHeader=/^(?:거래일시|거래일|체결일시|체결일|일자|날짜)(?:\s*\([^)]*\))?$/;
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
  function cell(el,i,isHeader){const h=headers[i]||'';set(el,'data-qtyi-numeric',numeric.test(h)?'':null);set(el,'data-qtyi-date',dateHeader.test(h)?'':null);set(el,'data-qtyi-basis',/^(진입 근거|청산 조건)$/.test(h)?'':null);set(el,'data-qtyi-status',statusHeader.test(h)?(isHeader?'':(status[norm(el.textContent)]||'')):null);}
  [...head.cells].forEach((c,i)=>cell(c,i,true));
  for(const body of table.tBodies)for(const row of body.rows){
   const cells=[...row.cells];let day=null;
   if(cells.length===headers.length&&cells.every(c=>c.colSpan===1)){
    cells.forEach((c,i)=>cell(c,i,false));
    if(dateCol>=0)day=dateOf(cells[dateCol].textContent);
    else if(qroDetail)day=dateOf(cells.at(-1).textContent);
   }else for(const c of cells){for(const k of ['numeric','date','basis','status'])set(c,'data-qtyi-'+k,null)}
   if(day&&!groups.has(day))groups.set(day,groups.size%2);
   set(row,'data-qtyi-day-band',day?groups.get(day):null);
   set(row,'data-qtyi-day-boundary',day&&prior!==null&&day!==prior?'':null);
   prior=day;
  }
 }
 function pnl(el){if(!el)return;let t=norm(el.textContent).replace(/원$/,'').trim();let n=null;if(/^[+\-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(t)){const v=Number(t.replace(/,/g,'').replace('−','-'));if(Number.isFinite(v))n=v}set(el,'data-qtyi-pnl',n===null?'unavailable':n>0?'positive':n<0?'negative':'neutral');}
 function update(){for(const table of main.querySelectorAll('table'))decorateTable(table);pnl(document.getElementById('value-pnl'));if(root.dataset.qtyiView==='paper-overview'){
  const walker=document.createTreeWalker(main,NodeFilter.SHOW_COMMENT);while(walker.nextNode()){const c=walker.currentNode;if(c.data==='qty-field-88'||c.data==='qty-field-91')pnl(c.parentElement)}
 }}
 let pending=false;function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;update()})}
 new MutationObserver(schedule).observe(main,{subtree:true,childList:true,characterData:true});
 addEventListener('hashchange',schedule);update();
})();
