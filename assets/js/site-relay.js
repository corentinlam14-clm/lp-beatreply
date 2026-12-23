// From the landing to the app and back: two sites, so each one plays its half of
// the effect. A light draws a dark cover over the page being left, then pulls it
// off the page that opens. Twin: lib/site-relay.ts and app/globals.css in the
// dashboard: change both together. Loaded in <head>, before the first paint.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    factory().init(window, document);
  }
})(this, function () {
  var APP = 'https://app.beatreply.com/';
  // Past this, the app is not coming (connection lost): show the page again.
  var GIVE_UP_MS = 6000;
  var CSS =
    '@media (prefers-reduced-motion:no-preference){' +
    'html[data-site-relay]::after,html[data-site-relay=leave]::before{content:"";position:fixed;top:0;bottom:0;left:0;z-index:2147483000;pointer-events:none}' +
    'html[data-site-relay]::after{width:140vw}' +
    'html[data-site-relay=leave]::after{background:linear-gradient(90deg,#0b0a09 82%,rgba(245,185,134,.45) 90%,transparent);animation:site-cover 420ms cubic-bezier(.35,0,.35,1) both}' +
    'html[data-site-relay=arrive]::after{background:linear-gradient(270deg,#0b0a09 82%,rgba(245,185,134,.45) 90%,transparent);animation:site-uncover 520ms cubic-bezier(.35,0,.35,1) both}' +
    'html[data-site-relay=leave]::before{z-index:2147483001;width:100vw;background:linear-gradient(90deg,transparent 35%,rgba(245,185,134,.12) 50%,transparent 65%);animation:site-wait 1400ms linear 420ms infinite backwards}}' +
    '@keyframes site-cover{from{transform:translateX(-140vw)}to{transform:none}}' +
    '@keyframes site-uncover{from{transform:translateX(-25.2vw)}to{transform:translateX(100vw)}}' +
    '@keyframes site-wait{from{transform:translateX(-65%)}to{transform:translateX(65%)}}';

  // Only for a visit coming from the app: not on a reload nor with the back button.
  function comesFromApp(referrer, navigationType) {
    return String(referrer).indexOf(APP) === 0 && (!navigationType || navigationType === 'navigate');
  }

  // A plain click on a link to the app; a new tab leaves this page where it is.
  function leavesForApp(event, link) {
    return (
      !!link &&
      link.href.indexOf(APP) === 0 &&
      (!link.target || link.target === '_self') &&
      !event.defaultPrevented &&
      event.button === 0 &&
      !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    );
  }

  function init(window, document) {
    var html = document.documentElement;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    var entry = window.performance.getEntriesByType && window.performance.getEntriesByType('navigation')[0];
    if (comesFromApp(document.referrer, entry && entry.type)) {
      html.setAttribute('data-site-relay', 'arrive');
      window.setTimeout(function () {
        if (html.getAttribute('data-site-relay') === 'arrive') html.removeAttribute('data-site-relay');
      }, 1500);
    }

    // The link still opens the app at once: the cover is drawn while it loads.
    document.addEventListener('click', function (event) {
      var link = event.target.closest && event.target.closest('a[href]');
      if (!leavesForApp(event, link)) return;
      html.setAttribute('data-site-relay', 'leave');
      window.setTimeout(function () {
        html.removeAttribute('data-site-relay');
      }, GIVE_UP_MS);
    });
    // Back button: the browser may bring this page back as it was left.
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) html.removeAttribute('data-site-relay');
    });
  }

  return { init: init, comesFromApp: comesFromApp, leavesForApp: leavesForApp };
});
