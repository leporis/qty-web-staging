/* QTY Insight market publication: bounded R2 scope, no computation or IO. */
const QTYMarketPolicy=(()=>{
 'use strict';
 const C=QTYMarketPublication;
 const PREVIOUS_GUARDS=Object.freeze({app:'c7117978be18f3c230b2be77fe937ab8a41bea114899848de0dc3ef397a74158',index:'13f315df000175a1a397ebd418e8ce2b4a13e4d0b49376c59aa443e0f022733d',overview:'2b7aa8a7d880cd1f8a1b4a0adc3fedfef2700a43c8a555c0ffda403c4111b99b',styles:'45c6d772807ec251a21a7eb1221b9744c4e3fe06b1f5df06d23aff264007effe'});
 const GUARDS=Object.freeze({app:'72d6f1a9f412d5381866dce56c50ccd1a3b57bf24bf200db88f1ae57a5014530',index:'d22d211d1285400b39f99a49d3aa4621614184ac1d8d9447d91729e865cc9ea8',overview:'22b6e45053da7a2403fad94feb4c385ab5dd4e785bedf3c42ffdba9e4cf0e519',styles:'45c6d772807ec251a21a7eb1221b9744c4e3fe06b1f5df06d23aff264007effe'});
 const matchesRenderer=(p,guards)=>Object.entries(guards).every(([k,v])=>p.source_hashes[k]===v);
 const Q=['KOSPI','KOSDAQ','KOSPI200_FUTURES','CREDIT_FINANCING','MARKET_TURNOVER','SP500','NASDAQCOM','DJIA','NASDAQSOX'];
 const REPLACEMENT='반도체 연동 연구 상세는 별도 공개 승인 후 제공합니다.';
 const LIMITS=['SOX 내부 연구보고서의 연동 연구 수치는 별도 공개 승인 전까지 미표시합니다.','연구 관측일과 최신 시장 기준일이 다르면 과거 연구 참고값입니다. 발행 당시 외부 조회 제한으로 확인하지 못한 항목은 원본 상태를 보존합니다.'];
 const DENY=/(?:반도체\s*연동|SOX\s*[→↔]|[→↔]\s*SOX|QIR[-_ ]?20261202|(?:SOX|반도체).{0,120}(?:상관계수|회귀계수|주도권|양방향\s*연동|연동\s*연구|국내\s*개장\s*갭)|국내\s*장중\s*[→↔]|내부\s*연구보고서)/i;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const req=(x,m)=>{if(!x)throw Error(m)};
 const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
 const equal=(x,y)=>JSON.stringify(sorted(x))===JSON.stringify(sorted(y));
 function eachString(x,fn,path=[]){if(typeof x==='string')return fn(x,path);if(Array.isArray(x))return x.map((v,i)=>eachString(v,fn,[...path,i]));if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,eachString(v,fn,[...path,k])]));return x}
 function publicText(s){return !DENY.test(s.replaceAll(REPLACEMENT,'').replaceAll(LIMITS[0],''))&&!/\br\s*=\s*[+-]?\d+(?:\.\d+)?\s*\(n\s*=/.test(s);}
 function validate(o){
  const result=C.validateEnvelope(o),p=o.payload.market_view_projection;
  req(matchesRenderer(p,GUARDS)||matchesRenderer(p,PREVIOUS_GUARDS),'APPROVED_RENDERER_CHANGED');
  req(equal(p.quotes.map(q=>q.key),Q),'NINE_QUOTE_SCOPE');
  req(o.payload.domains.market_amount.status==='VALUE','MARKET_AMOUNT_UNAVAILABLE');
  req(p.quotes.every(q=>q.asof===null?q.status==='UNAVAILABLE':['OHLC_COMPLETE','CLOSE_ONLY'].includes(q.status)),'QUOTE_STATUS_DATE_CONTRACT');
  req(Object.values(p.views).every(v=>Array.isArray(v)&&v.length===1),'SIX_VIEW_SCOPE');
  req(p.limitations.includes(LIMITS[0])&&p.limitations.includes(LIMITS[1]),'PUBLICATION_LIMITATIONS_MISSING');
  req(p.observed_at.endsWith('+09:00')&&o.published_at.endsWith('+09:00'),'KST_OBSERVATION_CONTRACT');
  const obs=p.observed_at.slice(0,10);
  req(Object.values(p.dates).every(d=>d===null||d<=obs)&&p.quotes.every(q=>q.asof===null||q.asof<=obs),'FUTURE_SOURCE_DATE');
  eachString(p,(s)=>{req(publicText(s),'UNAPPROVED_RESEARCH_TEXT');return s});
  return result;
 }
 function prepare(raw){
  C.validateEnvelope(raw);const o=clone(raw),p=o.payload.market_view_projection;
  req(matchesRenderer(p,GUARDS),'APPROVED_RENDERER_CHANGED');
  // Exact two text templates observed in the validated R2 native renderer. Do not guess a new pattern.
  const a=/^ 반도체 연동 참고\(60 국내 거래일 창, \d{4}-\d\d-\d\d\): SOX→국내 개장 갭 r=[+-]?\d+(?:\.\d+)? \(n=\d+\), 국내 장중→SOX 종가 r=[+-]?\d+(?:\.\d+)? \(n=\d+\)\. 최종 대응일 \d{4}-\d\d-\d\d \/ \d{4}-\d\d-\d\d; 인과·예측 신호 아님\.$/;
  const b=/^(VIX .+ · 원\/달러 .+ · 온도 기준일 \d{4}-\d\d-\d\d · )\d{4}-\d\d-\d\d~\d{4}-\d\d-\d\d 국내 60거래일 창: SOX→국내 개장 갭 r=[+-]?\d+(?:\.\d+)? \(n=\d+\), 국내 장중→SOX 종가 r=[+-]?\d+(?:\.\d+)? \(n=\d+\)\. 연동 관측이며 인과·예측 신호가 아닙니다\.$/;
  let n=0;p.views=eachString(p.views,(s,path)=>{if(path[0]==='summary'&&a.test(s)){n++;return ' '+REPLACEMENT}if(path[0]==='temperature'&&b.test(s)){n++;return s.replace(b,'$1'+REPLACEMENT)}return s});
  req(n<=2,'UNEXPECTED_PRIVATE_RESEARCH_COUNT');
  p.limitations=[...new Set([...p.limitations,...LIMITS])];validate(o);return o;
 }
 function semantic(o){const a=clone(o);delete a.published_at;const p=a.payload.market_view_projection;delete p.observed_at;delete p.source_hashes.context;p.limitations.sort();return sorted(a)}
 function researchDates(p){const dates={};function find(n){if(!n||typeof n==='string')return;const children=n.children||[];const headings=children.filter(c=>c&&typeof c==='object'&&c.tag==='h3').flatMap(c=>c.children||[]).filter(c=>typeof c==='string');if(headings.includes('향후 5거래일 위험 · 연구')){eachString(n,s=>{for(const m of s.matchAll(/(\d{4}-\d\d-\d\d) 최근 발행/g))(dates.risk??=[]).push(m[1]);return s});return}if(n.tag==='article'&&children.some(c=>c&&typeof c==='object'&&c.children?.some(z=>z&&typeof z==='object'&&z.tag==='h3'&&z.children?.includes('👥 투자심리')))){eachString(n,s=>{for(const m of s.matchAll(/(\d{4}-\d\d-\d\d) 최근 발행/g))(dates.sentiment??=[]).push(m[1]);return s});return}children.forEach(find)}p.views.summary.forEach(find);return Object.fromEntries(Object.entries(dates).map(([k,v])=>[k,v.sort()[0]]))}
 function decide(old,next){
  validate(old);validate(next);
  const a=old.payload.market_view_projection,b=next.payload.market_view_projection;
  req(Date.parse(next.published_at)>=Date.parse(old.published_at)&&Date.parse(b.observed_at)>=Date.parse(a.observed_at),'PUBLICATION_TIME_REVERSAL');
  for(const k of Object.keys(a.dates))req(a.dates[k]===null||(b.dates[k]!==null&&b.dates[k]>=a.dates[k]),'DOMAIN_DATE_REVERSAL '+k);
  for(let i=0;i<Q.length;i++){const x=a.quotes[i],y=b.quotes[i];req(x.key===y.key&&x.label===y.label,'QUOTE_IDENTITY');req(x.asof===null||(y.asof!==null&&y.asof>=x.asof),'QUOTE_DATE_REVERSAL '+x.key);}
  const r0=researchDates(a),r1=researchDates(b);for(const k of Object.keys(r0))if(r1[k])req(r1[k]>=r0[k],'RESEARCH_DATE_REVERSAL '+k);
  const changed=!equal(semantic(old),semantic(next));if(changed)req(Date.parse(b.observed_at)>Date.parse(a.observed_at),'SAME_OBSERVATION_CHANGED');
  req(matchesRenderer(b,GUARDS)||(!changed&&matchesRenderer(a,PREVIOUS_GUARDS)&&matchesRenderer(b,PREVIOUS_GUARDS)),'RENDERER_GENERATION_NOT_CURRENT');
  return {changed,status:changed?'NEW_VERIFIED_PROJECTION':'UNCHANGED',dates:b.dates,quote_count:b.quotes.length};
 }
 return Object.freeze({prepare,validate,decide,GUARDS});
})();
