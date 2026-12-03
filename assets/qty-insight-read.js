/* QTY Insight UI data transport. No collection, calculation, account mutations or new API. */
(function(){'use strict';
const local=location.origin==='http://127.0.0.1:8765'||location.origin==='http://localhost:8765';
const specs=Object.freeze({market:{path:'/api/market-context',file:'publication-market.json',contract:'QTY_MARKET_CONTEXT_READ_ONLY_V1'},universe:{path:'/api/data/universe',file:'publication-universe.json'},discovery:{path:'/api/discovery-candidate-review-list',file:'publication-discovery.json',contract:'QTY_DISCOVERY_REVIEW_LIST_PARTIAL_ORDER_V1'},stock:{path:'/api/investor-workspace',folder:'publication-stock',parameter:'identifier'},technical:{path:'/api/technical-decision',folder:'publication-technical',parameter:'identifier'},valuation:{path:'/api/valuation-fundamental',folder:'publication-valuation',parameter:'identifier'},broker:{path:'/api/broker-analyst-reports',folder:'publication-broker',parameter:'identifier'},valuechain:{path:'/api/value-chain/company',folder:'publication-value-chain',parameter:'identifier'},account:{path:'/api/portfolio-account',private:true},relative:{path:'/api/portfolio-relative-performance',private:true,parameter:'period'},health:{path:'/api/health',private:true},operations:{path:'/api/operations/data-state',private:true},progress:{path:'/api/daily-update-progress',private:true}});
const id=v=>typeof v==='string'&&/^[0-9A-Z]{6}$/.test(v);
const messages={PRIVATE_ONLY:'실계좌 및 운영 관리 자료는 로컬 전용입니다.',NO_PUBLICATION:'QTY 승인 발행 자료가 아직 연결되지 않았습니다.',READ_FAILED:'자료를 불러오지 못했습니다.',BAD_PUBLICATION:'공개 승인 또는 원천 계약을 확인할 수 없습니다.',BAD_KEY:'조회 식별자를 확인할 수 없습니다.',BAD_PAYLOAD:'원천 응답 형식이 일치하지 않습니다.'};
const fail=k=>{throw Error(k)};const object=o=>o&&typeof o==='object'&&!Array.isArray(o);
const validTime=s=>typeof s==='string'&&/T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s));
function message(e){return messages[e?.message]||messages.READ_FAILED}
async function read(key,value){
 if(!Object.hasOwn(specs,key))fail('BAD_KEY');const s=specs[key];
 if(s.parameter==='identifier'&&!id(value))fail('BAD_KEY');if(s.parameter==='period'&&!['60','120','250'].includes(value))fail('BAD_KEY');if(!s.parameter&&value!==undefined)fail('BAD_KEY');
 if(!local&&s.private)fail('PRIVATE_ONLY');
 const path=local?s.path+(s.parameter?'?'+s.parameter+'='+encodeURIComponent(value):''):s.folder?s.folder+'/'+encodeURIComponent(value)+'.json':s.file;
 if(!path)fail('BAD_KEY');const u=new URL(path,document.baseURI);if(u.origin!==location.origin)fail('BAD_KEY');
 let r;try{r=await fetch(u.href,{method:'GET',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)})}catch(_){fail('READ_FAILED')}
 if(!r.ok)fail(!local&&r.status===404?'NO_PUBLICATION':'READ_FAILED');
 let o;
 if(!local&&key==='market'){
  const contract=window.QTYMarketPublication;
  if(!contract)fail('BAD_PUBLICATION');
  try{o=contract.strictJSON(await r.text())}catch(_){fail('BAD_PAYLOAD')}
  try{contract.validateEnvelope(o)}catch(_){fail('BAD_PUBLICATION')}
 }else{
  try{o=await r.json()}catch(_){fail('BAD_PAYLOAD')}
 }
 if(!object(o))fail('BAD_PAYLOAD');
 if(local){return {mode:'local',payload:o};}
 // The projection is not an independent source; producer must explicitly authorize the exact QTY response and scope.
 if(o.schema!=='QTY_INSIGHT_APPROVED_API_PROJECTION_V1'||o.publication_approved!==true||o.source_api!==s.path||o.source_contract!==(s.contract||s.path)||!validTime(o.published_at)||typeof o.source_note!=='string'||!o.source_note.trim()||!object(o.payload)||o.automatic_action!==false||o.order_execution!==false)fail('BAD_PUBLICATION');
 if(s.parameter&&o.identifier!==value)fail('BAD_PUBLICATION');if(s.contract&&o.payload.contract!==s.contract)fail('BAD_PUBLICATION');
 if(o.payload.automatic_action===true||o.payload.order_execution===true)fail('BAD_PUBLICATION');
 return {mode:'public',payload:o.payload,published_at:o.published_at,source_note:o.source_note};
}
window.QTYInsightRead=Object.freeze({read,message,id,local});})();
