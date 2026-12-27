(() => {
  try {
    if (localStorage.getItem('ksy.homepage.exclude') === '1') return;
  } catch { return; }
  window.dataLayer = window.dataLayer || [];
  function gtag(){window.dataLayer.push(arguments);}
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('set', {allow_google_signals:false, allow_ad_personalization_signals:false,
    page_location: location.origin + location.pathname, page_referrer: document.referrer.split(/[?#]/)[0]});
  const measurementId = 'G-YP9XG6F0CK';
  gtag('config', measurementId);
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