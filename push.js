// StaFoot (SF-76) : notifications de la version iPhone (Web Push).
// L'application (Dart) appelle ces fonctions ; sw.js affiche les messages.
window.stafootPush = (function () {
  var key = null;
  var reg = null;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(function (r) { reg = r; });
  }

  function iphone() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  }
  function installed() {
    return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  }
  function bytes(text) {
    var b = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
    var out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }
  function token(sub) {
    var j = sub.toJSON();
    return 'wp|' + j.endpoint + '|' + j.keys.p256dh + '|' + j.keys.auth;
  }

  return {
    // « install » (iPhone : ouvrir depuis l'écran d'accueil d'abord),
    // « unsupported », « default », « granted » ou « denied ».
    state: function () {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        return iphone() && !installed() ? 'install' : 'unsupported';
      }
      return Notification.permission;
    },
    setKey: function (k) { key = k; },
    // Notification touchée : [onTap] reçoit { t, b, n } (StaFoot déjà ouvert,
    // ou ouvert par elle).
    listen: function (onTap) {
      if (!('serviceWorker' in navigator)) return;
      navigator.serviceWorker.addEventListener('message', function (e) {
        if (e.data && e.data.stafoot === 'notice') onTap(JSON.stringify(e.data));
      });
      if (!('caches' in window)) return;
      caches.open('tap-stafoot').then(function (c) {
        return c.match('tap').then(function (r) {
          if (!r) return;
          return r.text().then(function (t) { c.delete('tap'); onTap(t); });
        });
      }).catch(function () {});
    },
    // Abonnement actuel (null s'il n'y en a pas).
    current: function () {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return Promise.resolve(null);
      return navigator.serviceWorker.ready
        .then(function (r) { return r.pushManager.getSubscription(); })
        .then(function (s) { return s ? token(s) : null; });
    },
    // À appeler pendant le toucher d'un bouton : l'iPhone pose la question.
    enable: function () {
      if (!key) return Promise.reject(new Error('Serveur pas encore joint.'));
      var options = { userVisibleOnly: true, applicationServerKey: bytes(key) };
      var p = reg ? reg.pushManager.subscribe(options)
        : navigator.serviceWorker.ready.then(function (r) { return r.pushManager.subscribe(options); });
      return p.then(token);
    }
  };
})();
