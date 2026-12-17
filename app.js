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


function scoreParts(inp, margin){
  const parts=[];
  const n = inp.advertisers || 0;
  let comp = n<=5 ? 1.5 : n<=12 ? 3 : n<=25 ? 2 : 1;
  parts.push({label:'المنافسة', pts:comp, max:3,
    text:`${ar(n)} معلن شغالين على نفس المنتج — ${n<=5?'السوق لسه صغير والطلب مش متأكد':n<=12?'سوق صحّي: فيه طلب وفيه منافسة':'سوق مزدحم: الطلب متأكد بس المنافسة عالية'}.`});
  const d = inp.longest_days || 0;
  let lon = d>=120 ? 3 : d>=60 ? 2.5 : d>=30 ? 2 : d>=15 ? 1 : 0.5;
  parts.push({label:'طول النشاط', pts:lon, max:3,
    text:`أطول إعلان شغال ${daysLabel(d)} — ${d>=60?'يعني المنتج بيبيع فعلًا مش تجربة':'لسه جديد، محتاج تشوفه كمان شوية'}.`});
  const pmin=inp.price_min, pmax=inp.price_max;
  let spr=0.5, sprText='مفيش أسعار كفاية نقارن بيها.';
  if (pmin && pmax && pmax>0){
    const ratio = pmax/pmin;
    spr = ratio>=2 ? 2 : ratio>=1.4 ? 1.5 : ratio>=1.2 ? 1 : 0.5;
    sprText = `السعر في السوق من ${ar(pmin)} لـ${ar(pmax)} جنيه (فرق ${ar(pmax-pmin)}) — ${ratio>=1.4?'فيه مساحة تفرق بالسعر أو بالعرض':'الأسعار قريبة من بعض، فالتميز لازم يبقى بالخامة أو العرض'}.`;
  }
  parts.push({label:'فرق الأسعار', pts:spr, max:2, text:sprText});
  let mar=null, marText='الهامش لسه محسوب؟ دخّل التكلفة وسعر البيع تحت.';
  if (margin!=null){
    mar = margin>=0.4 ? 2 : margin>=0.3 ? 1.5 : margin>=0.2 ? 1 : 0.5;
    marText = `هامشك ${ar(Math.round(margin*100))}٪ — ${margin>=0.3?'هامش مريح يستحمل تكلفة الإعلان':'هامش ضيق، لازم تكلفة الطلب تبقى منخفضة'}.`;
  }
  parts.push({label:'الهامش', pts:mar, max:2, text:marText, pending: mar==null});
  const got = parts.reduce((s,p)=>s+(p.pts||0),0);
  const max = parts.reduce((s,p)=>s+(p.max||0),0);
  return {parts, got, max};
}

function marginFromStore(slug){
  try{
    const raw = localStorage.getItem('margin-'+slug);
    if(!raw) return null;
    const v = JSON.parse(raw);
    const cost = Number(v.cost), price = Number(v.price);
    if(!cost || !price || price<=0 || cost<0) return null;
    return {cost, price, margin:(price-cost)/price};
  }catch(e){ return null; }
}

function scoreCard(r){
  const inp = r.score_inputs || {};
  const m = marginFromStore(r.slug);
  const {parts, got, max} = scoreParts(inp, m ? m.margin : null);
  const pct = Math.round((got/max)*100);
  const tone = got/max >= 0.7 ? 'ok' : got/max >= 0.5 ? 'mid' : 'low';
  const rows = parts.map(p=>`<li class="${p.pending?'pend':''}"><b>${esc(p.label)}:</b> ${p.pts==null?'—':ar(p.pts)}/${ar(p.max)} · ${esc(p.text)}</li>`).join('');
  return `
  <section class="score ${tone}">
    <div class="score-num"><b>${ar(got.toFixed(1))}</b><span>من ${ar(max)}</span></div>
    <div class="score-body">
      <h2>سكور المنتج</h2>
      <ul class="score-factors">${rows}</ul>
      <form class="margin-form" data-slug="${esc(r.slug)}">
        <label>تكلفة القطعة <input type="number" name="cost" min="0" step="1" value="${m?ar(m.cost):''}" placeholder="مثال ١٥٠"></label>
        <label>سعر بيعك <input type="number" name="price" min="0" step="1" value="${m?ar(m.price):''}" placeholder="مثال ٣٥٠"></label>
        <button type="submit">احسب الهامش</button>
      </form>
      <p class="small">الحساب بيتم على تليفونك بس — مفيش حاجة بتتبعت لأي مكان.</p>
    </div>
  </section>`;
}

const HOOK_LABEL = {price:'صدمة سعر', question:'سؤال', problem:'مشكلة', compare:'مقارنة', surprise:'مفاجأة', statement:'تصريح مباشر'};

function hookBank(r){
  const hooks = r.hooks || [];
  if(!hooks.length) return '';
  const groups = {};
  hooks.forEach(h=>{ (groups[h.type] = groups[h.type] || []).push(h); });
  const order = ['question','surprise','problem','compare','price','statement'];
  const blocks = order.filter(t=>groups[t]).map(t=>`
    <div class="hook-group">
      <h3>${esc(HOOK_LABEL[t]||t)} <span class="pill">${ar(groups[t].length)}</span></h3>
      <ul class="hook-list">
        ${groups[t].map(h=>`<li>
          <span class="hook-text">${esc(h.text)}</span>
          <span class="small">${esc(h.advertiser)} · ${daysLabel(h.days)} · <a href="${esc(h.url)}" target="_blank" rel="noopener">الإعلان</a></span>
        </li>`).join('')}
      </ul>
    </div>`).join('');
  return `<h2>بنك الهوكس (${ar(hooks.length)})</h2><div class="card hooks">${blocks}</div>`;
}

async function renderReport(slug){
  const r = await getJSON(slug + '.json');
  const inp = r.score_inputs || {};
  const m = marginFromStore(r.slug);
  const {parts, got, max} = scoreParts(inp, m ? m.margin : null);
  const pct = got/max;
  const tone = pct >= 0.7 ? 'ok' : pct >= 0.5 ? 'mid' : 'low';

  const scoreRows = parts.map(p=>`<li class="${p.pending?'pend':''}"><b>${esc(p.label)}:</b> ${p.pts==null?'—':ar(p.pts)}/${ar(p.max)} · ${esc(p.text)}</li>`).join('');
  const score = `
  <section class="score ${tone}">
    <div class="score-num"><b>${ar(got.toFixed(1))}</b><span>من ${ar(max)}</span></div>
    <div class="score-body">
      <h2>سكور المنتج</h2>
      <ul class="score-factors">${scoreRows}</ul>
      <form class="margin-form" data-slug="${esc(r.slug)}">
        <label>تكلفة القطعة <input type="number" name="cost" min="0" step="1" value="${m?ar(m.cost):''}" placeholder="١٥٠"></label>
        <label>سعر بيعك <input type="number" name="price" min="0" step="1" value="${m?ar(m.price):''}" placeholder="٣٥٠"></label>
        <button type="submit">احسب الهامش</button>
      </form>
      <p class="small">الحساب على تليفونك بس — مفيش حاجة بتتبعت لأي مكان.</p>
    </div>
  </section>`;

  const market = `
  <h2>أرقام السوق</h2>
  <div class="card stats">
    <div><b>${ar(r.advertiser_count||0)}</b><span>معلن مختلف شغال على المنتج</span></div>
    <div><b>${ar(r.ads_read||r.parsed_ads||0)}</b><span>إعلان قريّناه من ${esc(r.total_results||'—')} نتيجة</span></div>
    <div><b>${esc(r.captured_at||'')}</b><span>تاريخ القراءة</span></div>
  </div>`;

  const ps = r.price_stats;
  const bands = (r.price_bands||[]).map(b=>`<span class="band">${esc(b.label)} · <b>${ar((b.advertisers||[]).length)}</b></span>`).join('');
  const dist = (r.price_distribution||[]).map(d=>`<tr><td class="num"><b>${ar(d.price)}</b> جنيه</td><td class="num">${ar(d.count)}</td><td class="small">${esc((d.names||[]).join('، '))}${d.count>(d.names||[]).length?' …':''}</td></tr>`).join('');
  const price = ps ? `
  <h2>صورة السعر</h2>
  <div class="card">
    <div class="stats price-stats">
      <div><b>${ar(ps.avg)}</b><span>متوسط السعر (جنيه)</span></div>
      <div><b>${ar(ps.median)}</b><span>الوسيط</span></div>
      <div><b>${ar(ps.min)}–${ar(ps.max)}</b><span>الأقل والأعلى</span></div>
      <div><b>${ar(ps.count)}</b><span>معلن عليه سعر مقروء</span></div>
    </div>
    <p class="small">${ps.gap_warning ? 'المتوسط والوسيط بعيدين عن بعض — في سعر شاذ بيسحب المتوسط، بص للوسيط.' : 'المتوسط والوسيط قريبين، يعني الأرقام مش مسحوبة بسعر شاذ.'} ${ar(ps.unknown)} معلن من غير سعر مقروء، ومش داخلين في الحساب.</p>
    <div class="bands">${bands}</div>
    <table>
      <thead><tr><th>السعر</th><th>عدد المعلنين</th><th>مين</th></tr></thead>
      <tbody>${dist || '<tr><td colspan="3" class="small">مفيش أسعار مقروءة.</td></tr>'}</tbody>
    </table>
  </div>` : '';

  const segs = (r.segments||[]).map(s=>`<tr>
      <td><b>${esc(s.label)}</b></td>
      <td class="num">${ar(s.advertisers)}</td>
      <td class="small">${(s.top||[]).map(t=>esc(t.name)+' · '+daysLabel(t.days)).join('<br>')}</td>
    </tr>`).join('');
  const segments = segs ? `
  <h2>الأقسام</h2>
  <div class="card" style="padding:6px 10px">
    <table><thead><tr><th>القسم</th><th>معلنين</th><th>أقواهم (الأطول نشاطًا)</th></tr></thead><tbody>${segs}</tbody></table>
  </div>` : '';

  const HOOK_LABEL = {price:'صدمة سعر', question:'سؤال', problem:'مشكلة', compare:'مقارنة', surprise:'مفاجأة', statement:'تصريح مباشر'};
  const hooks = r.hooks || [];
  let hookHtml = '';
  if (hooks.length){
    const groups = {};
    hooks.forEach(h=>{ (groups[h.type] = groups[h.type] || []).push(h); });
    const order = ['question','surprise','problem','compare','price','statement'];
    const blocks = order.filter(t=>groups[t]).map(t=>`
      <div class="hook-group">
        <h3>${esc(HOOK_LABEL[t]||t)} <span class="pill">${ar(groups[t].length)}</span></h3>
        <ul class="hook-list">${groups[t].map(h=>`<li>
          <span class="hook-text">${esc(h.text)}</span>
          <span class="small">${esc(h.advertiser)} · <a href="${esc(h.url)}" target="_blank" rel="noopener">الإعلان</a></span>
        </li>`).join('')}</ul>
      </div>`).join('');
    hookHtml = `<h2>بنك الهوكس (${ar(hooks.length)})</h2><div class="card hooks">${blocks}</div>`;
  }

  const cards = (r.advertisers||[]).map(a=>`
    <section class="card adv">
      <div class="adv-head">
        <span class="adv-name">${esc(a.name)}</span>
        <span class="small">${ar(a.ad_count)} إعلان · أطولهم ${daysLabel(a.longest_days)} · ${esc(a.creative)}</span>
      </div>
      <p class="small" style="margin:6px 0 0">صفحة الهبوط: ${a.landing ? esc(a.landing) : 'مش ظاهرة في الإعلان'}${a.price ? ' · <a href="#price">السعر في صورة السعر</a>' : ''}</p>
      ${a.ads.map(ad=>`<div class="copy">${esc(ad.copy || '(كوبي فاضي)')}
        <div class="small" style="margin-top:6px">بدأ ${esc(ad.started)} · ${daysLabel(ad.days)} · ${ad.video ? 'فيديو' : 'صورة'} · <a href="${esc(ad.url)}" target="_blank" rel="noopener">افتح الإعلان</a></div>
      </div>`).join('')}
    </section>`).join('');

  app.innerHTML = `
    <p><a href="#/" class="small">→ رجوع للمكتبة</a></p>
    <h1>${esc(r.title)}</h1>
    <p class="meta">بحث «${esc(r.query)}» · ${esc(r.market)} · ${ar(r.advertiser_count||0)} معلن · اتجمع ${esc(r.captured_at)}</p>
    ${score}
    ${market}
    <a id="price"></a>
    ${price}
    ${segments}
    ${hookHtml}
    <h2>كروت المعلنين (${ar((r.advertisers||[]).length)})</h2>
    ${cards}
    <h2>حدود التقرير</h2>
    <div class="note">${(r.limits||[]).map(l=>esc(l)).join('<br>')}</div>
    <p class="small" style="margin-top:14px"><a href="${esc(r.source_url)}" target="_blank" rel="noopener">مصدر البحث في مكتبة إعلانات ميتا</a></p>`;

  const form = app.querySelector('.margin-form');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const cost = Number(String(fd.get('cost')||'').replace(/[^\d.]/g,''));
    const price = Number(String(fd.get('price')||'').replace(/[^\d.]/g,''));
    if (!price || price<=0) return;
    localStorage.setItem('margin-' + form.dataset.slug, JSON.stringify({cost, price}));
    route();
  });
}

async function route(){
  const hash = location.hash || '#/';
  try {
    const m = hash.match(/^#\/r\/([\w-]+)$/);
    if (m) await renderReport(m[1]); else await renderLibrary();
    const form = app.querySelector('.margin-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const cost = Number(String(fd.get('cost')||'').replace(/[^\d.]/g,''));
        const price = Number(String(fd.get('price')||'').replace(/[^\d.]/g,''));
        if (!price || price<=0) return;
        localStorage.setItem('margin-' + form.dataset.slug, JSON.stringify({cost, price}));
        route();
      });
    }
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
