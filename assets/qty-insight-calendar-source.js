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
function officialScheduleEvents(p){
 if(!p||p.schema!=='QTY_C01_OFFICIAL_SCHEDULE_REFERENCE_V1'||p.canonical_authority!==false||
    p.auto_update!==false||!validDay(p.verified_as_of_kst_date)||!Array.isArray(p.events))
  throw Error('공식기관 참고 일정 형식 미확인');
 // Archived C01 publications carry five source records and have no count field.
 const count=Object.hasOwn(p,'event_count')?p.event_count:5;
 if(!Number.isSafeInteger(count)||count!==p.events.length)throw Error('공식기관 참고 일정 건수 불일치');
 const ids=new Set();
 for(const r of p.events){
  if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.title!=='string'||!r.title.trim()||
     !validDay(r.date_start)||!validDay(r.date_end)||r.date_end<r.date_start||
     r.source_tier!=='OFFICIAL_PRIMARY'||r.event_status!=='PENDING'||
     typeof r.source_url!=='string'||!/^https:\/\//.test(r.source_url)||
     !['EXACT_KST','SOURCE_LOCAL_DATE_ONLY'].includes(r.time_precision))
   throw Error('공식기관 참고 일정 항목 미확인');
  if(r.time_precision==='EXACT_KST'&&
     (typeof r.kst_datetime!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:00\+09:00$/.test(r.kst_datetime)||
     r.date_start!==r.kst_datetime.slice(0,10)))throw Error('공식기관 일정 시각 미확인');
  ids.add(r.id);
 }
 return p.events;
}
function scheduleReferences(envelope){
 const ref=envelope.references?.c01;
 const matched=new Map(), events=[];
 if(ref?.publication_approved!==true)return {matched,events};
 const byId=new Map(envelope.payload.items.map(event=>[event.event_id,event]));
 for(const item of officialScheduleEvents(ref.payload)){
  if(!Object.hasOwn(item,'canonical_event_id')){events.push(item);continue;}
  const id=item.canonical_event_id,event=byId.get(id);
  if(!event||matched.has(id)||event.source_id!==item.source_id||event.source_url!==item.source_url||
     event.event_type!==item.event_type||event.market!==item.market||event.all_day!==false||
     item.time_precision!=='EXACT_KST'||Date.parse(event.start_at)!==Date.parse(item.kst_datetime))
   throw Error('QTY 일정과 공식기관 근거 불일치');
  matched.set(id,item);
 }
 return {matched,events};
}
async function readOfficialReferences(start,end){
 const envelope=await load();
 if(envelope.references?.c01?.publication_approved!==true)throw Error('공개 승인 참고자료 미제공');
 const refs=scheduleReferences(envelope);
 return {events:refs.events.filter(r=>overlaps({start:r.date_start,end:r.date_end},start,end)),
         verifiedOn:envelope.references.c01.payload.verified_as_of_kst_date};
}
async function readScheduleWindow(start,end){
 const envelope=await load(),calendar=project(envelope,start,end);
 try{
  const refs=scheduleReferences(envelope);
  const events=refs.events.filter(r=>overlaps({start:r.date_start,end:r.date_end},start,end));
  return {calendar,events,matched:refs.matched,verifiedOn:envelope.references?.c01?.payload?.verified_as_of_kst_date};
 }catch(error){return {calendar,events:[],matched:new Map(),referenceError:error.message};}
}
window.QTYInsightCalendarSource=Object.freeze({validDay,eventDay,eventRange,overlaps,project,scheduleReferences,readScheduleWindow,readOfficialReferences,readCalendar:async(start,end)=>project(await load(),start,end),readReference});
})();
