
/* QTY_R34_SINGLE_UNIFIED_CALENDAR_C06_SOURCE_CONSUMER_ONLY */
(function(){
  'use strict';
  const receiver=window.QTY_CALENDAR_NATIVE;
  if(!receiver||typeof receiver.setShockHistory!=='function')return;
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const now=Object.fromEntries(parts.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  const today=now.year+'-'+now.month+'-'+now.day;
  let events=[],contexts=Object.create(null),contextState='미확인';
  function publish(status){receiver.setShockHistory(events,contexts,contextState,status);}
  const getJson=key=>window.QTYInsightCalendarSource.readReference(key);
  async function context(){
    try{
      const data=await getJson('shock_context');
      if(data.schema!=='QTY_MARKET_SHOCK_HISTORICAL_CONTEXT_V1'||data.join_policy!=='VERIFIED_DATE_ANCHORED_NO_CURRENT_FALLBACK'||!data.dates||typeof data.dates!=='object'||Array.isArray(data.dates))throw Error('INVALID_CONTEXT_SCHEMA');
      const clean=Object.create(null);
      for(const [date,fields] of Object.entries(data.dates)){
        if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>=today||!fields||typeof fields!=='object'||Array.isArray(fields))continue;
        clean[date]={market_temperature:fields.market_temperature,macro_weather:fields.macro_weather};
      }
      contexts=clean;contextState=Object.keys(clean).length?'날짜별 자료 확인':'검증된 과거 자료 없음';
    }catch(err){contexts=Object.create(null);contextState='검증 결과 없음';}
    publish('READY');
  }
  async function init(){
    try{
      const data=await getJson('shock_history');
      if(data.schema!=='QTY_MARKET_SHOCK_HISTORY_V1'||data.future_event_policy!=='USER_ONLY_NO_AUTOMATIC_RECORDING'||!Array.isArray(data.events))throw Error('UNEXPECTED_HISTORY_CONTRACT');
      const ids=new Set();
      events=data.events.filter(e=>{
        if(!e||typeof e.event_id!=='string'||ids.has(e.event_id)||!/^\d{4}-\d{2}-\d{2}$/.test(e.event_date)||e.event_date>=today||!['SIDECAR','CIRCUIT_BREAKER'].includes(e.event_type)||!['KOSPI','KOSDAQ'].includes(e.market)||!['KRX_KIND_PRIMARY','MEDIA_SECONDARY'].includes(e.primary_source_status)||typeof e.source_url!=='string'||!/^https:\/\//.test(e.source_url))return false;
        ids.add(e.event_id);return true;
      });
      if(events.length!==data.events.length)throw Error('INVALID_PAST_ONLY_EVENTS');
      publish('READY');await context();
    }catch(err){events=[];contexts=Object.create(null);contextState='미확인';publish('UNAVAILABLE · 과거 파일 검증 실패 ('+String(err.message||err)+')');}
  }
  init();
})();
/* QTY_R34_SINGLE_UNIFIED_CALENDAR_C06_SOURCE_CONSUMER_END */

