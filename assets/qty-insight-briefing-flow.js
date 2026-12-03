/* Only show a market publication available by the selected briefing's recorded KST time. */
(() => {
  'use strict';
  function flowForBriefing(title, publication, failure) {
    const minute = title.match(/^(\d{4}-\d{2}-\d{2}) ((?:[01]\d|2[0-3]):[0-5]\d)(?:\s|$)/);
    if (!minute) return {message:'발행시각이 없는 회차는 당시 수급 자료를 확인할 수 없습니다.'};
    if (failure || !publication) return {message:failure || '시장 발행 자료 조회 중'};

    // Briefing times have minute precision. A later second in that minute is unconfirmed.
    const cutoff = Date.parse(minute[1] + 'T' + minute[2] + ':00+09:00');
    if (!Number.isFinite(cutoff) || Date.parse(publication.published_at) > cutoff) {
      return {message:'이 브리핑 시각까지 공개된 수급 자료를 확인할 수 없습니다.'};
    }
    const wide = publication.payload.domains.market_wide;
    const nodes = publication.payload.market_view_projection.views.sentiment;
    if (!wide.as_of || wide.as_of > minute[1] || !['VALUE', 'DEGRADED'].includes(wide.status) || !nodes.length) {
      return {message:'이 회차에 표시할 수 있는 수급 원문이 없습니다.'};
    }
    const quality = wide.status === 'DEGRADED' ? ' · 일부 자료 제한' : '';
    return {message:'수급 기준일 ' + wide.as_of + quality + ' · 시장 자료 발행 ' + publication.published_at, nodes};
  }

  function connect(host) {
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '투자자별 수급 원문 보기';
    const body = document.createElement('div');
    body.className = 'qty-native-market';
    details.append(summary, body);
    details.hidden = true;
    host.append(status, details);

    let selectedTitle = '';
    let publication;
    let failure = '';
    function update() {
      const view = flowForBriefing(selectedTitle, publication, failure);
      status.textContent = view.message;
      details.hidden = !view.nodes;
      if (view.nodes && !body.hasChildNodes()) {
        window.QTYInsightMarketNodes.append(body, view.nodes);
      } else if (!view.nodes) {
        details.open = false;
        body.replaceChildren();
      }
    }
    const reader = window.QTYInsightRead;
    if (reader.local) {
      failure = '공개 시장 발행본을 확인할 수 없습니다.';
    } else {
      reader.read('market').then(result => {
        publication = result;
        update();
      }, error => {
        failure = reader.message(error);
        update();
      });
    }
    return title => { selectedTitle = title; update(); };
  }
  if (typeof module === 'object' && module.exports) module.exports = {flowForBriefing};
  if (typeof window !== 'undefined') window.QTYInsightBriefingFlow = Object.freeze({connect});
})();
