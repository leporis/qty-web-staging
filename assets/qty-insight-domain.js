/* QTY Insight information views. Only existing QTY GET and authorized publication projections. */
(function(){'use strict';
const R=window.QTYInsightRead,by=id=>document.getElementById(id),host=by('domain-host'),status=by('domain-status');
const titles={discovery:'종목 발굴',stock:'종목 분석',portfolio:'포트폴리오',operations:'운영 관리'};
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e};
const str=(v)=>typeof v==='string'&&v.trim()?v:'미제공',num=v=>typeof v==='number'&&Number.isFinite(v),fmt=(v,n=0)=>num(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:n}):'미확인';
const day=v=>window.QTYInsightMarketDisplay.validDay(v)?v:'미확인';
const section=(title)=>{const x=E('section',null,'home-panel domain-card');x.append(E('h2',title));return x};
const note=(t)=>E('p',t,'note');const txt=(x)=>typeof x==='string'||num(x)||typeof x==='boolean'?String(x):'미제공';
const safeLink=(url,label)=>{try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;const a=E('a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch(_){return null}};
function table(head,rows){const box=E('div',null,'domain-table'),t=E('table'),h=t.createTHead().insertRow();head.forEach(x=>{const n=E('th',x);n.scope='col';h.append(n)});const body=t.createTBody();for(const r of rows){const tr=body.insertRow();for(const v of r){const td=tr.insertCell();if(v instanceof Node)td.append(v);else td.textContent=txt(v)}}box.append(t);return box;}
function select(label,choices){const x=E('select');x.setAttribute('aria-label',label);for(const [v,t] of choices){const o=new Option(t,v);x.append(o)}return x;}
function fail(box,msg){box.replaceChildren(note(msg));box.dataset.state='UNAVAILABLE';}
function stamp(o){return o.mode==='local'?'QTY API · 조회 전용':'공개 발행 '+o.published_at+' · '+o.source_note}
function routeLink(route,code){return 'analysis.html#'+route+(code?'?identifier='+encodeURIComponent(code):'')}
function linkStock(code,name){const a=E('a',name||code);a.href=routeLink('stock',code);return a}
let epoch=0,universe=new Map(),stockEpoch=0;
function validateUniverse(p){if(p?.status!=='OK'||!p.data||typeof p.data!=='object'||Array.isArray(p.data))throw Error('BAD_PAYLOAD');const out=new Map();for(const [id,v] of Object.entries(p.data)){if(!R.id(id)||typeof v?.name!=='string'||!v.name.trim()||typeof v.mkt!=='string'||!v.mkt.trim())throw Error('BAD_PAYLOAD');out.set(id,v)}if(!out.size)throw Error('BAD_PAYLOAD');return out;}
async function loadUniverse(){return validateUniverse((await R.read('universe')).payload)}
function r7ReviewText(value,fallback='정보 없음'){
  if(value===null||value===undefined||value==='')return fallback;
  if(typeof value==='string'||typeof value==='number'||typeof value==='boolean')return String(value);
  if(Array.isArray(value))return value.length?value.map(v=>r7ReviewText(v,'')).filter(Boolean).join(', '):fallback;
  if(typeof value==='object'){
    for(const key of ['state','status','tier','label','name','id','sector','theme']){
      if(value[key]!==null&&value[key]!==undefined&&value[key]!=='')return String(value[key]);
    }
    const parts=Object.entries(value).filter(([,v])=>v!==null&&v!==undefined&&v!=='').slice(0,3).map(([k,v])=>k+'='+r7ReviewText(v,''));
    return parts.length?parts.join(' · '):fallback;
  }
  return fallback;
}
function r7ReviewNode(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined&&text!==null)el.textContent=String(text);return el}
function r7ReviewUniverseMember(identifier){return universe.get(identifier)||null;}
function r7ReviewMarketLabel(value){
  if(typeof r7MarketLabel==='function')return r7MarketLabel(value);
  const s=String(value||'').toUpperCase();
  return s==='KS'||s==='KOSPI'?'KOSPI':s==='KQ'||s==='KOSDAQ'?'KOSDAQ':(value||'시장 정보 없음');
}
function r7ReviewFriendlyStatus(value,kind='generic'){
  const raw=String(value??'').trim().toUpperCase();
  if(kind==='eligibility'){
    if(raw==='ELIGIBLE')return '검토 가능';
    if(raw==='EXCLUDED')return '현재 검토 대상 아님';
    if(raw==='HOLD_UNAVAILABLE')return '검토 보류 · 정보 부족';
  }
  const map={
    READY:'확인됨',
    VALUE:'확인됨',
    STALE:'업데이트 필요',
    UNKNOWN:'판단 정보 없음',
    UNAVAILABLE:'데이터 없음',
    NOT_MAPPED:'분류 정보 없음',
    LIQUIDITY_UNAVAILABLE:'유동성 데이터 없음',
    NOT_ESTABLISHED:'판정 근거 없음',
    NOT_AVAILABLE:'데이터 없음',
    EMPTY:'데이터 없음'
  };
  return map[raw]||r7ReviewText(value,'정보 없음');
}
function r7FriendlyComparability(value){
  const raw=String(value??'').trim().toUpperCase();
  if(raw==='COMPARABLE')return '비교 가능';
  if(raw.startsWith('NOT_COMPARABLE'))return '비교 대상 아님';
  if(!raw||raw==='UNKNOWN'||raw==='UNAVAILABLE')return '비교 상태 확인 불가';
  return '비교 상태 확인 필요';
}
function r7ReviewSectorInfo(context){
  if(!context||typeof context!=='object'){
    return {status:r7ReviewText(context,'NOT_MAPPED'),sectors:[],themes:[],attention:[],asOf:null};
  }
  const contexts=Array.isArray(context.contexts)?context.contexts:[];
  const sectors=[...new Set(contexts.map(x=>String(x?.sector_name||'').trim()).filter(Boolean))];
  const themes=[...new Set(contexts.map(x=>String(x?.theme_name||'').trim()).filter(Boolean))];
  const attention=[...new Set(contexts.map(x=>String(x?.attention_state||'').trim()).filter(Boolean))];
  return {
    status:String(context.status||'UNKNOWN'),
    sectors,
    themes,
    attention,
    asOf:context.source_as_of||null
  };
}
function r7ReviewLeadershipInfo(context){
  if(!context||typeof context!=='object'){
    return {status:r7ReviewText(context,'NOT_MAPPED'),tiers:[],positions:[]};
  }
  const contexts=Array.isArray(context.contexts)?context.contexts:[];
  return {
    status:String(context.status||'UNKNOWN'),
    tiers:[...new Set(contexts.map(x=>String(x?.leadership_tier||'').trim()).filter(Boolean))],
    positions:[...new Set(contexts.map(x=>String(x?.source_position||'').trim()).filter(Boolean))]
  };
}
function r7ReviewContextSummary(row){
  const pieces=[];
  if(row.sectors.length){
    pieces.push(row.sectors.slice(0,2).join(', ')+(row.sectors.length>2?' +'+(row.sectors.length-2):''));
  }else{
    pieces.push('섹터 분류 정보 없음');
  }
  if(row.themes.length){
    pieces.push(row.themes.slice(0,2).join(', ')+(row.themes.length>2?' +'+(row.themes.length-2):''));
  }
  if(row.leadershipTiers.length||row.leadershipPositions.length){
    pieces.push('산업 내 역할 근거 있음');
  }
  return pieces;
}
function r7ReviewAttentionText(row){
  const notes=[];
  const sectorStale=String(row.sectorStatus).toUpperCase()==='STALE';
  const leadershipStale=String(row.leadershipStatus).toUpperCase()==='STALE';
  if(sectorStale&&leadershipStale)notes.push('섹터·산업 역할 정보 업데이트 필요');
  else{
    if(sectorStale)notes.push('섹터 정보 업데이트 필요');
    if(leadershipStale)notes.push('산업 역할 정보 업데이트 필요');
  }
  const downsideUnknown=String(row.downsideRaw).toUpperCase()==='UNKNOWN';
  const chaseUnknown=String(row.chaseRaw).toUpperCase()==='UNKNOWN';
  if(downsideUnknown&&chaseUnknown)notes.push('하락·추격위험 판단 정보 없음');
  else{
    if(downsideUnknown)notes.push('하락위험 판단 정보 없음');
    if(chaseUnknown)notes.push('추격위험 판단 정보 없음');
  }
  const entryMissing=row.entryRaw===null||row.entryRaw===undefined||row.entryRaw==='';
  const liquidityMissing=String(row.liquidityRaw).toUpperCase()==='LIQUIDITY_UNAVAILABLE';
  if(entryMissing&&liquidityMissing)notes.push('진입 판단·유동성 정보 없음');
  else{
    if(entryMissing)notes.push('진입 판단 정보 없음');
    if(liquidityMissing)notes.push('유동성 데이터 없음');
  }
  return notes;
}
function r7ReviewFlatten(payload){
  const rows=[];
  (Array.isArray(payload?.review_groups)?payload.review_groups:[]).forEach(group=>{
    const sem=group?.semantic_group&&typeof group.semantic_group==='object'?group.semantic_group:{};
    (Array.isArray(group?.members)?group.members:[]).forEach(member=>{
      const rec=member?.candidate_priority?.record&&typeof member.candidate_priority.record==='object'?member.candidate_priority.record:{};
      const identifier=String(member?.identifier||'');
      const universe=r7ReviewUniverseMember(identifier)||{};
      const name=String(universe.name||identifier||'종목명 확인 불가');
      const market=r7ReviewMarketLabel(universe.mkt||universe.market);
      const sectorContext=rec.sector_context!==null&&rec.sector_context!==undefined?rec.sector_context:sem.sector_context;
      const leadershipContext=rec.leadership_context!==null&&rec.leadership_context!==undefined?rec.leadership_context:sem.leadership_context;
      const sector=r7ReviewSectorInfo(sectorContext);
      const leadership=r7ReviewLeadershipInfo(leadershipContext);
      const eligibilityRaw=String(rec.eligibility_state||'UNKNOWN');
      const row={
        basis:member.public_evidence,basisSector:rec.sector_context,
        groupId:String(group?.group_id||''),identifier,name,market,
        sequence:member?.within_group_display_position,
        marketCap:member?.market_cap,marketCapStatus:String(member?.market_cap_status||'UNAVAILABLE'),
        eligibilityRaw,eligibility:r7ReviewFriendlyStatus(eligibilityRaw,'eligibility'),
        sectorStatus:sector.status,sectors:sector.sectors,themes:sector.themes,attentionStates:sector.attention,sectorAsOf:sector.asOf,
        leadershipStatus:leadership.status,leadershipTiers:leadership.tiers,leadershipPositions:leadership.positions,
        downsideRaw:rec.downside_caution_state??sem.downside_caution_state??'UNKNOWN',
        entryRaw:rec.entry_context??sem.entry_context??null,
        liquidityRaw:rec.liquidity_state??sem.liquidity_state??'UNAVAILABLE',
        chaseRaw:rec.chase_risk_state??'UNKNOWN',
        downside:r7ReviewFriendlyStatus(rec.downside_caution_state??sem.downside_caution_state??'UNKNOWN'),
        entry:r7ReviewFriendlyStatus(rec.entry_context??sem.entry_context??'UNAVAILABLE'),
        liquidity:r7ReviewFriendlyStatus(rec.liquidity_state??sem.liquidity_state??'UNAVAILABLE'),
        chase:r7ReviewFriendlyStatus(rec.chase_risk_state??'UNKNOWN')
      };
      row.contextSummary=r7ReviewContextSummary(row);
      row.attentionNotes=r7ReviewAttentionText(row);
      rows.push(row);
    });
  });
  return rows;
}
function r7ReviewValidatePayload(payload){return !!(payload&&payload.status==='READY'&&payload.contract==='QTY_DISCOVERY_REVIEW_LIST_PARTIAL_ORDER_V1'&&Number.isInteger(payload.candidate_count)&&payload.candidate_count>=0&&Array.isArray(payload.review_groups)&&payload.review_groups.reduce((n,g)=>n+(Array.isArray(g&&g.members)?g.members.length:0),0)===payload.candidate_count&&payload.group_sequence_authority==='NONE_PARTIAL_ORDER_PRESERVED'&&payload.group_serialization_order==='CANONICAL_GROUP_ID_ASC_NOT_PRIORITY'&&payload.market_cap_role==='DISPLAY_TIE_BREAK_ONLY'&&payload.market_cap_scope==='WITHIN_EXACT_EQUAL_SEMANTIC_GROUP_ONLY'&&payload.global_review_rank===null&&payload.global_composite_score===null&&payload.automatic_action===false&&payload.order_execution===false)}
function r7FindScalar(obj,keys){if(!obj||typeof obj!=='object')return null;for(const k of keys){if(obj[k]!=null&&typeof obj[k]!=='object')return obj[k]}for(const v of Object.values(obj)){if(v&&typeof v==='object'){const r=r7FindScalar(v,keys);if(r!=null)return r}}return null}

function qtyUxRelationEntityName(vc,entityType,entityId){
  if(entityId==null)return null;
  const id=String(entityId);
  const type=String(entityType||'').toUpperCase();
  if(type==='COMPANY'){
    const company=(vc&&vc.company&&typeof vc.company==='object')?vc.company:null;
    if(company&&String(company.identifier||'')===id&&company.name)return String(company.name);
  }
  const nodes=Array.isArray(vc?.nodes)?vc.nodes:[];
  const node=nodes.find(x=>x&&String(x.node_id||'')===id);
  if(node&&node.name)return String(node.name);
  return null;
}
function qtyUxRelationText(rel,vc){
  if(!rel||typeof rel!=='object')return null;
  let from=r7FindScalar(rel,['source_name','from_name','subject_name','source','from','subject']);
  let to=r7FindScalar(rel,['target_name','to_name','object_name','target','to','object']);
  const kind=r7FindScalar(rel,['relation_type','type','relation','edge_type']);
  if(from==null){
    from=qtyUxRelationEntityName(
      vc,
      r7FindScalar(rel,['from_entity_type']),
      r7FindScalar(rel,['from_entity_id'])
    );
  }
  if(to==null){
    to=qtyUxRelationEntityName(
      vc,
      r7FindScalar(rel,['to_entity_type']),
      r7FindScalar(rel,['to_entity_id'])
    );
  }
  if(from!=null&&to!=null)return String(from)+' → '+String(to)+(kind!=null?' · '+String(kind):'');
  return null;
}

function validateReview(p){if(!r7ReviewValidatePayload(p)||p.legacy_rank_priority_authority!==undefined&&p.legacy_rank_priority_authority!=='NONE')throw Error('BAD_PAYLOAD');const ids=new Set();for(const g of p.review_groups){if(typeof g?.group_id!=='string'||!g.group_id||!Array.isArray(g.members))throw Error('BAD_PAYLOAD');for(const m of g.members){if(!R.id(m?.identifier)||!universe.has(m.identifier)||ids.has(m.identifier))throw Error('BAD_PAYLOAD');ids.add(m.identifier)}}const rows=r7ReviewFlatten(p);if(rows.length!==p.candidate_count||rows.some(x=>!universe.has(x.identifier)))throw Error('BAD_PAYLOAD');return rows;}
function candidateBasis(row){
  const details=E('details');
  details.append(E('summary','그룹·근거 보기'));
  details.append(note('검토 그룹 '+row.groupId+' · 후보 기준일 '+row.basis.as_of));
  const reasons={
    EVALUATED_NOT_STRONG:'QTY의 검토 제외 기준에 해당하지 않았습니다.',
    CAUTION_NOT_BLACKLIST_AUTHORITY:'주의 신호가 있으나 검토 제외 기준에는 이르지 않았습니다.',
    FROZEN_BLACKLIST_AUTHORITY_STRONG:'QTY의 강한 경고 기준에 해당해 검토 대상에서 제외했습니다.'
  };
  const reason=row.basis.eligibility_reason;
  if(reason)details.append(note(Object.hasOwn(reasons,reason)?reasons[reason]:reason));
  const sector=row.basisSector;
  if(sector?.contexts?.length){
    details.append(note((sector.status==='STALE'?'과거 섹터 자료':'섹터 자료')+' · 기준일 '+sector.source_as_of));
    const links=new Map();
    for(const entry of sector.contexts){
      const labels=[entry.sector_name,entry.theme_name].filter(Boolean);
      if(labels.length)details.append(note(labels.join(' · ')+(entry.membership_as_of?' · 소속 확인 '+entry.membership_as_of:'')));
      for(const source of entry.sources||[]){
        const link=safeLink(source.url,[source.source,source.published].filter(Boolean).join(' · ')||'원문');
        if(link)links.set(link.href,link);
      }
    }
    for(const link of links.values()){const p=E('p');p.append(link);details.append(p);}
  }
  if(row.basis.liquidity)details.append(note('유동성 근거 기준일 '+row.basis.liquidity.as_of+' · 거래대금 비율 '+row.basis.liquidity.ratio));
  return details;
}
async function discovery(e){
  const card=section('후보 검토 목록'),body=E('div');
  card.append(note('그룹은 QTY의 검토 조건으로 나뉩니다. 같은 그룹 안에서는 표시 순서를 유지합니다.'),body);
  host.append(card);
  try{
    const [u,o]=await Promise.all([loadUniverse(),R.read('discovery')]);
    if(e!==epoch)return;
    universe=u;
    const rows=validateReview(o.payload);
    status.textContent=stamp(o);card.dataset.state='READY';
    if(o.payload.liquidity_source_note)body.append(note(o.payload.liquidity_source_note));
    const search=E('input');search.type='search';search.placeholder='종목명 · 종목코드 · 섹터 · 테마';search.setAttribute('aria-label','후보 검색');
    const eligibility=select('검토 상태',[['ALL','전체'],['ELIGIBLE','검토 가능'],['EXCLUDED','현재 검토 대상 아님'],['HOLD_UNAVAILABLE','검토 보류']]);
    const sectors=select('섹터',[['ALL','전체 섹터'],...[...new Set(rows.flatMap(r=>r.sectors))].sort((a,b)=>a.localeCompare(b,'ko')).map(x=>[x,x])]);
    const groupIds=[...new Set(rows.map(r=>r.groupId))];
    const groups=select('검토 그룹',[['ALL','전체 그룹'],...groupIds.map(id=>[id,id])]);
    const controls=E('div',null,'domain-controls'),meta=note(''),list=E('div'),more=E('button','더 보기');
    controls.append(search,eligibility,sectors);
    if(groupIds.length>1)controls.append(groups);
    more.type='button';body.append(controls,meta,list,more);
    let count=60;
    function render(){
      const q=search.value.trim().toUpperCase();
      const filtered=rows.filter(r=>(eligibility.value==='ALL'||r.eligibilityRaw===eligibility.value)&&
        (sectors.value==='ALL'||r.sectors.includes(sectors.value))&&(groups.value==='ALL'||r.groupId===groups.value)&&
        (!q||[r.identifier,r.name,r.market,...r.sectors,...r.themes].join(' ').toUpperCase().includes(q)));
      meta.textContent='표시 '+Math.min(count,filtered.length)+' / '+filtered.length+' · 전체 '+rows.length+'개 · 원본 검토 순서 유지';
      const cells=filtered.slice(0,count).map(r=>{
        const id=E('div');id.append(linkStock(r.identifier,r.name),note(r.identifier+' · '+r.market));
        const proof=E('div');proof.append(document.createTextNode(r.contextSummary.join(' · ')+(r.sectorAsOf?' / '+r.sectorAsOf:'')));
        if(r.basis)proof.append(candidateBasis(r));
        return [id,r.eligibility,proof,r.attentionNotes.join(' · ')||'추가 확인 사항 없음'];
      });
      list.replaceChildren(table(['종목','검토 상태','검토 근거','확인 필요'],cells));
      more.hidden=count>=filtered.length;
    }
    for(const c of [search,eligibility,sectors,groups])c.addEventListener(c===search?'input':'change',()=>{count=60;render()});
    more.onclick=()=>{count+=60;render()};render();
  }catch(err){if(e===epoch){fail(body,R.message(err));status.textContent='미연결 · QTY 원천 확인 필요'}}
}
function validStock(p,id){return p?.status==='OK'&&p.schema==='QTY_INVESTOR_WORKSPACE_DISPLAY_V1'&&p.contract==='SOURCE_NATIVE_READ_ONLY_DISPLAY_NO_DECISION_LOGIC'&&p.identifier===id&&p.automatic_action===false&&p.order_execution===false&&p.domains&&typeof p.domains==='object';}
function rowsOK(rs){return Array.isArray(rs)&&rs.length>0&&rs.every((r,i)=>day(r.date)!=='미확인'&&[r.open,r.high,r.low,r.close,r.volume].every(num)&&r.low>0&&r.low<=Math.min(r.open,r.close)&&r.high>=Math.max(r.open,r.close)&&r.volume>=0&&(!i||rs[i-1].date<r.date));}
function candle(box,rs){const data=rs.slice(-60),low=Math.min(...data.map(r=>r.low)),high=Math.max(...data.map(r=>r.high)),vol=Math.max(0,...data.map(r=>r.volume)),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 720 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','QTY 원천 일별 가격 및 거래량');const add=(tag,attrs,t)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(t!=null)n.textContent=t;svg.append(n);return n};const px=i=>20+(i+.5)*620/data.length,py=v=>16+142*(high===low?.5:(high-v)/(high-low)),w=Math.min(11,450/data.length);for(const [v,y] of [[high,16],[low,158]]){add('line',{x1:10,x2:644,y1:y,y2:y,stroke:'#e2e8f0'});add('text',{x:650,y:y+3,'font-size':10},fmt(v))}data.forEach((r,i)=>{const c=r.close>r.open?'#DC2626':r.close<r.open?'#2563EB':'#64748B',x=px(i);add('line',{x1:x,x2:x,y1:py(r.high),y2:py(r.low),stroke:c});const rect=add('rect',{'data-price-date':r.date,x:x-w/2,y:Math.min(py(r.open),py(r.close)),width:w,height:Math.max(1,Math.abs(py(r.open)-py(r.close))),fill:c});const t=document.createElementNS(ns,'title');t.textContent=r.date+' 시 '+r.open+' 고 '+r.high+' 저 '+r.low+' 종 '+r.close;rect.append(t);if(vol)add('rect',{x:x-w/2,y:216-42*r.volume/vol,width:w,height:42*r.volume/vol,fill:c,opacity:.55});});add('text',{x:14,y:174,'font-size':10},'거래량');add('text',{x:14,y:233,'font-size':10},data[0].date);add('text',{x:630,y:233,'text-anchor':'end','font-size':10},data.at(-1).date);box.replaceChildren(svg,note('최근 '+data.length+'개 원천 봉 · '+data[0].date+' ~ '+data.at(-1).date+' · QTY 제공 OHLCV'));}
function stockCore(root,o,id){const p=o.payload;if(!validStock(p,id))throw Error('BAD_PAYLOAD');if(o.mode==='public'&&Object.hasOwn(p.domains,'portfolio_account'))throw Error('BAD_PUBLICATION');root.replaceChildren();root.dataset.state='READY';const d=p.domains,chart=d.chart_context,pr=d.price_ohlcv;const meta=section('가격 · 차트');meta.append(note(stamp(o)));if(pr?.status==='VALUE'&&pr.source_role==='AUTHORITATIVE_KIWOOM_KA10081_MODE1'&&day(pr.as_of)!=='미확인'&&pr.latest?.date===pr.as_of&&num(pr.latest.close)){meta.append(E('strong',fmt(pr.latest.close)+'원','domain-price'),note('종가 '+pr.as_of+' · 등락 '+(num(pr.change_pct)?fmt(pr.change_pct,2)+'%':'미확인')))}else meta.append(note('권위 있는 가격 확인 불가'));root.append(meta);const chartBox=E('div',null,'domain-chart'),controls=E('div',null,'domain-controls'),tf=select('가격 시간축',[['day','일봉'],['week','주봉'],['month','월봉']]);controls.append(tf);meta.append(controls,chartBox);const render=()=>{const rs=chart?.timeframes?.[tf.value]?.rows;if(chart?.status==='VALUE'&&chart.source_role==='SOURCE_NATIVE_CHART_PRESENTATION_SUPPORT'&&rowsOK(rs)&&day(chart.as_of)!=='미확인'&&rs.at(-1).date===chart.as_of&&pr?.status==='VALUE'&&pr.as_of===chart.as_of&&rs.at(-1).close===pr.latest?.close)candle(chartBox,rs);else fail(chartBox,'가격 원천과 차트 기준일·종가를 대조할 수 없습니다.');};tf.onchange=render;render();
 const structure=section('지지·저항 및 추세 구조'),st=d.technical_structure;structure.append(note('기술적 구조 참고 · 목표가 또는 자동 매매 신호가 아닙니다.'));if(st?.status==='VALUE'&&st.source_role==='QTY_NATIVE_TECHNICAL_REGENERATION_SNAPSHOT'&&st.as_of===chart?.as_of&&chart.as_of===pr?.as_of&&num(st.current_price)&&st.current_price===pr.latest?.close){structure.append(note('기준일 '+st.as_of),table(['구조','하단','대표값','상단'],(Array.isArray(st.zones)?st.zones:[]).map(z=>[str(z.kind),fmt(z.low),fmt(z.representative),fmt(z.high)])),table(['시간축','채널','하단','중심','상단'],(Array.isArray(st.channels)?st.channels:[]).map(z=>[str(z.timeframe),str(z.kind),fmt(z.lower_current),fmt(z.center_current),fmt(z.upper_current)])));}else structure.append(note('현행 기술적 구조 미확인'));root.append(structure);
 const flow=section('투자자 수급'),f=d.investor_flow;if(f?.status==='VALUE'&&f.source_role==='QTY_CANONICAL_INVESTOR_FLOW_KIWOOM_KA10060'&&day(f.as_of)!=='미확인'){flow.append(note('관측일 '+f.as_of+' · 원천 단위 '+str(f.unit)),table(['구분','최근 5개 관측 합계'],[['외국인',fmt(f.recent_5?.foreign,2)],['기관',fmt(f.recent_5?.institution,2)],['개인',fmt(f.recent_5?.individual,2)],['기타법인',fmt(f.recent_5?.corporate,2)]]));}else flow.append(note('수급 원천 미확인'));root.append(flow);
}
function extra(kind,box,p,id,mode){const a=p?.data&&typeof p.data==='object'?p.data:p;box.replaceChildren();box.append(E('h2',({technical:'기술적 판단 근거',valuation:'가치·재무',broker:'증권사 보고서',valuechain:'밸류체인'})[kind]));if(p?.identifier!==id||p?.automatic_action===true||p?.order_execution===true){box.append(note('선택 종목과 원천 계약 불일치'));return;}
 if(kind==='technical'){if(p.status==='OK'&&p.domain==='technical_decision'&&p.role==='SUPPORT_REFERENCE'&&p.scope==='APPROVED_CLOSE_ONLY'&&p.automatic_action===false&&p.order_execution===false){box.append(note('종가 기반 QTY 참고 근거 · 투자 판단은 사람이 검토'),note('API 상태 '+p.status+' · 역할 '+p.role));if(mode==='local'){const dl=E('details'),sum=E('summary','QTY 제공 근거 원문'),pre=E('pre',JSON.stringify(a,null,2),'domain-raw');dl.append(sum,pre);box.append(dl);}else box.append(note('기술적 근거의 공개 표시 필드 계약 확인 필요'));}else box.append(note('기술적 참고 근거 미확인'));return;}
 if(kind==='valuation'){if(p.status==='READY'&&p.role==='SUPPORT'&&p.new_valuation_logic===false){box.append(note('기존 QTY 가치평가 · '+str(p.method)),table(['항목','QTY 제공값'],[['평가자료 참조일',r7FindScalar(a,['reference_asof'])??'미확인'],['예상 기준연도',a?.valuation_input?.fwd_year??'미확인'],['예상 PER',r7FindScalar(a,['fwd_per','forward_per'])??'미확인'],['예상 PBR',r7FindScalar(a,['fwd_pbr','forward_pbr'])??'미확인']]),note('예상 실적 기준 참고 정보 · 목표가 또는 자동 매매 신호가 아닙니다.'));}else box.append(note('승인된 가치·재무 자료 미확인'));return;}
 if(kind==='broker'){box.append(note('공시와 구분되는 증권사 참고정보 · 최근 리포트 '+str(a?.latest_report_date)));if((p.status||a?.status)==='VALUE'&&Array.isArray(a?.items)){for(const it of a.items){const row=E('div',null,'domain-report');row.append(E('strong',str(it.title)),note([it.report_date,it.broker,it.target_price_hint!=null?'목표가 표기 '+txt(it.target_price_hint):'',it.opinion_hint].filter(Boolean).join(' · ')));const l=safeLink(it.pdf_url||it.read_url,'원문 보기');if(l)row.append(l);box.append(row);}if(!a.items.length)box.append(note('조회 범위에 보고서 없음'));}else box.append(note('리포트 자료 미확인'));return;}
 if(kind==='valuechain'){box.append(note('검증된 산업 구조 참고 · 수혜나 수익 예측이 아닙니다.'));const rels=Array.isArray(a.relations)?a.relations:(Array.isArray(a.context?.relations)?a.context.relations:[]);if(p.status==='READY'&&p.role==='SUPPORT_REFERENCE'){const labels=rels.map(rel=>qtyUxRelationText(rel,a)).filter(Boolean);box.append(note('원천 관계 '+rels.length+'건 · 명칭 확인 '+labels.length+'건'));if(labels.length)box.append(table(['관계'],labels.map(t=>[t])));else box.append(note('표시할 수 있는 검증 관계 없음'));}else box.append(note('산업 구조 참고 자료 미확인'));}
}
function stockCandidateLookup(){
  let lookup;
  return function getCandidates(){
    if(!lookup){
      lookup=R.read('discovery').then(({payload})=>{
        const rows=validateReview(payload);
        if(day(payload.source_as_of)==='미확인')throw Error('BAD_PAYLOAD');
        return {asOf:payload.source_as_of,byCode:new Map(rows.map(row=>[row.identifier,row]))};
      }).catch(error=>{lookup=null;throw error;});
    }
    return lookup;
  };
}
async function showStockCandidate(card,id,getCandidates,current){
  const body=E('div');
  card.append(body);
  try{
    const {asOf,byCode}=await getCandidates();
    if(!current())return;
    const row=byCode.get(id);
    if(!row){
      body.append(note(asOf+' 기준 후보 목록에 없는 종목입니다.'));
      return;
    }
    if(!row.basis||row.basis.as_of!==asOf)throw Error('BAD_PAYLOAD');
    body.append(E('strong',row.eligibility),note('후보 기준일 '+asOf),candidateBasis(row));
  }catch(error){
    if(current())fail(body,R.message(error));
  }
}
async function stock(e,requested){
  const lookup=section('종목 선택'),contents=E('div',null,'domain-grid'),input=E('input');
  input.type='search';input.setAttribute('aria-label','종목명 또는 코드');
  input.placeholder='종목명 또는 정확한 종목코드';
  const results=E('div',null,'domain-search-results');
  lookup.append(input,results,note('종목명은 검색용이며 내부 연결은 exact string 종목코드만 사용합니다.'));
  host.append(lookup,contents);
  try{
    const u=await loadUniverse();
    if(e!==epoch)return;
    universe=u;lookup.dataset.state='READY';status.textContent='종목 목록 연결 · QTY';
    const getCandidates=stockCandidateLookup();
    const titles={technical:'기술적 판단 근거',valuation:'가치·재무',broker:'증권사 보고서',valuechain:'밸류체인'};
    function choose(id){
      if(!R.id(id)||!u.has(id))return;
      input.value=u.get(id).name+' ('+id+')';results.replaceChildren();
      const target='#stock?identifier='+encodeURIComponent(id);
      if(location.hash!==target){
        const url=new URL(location.href);url.hash=target;history.replaceState(null,'',url.href);
      }
      const seq=++stockEpoch,current=()=>e===epoch&&seq===stockEpoch;
      contents.replaceChildren(E('h2',u.get(id).name+' · '+id));
      if(!R.local){
        const candidate=section('종목 발굴 검토 근거');contents.append(candidate);
        void showStockCandidate(candidate,id,getCandidates,current);
      }
      const core=E('div',null,'domain-grid');
      core.id='stock-core';core.append(note('QTY 자료 조회 중'));contents.append(core);
      R.read('stock',id).then(o=>{if(current())stockCore(core,o,id);})
        .catch(err=>{if(current())fail(core,R.message(err));});
      for(const [key,title] of Object.entries(titles)){
        const card=section(title),body=E('div');card.append(body);contents.append(card);
        R.read(key,id).then(o=>{
          if(!current())return;
          if(o.mode==='public'&&Object.hasOwn(o.payload,'portfolio_account'))throw Error('BAD_PUBLICATION');
          extra(key,card,o.payload,id,o.mode);
        }).catch(err=>{if(current())fail(body,R.message(err));});
      }
    }
    input.oninput=()=>{
      const q=input.value.trim().toUpperCase();results.replaceChildren();
      if(!q)return;
      const matches=[...u].filter(([id,v])=>id.toUpperCase().includes(q)||v.name.toUpperCase().includes(q));
      for(const [id,v] of matches.slice(0,40)){
        const button=E('button',v.name+' · '+id);button.type='button';button.onclick=()=>choose(id);results.append(button);
      }
      if(!results.children.length)results.append(note('일치하는 종목 없음'));
    };
    if(R.id(requested)&&u.has(requested))choose(requested);else contents.append(note('종목을 선택하세요.'));
  }catch(err){
    if(e===epoch){fail(results,R.message(err));input.disabled=true;status.textContent='종목 자료 미연결';}
  }
}
async function portfolio(e){const h=section('실제 보유 현황');host.append(h);if(!R.local){h.append(note('실계좌·거래정보는 비공개입니다. 홈페이지는 개인 PC를 호출하지 않습니다.'));status.textContent='로컬 전용 · 공개 제외';return;}try{const o=await R.read('account');if(e!==epoch)return;const p=o.payload;if(p?.holdings?.status!=='AVAILABLE'||!Array.isArray(p.holdings.positions))throw Error('BAD_PAYLOAD');let u;try{u=await loadUniverse()}catch(_){u=new Map()}if(e!==epoch)return;h.append(note('계좌 원천 기록일 '+str(p.as_of)+' · 실시간 가격과 구분'),table(['보유 종목','수량','평균단가'],p.holdings.positions.map(r=>[R.id(r.identifier)?linkStock(r.identifier,(u.get(r.identifier)?.name||'종목명 미확인')+' · '+r.identifier):'식별자 미확인',num(r.quantity)?fmt(r.quantity)+'주':'미확인',num(r.average_cost)?fmt(r.average_cost)+'원':'미확인'])));status.textContent='QTY 계좌 조회 · 로컬 전용';}catch(err){if(e===epoch)h.append(note(R.message(err)));}const p=section('시장 대비 성과'),period=select('관측기간',[['60','60거래일'],['120','120거래일'],['250','250거래일']]),body=E('div');p.append(period,body,note('현재 구성의 역사 관측과 실제 계좌 체결 성과는 서로 다릅니다.'));host.append(p);let seq=0;async function update(){const n=++seq;body.replaceChildren(note('조회 중'));try{const o=await R.read('relative',period.value);if(e!==epoch||n!==seq)return;const d=o.payload;if(!Array.isArray(d.rows)||d.period!==period.value)throw Error('BAD_PAYLOAD');body.replaceChildren(note('원천 상태 '+str(d.status)+' · 계좌일 '+str(d.account_as_of)+' · 저장 가격일 '+str(d.end_date)),table(['종목','원천 관측 상태'],d.rows.map(r=>[str(r.name)+' · '+str(r.code),str(r.status)])));const dl=E('details');dl.append(E('summary','QTY 상대성과 원문'),E('pre',JSON.stringify(d,null,2),'domain-raw'));body.append(dl);}catch(err){if(e===epoch&&n===seq)fail(body,R.message(err))}}period.onchange=update;void update();}
async function operations(e){const x=section('QTY 운영 상태');host.append(x);if(!R.local){x.append(note('운영 로그·서버 제어·Daily Updater는 로컬 전용입니다. 공개 사이트에서는 호출·제어하지 않습니다.'));status.textContent='로컬 전용 · 공개 제외';return;}const parts=[['health','서버 상태'],['progress','Daily Updater 진행 상태'],['operations','데이터 상태 및 지도']];for(const [key,label] of parts){const c=section(label),body=E('div');c.append(body);host.append(c);R.read(key).then(o=>{if(e!==epoch)return;const p=o.payload;if(key==='operations'){if(p.status!=='OBSERVATION_AVAILABLE_NOT_FULL_PARITY'||!Array.isArray(p.data?.assets))throw Error('BAD_PAYLOAD');body.append(note('등록 자산 '+p.data.assets.length+'개 · '+p.status+' · 전체 정합성 인증 아님'),table(['데이터','분야','역할','관측 상태'],p.data.assets.map(a=>[str(a.logical_data||a.asset_id),str(a.domain),str(a.qty_role),str(a.status)])));}else{body.append(note('기존 QTY 원천 상태 '+str(p.status)));const dl=E('details');dl.append(E('summary','상태 원문'),E('pre',JSON.stringify(p,null,2),'domain-raw'));body.append(dl);}status.textContent='QTY 운영 자료 조회 · 로컬 전용'}).catch(err=>{if(e===epoch)fail(body,R.message(err))});}}
function route(){const e=++epoch;stockEpoch++;const raw=location.hash.slice(1),[v,q]=raw.split('?'),view=Object.hasOwn(titles,v)?v:'discovery',id=new URLSearchParams(q||'').get('identifier');host.replaceChildren();by('domain-title').textContent=titles[view];status.textContent='조회 중';for(const a of document.querySelectorAll('[data-view-link]')){if(a.dataset.viewLink===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}if(view==='discovery')void discovery(e);if(view==='stock')void stock(e,id);if(view==='portfolio')void portfolio(e);if(view==='operations')void operations(e);}
window.addEventListener('hashchange',route);by('domain-refresh').onclick=route;route();
})();
