/* QTY Insight display-only projection of the existing Calendar V3 GET.
   Source IDs and type pairs are based on existing R436 registry / R4.6 audit.
   No text extraction, schedule inference, calculation of indicators or storage. */
(function(){
'use strict';
const sources=Object.freeze({BEA_RELEASES:['ECONOMIC_INDICATOR','미국 · BEA'],BLS_RELEASES:['ECONOMIC_INDICATOR','미국 · BLS'],BOK_MPC:['CENTRAL_BANK','한국 · 한국은행'],BOJ_MPM:['CENTRAL_BANK','일본 · 일본은행'],ECB_GC:['CENTRAL_BANK','유로존 · ECB'],FED_FOMC:['CENTRAL_BANK','미국 · 연준']});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const validDay=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const kst=d=>{const m=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return {day:m.year+'-'+m.month+'-'+m.day,clock:m.hour+':'+m.minute};};
function dateInfo(e){const s=e.start_at;if(validDay(s))return {day:s,clock:null,precision:'원천 날짜 · 시각 미제공',sort:null};if(typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(s)&&validDay(s.slice(0,10))&&Number.isFinite(Date.parse(s))){const d=kst(new Date(s));return {...d,precision:'KST',sort:Date.parse(s)};}return null;}
function project(p,start,end){
 const calendar=window.QTYInsightCalendarSource;
 if(!validDay(start)||!validDay(end)||end<start||!p||!Array.isArray(p.items)||!p.canonical||typeof p.canonical.publish_id!=='string'||!p.canonical.publish_id.trim()||typeof p.canonical.manifest_sha256!=='string'||!/^[a-f0-9]{64}$/i.test(p.canonical.manifest_sha256))throw Error('INVALID_CALENDAR_V3_RESPONSE');
 const ids=new Set(),rows=[];let excluded=0,unverified=0;
 for(const e of p.items){
  if(!e||typeof e!=='object'||!Object.hasOwn(sources,e.source_id)||e.event_type!==sources[e.source_id][0]){excluded++;continue;}
  if(typeof e.event_id!=='string'||!e.event_id||ids.has(e.event_id))throw Error('INVALID_ECONOMIC_EVENT_ID');ids.add(e.event_id);
  const date=dateInfo(e);if(!date||typeof e.title!=='string'||!e.title.trim()){unverified++;continue;}
  const range=calendar.eventRange(e);
  if(!calendar.overlaps(range,start,end)){excluded++;continue;}
  const url=typeof e.source_url==='string'&&/^https:\/\//.test(e.source_url)?e.source_url:null;
  rows.push({id:e.event_id,title:e.title,source:e.source_id,region:sources[e.source_id][1],type:e.event_type,date,range,status:typeof e.status==='string'&&e.status?e.status:'미확인',url,rawStart:e.start_at});
 }
 rows.sort(compareDates);
 return {rows,excluded,unverified,received:p.items.length,publishId:p.canonical.publish_id,manifest:p.canonical.manifest_sha256,freshness:typeof p.canonical.freshness==='string'?p.canonical.freshness:'UNVERIFIED',asOf:typeof p.canonical.as_of==='string'?p.canonical.as_of:null};
}
function compareDates(a,b){return a.date.day.localeCompare(b.date.day)||(a.date.sort??Infinity)-(b.date.sort??Infinity)||a.id.localeCompare(b.id);}
function referenceRows(events){
 return events.filter(r=>Object.hasOwn(sources,r.source_id)&&sources[r.source_id][0]===r.event_type).map(r=>{
  const date=dateInfo({start_at:r.time_precision==='EXACT_KST'?r.kst_datetime:r.date_start});
  return {id:'C01:'+r.id,title:r.title,region:sources[r.source_id][1],date,
          range:{start:r.date_start,end:r.date_end},status:'공식기관 참고 일정',url:r.source_url};
 });
}
const active=new WeakMap();
function panel(host,day){
 if(!host||!validDay(day))return;
 let ui=host.querySelector('[data-qtyi-economic-panel]');
 if(!ui){ui=el('div',undefined,'qtyi-economic-panel');ui.dataset.qtyiEconomicPanel='1';host.append(ui);}
 const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+6);const end=d.toISOString().slice(0,10);
 const n=(active.get(host)||0)+1;active.set(host,n);ui.replaceChildren();ui.dataset.state='LOADING';
 const head=el('div',undefined,'qtyi-economic-head');head.append(el('span',day+' ~ '+end+' · 7일'));const a=el('a','증시 캘린더 전체 보기 →');a.href='calendar.html?date='+encodeURIComponent(day);head.append(a);ui.append(head);
 const status=el('p','공개 승인 일정 확인 중','qtyi-economic-note');status.setAttribute('role','status');ui.append(status);
 const list=el('div',undefined,'qtyi-economic-list');ui.append(list);
 const note=el('p','경제지표·중앙은행 정책만 표시합니다. 과거 당시 관측 일정의 재현은 아니며, 조회 시작일 전부터 이어진 일정은 발행 자료에 포함된 경우만 표시합니다.','qtyi-economic-note');ui.append(note);
 (async()=>{try{
 const result=await window.QTYInsightCalendarSource.readScheduleWindow(day,end);
 if(active.get(host)!==n)return;
 const m=project(result.calendar,day,end),references=referenceRows(result.events);
 const official=m.rows.map(row=>{
  const evidence=result.matched.get(row.id);
  return {...row,title:evidence?.title||row.title,status:'QTY 수록 일정'+(evidence?' · 공식기관 교차확인':'')+' · '+row.status};
 });
 const rows=official.concat(references).sort(compareDates);
 ui.dataset.state='READY';ui.dataset.publishId=m.publishId;
 status.textContent='QTY 수록 일정 '+m.rows.length+'건'+(references.length?' · 공식기관 참고 '+references.length+'건':'')+
                    (result.referenceError?' · 공식기관 참고 일정 확인 불가':'');
 if(!rows.length)list.append(el('p','공개된 조회 범위에서 표시할 경제·정책 일정이 없습니다. 실제 전체 일정이 없다는 뜻은 아닙니다.','qtyi-economic-note'));
 for(const row of rows){const x=el('article',undefined,'qtyi-economic-row');x.dataset.eventId=row.id;x.append(el('div',(row.range.start===row.range.end?row.range.start:row.range.start+' ~ '+row.range.end)+' · '+(row.date.clock?row.date.clock+' KST':row.date.precision),'qtyi-economic-note'),el('strong',row.title),el('div',row.region+' · '+row.status,'qtyi-economic-note'));if(row.url){const l=el('a','원천 보기');l.href=row.url;l.target='_blank';l.rel='noopener noreferrer';x.append(l);}list.append(x);}
 ui.append(el('p','정본 최신성 '+m.freshness+' · 기준 '+(m.asOf||'미확인')+' · 발행 ID '+m.publishId,'qtyi-economic-note'));
 }catch(e){if(active.get(host)!==n)return;ui.dataset.state='UNAVAILABLE';delete ui.dataset.publishId;status.textContent=String(e.message||e)+' · 브리핑 문장으로 대체하지 않습니다.';list.replaceChildren();}})();
}
window.QTYInsightEconomic=Object.freeze({project,panel});
})();
