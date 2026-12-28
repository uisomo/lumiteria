// ルミテリア：🔔 でんわの おしらせ だけの サービスワーカー（ゲームの ファイルは しまわない＝いつも あたらしい）
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", e => {
  e.waitUntil(self.clients.matchAll({ type:"window", includeUncontrolled:true }).then(l => { const u = e.notification.data, c = l.find(c => c.url === u) || l.find(c => /\/(world|survivor)\.html/.test(c.url)) || l[0]; return c ? c.focus() : self.clients.openWindow("world.html"); }));
});
