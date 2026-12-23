const CACHE_NAME = "daily-tracker-v2.2";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/logo4.webp"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // درخواست‌های گوگل و APIها را فقط از اینترنت بگیرد و در کش نگذارد
  if (event.request.method !== "GET" || event.request.url.includes("googleapis.com") || event.request.url.includes("accounts.google.com")) {
    return;
  }

  // اول از شبکه بگیرد تا آپدیت‌ها سریع اعمال شوند؛ اگر اینترنت قطع بود از کش آفلاین بخواند
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
