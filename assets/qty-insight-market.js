/* QTY Insight owns UI only. Existing QTY GET API owns values, dates and status. */
(function(){
'use strict';
const D=window.QTYInsightMarketDisplay,by=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
const num=v=>typeof v==='number'&&Number.isFinite(v), day=v=>D.validDay(v)?v:'미확인';
const fmt=(v,n=0)=>num(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:n,minimumFractionDigits:n}):'미확인';
const sign=(v,n=2,suffix='')=>num(v)?(v>0?'+':'')+fmt(v,n)+suffix:'미확인';
const tone=v=>!num(v)||v===0?'':v>0?'pos':'neg';
const txt=(v,def='미확인')=>typeof v==='string'&&v.trim()?v:def;
let epoch=0,lastPublicStamp=null;
function contract(x){return x&&x.contract==='QTY_MARKET_CONTEXT_READ_ONLY_V1'&&x.automatic_action===false&&x.order_execution===false&&x.status==='VALUE'&&x.domains&&typeof x.domains==='object';}
function table(headers,rows){const wrap=el('div','insight-table-wrap'),t=el('table'),head=t.createTHead().insertRow();for(const h of headers){const a=el('th','',h);a.scope='col';head.append(a)}const b=t.createTBody();for(const row of rows){const tr=b.insertRow();for(const item of row){const td=tr.insertCell();if(item instanceof Node)td.append(item);else td.textContent=String(item)}}wrap.append(t);return wrap;}
function signed(v,n=2,suffix=''){return el('span',tone(v),sign(v,n,suffix))}
function card(key,title,value,status,asof,dateLabel){const c=el('article','home-panel axis');c.dataset.axis=key;c.dataset.date=D.validDay(asof)?asof:'';c.dataset.nativeStatus=status;const top=el('div','axis-top');top.append(el('h3','',title),el('strong','axis-score',value));c.append(top);const meta=el('div','axis-meta');meta.append(el('span','',dateLabel+' '+day(asof)),el('span','',({READY:'자료 확인',DEGRADED:'일부 자료 제한',UNAVAILABLE:'자료 확인 불가'})[status]||status));c.append(meta);return c;}
function spark(points,label){if(!Array.isArray(points)||points.length<2||!points.every((r,i)=>Array.isArray(r)&&D.validDay(r[0])&&num(r[1])&&(!i||points[i-1][0]<r[0])))return null;const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 300 48');s.setAttribute('role','img');s.setAttribute('aria-label',label+' '+points[0][0]+'~'+points.at(-1)[0]);s.classList.add('mini-chart');const vals=points.map(x=>x[1]),lo=Math.min(...vals),hi=Math.max(...vals);const l=document.createElementNS(ns,'polyline');l.setAttribute('points',points.map((p,i)=>(4+292*i/(points.length-1))+','+(4+40*(hi===lo?.5:(hi-p[1])/(hi-lo)))).join(' '));l.setAttribute('fill','none');l.setAttribute('stroke','#64748b');l.setAttribute('stroke-width','1.8');s.append(l);return s;}
function temperature(t){const ok=['READY','DEGRADED'].includes(t?.status)&&t.contract_id==='QTY_MARKET_TEMPERATURE_R6_MEASUREMENT_V1'&&D.validDay(t.decision_date)&&Number.isInteger(t.temperature?.level)&&t.temperature.level>=1&&t.temperature.level<=5&&t.automatic_action===false&&t.order_execution===false;
 const c=card('temperature','시장 온도',ok?`${t.temperature.level}/5 · ${txt(t.temperature.label_ko)}`:'미산정',ok?t.status:'UNAVAILABLE',ok?t.decision_date:null,'판정 기준일');
 if(!ok){c.append(el('p','note','운영 판정값 확인 불가'));return c;}
 c.append(el('p','',txt(t.explanation_ko,'판정 설명 미제공')),el('p','axis-note','방향 '+txt(t.direction?.label_ko)+' · 근거 수준 '+txt(t.confidence?.label_ko)));
 const h=t.temperature.history20;const graph=spark(Array.isArray(h)?h.map(r=>[r.decision_date,r.level]):null,'시장 온도 단계');if(graph)c.append(graph,el('small','note','QTY 판정 이력 '+h[0].decision_date+' ~ '+h.at(-1).decision_date));
 const rows=[['VIX',fmt(t.vix?.value,2),day(t.vix?.decision_source_observation_date)],['원/달러',fmt(t.usdkrw?.available===true?t.usdkrw.value:null,2),day(t.usdkrw?.decision_source_observation_date)]];c.append(table(['원천','값','관측일'],rows));c.append(el('p','axis-note','변동성 긴장 상태 · 수익률 예측이나 매매 판단 아님'));return c;
}
function weather(w){const m=D.macroPresentation(w),ok=m.valid&&w.automatic_action===false&&w.order_execution===false;const c=card('weather','매크로 날씨',ok?'4영역':'미확인',ok?w.status:'UNAVAILABLE',ok?m.date:null,'요약 기준일');if(!ok){c.append(el('p','note','영역별 운영 자료를 확인할 수 없습니다.'));return c;}const grid=el('div','macro-grid');for(const r of m.rows){const x=el('div','macro-cell');x.dataset.domain=r.key;x.append(el('strong','',r.title),el('p','',r.state),el('p','',r.direction),el('small','',r.status+' · 근거 '+r.quality),el('small','',r.period));grid.append(x);}c.append(grid,el('p','axis-note',m.brief),el('p','axis-note','단일 매크로 점수 없음 · 영역별 관측기간 분리'));return c;}
function wideOK(w){return w?.status==='VALUE'&&w.source_role==='SOURCE_OBSERVATION_NOT_LEGACY_MODEL_INPUT'&&D.validDay(w.as_of)&&w.automatic_action===false&&w.order_execution===false;}
function road(w){const ok=wideOK(w)&&w.units?.breadth==='issue_count';const c=card('road','노면 상태','점수 미산정',ok?'시장폭 관측':'UNAVAILABLE',ok?w.as_of:null,'관측 기준일');c.append(el('p','axis-note',ok?'상승·보합·하락 종목 수를 표시합니다. 공식 노면 점수로 대체하지 않습니다.':'시장폭 확인 불가'));if(ok)c.append(table(['시장','상승','보합','하락','상승 비율'],[['코스피',fmt(w.latest?.kospi_up),fmt(w.latest?.kospi_stead),fmt(w.latest?.kospi_down),num(w.up_ratio_pct?.kospi)?fmt(w.up_ratio_pct.kospi,2)+'%':'미확인'],['코스닥',fmt(w.latest?.kosdaq_up),fmt(w.latest?.kosdaq_stead),fmt(w.latest?.kosdaq_down),num(w.up_ratio_pct?.kosdaq)?fmt(w.up_ratio_pct.kosdaq,2)+'%':'미확인']]));return c;}
function sentiment(w){const ok=wideOK(w)&&w.units?.investor_net==='KRW_BILLION';const c=card('sentiment','투자심리','점수 미산정',ok?'현물 수급 관측':'UNAVAILABLE',ok?w.as_of:null,'관측 기준일');if(ok)c.append(table(['시장','외국인','기관','개인'],[['코스피',signed(w.latest?.kospi_forgn_net,1),signed(w.latest?.kospi_inst_net,1),signed(w.latest?.kospi_indiv_net,1)],['코스닥',signed(w.latest?.kosdaq_forgn_net,1),signed(w.latest?.kosdaq_inst_net,1),signed(w.latest?.kosdaq_indiv_net,1)]]),el('p','axis-note','단위: 십억원 (순매수 +, 순매도 −). 종합 심리 점수 아님.'));else c.append(el('p','note','수급 확인 불가'));return c;}
function renderAmount(a){const dest=by('amount');dest.replaceChildren();const ok=a?.status==='VALUE'&&a.source_role==='OPERATIONAL_MARKET_AMOUNT'&&a.units?.amt==='KRW'&&D.validDay(a.as_of);if(!ok){dest.append(el('p','note','거래대금 운영 자료 확인 불가'));return;}
 dest.append(el('p','note','기준일 '+a.as_of+' · QTY 운영 원천'),table(['시장','거래대금 (조원)','전일 대비','20일 평균 대비'],[['코스피',num(a.latest?.kospi_amt)?fmt(a.latest.kospi_amt/1e12,2):'미확인',signed(a.changes_pct?.kospi_amt,2,'%'),signed(a.amount_vs_20d_avg_pct?.kospi,2,'%')],['코스닥',num(a.latest?.kosdaq_amt)?fmt(a.latest.kosdaq_amt/1e12,2):'미확인',signed(a.changes_pct?.kosdaq_amt,2,'%'),signed(a.amount_vs_20d_avg_pct?.kosdaq,2,'%')]]),el('p','','합계 '+(num(a.combined_amt)?fmt(a.combined_amt/1e12,2)+'조원':'미확인')));
 for(const [key,label] of [['kospi','코스피'],['kosdaq','코스닥']]){const h=a.recent_20;if(Array.isArray(h)&&h.at(-1)?.date===a.as_of){const g=spark(h.map(r=>[r.date,r[key+'_amt']]),label+' 거래대금');if(g)dest.append(el('small','note',label+' 최근 '+h.length+'거래일'),g);}}
}
function renderWide(w,q){const dest=by('wide');dest.replaceChildren();if(!wideOK(w)){dest.append(el('p','note','시장폭·수급 운영 관측 확인 불가'));return;}dest.append(el('p','','기준일 '+w.as_of+' · 원천 관측 자료'),el('p','note','기존 모델 입력 정본이나 자동 매매 신호가 아닙니다.'));const fields=[['원천 최종성',w.source_finality==='UNKNOWN'?'미확인':txt(w.source_finality)],['엄격한 시점 검증',w.strict_pit_verified===true?'확인':w.strict_pit_verified===false?'미확인':'미제공'],['원천 단위 검증',w.units_certification==='PRODUCER_DECLARED_NOT_INDEPENDENTLY_VERIFIED'?'생산자 표기 · 독립 검증 미완료':txt(w.units_certification)],['모델 입력 승인',w.model_input_eligible===false?'미승인':w.model_input_eligible===true?'API 승인값':'미제공']];dest.append(table(['검증 항목','QTY 상태'],fields));if(q?.reference_date)dest.append(el('p','note','공표 품질 참조일 '+q.reference_date+' · '+(q.reference_date_role==='LATEST_NATIVE_SOURCE_OBSERVATION_NOT_OFFICIAL_TARGET'?'최근 원천 관측일 · 공식 갱신 목표일 아님':txt(q.reference_date_role))));}
function renderMarket(payload){const valid=contract(payload),x=valid?payload.domains:{};by('axes').replaceChildren(temperature(x.market_temperature),weather(x.macro_weather),road(x.market_wide),sentiment(x.market_wide));const {series,meta,history}=D.operationalIndexData(valid?payload:null);D.quoteBoard(by('quote-area'),series,valid?payload:null,history,meta);renderAmount(x.market_amount);renderWide(x.market_wide,valid?payload.market_wide_publication_quality:null);by('market-view').dataset.state=valid?'API_VALUE':'UNAVAILABLE';return valid;}
// QTY API is the only computation authority. The web application does not contact a PC.
async function refresh(){
 const current=++epoch,b=by('refresh');b.disabled=true;
 if(!lastPublicStamp){renderMarket(null);by('publication-meta').textContent=''}
 by('connection').textContent='시장 자료 조회 중';
 try{
  const result=await window.QTYInsightRead.read('market');if(current!==epoch)return;
  if(!contract(result.payload))throw Error('운영 시장 응답 계약 불일치');
  const native=result.payload.market_view_projection;const shown=native&&window.QTYInsightNativeMarket?.render(native);if(native&&!shown)throw Error('BAD_PUBLICATION');if(!shown)renderMarket(result.payload);by('connection').textContent=result.mode==='local'?'QTY API · 조회 전용':shown?'QTY 운영 화면 발행 자료 · 조회 전용':'공개 승인 자료 · 실시간 시세 아님';
  lastPublicStamp=result.mode==='public'?result.published_at:null;
  by('publication-meta').textContent=result.mode==='local'?'각 원천 관측일을 별도 표시합니다.':'발행시각 '+result.published_at+' · '+result.source_note;
 }catch(e){
  if(current!==epoch)return;
  by('connection').textContent='미연결 · '+window.QTYInsightRead.message(e);
  if(lastPublicStamp&&window.QTYInsightNativeMarket?.hasPublication()&&!by('qty-native-market').hidden){
   by('publication-meta').textContent='직전 확인 자료 표시 · 발행시각 '+lastPublicStamp;
  }else{
   lastPublicStamp=null;renderMarket(null);
   by('publication-meta').textContent='자료 미제공은 시장 변화 없음이나 지표 0을 의미하지 않습니다.';
  }
 }finally{if(current===epoch)b.disabled=false;}
}
by('refresh').onclick=refresh;window.QTYInsightMarketUI=Object.freeze({renderMarket});void refresh();
})();
