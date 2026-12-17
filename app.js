const app = document.getElementById('app');
const ar = (x) => String(x).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function daysLabel(d){
  if (!d) return '—';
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

/* ---------------- score ---------------- */
function scoreParts(inp, margin){
  const parts=[];
  const n = inp.advertisers || 0;
  const comp = n<=5 ? 1.5 : n<=12 ? 3 : n<=25 ? 2 : 1;
  parts.push({label:'المنافسة', pts:comp, max:3,
    text:`${ar(n)} معلن شغالين على نفس المنتج — ${n<=5?'السوق لسه صغير والطلب مش متأكد':n<=12?'سوق صحّي: فيه طلب وفيه منافسة':'سوق مزدحم: الطلب متأكد بس المنافسة عالية'}.`});
  const d = inp.longest_days || 0;
  const lon = d>=120 ? 3 : d>=60 ? 2.5 : d>=30 ? 2 : d>=15 ? 1 : 0.5;
  parts.push({label:'طول النشاط', pts:lon, max:3,
    text:`أطول إعلان شغال ${daysLabel(d)} — ${d>=60?'يعني المنتج بيبيع فعلًا مش تجربة':'لسه جديد، محتاج تشوفه كمان شوية'}.`});
  const pmin=inp.price_min, pmax=inp.price_max;
  let spr=0.5, sprText='مفيش أسعار كفاية نقارن بيها.';
  if (pmin && pmax && pmax>0){
    const ratio = pmax/pmin;
    spr = ratio>=2 ? 2 : ratio>=1.4 ? 1.5 : ratio>=1.2 ? 1 : 0.5;
    sprText = `السعر في السوق من ${ar(pmin)} لـ${ar(pmax)} جنيه (فرق ${ar(pmax-pmin)}) — ${ratio>=1.4?'فيه مساحة تفرق بالسعر أو بالعرض':'الأسعار قريبة، فالتميز لازم يبقى بالخامة أو العرض'}.`;
  }
  parts.push({label:'فرق الأسعار', pts:spr, max:2, text:sprText});
  let mar=null, marText='دخّل التكلفة وسعر البيع تحت، والسكور هيتحسب على تليفونك.';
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
    if(!price || price<=0 || cost<0) return null;
    return {cost, price, margin:(price-cost)/price};
  }catch(e){ return null; }
}

/* ---------------- home ---------------- */
async function renderLibrary(){
  const idx = await getJSON('index.json');
  const items = idx.reports || [];
  const cards = items.map((r) => {
    const inp = r.score_inputs || {};
    const sc = scoreParts(inp, null);
    const score = r.score_inputs ? sc.got.toFixed(1) : '-'
    return `
    <a class="pcard" href="#/r/${esc(r.slug)}">
      <h3>${esc(r.title)}</h3>
      <div class="row">
        <div class="cell"><b>${ar(r.advertiser_count || 0)}</b><span>معلن شغالين</span></div>
        <div class="cell acc"><b>${ar(score)}</b><span>السكور من ${ar(10)}</span></div>
        <div class="cell date"><b>${esc(r.captured_at || '')}</b><span>تاريخ القراءة</span></div>
      </div>
    </a>`;
  }).join('');

  app.innerHTML = `
    <div class="search">
      <input id="q" type="search" inputmode="search" placeholder="دوّر على منتج…" autocomplete="off">
    </div>
    <div class="plist" id="plist">${cards || '<p class="empty">مفيش تقارير لسه.</p>'}</div>`;

  const q = document.getElementById('q');
  const list = document.getElementById('plist');
  q.addEventListener('input', () => {
    const v = q.value.trim();
    [...list.querySelectorAll('.pcard')].forEach((c, i) => {
      const r = items[i];
      const hay = (r.title || '') + ' ' + (r.query || '');
      c.style.display = (!v || hay.includes(v)) ? '' : 'none';
    });
  });
}

/* ---------------- report ---------------- */
async function renderReport(slug){
  const r = await getJSON(slug + '.json');
  const inp = r.score_inputs || {};
  const m = marginFromStore(r.slug);
  const {parts, got, max} = scoreParts(inp, m ? m.margin : null);
  const pct = got/max;
  const tone = pct >= 0.7 ? 'منتج قوي على الورق — الطلب متأكد والمنافسة محتملة.' : pct >= 0.5 ? 'منتج متوسط — فيه فرصة بس محتاج عرض يميزك.' : 'منتج صعب — المنافسة أو السعر مش في صالحك دلوقتي.';

  const scoreSec = `
  <section class="sec">
    <h2>سكور المنتج</h2>
    <div class="score-card">
      <div class="score-top"><b>${ar(got.toFixed(1))}</b><span>من ${ar(max)}</span></div>
      <p class="score-tone">${tone}</p>
      <ul class="factors">
        ${parts.map(p=>`<li>
          <span class="pts ${p.pending?'pend':''}">${p.pts==null?'—':ar(p.pts)}</span>
          <span class="fbody"><b>${esc(p.label)}</b><span>${esc(p.text)}</span></span>
        </li>`).join('')}
      </ul>
      <form class="margin-form" data-slug="${esc(r.slug)}">
        <label>تكلفة القطعة <input type="number" name="cost" min="0" step="1" inputmode="numeric" value="${m?m.cost:''}" placeholder="١٥٠"></label>
        <label>سعر بيعك <input type="number" name="price" min="0" step="1" inputmode="numeric" value="${m?m.price:''}" placeholder="٣٥٠"></label>
        <button type="submit">احسب الهامش</button>
        <p class="hint">الحساب على تليفونك بس — مفيش حاجة بتتبعت لأي مكان.</p>
      </form>
    </div>
  </section>`;

  const marketSec = `
  <section class="sec">
    <h2>أرقام السوق</h2>
    <div class="stats">
      <div class="stat"><b>${ar(r.advertiser_count||0)}</b><span>معلن مختلف على المنتج</span></div>
      <div class="stat"><b>${ar(r.ads_read||r.parsed_ads||0)}</b><span>إعلان قريّناه من ${esc(r.total_results||'—')}</span></div>
      <div class="stat"><b>${ar(inp.longest_days||0)}</b><span>يوم أطول إعلان شغال</span></div>
      <div class="stat"><b>${esc(r.captured_at||'')}</b><span>تاريخ القراءة</span></div>
    </div>
  </section>`;

  const ps = r.price_stats;
  const maxCount = Math.max(1, ...((r.price_distribution||[]).map(d=>d.count||0)));
  const dist = (r.price_distribution||[]).map(d=>`<tr>
      <td class="num">${ar(d.price)} جنيه</td>
      <td class="num">${ar(d.count)}</td>
      <td class="names">${esc((d.names||[]).join('، '))}${d.count>(d.names||[]).length?' …':''}
        <span class="bar"><i style="width:${Math.round(((d.count||0)/maxCount)*100)}%"></i></span></td>
    </tr>`).join('');
  const priceSec = ps ? `
  <section class="sec">
    <h2>صورة السعر</h2>
    <div class="stats">
      <div class="stat"><b>${ar(ps.avg)}</b><span>متوسط السعر (جنيه)</span></div>
      <div class="stat"><b>${ar(ps.median)}</b><span>الوسيط</span></div>
      <div class="stat"><b>${ar(ps.min)}–${ar(ps.max)}</b><span>الأقل والأعلى</span></div>
      <div class="stat"><b>${ar(ps.count)}</b><span>معلن عليه سعر مقروء</span></div>
    </div>
    <p class="small" style="margin:14px 2px 14px">
      ${ps.gap_warning ? 'المتوسط والوسيط بعيدين عن بعض — في سعر شاذ بيسحب المتوسط، بص للوسيط.' : 'المتوسط والوسيط قريبين، يعني الأرقام مش مسحوبة بسعر شاذ.'}
      ${ar(ps.unknown)} معلن من غير سعر مقروء، ومش داخلين في الحساب.</p>
    <div class="tablewrap">
      <table>
        <thead><tr><th>السعر</th><th>معلنين</th><th>مين</th></tr></thead>
        <tbody>${dist || '<tr><td colspan="3" class="small">مفيش أسعار مقروءة.</td></tr>'}</tbody>
      </table>
    </div>
  </section>` : '';

  const segs = (r.segments||[]);
  const segSec = segs.length ? `
  <section class="sec">
    <h2>الأقسام</h2>
    <div class="tablewrap">
      <table>
        <thead><tr><th>القسم</th><th>معلنين</th><th>أقواهم (الأطول نشاطًا)</th></tr></thead>
        <tbody>${segs.map(s=>`<tr>
          <td><b>${esc(s.label)}</b></td>
          <td class="num">${ar(s.advertisers)}</td>
          <td class="names">${(s.top||[]).map(t=>esc(t.name)+' · '+daysLabel(t.days)).join('<br>')}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>
  </section>` : '';

  const HOOK_LABEL = {price:'صدمة سعر', question:'سؤال', problem:'مشكلة', compare:'مقارنة', surprise:'مفاجأة', statement:'تصريح مباشر'};
  const hooks = r.hooks || [];
  const groups = {};
  hooks.forEach(h=>{ (groups[h.type] = groups[h.type] || []).push(h); });
  const order = ['question','surprise','problem','compare','price','statement'];
  const hookSec = hooks.length ? `
  <section class="sec">
    <h2>بنك الهوكس <span class="count">${ar(hooks.length)} هوك</span></h2>
    <div class="card">
      ${order.filter(t=>groups[t]).map(t=>`
        <div class="hookgroup">
          <h3>${esc(HOOK_LABEL[t]||t)} <span class="pill">${ar(groups[t].length)}</span></h3>
          <ul class="hooks">${groups[t].map(h=>`<li>
            <span>${esc(h.text)}</span>
            <span class="src">${esc(h.advertiser)} · ${daysLabel(h.days)} · <a href="${esc(h.url)}" target="_blank" rel="noopener">الإعلان</a></span>
          </li>`).join('')}</ul>
        </div>`).join('')}
    </div>
  </section>` : '';

  const advs = r.advertisers || [];
  const advSec = `
  <section class="sec">
    <h2>كروت المعلنين <span class="count">${ar(advs.length)}</span></h2>
    <div class="advs">
      ${advs.map(a=>`<article class="adv">
        <div class="adv-head">
          <span class="adv-name">${esc(a.name)}</span>
          <span class="adv-meta">${ar(a.ad_count)} إعلان · أطولهم ${daysLabel(a.longest_days)}${a.creative?' · '+esc(a.creative):''}</span>
        </div>
        <p class="adv-meta" style="margin:6px 0 0">صفحة الهبوط: ${a.landing ? esc(a.landing) : 'مش ظاهرة في الإعلان'}${a.price ? ' · سعره في صورة السعر فوق' : ''}</p>
        ${(a.ads||[]).map(ad=>`<div class="copy">${esc(ad.copy || '(كوبي فاضي)')}
          <div class="admeta">بدأ ${esc(ad.started)} · ${daysLabel(ad.days)} · ${ad.video ? 'فيديو' : 'صورة'} · <a href="${esc(ad.url)}" target="_blank" rel="noopener">افتح الإعلان</a></div>
        </div>`).join('')}
      </article>`).join('')}
    </div>
  </section>`;

  const limitsSec = (r.limits||[]).length ? `
  <section class="sec">
    <h2>حدود التقرير</h2>
    <div class="note">${r.limits.map(l=>esc(l)).join('<br>')}</div>
  </section>` : '';

  app.innerHTML = `
    <a class="back" href="#/">← كل التقارير</a>
    <div class="ptitle">
      <h1>${esc(r.title)}</h1>
      <p>بحث «${esc(r.query)}» · ${esc(r.market)} · ${ar(r.advertiser_count||0)} معلن · اتجمع ${esc(r.captured_at)}</p>
    </div>
    ${scoreSec}
    ${marketSec}
    ${priceSec}
    ${segSec}
    ${hookSec}
    ${advSec}
    ${limitsSec}
    <p class="small" style="margin-top:26px"><a class="acc" href="${esc(r.source_url)}" target="_blank" rel="noopener">مصدر البحث في مكتبة إعلانات ميتا</a></p>`;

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
