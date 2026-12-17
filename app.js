const app = document.getElementById('app');
const ar = (x) => String(x).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function daysLabel(d){
  if (d >= 365) { const y = Math.floor(d/365), m = Math.floor((d%365)/30); let s = y===1?'سنة':(y===2?'سنتين':ar(y)+' سنين'); if (m>=2) s += ' و'+ar(m)+' شهور'; return s; }
  if (d >= 60) return ar(Math.floor(d/30))+' شهور';
  if (d >= 30) return 'شهر وشوية';
  return ar(d)+' يوم';
}

async function getJSON(path){
  const res = await fetch(path, {cache:'no-cache'});
  if (!res.ok) throw new Error(path+' '+res.status);
  return res.json();
}

async function renderLibrary(){
  const idx = await getJSON('index.json');
  const items = (idx.reports || []).map((r) => `
    <a class="card lib-item" href="#/r/${esc(r.slug)}">
      <h3>${esc(r.title)} <span class="pill">${ar(r.advertiser_count)} معلن</span></h3>
      <p>بحث: ${esc(r.query)} · ${ar(r.parsed_ads)} إعلان اتقرا · اتجمع ${esc(r.captured_at)}</p>
    </a>`).join('');
  app.innerHTML = `
    <h1>مكتبة تقارير المنتجات</h1>
    <p class="meta">كل تقرير بيجاوب: مين اللي شغال على المنتج ده في مصر دلوقتي، بكام، وبإيه كوبي.</p>
    ${items || '<p class="empty">مفيش تقارير لسه.</p>'}
    <div class="note">التقرير بيتجمع على مكتبة إعلانات ميتا العامة (الإعلانات النشطة في مصر) وبعدين بيتقرأ سعر كل معلن من صفحة متجره. الضغط على تقرير بيفتح التفاصيل كاملة.</div>`;
}

async function renderReport(slug){
  const r = await getJSON('' + slug + '.json');
  const cmp = (r.comparison || []).map((c) => `
    <tr>
      <td><b>${esc(c.name)}</b><div class="small">${esc(c.product)}</div></td>
      <td class="num">${c.price ? ar(c.price)+' جنيه' : '—'}${c.verified ? '' : '<div class="small">غير متأكد</div>'}</td>
      <td class="num">${daysLabel(c.days)}<div class="small">${ar(c.ad_count)} إعلان</div></td>
      <td class="small">${esc(c.note || '')}</td>
    </tr>`).join('');

  const advs = (r.advertisers || []).map((a) => {
    const price = a.price ? `<span class="pill ok">${ar(a.price.value)} جنيه</span>` : `<span class="pill warn">سعر غير متأكد</span>`;
    const ads = a.ads.map((ad) => `
      <div class="copy">${esc(ad.copy || '(كوبي فاضي)')}
        <div class="small" style="margin-top:6px">بدأ ${esc(ad.started)} · ${daysLabel(ad.days)} · ${ad.video ? 'فيديو' : 'صورة'} · <a href="${esc(ad.url)}" target="_blank" rel="noopener">افتح الإعلان</a></div>
      </div>`).join('');
    return `
      <section class="card">
        <div class="adv-head">
          <span class="adv-name">${esc(a.name)}</span>
          <span class="small">${ar(a.ad_count)} إعلان · أطولهم ${daysLabel(a.longest_days)} · ${esc(a.creative)}</span>
        </div>
        <p class="small" style="margin:6px 0 0">صفحة الهبوط: ${a.landing ? esc(a.landing) : 'مش ظاهرة في الإعلان'} ${price}</p>
        ${ads}
      </section>`;
  }).join('');

  app.innerHTML = `
    <p><a href="#/" class="small">→ رجوع للمكتبة</a></p>
    <h1>${esc(r.title)}</h1>
    <p class="meta">بحث «${esc(r.query)}» · ${esc(r.market)} · ${esc(r.total_results)} نتيجة في المكتبة · ${ar(r.parsed_ads)} إعلان اتقرأ · ${ar(r.advertiser_count)} معلن · اتجمع ${esc(r.captured_at)}</p>
    <div class="card">${esc(r.summary)}</div>

    <h2>جدول المقارنة</h2>
    <div class="card" style="padding:6px 10px">
      <table>
        <thead><tr><th>المعلن / المنتج</th><th>السعر</th><th>مدة النشاط</th><th>ملاحظة</th></tr></thead>
        <tbody>${cmp}</tbody>
      </table>
    </div>

    <h2>المعلنين وإعلاناتهم (${ar((r.advertisers||[]).length)})</h2>
    ${advs}

    <h2>حدود التقرير</h2>
    <div class="note">${(r.limits || []).map((l) => esc(l)).join('<br>')}</div>
    <p class="small" style="margin-top:14px"><a href="${esc(r.source_url)}" target="_blank" rel="noopener">مصدر البحث في مكتبة إعلانات ميتا</a></p>`;
}

async function route(){
  const hash = location.hash || '#/';
  try {
    const m = hash.match(/^#\/r\/([\w-]+)$/);
    if (m) await renderReport(m[1]); else await renderLibrary();
    window.scrollTo(0, 0);
  } catch (err) {
    app.innerHTML = `<p class="empty">مش قادر أحمّل التقرير. جرّب تحديث الصفحة.<br><span class="small">${esc(err.message)}</span></p>`;
  }
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
