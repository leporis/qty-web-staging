/* Byte-preserved display functions from QTY market R1.2, no external history or research runner. */
(function(){
'use strict';
const finite=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const el=(tag,klass,txt)=>{const n=document.createElement(tag);if(klass)n.className=klass;if(txt!==undefined)n.textContent=txt;return n;};
const krKeys=['KOSPI','KOSDAQ'],usKeys=['SP500','NASDAQCOM','DJIA'];
const percent=v=>(v>0?'+':'')+v.toFixed(2)+'%';
  function macroPresentation(m) {
    const valid=m?.schema==='QTY_MACRO_WEATHER_V1'&&m.source_role==='MACRO_WEATHER_INFORMATION_SUPPORT'&&
      m.boundaries?.single_macro_score===false&&m.boundaries?.universal_hot_warm_neutral_cool_cold_scale===false&&
      ['READY','DEGRADED'].includes(m.status)&&validDay(m.as_of);
    const specs=[['growth','성장'],['employment','고용'],['inflation','물가'],['financial_conditions','금융여건']];
    const statusText={READY:'관측 확인',DEGRADED_STALE:'최신성 조건 미충족',DEGRADED_OFFICIAL_NONPUBLICATION:'공식 미공표 자료 있음'};
    const directionText={
      growth:{STRENGTHENING_BIAS:'성장 강화 쪽',WEAKENING_BIAS:'성장 약화 쪽',MIXED:'방향 혼재'},
      employment:{STRENGTHENING_BIAS:'고용 개선 쪽',SOFTENING_BIAS:'고용 둔화 쪽',MIXED:'방향 혼재'},
      inflation:{HEATING:'물가 압력 상승',COOLING:'물가 압력 완화',MIXED:'방향 혼재'},
      financial_conditions:{TIGHTENING:'긴축 방향',EASING:'완화 방향',MIXED:'방향 혼재'}
    };
    const names={INDPRO:'생산',PCEC96:'소비',W875RX1:'실질소득',UNRATE:'실업률',JTSJOL:'구인',PAYEMS:'고용',ICSA:'실업수당',CPIAUCSL:'소비자물가',PCEPILFE:'근원물가',T10YIE:'기대물가'};
    const fmt=(v,n=1)=>finite(v)===null?null:v.toFixed(n);
    const period=(v,weekly=false)=>validDay(v)?(weekly?v.replace(/-/g,'.'):v.slice(0,7).replace('-','.')):null;
    const rows=specs.map(([key,title])=>{
      const d=valid?m.domains?.[key]:null,known=Object.prototype.hasOwnProperty.call(statusText,d?.status||'');
      const s=known?(d.state||{}):{},gap=known?(d.source_gap||{}):{};
      let state='상태 미확인';
      if(key==='growth'&&s.label==='EXPANSION_BREADTH'&&Number.isInteger(s.member_count)&&s.member_count>0&&
         Number.isInteger(s.positive_yoy_count)&&s.positive_yoy_count>=0&&s.positive_yoy_count<=s.member_count)
        state='전년보다 증가한 지표 '+s.positive_yoy_count+'/'+s.member_count+'개';
      if(key==='employment'&&s.label==='MEMBER_VECTOR'&&fmt(s.unrate)!==null)
        state='실업률 '+fmt(s.unrate)+'% · 개별 고용지표';
      if(key==='inflation'&&['RELATIVE_STATE','PARTIAL_MEMBER_VECTOR'].includes(s.label)){
        const cpi=gap.current_yoy_status==='NOT_COMPUTABLE'?null:fmt(s.cpi_yoy);
        const core=fmt(s.core_pce_yoy);
        state='소비자물가 전년비 '+(cpi===null?'산출 불가':cpi+'%')+
          (core===null?' · 근원물가 미확인':' · 근원물가 전년비 '+core+'%');
      }
      if(key==='financial_conditions'&&fmt(s.nfci)!==null){
        const labels={LOOSER_THAN_LONG_RUN_AVERAGE:'장기평균보다 완화',TIGHTER_THAN_LONG_RUN_AVERAGE:'장기평균보다 긴축',AT_LONG_RUN_AVERAGE:'장기평균 수준'};
        state=labels[s.label]?labels[s.label]+' · NFCI '+fmt(s.nfci,3):'상태 미확인';
      }
      const direction=known?(directionText[key][d.direction?.label]||'방향 미확인'):'방향 미확인';
      const explicitPeriods={};
      if(known)for(const [k,v] of Object.entries(d.freshness||{}))if(validDay(v?.period))explicitPeriods[k]=v.period;
      for(const [k,v] of Object.entries(s.periods||{}))if(validDay(v))explicitPeriods[k]=v;
      const periods=Object.entries(explicitPeriods).filter(([k,v])=>names[k]&&validDay(v))
        .map(([k,v])=>names[k]+' '+period(v,k==='ICSA'));
      if(key==='financial_conditions'&&period(s.period,true))periods.push(period(s.period,true));
      if(key==='inflation'&&period(gap.latest_source_period)&&!periods.some(x=>x.startsWith('소비자물가 ')))
        periods.push('소비자물가 원천 '+period(gap.latest_source_period));
      const quality=known&&d.confidence?.meaning==='EVIDENCE_QUALITY_NOT_FORECAST_PROBABILITY'?
        ({HIGH:'높음',MEDIUM:'보통',LOW:'제한'})[d.confidence.label]:null;
      return {key,title,state,direction,status:known?statusText[d.status]:'자료 확인 불가',
        period:periods.length?periods.join(' · '):'미확인',quality:quality||'미확인',
        available:known,nativeStatus:d?.status||'UNAVAILABLE'};
    });
    const inflationAvailable=valid&&rows.find(x=>x.key==='inflation').available;
    const gap=inflationAvailable?m.domains?.inflation?.source_gap||{}:{},notes=[];
    if(period(gap.latest_source_period))notes.push('소비자물가 원천 관측기간은 '+period(gap.latest_source_period)+'입니다.');
    const officialGap=gap.series_id==='CPIAUCSL'&&gap.status==='OFFICIAL_NONPUBLICATION_DEPENDENCY'&&
      gap.evidence_schema==='QTY_OFFICIAL_NONPUBLICATION_EVIDENCE_V1'&&gap.evidence_origin==='FG0035_VERIFIED_MEMBER'&&gap.no_imputation===true;
    if(inflationAvailable&&(gap.current_yoy_status==='NOT_COMPUTABLE'||finite(m.domains?.inflation?.state?.cpi_yoy)===null))
      notes.push(officialGap?'필요한 기간의 공식 미공표 자료가 있어 소비자물가 상승률은 산출 불가입니다.':
        '소비자물가 상승률의 산출 근거를 확인할 수 없습니다.');
    if(period(gap.last_valid_yoy_period))notes.push('과거 완전 비교기간 '+period(gap.last_valid_yoy_period)+'은 참고 이력입니다.');
    return {valid,rows,date:valid?m.as_of:null,
      status:!valid?'자료 확인 필요':rows.some(x=>!x.available||x.state==='상태 미확인'||x.direction==='방향 미확인')?
        '일부 판정 미확인':rows.some(x=>x.nativeStatus!=='READY')?'영역별 자료 제한 확인':'4영역 관측 확인',
      brief:valid?(notes.join(' ')||'성장·고용·물가·금융여건을 각각의 상태와 방향으로 확인합니다.'):
        '매크로 날씨의 자료 형식 또는 현재 관측 상태를 확인할 수 없습니다.'};
  }
  function validDay(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  }
  function indexRows(rows){
    return Array.isArray(rows)&&rows.length>0&&rows.length<40000&&rows.every((r,i)=>
      Array.isArray(r)&&validDay(r[0])&&Number.isFinite(r[1])&&r[1]>0&&(!i||rows[i-1][0]<r[0]));
  }
  function operationalIndexData(ctx){
    const domain=ctx?.domains?.market_index_quotes;
    const meta={},series={},history={};
    if(domain?.contract!=='QTY_MARKET_INDEX_QUOTES_READ_ONLY_V1'||domain.automatic_action!==false||domain.order_execution!==false)return {meta,series,history};
    for(const k of [...krKeys,...usKeys]){
      const q=domain.indices?.[k];if(!q||!['OHLC_COMPLETE','CLOSE_ONLY'].includes(q.status)||!validDay(q.as_of)||!Array.isArray(q.rows))continue;
      const source=q.source||{},role=krKeys.includes(k)?'OPERATIONAL_MARKET_AMOUNT':'CANONICAL_FG0035';
      if(source.role!==role||(role==='CANONICAL_FG0035'&&source.series_id!=='FRED:'+k))continue;
      const data=q.rows.map(r=>[r.date,r.close]);if(!indexRows(data)||data.at(-1)[0]!==q.as_of)continue;
      if(krKeys.includes(k)){
        const ma=ctx?.domains?.market_amount;
        if(ma?.status!=='VALUE'||ma.as_of!==q.as_of||source.sha256!==ma.source?.sha256||data.at(-1)[1]!==ma.latest?.[k.toLowerCase()+'_idx'])continue;
      }
      series[k]=data;meta[k]=q;history[k]={};
      for(const r of q.rows){if(Array.isArray(r.ohlc))history[k][r.date]=r.ohlc;}
    }
    return {meta,series,history};
  }
  function quoteBoard(o,series,ctx,history,metadata){
    const heading=o.querySelector('.qty-four-axis-top');
    if(!heading)return;
    let board=o.querySelector('.qty-quotes');
    if(!board){board=el('section','qty-quotes');(o.querySelector('[data-testid="r673-market-amount-bottom"]')||o.querySelector('.qty-session-brief')||heading).before(board);}
    const labels={KOSPI:'코스피',KOSDAQ:'코스닥',SP500:'S&P 500',NASDAQCOM:'나스닥 종합',DJIA:'다우존스'};
    const tabs=el('div','qty-quotes-tabs'),body=el('div','qty-quote-body');
    function select(key){
      board.dataset.selected=key;delete board.dataset.ohlcCount;delete board.dataset.plotMode;delete board.dataset.sourceDate;
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.key===key));
      const meta=metadata[key]||{};
      if(!indexRows(series[key])||series[key].length<2){
        body.replaceChildren(el('p','','운영 시세 미확인 · '+(key==='DJIA'?'등록된 운영 원천이 확인되지 않았습니다.':'현재 정본에서 유효한 종가를 확인할 수 없습니다.')));return;
      }
      const rows=series[key].slice(-20),values=rows.map(r=>r[1]),lo=Math.min(...values),hi=Math.max(...values);
      const chart=el('div'),date=rows.at(-1)[0], ma=ctx?.domains?.market_amount;
      const amounts=new Map();
      if(krKeys.includes(key)&&ma?.status==='VALUE'&&ma.source_role==='OPERATIONAL_MARKET_AMOUNT'&&ma.units?.amt==='KRW'){
        for(const r of ma.recent_20||[]){const v=r[key.toLowerCase()+'_amt'];if(Number.isFinite(v)&&v>=0)amounts.set(r.date,v);}
      }
      const candles=rows.map(([d,c])=>{
        const b=history[key]?.[d];
        return Array.isArray(b)&&b.length===4&&b.every(v=>Number.isFinite(v)&&v>0)&&b[2]<=Math.min(b[0],b[3])&&b[1]>=Math.max(b[0],b[3])&&Math.abs(b[3]-c)<=.011?b:null;
      });
      const known=candles.filter(Boolean), useOHLC=meta.status==='OHLC_COMPLETE'&&known.length===rows.length;
      const high=useOHLC?Math.max(...known.map(b=>b[1])):hi,low=useOHLC?Math.min(...known.map(b=>b[2])):lo;
      board.dataset.ohlcCount=String(known.length);board.dataset.plotMode=useOHLC?'OHLC':'CLOSE_ONLY';board.dataset.sourceDate=date;
      chart.append(el('strong','',labels[key]+' · 최근 '+rows.length+'거래일 '+(useOHLC?'일봉':'종가 (일봉 미확인·종가선)')));
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
      svg.setAttribute('viewBox','0 0 600 195');svg.setAttribute('role','img');svg.setAttribute('aria-label',labels[key]+' 일별 가격과 거래대금');
      const add=(type,attrs,txt)=>{const n=document.createElementNS(ns,type);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(txt!==undefined)n.textContent=txt;svg.append(n);return n;};
      const x=i=>12+i*488/(rows.length-1),y=v=>12+(high===low?.5:(high-v)/(high-low))*98;
      const money=rows.map(([d])=>amounts.get(d)),maxAmt=Math.max(0,...money.filter(Number.isFinite));
      for(const [v,pos] of [[high,12],[low,110]]){add('line',{x1:4,x2:510,y1:pos,y2:pos,stroke:'#ddd'});add('text',{x:516,y:pos+4,'font-size':11},v.toLocaleString('ko-KR'));}
      if(!useOHLC)add('polyline',{points:values.map((v,i)=>x(i)+','+y(v)).join(' '),fill:'none',stroke:'#667588','stroke-width':2});
      rows.forEach(([d],i)=>{
        const b=useOHLC?candles[i]:null,color=b?(b[3]>b[0]?'#c83e49':b[3]<b[0]?'#295fba':'#707885'):'#818995';
        const tip=(n,t)=>{const title=document.createElementNS(ns,'title');title.textContent=t;n.append(title);};
        if(b){add('line',{x1:x(i),x2:x(i),y1:y(b[1]),y2:y(b[2]),stroke:color});tip(add('rect',{'data-qty-candle':d,x:x(i)-5,y:Math.min(y(b[0]),y(b[3])),width:10,height:Math.max(1,Math.abs(y(b[0])-y(b[3]))),fill:color}),d+' 시 '+b[0]+' 고 '+b[1]+' 저 '+b[2]+' 종 '+b[3]);}
        const v=money[i];if(Number.isFinite(v)){const h=maxAmt?44*v/maxAmt:0;tip(add('rect',{x:x(i)-5,y:182-h,width:10,height:Math.max(1,h),fill:color}),d+' 거래대금 '+v.toLocaleString('ko-KR')+'원');}
      });
      add('text',{x:5,y:132,'font-size':11},money.some(Number.isFinite)?'시장 거래대금 · 조원':'시장 거래대금 자료 없음');
      if(maxAmt)add('text',{x:516,y:146,'font-size':11},(maxAmt/1e12).toFixed(2));
      chart.append(svg,el('small','',rows[0][0]+' — '+date+(useOHLC?' · 양봉 빨강 / 음봉 파랑':' · 종가선')+' · 검증 일봉 '+known.length+'/'+rows.length+'일 · 운영 원천 '+(meta.source?.role==='CANONICAL_FG0035'?'FG0035':key==='KOSPI'&&useOHLC?'시장거래대금·코스피 OHLC':'시장거래대금')));
      const info=el('div','qty-quote-info');info.append(el('strong','','시장 현황'),el('p','','기간 최저 '+lo.toLocaleString('ko-KR')+' · 최고 '+hi.toLocaleString('ko-KR')));
      const wide=ctx?.domains?.market_wide;
      if(krKeys.includes(key)&&wide?.status==='VALUE'&&wide.as_of===date){
        const a=wide.latest||{},prefix=key.toLowerCase();
        for(const [suffix,label] of [['up','상승'],['stead','보합'],['down','하락']]){
          const v=a[prefix+'_'+suffix];if(Number.isFinite(v))info.append(el('span','',label+' '+v.toLocaleString('ko-KR')+'　'));
        }
      }
      body.replaceChildren(chart,info);
    }
    for(const [key,label] of Object.entries(labels)){
      if(!indexRows(series[key])||series[key].length<2){
        const b=el('button');b.type='button';b.dataset.key=key;b.dataset.quoteStatus='UNAVAILABLE';b.append(el('span','',label),el('strong','','미확인'),el('small','','운영 원천 미확인'));b.onclick=()=>select(key);tabs.append(b);continue;
      }
      const rows=series[key], [day,value]=rows.at(-1),prior=rows.at(-2)[1];
      const b=el('button');b.type='button';b.dataset.key=key;b.dataset.quoteStatus=metadata[key]?.status||'UNAVAILABLE';
      const change=el('span','',percent((value/prior-1)*100));change.style.color=value>=prior?'#a63140':'#2356a4';
      b.append(el('span','',label),el('strong','',value.toLocaleString('ko-KR',{minimumFractionDigits:2})),change);
      if(typeof qtyR5TrendSeries==='function'&&typeof qtyR5TrendGraphic==='function'){const mini=qtyR5TrendSeries(rows.slice(-20).map(([date,value])=>({date,value})),day,r=>r.value,value);const graph=qtyR5TrendGraphic(mini,label+' 종가');if(graph){b.append(graph,el('small','qty-r5-quote-period','최근 '+mini.length+'거래일'));}}
      b.append(el('small','',day+' 종가'));
      b.onclick=()=>select(key);tabs.append(b);
    }
    if(!tabs.firstChild){board.replaceChildren(el('p','','표시할 시세가 없습니다.'));return;}
    board.replaceChildren(tabs,body);select([...tabs.children].some(b=>b.dataset.key===board.dataset.selected)?board.dataset.selected:tabs.firstChild.dataset.key);
    o.querySelector('.qty-market-close-strip')?.remove();
  }

window.QTYInsightMarketDisplay=Object.freeze({macroPresentation,validDay,indexRows,operationalIndexData,quoteBoard});
})();
