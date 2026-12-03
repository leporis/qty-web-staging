/* Website-first display transport. QTY owns the API response; the website consumes only approved published projections.
 * No QTY host address, new data collector, API server or persistence. */
(function(){
'use strict';
const FILE='publication-calendar.json',TYPE=new Set(['ECONOMIC_INDICATOR','CENTRAL_BANK','MARKET_HOLIDAY','EARNINGS']);
const validDay=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const kst=d=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
function eventDay(s){if(validDay(s))return s;if(typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(s)&&validDay(s.slice(0,10))&&Number.isFinite(Date.parse(s)))return kst(new Date(s));throw Error('일정 날짜·시간대 계약 불일치');}
// V3 date-only, all-day meetings carry inclusive source-local dates. A missing,
// malformed or differently qualified end cannot establish another event day.
function eventRange(event){
 const start=eventDay(event.start_at);
 const end=event.all_day===true&&validDay(event.start_at)&&validDay(event.end_at)&&event.end_at>=start
  ? event.end_at : start;
 return {start,end};
}
function overlaps(range,start,end){return range.start<=end&&start<=range.end;}
function validateEnvelope(e){
 if(!e||e.schema!=='QTY_INSIGHT_PUBLIC_CALENDAR_V1'||e.publication_approved!==true||e.source_contract!=='CALENDAR_OBSERVATION_STREAM_V3'||typeof e.published_at!=='string'||!Number.isFinite(Date.parse(e.published_at)))throw Error('공개 승인 일정 계약 미확인');
 if(!validDay(e.coverage?.start)||!validDay(e.coverage?.end)||e.coverage.start>e.coverage.end)throw Error('공개 일정 조회 범위 미확인');
 const p=e.payload,c=p?.canonical;
 if(!p||p.automatic_action!==false||p.order_execution!==false||!Array.isArray(p.items)||p.count!==p.items.length||c?.contract_id!==e.source_contract||typeof c.publish_id!=='string'||!/^[a-f0-9]{64}$/i.test(c.publish_id)||typeof c.manifest_sha256!=='string'||!/^[a-f0-9]{64}$/i.test(c.manifest_sha256)||typeof c.freshness!=='string'||typeof c.as_of!=='string'||!Number.isFinite(Date.parse(c.as_of)))throw Error('QTY 정본 응답 계약 불일치');
 const ids=new Set();
 for(const x of p.items){
  if(!x||typeof x.event_id!=='string'||!x.event_id||ids.has(x.event_id)||!TYPE.has(x.event_type)||typeof x.title!=='string'||!x.title.trim()||typeof x.source_id!=='string'||!x.source_id)throw Error('일정 식별자·유형 계약 불일치');
  ids.add(x.event_id);
  const range=eventRange(x);
  // The producer queries the source start date. A zoned event may land on
  // another KST date; keep validating the rest of that approved feed.
  const sourceDay=x.start_at.slice(0,10);
  if((sourceDay<e.coverage.start||sourceDay>e.coverage.end)&&!overlaps(range,e.coverage.start,e.coverage.end))throw Error('공개 일정 범위 불일치');
 }
 return e;
}
function project(e,start,end){validateEnvelope(e);if(!validDay(start)||!validDay(end)||start>end||start<e.coverage.start||end>e.coverage.end)throw Error('선택 기간의 공개 승인 자료 미제공');const p=e.payload,items=p.items.filter(x=>overlaps(eventRange(x),start,end));return {...p,items,count:items.length};}
let inFlight=null;
async function load(){if(inFlight)return inFlight;const url=new URL(FILE,document.baseURI);inFlight=(async()=>{const r=await fetch(url.href,{method:'GET',credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status===404?'공개 승인 일정 미연결':'공개 일정 조회 실패');return validateEnvelope(await r.json());})();try{return await inFlight;}finally{inFlight=null;}}
const keys=Object.freeze({c01:'c01',c02c03:'c02c03',c07:'c07',c04c05:'c04c05',shock_history:'shock_history',shock_context:'shock_context',corporate:'corporate'});
async function readReference(key,query){if(!Object.hasOwn(keys,key))throw Error('미승인 참고자료 연결 금지');const e=await load(),r=e.references?.[key];if(!r||r.publication_approved!==true)throw Error('공개 승인 참고자료 미제공');if(key==='corporate'){const page=r.pages?.[query];if(!page||page.publication_approved!==true||!page.payload)throw Error('선택 기간의 공개 승인 참고자료 미제공');return page.payload;}if(!r.payload)throw Error('공개 승인 참고자료 미제공');return r.payload;}
window.QTYInsightCalendarSource=Object.freeze({validDay,eventDay,eventRange,overlaps,project,readCalendar:async(start,end)=>project(await load(),start,end),readReference});
})();
