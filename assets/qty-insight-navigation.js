/* QTY Insight: shared public navigation; native readers and content remain intact. */
(()=>{
 'use strict';
 if(new URLSearchParams(location.search).get('input')==='stitch')return;
 const source=document.currentScript;if(!source?.src)return;
 const base=new URL('../',source.src),root=document.documentElement,body=document.body;
 const pages={
  home:['종합 시황 브리핑','workspace/index.html'],market:['시장 상세','workspace/market.html'],calendar:['증시 캘린더','workspace/calendar.html'],
  discovery:['종목 발굴','workspace/analysis.html#discovery'],stock:['종목 분석','workspace/analysis.html#stock'],portfolio:['포트폴리오','workspace/analysis.html#portfolio'],
  accounts:['가상계좌 관리','workspace/accounts.html'],ledger:['원장 상세','workspace/account-detail.html'],reader:['브리핑 원문','workspace/briefing-detail.html'],
  board:['브리핑 게시판','briefings/'],research:['연구보고서','research/'],operations:['운영 관리','workspace/analysis.html#operations']
 };
 const quick=[['home'],['accounts'],['reader'],['ledger'],['board'],['research']];
 const groups=[['시장',['home','market','calendar']],['투자',['discovery','stock','portfolio','accounts','ledger']],['자료·운영',['reader','board','research','operations']]];
 const relative=location.pathname.startsWith(base.pathname)?location.pathname.slice(base.pathname.length):'';
 const main=document.querySelector('main');if(!main)return;
 const homeShell=document.querySelector('.home-shell'),paper=root.dataset.qtyiView?.startsWith('paper');
 const stitch=!paper&&!homeShell&&!!body.querySelector(':scope > aside')&&!!main.closest('.pl-60');
 const layout=paper?'paper':homeShell?'home':stitch?'stitch':'plain',host=homeShell||body;
 let header=host.querySelector(':scope > header'),side=host.querySelector(':scope > aside');
 if(!header){header=document.createElement('header');host.insertBefore(header,host.firstChild)}
 if(!side){side=document.createElement('aside');host.insertBefore(side,main)}
 function retain(el){for(const n of [...el.children]){n.dataset.qtyiNavLegacy='';n.hidden=true;n.inert=true}}
 function make(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
 function current(){if(relative==='workspace/analysis.html'){const v=location.hash.slice(1).split('?')[0];return ['discovery','stock','portfolio','operations'].includes(v)?v:'discovery'}if(relative==='workspace/market.html')return 'market';if(relative==='workspace/calendar.html')return 'calendar';if(relative==='workspace/accounts.html')return 'accounts';if(relative==='workspace/account-detail.html')return 'ledger';if(relative==='workspace/briefing-detail.html')return 'reader';if(relative.startsWith('briefings/'))return 'board';if(relative.startsWith('research/'))return 'research';return 'home'}
 function accountHash(){return ['accounts','ledger'].includes(current())&&/^#(?:qb|qro(?:-owned|-inverse)?|qd-short|qd-medium|qd-long)$/.test(location.hash)?location.hash:''}
 function routeHash(key){
  if(['accounts','ledger'].includes(key))return accountHash();
  if(!['board','home','reader'].includes(key)||!['board','home','reader'].includes(current()))return '';
  let id;
  if(current()==='reader'){
   try{id=decodeURIComponent(location.hash.slice(1))}catch{return ''}
  }else{id=new URLSearchParams(location.hash.slice(1)).get('post')}
  if(!id)return '';
  return (key==='reader'?'#':'#post=')+encodeURIComponent(id);
 }
 function link(key,label){const a=make('a','qty-nav-link',label||pages[key][0]);a.dataset.qtyiRoute=key;const refresh=()=>{a.href=new URL(pages[key][1]+routeHash(key),base).href};refresh();for(const event of ['focus','pointerdown','click'])a.addEventListener(event,refresh);return a}
 retain(header);retain(side);header.classList.add('qtyi-common-header');side.classList.add('qtyi-common-sidebar');side.id=side.id||'qtyi-common-sidebar';
 const bar=make('div','qty-nav-bar'),brand=make('a','qty-nav-brand');brand.href=new URL(pages.home[1],base).href;brand.setAttribute('aria-label','QTY Insight 홈');brand.append(make('strong','', 'QTY'),make('small','', 'INSIGHT'));
 const top=make('div','qty-nav-quick');top.setAttribute('role','navigation');top.setAttribute('aria-label','주 메뉴');for(const [key,label] of quick)top.append(link(key,label));
 const tools=make('div','qty-nav-tools'),badge=make('span','qty-nav-readonly','조회 전용'),menu=make('button','qty-nav-menu','☰ 전체 메뉴');menu.type='button';menu.setAttribute('aria-controls',side.id);menu.setAttribute('aria-expanded','false');tools.append(badge,menu);bar.append(brand,top,tools);header.append(bar);
 const section=make('div','qty-nav-side-content'),nav=make('div','qty-nav-side-links');nav.setAttribute('role','navigation');nav.setAttribute('aria-label','전체 메뉴');section.append(make('div','qty-nav-caption','워크스페이스'));
 for(const [title,keys] of groups){const group=make('div','qty-nav-group');group.append(make('div','qty-nav-group-title',title));for(const key of keys)group.append(link(key));nav.append(group)}
 section.append(nav,make('div','qty-nav-source','데이터 출처 · QTY'));side.append(section);
 for(const n of main.querySelectorAll('.qtyi-mobile-info-menu,:scope > .qtyi-routebar')){n.dataset.qtyiNavLegacy='';n.hidden=true;n.inert=true}
 function select(){const k=current();if(k!=='research'||['research/','research/index.html'].includes(relative))document.title=pages[k][0]+' · QTY Insight';for(const a of [ ...top.querySelectorAll('[data-qtyi-route]'),...nav.querySelectorAll('[data-qtyi-route]')]){a.href=new URL(pages[a.dataset.qtyiRoute][1]+routeHash(a.dataset.qtyiRoute),base).href;const on=a.dataset.qtyiRoute===k;if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}}
 function close(){delete root.dataset.qtyiMenuOpen;menu.setAttribute('aria-expanded','false')}
 menu.addEventListener('click',()=>{const open=root.dataset.qtyiMenuOpen!=='true';if(open){root.dataset.qtyiMenuOpen='true';menu.setAttribute('aria-expanded','true');nav.querySelector('[aria-current=page],a')?.focus()}else close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.dataset.qtyiMenuOpen==='true'){close();menu.focus()}});document.addEventListener('pointerdown',e=>{if(root.dataset.qtyiMenuOpen==='true'&&!side.contains(e.target)&&!menu.contains(e.target))close()});
 nav.addEventListener('click',e=>{if(e.target.closest('a'))close()});addEventListener('hashchange',()=>{select();close()});
 const sync=()=>root.style.setProperty('--qty-nav-height',Math.ceil(header.getBoundingClientRect().height)+'px');
 root.dataset.qtyiNavLayout=layout;root.dataset.qtyiNav='v1';select();sync();if(typeof ResizeObserver==='function')new ResizeObserver(sync).observe(header);addEventListener('resize',()=>{if(innerWidth>1180)close();sync()});
})();
