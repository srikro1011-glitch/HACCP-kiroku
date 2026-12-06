// 整理表アプリ: 中身はいつもネットから読む（古い画面を残さない）
self.addEventListener('install',function(){self.skipWaiting();});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',function(e){if(e.request.mode==='navigate')e.respondWith(fetch(e.request));});
