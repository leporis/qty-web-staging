
/* QTY_UNIFIED_CALENDAR_R2_CANDIDATE_READONLY: R16.20 native calendar plus existing reader projections */
(function(){
  'use strict';
  const host=document.getElementById('qtyCalendarNative');if(!host)return;
  const S=window.QTYInsightCalendarSource;
  const grid=host.querySelector('[data-qcal-grid]'),title=host.querySelector('[data-qcal-month]');
  const state=host.querySelector('[data-qcal-status]'),list=host.querySelector('[data-qcal-list]');
  const detail=host.querySelector('[data-qcal-detail]'),sourceSel=host.querySelector('[data-qcal-source]');
  const typeSel=host.querySelector('[data-qcal-type]'),search=host.querySelector('[data-qcal-search]');
  const meta=host.querySelector('[data-qcal-meta]');
  const kstParts=d=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);const m=Object.fromEntries(parts.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return m.year+'-'+m.month+'-'+m.day;};
  const today=kstParts(new Date());
  const requested=new URLSearchParams(location.search).get('date');const initial=S.validDay(requested)?requested:today;
  let year=Number(initial.slice(0,4)),month=Number(initial.slice(5,7)),selectedDay=initial;
  let officialItems=[],referenceItems=[],ipoItems=[],ipoWatch=[],c01Items=[],threeItems=[],requestId=0,waiting=false,published='',freshness='',asOf='';
  let c01Error='',c01AsOf='',c01Ready=false,c01SourceCount=0,c01ProjectionCount=0;
  let threeError='',threeReady=false,threeAsOf='';
  let ipoError='',ipoAsOf='',ipoReady=false;
  let shockItems=[],shockContexts=Object.create(null),shockContextStatus='미확인',shockStatus='조회 대기';
  let c04Refs=[],c05Refs=[],overlayStatus='미조회',overlayErr='';
  let refPublished='',refTotal=0,refOffset=0,refPartial=false,refError='',officialError='',refLoading=false;
  let viewMode='month',listingLimit=150;
  const pageSize=20,initialPages=8,incrementPages=8;
  const chosen=new Set(['C01','C02','C03','C04','C05','C06','C07','C10']);
  let marketFilter='ALL',statusFilter='ALL';
  const categories=[['C01','경제·정책 · 공식 근거 참고'],['C02','실적발표'],['C03','기업 공시·IR 참고'],['C04','투자경고·조치 · 검증된 공시 일부'],['C05','테마 관련 연구 관측 · 발생 미확정'],['C06','과거 시장 급변동'],['C07','IPO·상장 · 근거 확인 참고'],['C10','휴장·거래일']];
  const pendingCodes=new Set(['C04','C05']);
  const ymd=(y,m,d)=>String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
  const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
  const text=v=>v==null?'':String(v);
  function el(tag,cls,body){const n=document.createElement(tag);if(cls)n.className=cls;if(body!=null)n.textContent=String(body);return n;}
  const rawDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}/.test(v)?v:null;
  function itemDay(e){const raw=rawDay(e.start_at??e.start_time??e.event_start_at??e.date??e.event_date);if(!raw)return null;if(/(?:Z|[+-]\d{2}:\d{2})$/.test(raw)&&raw.includes('T')){const d=new Date(raw);return Number.isNaN(d.valueOf())?null:kstParts(d);}return raw.slice(0,10);}
  const typeName=k=>categories.find(x=>x[0]===k)?.[1]||k;
  function marketGroup(e){if(e.market==='KR'||e.market==='KOSPI'||e.market==='KOSDAQ')return 'KR';if(e.market==='US')return 'US';return 'UNKNOWN';}
  function options(sel,values,label){const prev=sel.value;sel.replaceChildren(new Option(label,''));for(const v of values)sel.add(new Option(v,v));sel.value=values.includes(prev)?prev:'';}
  function eventStatus(e){const s=text(e.status).toUpperCase();if(/CANCEL/.test(s))return 'CANCELLED';if(/CHANGE|REVISION|CORRECT/.test(s))return 'CHANGED';if(/CONFIRM/.test(s))return 'CONFIRMED';if(/SCHEDUL|PEND|TENTATIVE|CANDIDATE/.test(s))return 'PENDING';return 'UNKNOWN';}
  function matches(e){
    if(!chosen.has(e.calendar_type))return false;
    if(marketFilter!=='ALL'&&marketGroup(e)!==marketFilter)return false;
    if(statusFilter!=='ALL'&&eventStatus(e)!==statusFilter)return false;
    if(sourceSel.value&&e.source_id!==sourceSel.value)return false;
    if(typeSel.value&&e.event_type!==typeSel.value)return false;
    const q=search.value.trim().toLocaleLowerCase();
    return !q||[e.title,e.name,e.description,e.source_id,e.event_type,e.identifier,e.company_name].some(v=>text(v).toLocaleLowerCase().includes(q));
  }
  function makeToolbar(){
    const filters=host.querySelector('.qcal-native-filters');
    const bar=el('div','qcal-uc-bar');bar.dataset.qcalUnifiedBar='1';
    const actions=el('div','qcal-uc-actions');
    for(const [caption,all] of [['전체 선택',true],['전체 해제',false]]){
      const b=el('button','qcal-uc-action',caption);b.type='button';b.dataset.qcalAction=all?'all':'none';
      b.addEventListener('click',()=>{chosen.clear();if(all)for(const [k] of categories)chosen.add(k);syncChecks();notify();});actions.append(b);
    }
    const selector=el('div','qcal-uc-choices');
    for(const [key,label] of categories){const box=el('label','qcal-uc-choice'+(pendingCodes.has(key)?' is-pending':''));const c=el('input');c.type='checkbox';c.checked=true;c.dataset.qcalCategory=key;c.addEventListener('change',()=>{if(c.checked)chosen.add(key);else chosen.delete(key);notify();});box.append(c,document.createTextNode(label));selector.append(box);}
    const controls=el('div','qcal-uc-controls');
    const market=el('select');market.setAttribute('aria-label','시장 선택');market.dataset.qcalMarket='1';for(const [v,l] of [['ALL','전체 시장'],['KR','국내'],['US','미국'],['UNKNOWN','시장 미확인']])market.add(new Option(l,v));
    market.addEventListener('change',()=>{marketFilter=market.value;notify();});
    const status=el('select');status.setAttribute('aria-label','상태 선택');for(const [v,l] of [['ALL','전체 상태'],['CONFIRMED','확정'],['PENDING','예정·잠정'],['CHANGED','변경'],['CANCELLED','취소'],['UNKNOWN','상태 미확인']])status.add(new Option(l,v));status.addEventListener('change',()=>{statusFilter=status.value;notify();});
    const view=el('select');view.setAttribute('aria-label','캘린더 보기');for(const [v,l] of [['month','월간'],['week','주간'],['list','목록']])view.add(new Option(l,v));view.addEventListener('change',()=>{viewMode=view.value;listingLimit=150;notify();});
    controls.append(market,status,view);
    const s=el('p','qcal-uc-source-status');s.dataset.qcalUcSourceStatus='1';s.setAttribute('role','status');
    const load=el('button','qcal-uc-action','기업 참고 일정 더 불러오기');load.dataset.qcalRefMore='1';load.type='button';load.hidden=true;load.addEventListener('click',()=>loadReferencePages(incrementPages,requestId));
    const disclosure=el('details','qtyi-calendar-provenance');disclosure.append(el('summary','','원천별 조회 상태 및 자료 한계'),s);
    bar.append(actions,selector,controls,disclosure,load);filters.after(bar);return {bar,sourceStatus:s,more:load};
  }
  const uc=makeToolbar();
  // Exactly one calendar grid. C06 incidents are read-only events in this grid.
  host.dataset.qcalUnified='1';

  function syncChecks(){for(const c of uc.bar.querySelectorAll('[data-qcal-category]'))c.checked=chosen.has(c.dataset.qcalCategory);}
  function notify(){
    detail.hidden=true;
    render();window.dispatchEvent(new Event('qty:unifiedcalendar:filters'));
  }
  window.QTY_UNIFIED_CALENDAR_FILTERS={
    allowsShock(e){const q=search.value.trim().toLocaleLowerCase();return chosen.has('C06')&&marketFilter!=='US'&&marketFilter!=='UNKNOWN'&&(statusFilter==='ALL'||statusFilter==='CONFIRMED')&&(!q||[e.market,e.event_type,e.kind,e.notes,e.event_date].some(v=>text(v).toLocaleLowerCase().includes(q)));},
    enabled(k){return chosen.has(k);},showLegacyShockPanel(){return false;}
  };
  function shockLabel(e){const m=e.market==='KOSPI'?'코스피':'코스닥';return m+' '+(e.event_type==='SIDECAR'?(e.kind==='BUY'?'매수 사이드카':'매도 사이드카'):'서킷브레이커');}
  function mapShock(e){return {
    calendar_type:'C06',event_id:'C06_HISTORICAL:'+e.event_id,
    title:shockLabel(e),event_type:e.event_type,market:e.market,kind:e.kind,
    start_at:e.event_date,status:'CONFIRMED_HISTORICAL',
    source_id:'QTY_MARKET_SHOCK_HISTORY_V1',source_url:e.source_url,
    description:e.notes||'',timezone:'Asia/Seoul',
    _record_status:'C06_VERIFIED_PAST_REFERENCE_NOT_CANONICAL',
    _authority:e.primary_source_status,_shock:e
  };}
  function checkedShockContext(e,field){
    const c=shockContexts?.[e.event_date]?.[field];
    if(!c||c.status!=='VERIFIED_HISTORICAL'||c.event_date!==e.event_date)return null;
    if(!['AS_OBSERVED','RETROSPECTIVE_RECONSTRUCTION'].includes(c.provenance_mode))return null;
    if(c.provenance_mode==='AS_OBSERVED'&&c.availability_verified!==true)return null;
    if(typeof c.method_version!=='string'||!c.method_version.trim()||typeof c.source_sha256!=='string'||!/^[a-f0-9]{64}$/i.test(c.source_sha256))return null;
    if(typeof c.verified_at_utc!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(c.verified_at_utc))return null;
    const v=c.value;
    if(v===null||v===undefined||typeof v==='boolean'||(typeof v!=='number'&&typeof v!=='string')||(typeof v==='number'&&!Number.isFinite(v))||(typeof v==='string'&&(!v.trim()||v.length>120)))return null;
    return c;
  }
  function showShockContext(container,e,field,heading){
    const block=el('div');block.append(el('strong','',heading));
    const c=checkedShockContext(e,field);
    if(!c){block.append(el('p','qcal-shock-unknown','❓ 과거 계산·검증 대기'));}
    else {block.append(el('p','qcal-shock-context-verified',String(c.value)));
      block.append(el('p','qcal-shock-context-caption',(c.provenance_mode==='AS_OBSERVED'?'당시 관측 기록':'과거 자료 사후 재계산')+' · '+c.event_date+' · '+c.method_version));}
    container.append(block);
  }
  function openShockDetails(e){
    const raw=e._shock;detail.replaceChildren();detail.append(el('h3','',e.title));
    const rows=[['분류','C06 · 과거 시장 급변동'],['발동일',raw.event_date],['발동시각 (한국)',raw.activation_time_kst||'정확한 시각 미확인'],['시장',raw.market],['조치',raw.event_type==='SIDECAR'?'사이드카 · 프로그램매매 호가 효력 일시 정지':'서킷브레이커 · 시장 매매거래 중단'],['증거 등급',raw.primary_source_status==='KRX_KIND_PRIMARY'?'KRX KIND 공식 원문':'당시 언론 보도 · KRX 원문 미연결'],['자료 범위','확인된 과거 사례 · 전체 발동 모집단 아님'],['과거 맥락 검증',shockContextStatus]];
    for(const [k,v] of rows){const p=el('p','qcal-native-detail-row');p.append(el('strong','',k+' · '),document.createTextNode(text(v)));detail.append(p);}
    if(raw.notes)detail.append(el('p','qcal-shock-proof',raw.notes));
    const box=el('div','qcal-shock-context');showShockContext(box,raw,'market_temperature','🌡️ 시장 온도');showShockContext(box,raw,'macro_weather','🌤️ 매크로 날씨');detail.append(box);
    if(/^https:\/\//.test(raw.source_url)){const a=el('a','qcal-shock-proof','발동 근거 확인 ↗');a.href=raw.source_url;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);}
    detail.hidden=false;
  }
  function setShockHistory(events,contexts,contextStatus,status){
    if(!Array.isArray(events))return;
    shockItems=events.map(mapShock);shockContexts=contexts||Object.create(null);
    shockContextStatus=text(contextStatus||'검증 결과 없음');shockStatus=text(status||'미확인');
    updateSelectors();render();
  }
  function mapOfficial(e,evidence,verifiedOn){
    const category=e.event_type==='MARKET_HOLIDAY'?'C10':(e.event_type==='EARNINGS'?'C02':'C01');
    const exact=S.validDay(e.start_at)||!/(?:Z|[+-]\d\d:\d\d)$/.test(e.start_at||'')?NaN:Date.parse(e.start_at);
    let koreanTime=null;
    if(Number.isFinite(exact)&&!e.all_day){
      koreanTime=e.start_at.endsWith('+09:00')?e.start_at:
        new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'long'}).format(exact);
    }
    const local=evidence?.source_local_datetime;
    const sameInstant=Boolean(local)&&Date.parse(local)===exact;
    return {...e,title:evidence?.title||e.title,_sourceTitle:e.title,_officialEvidence:evidence,
      calendar_type:category,_authority:'CALENDAR_OBSERVATION_STREAM_V3',_record_status:'OFFICIAL_CANONICAL',
      _calendarRange:S.eventRange(e),_kst_datetime:koreanTime,_source_local_datetime:sameInstant?local:null,
      timezone:sameInstant?evidence.source_timezone:e.timezone,_verified_date:evidence?verifiedOn:null};
  }
  /* C07: published public-source reference snapshot; never Calendar V3 canonical authority. */
  function mapIpo(r){
    if(!r||typeof r!=='object'||typeof r.id!=='string'||
       !/^\d{4}-\d{2}-\d{2}$/.test(r.event_date)||
       typeof r.source_url!=='string'||!/^https:\/\//.test(r.source_url)||
       !['OFFICIAL_PRIMARY','SECONDARY_EXPECTATION'].includes(r.source_tier)||
       !['CONFIRMED','PENDING'].includes(r.event_status))return null;
    return {calendar_type:'C07',event_id:'C07_SOURCE_REF:'+r.id,
      title:r.title,company_name:r.company,identifier:r.ticker||'',market:r.market||'US',
      event_type:r.milestone,start_at:r.event_date,status:r.event_status,
      source_id:r.source_id,source_url:r.source_url,timezone:r.timezone||'UNKNOWN_DATE_ONLY',
      observed_at:r.first_observed_at||null,_authority:'C07_WEB_EVIDENCE_REFERENCE_V1',
      _record_status:r.source_tier==='OFFICIAL_PRIMARY'?(r.event_status==='PENDING'?'C07_OFFICIAL_SCHEDULED_NOT_ACTUAL':'C07_PRIMARY_SOURCE_REFERENCE_NOT_CANONICAL'):'C07_MEDIA_ESTIMATE_NOT_CONFIRMED',
      _date_semantics:'현지 날짜만 확인 · 발생시각 미확인 · KST 일자 변환 금지',
      _ticker_status:r.ticker_status||'UNVERIFIED',
      note:r.note||'',_verified_date:ipoAsOf};
  }

  /* C01 official-source evidence snapshot, not Calendar V3 canonical authority.
     A multi-day event is projected onto each explicit source-local date. No clock
     time is inferred for meetings. The original five records are preserved. */
  function mapC01Record(r){
    if(!r||typeof r!=='object'||typeof r.id!=='string'||typeof r.title!=='string'||
       !/^\d{4}-\d{2}-\d{2}$/.test(r.date_start)||
       !/^\d{4}-\d{2}-\d{2}$/.test(r.date_end)||
       typeof r.source_url!=='string'||!/^https:\/\//.test(r.source_url)||
       r.source_tier!=='OFFICIAL_PRIMARY'||r.event_status!=='PENDING'||
       !['EXACT_KST','SOURCE_LOCAL_DATE_ONLY'].includes(r.time_precision))return null;
    const a=new Date(r.date_start+'T00:00:00Z'),z=new Date(r.date_end+'T00:00:00Z');
    if(!Number.isFinite(a.valueOf())||!Number.isFinite(z.valueOf())||z<a||z-a>7*86400000)return null;
    if(r.time_precision==='EXACT_KST'&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+09:00$/.test(r.kst_datetime||''))return null;
    const out=[];
    for(let d=new Date(a);d<=z;d.setUTCDate(d.getUTCDate()+1)){
      const day=d.toISOString().slice(0,10);
      out.push({calendar_type:'C01',event_id:'C01_OFFICIAL_REFERENCE:'+r.id+':'+day,
        title:(r.kst_datetime?r.kst_datetime.slice(11,16)+' KST · ':'')+r.title,market:r.market||'UNKNOWN',event_type:r.event_type,
        start_at:day,status:'PENDING',source_id:r.source_id,source_url:r.source_url,
        timezone:r.source_timezone||'UNKNOWN',observed_at:r.first_observed_at||null,
        _authority:'C01_OFFICIAL_SOURCE_SCHEDULE_REFERENCE_V1',
        _record_status:'C01_OFFICIAL_SCHEDULE_REFERENCE_NOT_CANONICAL',
        _date_semantics:r.time_precision==='EXACT_KST'?'공식 발표시각의 KST 변환':'행사 현지 날짜 · 시간 미제공 · KST 일자 추정 금지',
        _kst_datetime:r.kst_datetime||null,_source_local_datetime:r.source_local_datetime||null,
        _full_range:r.date_start===r.date_end?r.date_start:r.date_start+' ~ '+r.date_end,
        _verified_date:c01AsOf,note:r.note||''});
    }
    return out;
  }
  async function loadC01Reference(id,start,end){
    try{
      const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);let p;
      try{p=await S.readOfficialReferences(start,end);}finally{clearTimeout(timer);}
      if(id!==requestId)return;
      c01AsOf=p.verifiedOn;
      const mapped=p.events.map(mapC01Record);
      if(mapped.some(x=>!Array.isArray(x)||!x.length))throw Error('INVALID_C01_REFERENCE_EVENT');
      c01SourceCount=p.events.length;c01Items=mapped.flat();c01ProjectionCount=c01Items.length;
      if(new Set(c01Items.map(x=>x.event_id)).size!==c01Items.length)throw Error('C01_REFERENCE_DUPLICATE_ID');
      c01Ready=true;
    }catch(err){if(id===requestId){c01Error=text(err.message||err);c01Items=[];c01Ready=false;}}
    finally{if(id===requestId){updateSelectors();render();}}
  }


  /* Three reference items originally observed on 2026-11-07, placed on their
     evidenced event/disclosure KST dates instead. No QTY canonical authority. */
  function mapThreeRecord(r){
    if(!r||typeof r.id!=='string'||typeof r.title!=='string'||
       !['C02','C03'].includes(r.category)||
       !/^\d{4}-\d{2}-\d{2}$/.test(r.event_kst_date)||
       typeof r.source_url!=='string'||!/^https:\/\//.test(r.source_url)||
       !['CONFIRMED_COMPLETED','CONFIRMED_DISCLOSURE_PLAN_NOT_EXECUTION'].includes(r.status))return null;
    return {calendar_type:r.category,event_id:'C02C03_SOURCE_REFERENCE:'+r.id,
      title:r.title,event_type:r.event_type,identifier:r.ticker,market:r.category==='C02'?'US':'KR',
      start_at:r.event_kst_date,status:r.status,source_id:r.source_id,source_url:r.source_url,
      timezone:'Asia/Seoul',observed_at:null,
      _authority:'QTY_C02_C03_THREE_OBSERVED_REFERENCE_V1',
      _record_status:'C02_C03_SOURCE_REFERENCE_NOT_CANONICAL',
      _date_semantics:'원천 관측 11/07과 실제 사건 날짜 구분',
      _source_local_datetime:r.event_local_date,
      _kst_datetime:r.event_kst_time?r.event_kst_date+'T'+r.event_kst_time+':00+09:00':null,
      _verified_date:threeAsOf,
      note:r.note,source_url:r.source_url,original_observation_date:'2026-11-07'};
  }
  async function loadThreeReference(id){
    try{
      const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);let p;
      try{p=await S.readReference('c02c03');}finally{clearTimeout(timer);}
      if(id!==requestId)return;
      if(!p||p.schema!=='QTY_C02_C03_THREE_OBSERVED_REFERENCE_V1'||p.canonical_authority!==false||p.automatic_update!==false||
         p.original_observation_group_date!=='2026-11-07'||!Array.isArray(p.records)||p.records.length!==3)throw Error('INVALID_C02_C03_REFERENCE_CONTRACT');
      threeAsOf=p.verified_as_of_kst_date;
      const mapped=p.records.map(mapThreeRecord);
      if(mapped.some(x=>!x)||new Set(mapped.map(x=>x.event_id)).size!==3||
         mapped.filter(x=>x.calendar_type==='C02').length!==2||mapped.filter(x=>x.calendar_type==='C03').length!==1)throw Error('INVALID_THREE_RECORDS');
      threeItems=mapped;threeReady=true;
    }catch(err){if(id===requestId){threeError=text(err.message||err);threeItems=[];threeReady=false;}}
    finally{if(id===requestId){updateSelectors();render();}}
  }

  function updateSelectors(){
    const all=[...officialItems,...referenceItems,...ipoItems,...c01Items,...threeItems,...shockItems];
    options(sourceSel,[...new Set(all.map(e=>e.source_id).filter(x=>typeof x==='string'&&x))].sort(),'전체 원천');
    options(typeSel,[...new Set(all.map(e=>e.event_type).filter(x=>typeof x==='string'&&x))].sort(),'전체 유형');
  }
  async function loadIpoReference(id){
    try{
      const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);let p;
      try{p=await S.readReference('c07');}finally{clearTimeout(timer);}
      if(id!==requestId)return;
      if(!p||p.schema!=='QTY_IPO_C07_EVIDENCE_REFERENCE_V1'||p.canonical_authority!==false||
         !Array.isArray(p.events)||!Array.isArray(p.watchlist)||typeof p.verified_as_of_kst_date!=='string')throw Error('INVALID_C07_REFERENCE_CONTRACT');
      ipoAsOf=p.verified_as_of_kst_date;
      const mapped=p.events.map(mapIpo);
      if(mapped.some(x=>!x)||new Set(mapped.map(x=>x.event_id)).size!==mapped.length)throw Error('INVALID_C07_REFERENCE_EVENT');
      ipoItems=mapped;ipoWatch=p.watchlist.filter(x=>x&&typeof x.company==='string'&&x.event_date===null);
      ipoReady=true;
    }catch(err){if(id===requestId){ipoError=text(err.message||err);ipoItems=[];ipoWatch=[];ipoReady=false;}}
    finally{if(id===requestId){updateSelectors();render();}}
  }
  function mapReference(r,stamp){
    if(!r||typeof r!=='object'||typeof r.record_id!=='string'||typeof r.event_date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.event_date))return null;
    const rt=text(r.record_type);let category='C03';if(rt==='FOREIGN_EARNINGS_ESTIMATE')category='C02';else if(/IPO|LISTING/.test(rt))category='C07';
    const name=text(r.company_name)||text(r.identifier)||'기업 미확인';
    const categoryLabel=rt==='FOREIGN_EARNINGS_ESTIMATE'?'실적발표 참고일':rt==='DOMESTIC_IR_DATE_CANDIDATE'?'기업 IR 예정일 후보':'기업 일정·공시 참고';
    return {...r,calendar_type:category,event_id:'REFERENCE:'+r.record_id,title:name+' · '+categoryLabel,event_type:rt||'REFERENCE',start_at:r.event_date,observed_at:r.first_observed_at??null,_authority:'CORPORATE_CALENDAR_REFERENCE_V1',_record_status:'REFERENCE_ONLY_NOT_CANONICAL_EVENT',_published_at:stamp};
  }
  function openDetails(e){
    if(e.calendar_type==='C06'&&e._shock){openShockDetails(e);return;}
    detail.replaceChildren();detail.append(el('h3','',e.title||e.name||'제목 미확인'));
    const rows=[['유형',typeName(e.calendar_type)],['권한',e._record_status==='C02_C03_SOURCE_REFERENCE_NOT_CANONICAL'?'공식 결과·공시 근거 확인 · 참고 표시 · QTY 정본 미발행':e._record_status==='C01_OFFICIAL_SCHEDULE_REFERENCE_NOT_CANONICAL'?'공식 발표기관 일정 · QTY 정본 미발행 · 실제 개최/발표 여부 미확인':e.calendar_type==='C07'?(e._record_status==='C07_MEDIA_ESTIMATE_NOT_CONFIRMED'?'언론 예상 · 확정 아님 · 정본 미발행':e._record_status==='C07_OFFICIAL_SCHEDULED_NOT_ACTUAL'?'거래소 공식 발표 예정일 · 실제 거래 개시 미확인 · QTY 정본 미발행':'공식 원천 근거 확인 · 참고 자료 · QTY 정본 미발행'):(e._record_status==='C04_KRX_DOCUMENT_DATE_REFERENCE_ONLY'?'KRX 원문에 적힌 공식 사건일 · 참고 표시 · 전체 사건 미포함 · Calendar V3 미발행':e._record_status==='C05_RESEARCH_OBSERVATION_NOT_THEME_EVENT'?'연구 기록의 관측·표기일 · 테마 최초 발생/약화/소멸 확정 아님 · 정본 미발행':e._record_status==='REFERENCE_ONLY_NOT_CANONICAL_EVENT'?'참고 일정 · 공식 확정 아님':'발행된 공식 일정 정본')],['날짜',itemDay(e)||'확인 불가'],['대상 종목',e.identifier||'미기재'],['원천',e.source_id||'미확인'],['세부 유형',e.event_type||'미확인'],['상태',e.status||'미확인'],['일정 기준시각',e.start_at||'확인 불가'],['현지 시간대',e.timezone||'미제공 · 날짜 또는 표기 시각만 사용'],['원천 공표시각',e.source_published_at||'미확인'],['최초 관측시각',e.observed_at||'미확인'],['발행 확인시각',e._published_at||'해당 이벤트에서 미제공'],['참고 설명',e.note||e.description||'제공되지 않음'],['C01 근거 확인 기준일',e.calendar_type==='C01'&&(e._officialEvidence||e._authority==='C01_OFFICIAL_SOURCE_SCHEDULE_REFERENCE_V1')?(e._verified_date||'미확인'):'해당 없음'],['원천 현지시각',e._source_local_datetime||'시간 미제공'],['한국시간 정확한 발표시각',e._kst_datetime||'시간 미제공 · 추정 금지'],['원천 행사 날짜 범위',e._full_range||(e._record_status==='OFFICIAL_CANONICAL'&&e._calendarRange.end!==e._calendarRange.start?e._calendarRange.start+' ~ '+e._calendarRange.end:'미제공')],['C07 원천 확인 기준일',e.calendar_type==='C07'?(e._verified_date||'미확인'):'해당 없음'],['날짜 해석',e._date_semantics||(e.calendar_type==='C07'?(e._date_semantics||'확인 불가'):'해당 원천 계약 적용')],['연구 기록 ID',e._research_id||'해당 없음'],['원문 확인 필드',e._verified_label||'해당 없음']];
    if(e._officialEvidence)rows.unshift(['공식기관 교차확인',e._officialEvidence.title],['QTY 원문 제목',e._sourceTitle]);
    for(const [k,v] of rows){const p=el('p','qcal-native-detail-row');p.append(el('strong','',k+' · '),document.createTextNode(text(v)));detail.append(p);}
    if(typeof e.source_url==='string'&&/^https:\/\//.test(e.source_url)){const a=el('a','','원천 열기 ↗');a.href=e.source_url;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);}
    detail.hidden=false;
  }
  function filtered(){return [...officialItems,...referenceItems,...ipoItems,...c01Items,...threeItems,...shockItems,...c04Refs,...c05Refs].filter(matches);}
  function render(){
    const key=ymd(year,month,1).slice(0,7);title.textContent=year+'년 '+month+'월';
    const monthStart=ymd(year,month,1),monthEnd=ymd(year,month,lastDay(year,month));
    const byDay=new Map(),monthItems=[];
    for(const e of filtered()){
      // Reference sources already map each display date to a separate row.
      const day=itemDay(e);
      const range=e._record_status==='OFFICIAL_CANONICAL'?e._calendarRange:{start:day,end:day};
      if(!day||!S.overlaps(range,monthStart,monthEnd))continue;
      monthItems.push(e);
      const first=range.start<monthStart?1:Number(range.start.slice(8));
      const last=range.end>monthEnd?lastDay(year,month):Number(range.end.slice(8));
      for(let d=first;d<=last;d++){
        const date=ymd(year,month,d);
        if(!byDay.has(date))byDay.set(date,[]);
        byDay.get(date).push(e);
      }
    }
    grid.replaceChildren();for(const d of ['일','월','화','수','목','금','토'])grid.append(el('span','qcal-native-weekday',d));
    const offset=new Date(Date.UTC(year,month-1,1)).getUTCDay();
    const weekStart=new Date(Date.UTC(Number(selectedDay.slice(0,4)),Number(selectedDay.slice(5,7))-1,Number(selectedDay.slice(8,10))));weekStart.setUTCDate(weekStart.getUTCDate()-weekStart.getUTCDay());
    const weekEnd=new Date(weekStart);weekEnd.setUTCDate(weekEnd.getUTCDate()+6);
    const inWeek=d=>{const t=new Date(d+'T00:00:00Z');return t>=weekStart&&t<=weekEnd;};
    if(viewMode==='month'||(viewMode==='week'&&inWeek(monthStart))){for(let i=0;i<offset;i++)grid.append(el('span','qcal-native-empty'));}
    for(let d=1;d<=lastDay(year,month);d++){
      const date=ymd(year,month,d);if(viewMode==='week'&&!inWeek(date))continue;
      const events=byDay.get(date)||[];const b=el('button','qcal-native-day');b.type='button';b.dataset.date=date;
      if(date===today)b.classList.add('is-today');if(date===selectedDay)b.classList.add('is-selected');b.append(el('span','qcal-native-daynum',d));
      if(events.length)b.append(el('span','qcal-native-count',events.length+'건'));
      for(const e of events.slice(0,2))b.append(el('span','qcal-native-event-caption',typeName(e.calendar_type).split(' ')[0]+' · '+text(e.title).slice(0,30)));
      if(events.length>2)b.append(el('span','qcal-native-event-caption','+'+(events.length-2)+'건'));
      b.addEventListener('click',()=>{selectedDay=date;listingLimit=150;detail.hidden=true;render();});grid.append(b);
    }
    host.dataset.qcalView=viewMode;
    list.replaceChildren();
    const selected=viewMode==='list'?monthItems.sort((a,b)=>text(itemDay(a)).localeCompare(text(itemDay(b)))||text(a.title).localeCompare(text(b.title))):(byDay.get(selectedDay)||[]);
    list.append(el('h3','',viewMode==='list'?key+' · 통합 일정 '+selected.length+'건':selectedDay+' · 통합 일정 '+selected.length+'건'));
    if(viewMode==='week'&&(weekStart.toISOString().slice(0,10)<monthStart||weekEnd.toISOString().slice(0,10)>monthEnd)){
      list.append(el('p','qcal-native-muted','이 주의 다른 달 날짜는 이전·다음 달에서 확인하세요.'));
    }
    if(chosen.has('C07')&&ipoWatch.length){
      const d=el('details','qcal-ipo-watchlist');d.dataset.qcalIpoWatch='1';
      d.append(el('summary','','해외 주요 IPO 관찰 '+ipoWatch.length+'개사 · 날짜 미확정 / 달력 날짜에 임의 배치하지 않음'));
      for(const w of ipoWatch){const p=el('p','qcal-native-muted',w.company+' · '+text(w.stage)+' · 공식 첫 거래일 미확인');d.append(p);}
      list.append(d);
    }
    if(!selected.length)list.append(el('p','qcal-native-muted',waiting?'조회 중입니다.':'현재 필터와 조회된 페이지에서 표시할 일정이 없습니다. 실제 일정이 없었다는 의미는 아닙니다.'));
    for(const e of selected.slice(0,listingLimit)){const b=el('button','qcal-native-event');b.type='button';b.append(el('strong','',e.title||e.name||'일정 미확인'));b.append(el('small','',typeName(e.calendar_type)+' · '+text(e.status)+' · '+(e._record_status==='C02_C03_SOURCE_REFERENCE_NOT_CANONICAL'?'공식 실적·공시 근거 참고 · 정본 아님':e._record_status==='C01_OFFICIAL_SCHEDULE_REFERENCE_NOT_CANONICAL'?'공식기관 참고 일정':e.calendar_type==='C07'?(e._record_status==='C07_MEDIA_ESTIMATE_NOT_CONFIRMED'?'언론 예상 · 미확정':e._record_status==='C07_OFFICIAL_SCHEDULED_NOT_ACTUAL'?'거래소 공지 상장 예정 · 실제 거래 미확인':'공식 원천 근거 · 정본 아님'):(e._record_status==='C06_VERIFIED_PAST_REFERENCE_NOT_CANONICAL'?'과거 확인 발동 · '+(e._authority==='KRX_KIND_PRIMARY'?'공식 원문':'언론 근거')+' · 전체 이력 아님':e._record_status==='REFERENCE_ONLY_NOT_CANONICAL_EVENT'?'참고 · 정본 아님':e._officialEvidence?'QTY 수록 · 공식기관 교차확인':text(e.source_id)))));b.addEventListener('click',()=>openDetails(e));list.append(b);}
    if(viewMode==='list'&&selected.length>listingLimit){const b=el('button','qcal-uc-action','목록 '+Math.min(listingLimit,selected.length)+' / '+selected.length+'건 · 더 보기');b.type='button';b.addEventListener('click',()=>{listingLimit+=150;render();});list.append(b);}
    meta.textContent='공식 정본 ID: '+(published||'미확인')+' · 정본 최신성: '+(freshness||'UNVERIFIED')+' · 조회: '+(asOf||'미확인')+' / 참고 발행 ID: '+(refPublished||'미확인');
    const partial=refPartial?' · 일부만 조회됨':(refOffset>=refTotal?' · 참조 페이지 조회 완료':'');
    uc.sourceStatus.textContent='QTY 수록 일정 '+officialItems.length+'건'+(officialError?' · 공식 조회 실패: '+officialError:'')+' · 조회 시작일 전부터 이어진 일정은 발행 자료에 포함된 경우만 표시합니다. | 기업 참고 '+referenceItems.length+'/'+refTotal+'건'+partial+(refError?' · 참조 조회 제한: '+refError:'')+' | 공식기관 참고 일정 '+c01SourceCount+'건 / 날짜표시 '+c01ProjectionCount+'건 · '+(c01Ready?'원천확인 '+c01AsOf:('조회 실패: '+(c01Error||'대기')))+' · QTY 정본 미발행 | C02·C03 기존 참고 항목 '+threeItems.length+'건 · '+(threeReady?'원천 확인 '+threeAsOf:('조회 실패: '+(threeError||'대기')))+' · QTY 정본 미발행 | C07 IPO 참고 '+ipoItems.length+'건 · '+(ipoReady?'원천확인 '+ipoAsOf:('조회 실패: '+(ipoError||'대기')))+' · QTY 정본 미발행 | C06 과거 급변동 '+shockItems.length+'건 ('+shockStatus+') · 전체 기록 아님 | C04 공식 공시 참고 '+c04Refs.length+'건 (일부, 전수 아님) · C05 테마 연구 관측 '+c05Refs.length+'건 (발생 미확정)'+(overlayErr?' · 참고 자료 오류: '+overlayErr:'')+' · Calendar V3 미발행';
    uc.more.hidden=refLoading||refOffset>=refTotal||!!refError;uc.more.disabled=refLoading;
  }
  async function loadReferencePages(pages,id){
    if(refLoading||refOffset>=refTotal&&refOffset>0)return;
    refLoading=true;uc.more.hidden=true;
    try{
      const start=ymd(year,month,1),end=ymd(year,month,lastDay(year,month));
      for(let i=0;i<pages;i++){
        if(id!==requestId)return;
        const qs=new URLSearchParams({category:'all',start,end,include_undated:'false',offset:String(refOffset),limit:String(pageSize)});
        const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
        let payload;
        try{payload=await S.readReference('corporate',qs.toString());}finally{clearTimeout(timer);}
        if(id!==requestId)return;
        if(!payload||payload.status!=='REFERENCE_ONLY_NOT_CANONICAL_EVENT'||payload.live_event_calendar_authority!==false||!Array.isArray(payload.records)||!Number.isInteger(payload.total)||typeof payload.publish_id!=='string')throw Error('INVALID_REFERENCE_CONTRACT');
        if(refPublished&&payload.publish_id!==refPublished)throw Error('REFERENCE_PUBLISH_ID_CHANGED');
        if(refOffset===0)refTotal=payload.total;
        refPublished=payload.publish_id;
        if(!Number.isInteger(payload.offset)||payload.offset!==refOffset)throw Error('REFERENCE_OFFSET_MISMATCH');
        const mapped=payload.records.map(r=>mapReference(r,payload.published_at_utc)).filter(Boolean);
        referenceItems.push(...mapped);refOffset+=payload.records.length;
        if(payload.records.length===0||refOffset>=refTotal)break;
      }
      refPartial=refOffset<refTotal;
      state.textContent='공식 일정 및 참고 일정 개별 원천 조회 중 · '+referenceItems.length+'건';
    }catch(err){if(id===requestId){refError=text(err.message||err);refPartial=true;}}
    finally{refLoading=false;if(id===requestId){updateSelectors();render();}}
  }
  // R40: read-only reference layer, not new calendar writer or canonical authority.
  async function loadCalendarResearchOverlay(id){
    c04Refs=[];c05Refs=[];overlayStatus='조회 중';overlayErr='';
    try{
      const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);let p;
      try{p=await S.readReference('c04c05');}finally{clearTimeout(timer);}
      if(id!==requestId)return;
      if(!p||p.schema!=='QTY_CALENDAR_C04_OFFICIAL_C05_RESEARCH_REFERENCE_R40'||p.authority!=='REFERENCE_OVERLAY_ONLY_NOT_CALENDAR_V3_CANONICAL'||p.calendar_publish_authorized!==false||p.full_universe_coverage!==false||p.auto_refresh!==false||!Array.isArray(p.c04_official_document_reference_events)||!Array.isArray(p.c05_research_observations)||p.counts?.C05_theme_birth_verified!==0)throw Error('R40_REFERENCE_AUTHORITY_INVALID');
      if(p.c04_official_document_reference_events.length!==p.counts.C04_document_event_references||p.c05_research_observations.length!==p.counts.C05_research_observations)throw Error('R40_REFERENCE_COUNTS_INVALID');
      const idSet=new Set();const mk4=[];const mk5=[];
      for(const x of p.c04_official_document_reference_events){
        if(!x||typeof x.event_id!=='string'||idSet.has(x.event_id)||typeof x.event_date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.event_date)||x.authority!=='KRX_KIND_OFFICIAL_DOCUMENT_DIRECT_LABEL'||!/^https:\/\/kind\.krx\.co\.kr\/external\/\d{4}\/\d{2}\/\d{2}\//.test(x.source_url)||!x.verified_label)throw Error('R40_C04_INVALID_EVENT');
        idSet.add(x.event_id);mk4.push({calendar_type:'C04',event_id:x.event_id,title:x.title,start_at:x.event_date,event_type:x.event_type,market:'KR',status:'CONFIRMED_OFFICIAL_DOCUMENT',source_id:'KRX_KIND_DOCUMENT_REFERENCE',source_url:x.source_url,description:x.notes||'',_record_status:'C04_KRX_DOCUMENT_DATE_REFERENCE_ONLY',_verified_label:x.verified_label,_date_semantics:'공식 원문 표시일; 발표일·예정일과 구분',_published_at:null});
      }
      for(const x of p.c05_research_observations){
        if(!x||typeof x.observation_id!=='string'||idSet.has('C05:'+x.observation_id)||typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||x.authority!=='RESEARCH_ONLY_NOT_THEME_EVENT'||x.publish_allowed!==false||x.birth!=='UNKNOWN'||x.weakening!=='UNVERIFIED'||x.death!=='UNVERIFIED'||!['MARKET_OBSERVATION_DATE','RESEARCH_LABEL_DATE_NOT_THEME_BIRTH'].includes(x.date_semantics))throw Error('R40_C05_INVALID_OBSERVATION');
        idSet.add('C05:'+x.observation_id);mk5.push({calendar_type:'C05',event_id:'C05_RESEARCH:'+x.observation_id,title:'연구 관측 · '+x.observation_id+' ('+String(x.source_type||'기록')+')',start_at:x.date,event_type:'RESEARCH_OBSERVATION',market:'KR',status:'RESEARCH_UNVERIFIED',source_id:'QTY_THEME_R38_RESEARCH_ONLY',description:'실제 테마 발생·꺾임·소멸을 뜻하지 않음 · 연구 원본: '+String(x.source||'출처 미확인')+' · 가격 근거일: '+String(x.price_support_date||'미확인'),_record_status:'C05_RESEARCH_OBSERVATION_NOT_THEME_EVENT',_research_id:x.observation_id,_date_semantics:x.date_semantics==='MARKET_OBSERVATION_DATE'?'시장 관측일 · 최초 발생일 아님':'연구 자료 표기일 · 최초 발생일 아님'});
      }
      c04Refs=mk4;c05Refs=mk5;overlayStatus='부분 참고 자료';
    }catch(e){if(id===requestId){overlayErr=String(e.message||e).slice(0,140);c04Refs=[];c05Refs=[];overlayStatus='사용 불가';}}
    finally{if(id===requestId){updateSelectors();render();}}
  }
  async function fetchMonth(){
    const id=++requestId;waiting=true;officialItems=[];referenceItems=[];ipoItems=[];ipoWatch=[];c01Items=[];threeItems=[];c04Refs=[];c05Refs=[];threeError='';threeReady=false;threeAsOf='';c01Error='';c01AsOf='';c01Ready=false;c01SourceCount=0;c01ProjectionCount=0;ipoError='';ipoAsOf='';ipoReady=false;refPublished='';refTotal=0;refOffset=0;refPartial=false;refError='';officialError='';published='';freshness='';asOf='';refLoading=false;
    detail.hidden=true;state.textContent='공식 일정·참고 자료 조회 중';render();
    const start=ymd(year,month,1),end=ymd(year,month,lastDay(year,month));
    const qs=new URLSearchParams({start,end,as_of:new Date().toISOString().replace(/\.\d{3}Z$/,'Z')});
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
    const official=(async()=>{
      try{const schedule=await S.readScheduleWindow(start,end),p=schedule.calendar;if(!p||!Array.isArray(p.items)||!p.canonical||typeof p.canonical.publish_id!=='string')throw Error('INVALID_CANONICAL_CONTRACT');if(id!==requestId)return;officialItems=p.items.filter(e=>e&&typeof e==='object').map(e=>mapOfficial(e,schedule.matched.get(e.event_id),schedule.verifiedOn));published=p.canonical.publish_id;freshness=text(p.canonical.freshness||'UNVERIFIED');asOf=text(p.canonical.as_of||'');}
      catch(err){if(id===requestId){officialError=text(err.message||err);officialItems=[];}}
      finally{clearTimeout(timer);if(id===requestId)render();}
    })();
    await Promise.all([official,loadReferencePages(initialPages,id),loadIpoReference(id),loadC01Reference(id,start,end),loadThreeReference(id),loadCalendarResearchOverlay(id)]);
    if(id===requestId){waiting=false;const limited=!!(refError||refPartial||ipoError||c01Error||threeError||overlayErr||shockStatus!=='READY');state.textContent=(officialError?'공식 일정 조회 불가 · '+officialError:'QTY 수록 일정 '+officialItems.length+'건'+(c01SourceCount?' · 공식기관 참고 '+c01SourceCount+'건':''))+(limited?' · 일부 참고 자료 미연결 또는 조회 제한':'')+' · 자세한 근거는 원천별 조회 상태에서 확인';render();}
  }
  function changeMonth(delta){month+=delta;if(month<1){year--;month=12;}if(month>12){year++;month=1;}selectedDay=ymd(year,month,1);fetchMonth();}
  host.querySelector('[data-qcal-prev]').addEventListener('click',()=>changeMonth(-1));
  host.querySelector('[data-qcal-next]').addEventListener('click',()=>changeMonth(1));
  host.querySelector('[data-qcal-today]').addEventListener('click',()=>{year=Number(today.slice(0,4));month=Number(today.slice(5,7));selectedDay=today;fetchMonth();});
  host.querySelector('[data-qcal-refresh]').addEventListener('click',fetchMonth);
  for(const x of [sourceSel,typeSel,search])x.addEventListener(x===search?'input':'change',notify);
  let activated=false;window.QTY_CALENDAR_NATIVE={activate(){if(host.hidden)return;if(!activated){activated=true;fetchMonth();}},setShockHistory};
  notify();if(location.hash==='#premarket/calendar')window.QTY_CALENDAR_NATIVE.activate();
})();
/* QTY_UNIFIED_CALENDAR_R2_CANDIDATE_END */

