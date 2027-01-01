(() => {
  try {
    const params = new URLSearchParams(location.search);
    const mark = params.get('exclude-my-visit');
    if (mark === '1' || mark === '0') {
      if (mark === '1') localStorage.setItem('ksy.homepage.exclude', '1');
      else localStorage.removeItem('ksy.homepage.exclude');
      params.delete('exclude-my-visit');
      const query = params.toString();
      history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
      if (mark === '1') return;
    }
    if (localStorage.getItem('ksy.homepage.exclude') === '1') return;
    // 방문 통계 보고서가 연결된 기기는 주인 기기로 보고 자동으로 제외한다.
    if (localStorage.getItem('ksy.homepage.privateReport')) {
      localStorage.setItem('ksy.homepage.exclude', '1');
      return;
    }
  } catch { return; }
  window.dataLayer = window.dataLayer || [];
  function gtag(){window.dataLayer.push(arguments);}
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('set', {allow_google_signals:false, allow_ad_personalization_signals:false,
    page_location: location.origin + location.pathname, page_referrer: document.referrer.split(/[?#]/)[0]});
  const measurementId = 'G-YP9XG6F0CK';
  // 2027-01-02 01:24 KST 방문자 수 초기화: 이 시점부터 새 방문자 식별자로 다시 센다.
  const statsEpoch = '20270102-0124';
  let clientId = '';
  try {
    const clientKey = 'ksy.homepage.clientId.' + statsEpoch;
    clientId = localStorage.getItem(clientKey) || '';
    if (!clientId) {
      clientId = Math.floor(Math.random() * 1e10) + '.' + Math.floor(Date.now() / 1000);
      localStorage.setItem(clientKey, clientId);
    }
  } catch {}
  gtag('set', 'user_properties', {stats_epoch: statsEpoch});
  gtag('config', measurementId, {stats_epoch: statsEpoch, ...(clientId ? {client_id: clientId} : {})});
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.appendChild(script);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.protocol === 'tel:') gtag('event','phone_click');
    else if (a.protocol === 'mailto:') gtag('event','email_click');
    else if (a.origin === location.origin && a.pathname.endsWith('/inquiry.html')) gtag('event','inquiry_click');
    else if (a.origin === location.origin && a.pathname.endsWith('.pdf')) gtag('event','resource_click',{resource_name:a.pathname.split('/').pop()});
  },true);
})();