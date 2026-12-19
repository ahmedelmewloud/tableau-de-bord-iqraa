/* Tableau de bord de la bibliothèque Iqraa Ma3i — TP 6, chemin B (D3, site statique, tout en local).
   Une seule source d'état (S) ; chaque vue lit S et ne parle jamais aux autres vues.
   Aucun chiffre n'est écrit en dur : tout est relu dans data/*.csv (produits par prep.py). */
'use strict';

// ------------------------------------------------------------------ réglages (à modifier si besoin)
const CONFIG = {
  auteurs: ['Ahmed Elmaouloud', 'Bechir Mady'],   // ← noms du binôme, crédités en pied de page
  source: 'مكتبة اقرأ معي، نواكشوط',
  licence: 'CC BY 4.0',
  site: 'https://iqraama3i.org',
  seuilLivres: 100                                   // la ligne verticale de la matrice (règle de prep.py)
};

const PAGES = [
  { id: 'synthese', ar: 'الملخص', q: 'ماذا تضم المكتبة، وكيف تُستعمل؟' },
  { id: 'fonds', ar: 'الرصيد', q: 'ممّ يتكون رصيد المكتبة؟' },
  { id: 'usage', ar: 'الاستخدام', q: 'ماذا نشتري، وأيّ الكتب نطلبها هبةً؟' },
  { id: 'temps', ar: 'الإعارات عبر الزمن', q: 'هل ترتفع الإعارات؟ متى نُعير، وكم تبقى الكتب خارج المكتبة؟' },
  { id: 'rayons', ar: 'الرفوف', q: 'ماذا نُخفّف من الرفوف، وماذا نُكمل؟' },
  { id: 'catalogue', ar: 'الفهرس', q: 'أين هذا الكتاب؟' },
  { id: 'qualite', ar: 'الجودة', q: 'ما البطاقات التي يجب على المتطوعين تصحيحها؟' }
];

const C = { petrole: '#284a5d', clair: '#bfd7e3', alerte: '#b91c1c', second: '#64748b', bord: '#e2e8f0', texte: '#020817', moyen: '#6f9bb3' };
const FAM_COUL = { 'أدب': '#285e8c', 'علوم شرعية': '#3a9a7e', 'علوم إنسانية واجتماعية': '#c27c2c', 'تنمية بشرية': '#a63d50', 'كتب بلغات أجنبية': '#8e78bf', 'مراجع ومتنوعات': '#8a96a3' };
const SEQ = ['#eef4f7', '#bfd7e3', '#6f9bb3', '#284a5d', '#0f2a38'];
const MOIS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const JOURS_SAMEDI = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
const REGLES_AR = { R1: 'حذف عبارة «ضمان» الدخيلة التي أُدرجت خطأً', R2: 'حذف المسافات الزائدة', R3: 'حذف مؤلف وهمي (نقاط أو شرطات فقط)' };
const CHAMP_AR = { title: 'العنوان', author: 'المؤلف' };

// colonnes numériques et booléennes de chaque table : les autres restent du TEXTE (une cote n'est pas un nombre)
const NUM = {
  categories_usage: 'livres prets prets_2024 prets_2025 prets_2026 titres auteurs a_verifier part_arabe prets_par_livre part_fonds part_prets ecart_points prets_mois_2024 prets_mois_2025 prets_mois_2026 pct_a_verifier',
  familles: 'livres prets part_fonds part_prets prets_par_livre',
  langues: 'livres part',
  auteurs_top: 'exemplaires titres',
  prets_mois: 'prets annee mois_num moyenne_3_mois',
  prets_jour: 'prets annee',
  prets_jour_semaine: 'prets jours jours_avec_pret moyenne_par_jour_avec_pret ordre',
  durees: 'jours prets',
  durees_tranches: 'prets part',
  exemplaires: 'exemplaires',
  exemplaires_distribution: 'titres',
  series: 'nb_presents dernier nb_manquants',
  catalogue: 'exemplaires_du_titre',
  anomalies_par_categorie: '*',
  chiffres_cles: '', anomalies: '', journal_nettoyage: ''
};
const BOOL = { prets_mois: 'mois_incomplet', prets_jour: 'jour_sans_pret', series: 'complete', catalogue: 'a_verifier' };
const TABLES = Object.keys(NUM);

// ------------------------------------------------------------------ état unique
const S = { page: 'synthese', famille: null, categorie: null, langue: null, titre: '', auteur: '', motif: null, survol: null, limite: 50 };
let D = null, X = null;           // tables, valeurs dérivées
let DESSINS = [];                 // fonctions de dessin SVG de la page courante (relancées au redimensionnement)

function maj(patch) { Object.assign(S, patch); rendre(); }
function basculer(cle, valeur) { maj({ [cle]: S[cle] === valeur ? null : valeur, limite: 50 }); }

// ------------------------------------------------------------------ formats : chiffres 0-9, milliers séparés par une espace, virgule décimale
const ESP = '\u00A0';
const fN = n => (n == null || isNaN(n)) ? '–' : d3.format(',')(Math.round(n)).replace(/,/g, ESP);
const fD = (n, d = 1) => (n == null || isNaN(n)) ? '–' : d3.format(',.' + d + 'f')(n).replace(/,/g, '§').replace('.', ',').replace(/§/g, ESP);
const fP = (p, d = 1) => fD(p * 100, d).replace(/,0+$/, '') + '%';
const sgn = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v));
const num = s => `<span class="num">${s}</span>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fDate = iso => { const [a, m, j] = String(iso).split('-').map(Number); return `${j} ${MOIS_AR[m - 1]} ${a}`; };
const fMois = ym => { const [a, m] = ym.split('-').map(Number); return `${MOIS_AR[m - 1]} ${a}`; };
function fraction(p) {
  const F = [[1 / 2, 'نصف'], [1 / 3, 'ثلث'], [1 / 4, 'ربع'], [1 / 5, 'خمس'], [2 / 3, 'ثلثا'], [3 / 4, 'ثلاثة أرباع']];
  for (const [v, mot] of F) if (Math.abs(p - v) < 0.012) return mot;
  return null;
}
const couleurFam = f => FAM_COUL[f] || '#8a96a3';
const A = { droite: 'start', gauche: 'end', milieu: 'middle' };   // svg en direction rtl : « start » = bord droit

// ------------------------------------------------------------------ chargement
function chargerScript(src) {
  return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
}
async function charger() {
  let textes = null;
  if (location.protocol !== 'file:') {
    try {
      textes = await Promise.all(TABLES.map(n => fetch(`data/${n}.csv`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(n); return r.text(); })));
    } catch (e) { textes = null; }
  }
  if (!textes) {      // ouverture directe du fichier (double-clic) : on lit la copie data/donnees.js
    try { await chargerScript('data/donnees.js'); } catch (e) { /* rien */ }
    if (!window.DONNEES) throw new Error('data');
    textes = TABLES.map(n => window.DONNEES[n]);
  }
  const T = {};
  TABLES.forEach((nom, i) => {
    if (textes[i] == null) throw new Error(nom);
    const nums = NUM[nom] === '*' ? null : (NUM[nom] || '').split(' ').filter(Boolean);
    const bools = (BOOL[nom] || '').split(' ').filter(Boolean);
    T[nom] = d3.csvParse(textes[i].replace(/^\uFEFF/, ''), (row) => {
      for (const c of Object.keys(row)) {
        if (nums ? nums.includes(c) : c !== 'categorie_ar') row[c] = row[c] === '' ? null : +row[c];
      }
      for (const c of bools) row[c] = row[c] === 'True' || row[c] === 'true' || row[c] === '1';
      return row;
    });
  });
  return T;
}

// ------------------------------------------------------------------ valeurs dérivées (recalculées à chaque mise à jour des données)
function deriver(T) {
  const K = {};
  for (const r of T.chiffres_cles) K[r.indicateur] = /^-?\d+(\.\d+)?$/.test(r.valeur) ? +r.valeur : r.valeur;
  const cu = T.categories_usage.slice().sort((a, b) => b.livres - a.livres);
  const famDeCat = new Map(cu.map(r => [r.categorie_ar, r.famille_ar]));
  const totLivres = d3.sum(cu, d => d.livres), totPrets = d3.sum(cu, d => d.prets);
  const moy = totLivres ? totPrets / totLivres : 0;
  const familles = T.familles.slice().sort((a, b) => b.livres - a.livres);
  const ordreFam = familles.map(f => f.famille_ar);
  const mois = T.prets_mois.slice().sort((a, b) => d3.ascending(a.mois, b.mois));
  const annees = Array.from(new Set(mois.map(m => m.annee))).sort();
  const dateFin = String(K.date_donnees || mois[mois.length - 1].mois + '-01');
  const anFin = +dateFin.slice(0, 4);
  const moisAn = a => K['prets_mois_' + a];
  const quadAr = {}; cu.forEach(r => { quadAr[r.quadrant] = r.quadrant_ar; });
  const motifAr = {}; T.anomalies.forEach(r => { motifAr[r.motif_verification] = r.motif_ar; });
  const titreMot = new Map(T.catalogue.map(r => [r.id_unique, r]));
  // index de recherche : titre et auteur normalisés, une seule fois
  T.catalogue.forEach(r => {
    r._t = normaliser(r.title + ' ' + r.titre_oeuvre);
    r._a = normaliser(r.author + ' ' + r.auteur_reference);
    r._c = Number(r.classe) * 1e5 + Number(r.numero || 0);
  });
  return { K, cu, famDeCat, totLivres, totPrets, moy, familles, ordreFam, mois, annees, dateFin, anFin, moisAn, quadAr, motifAr, titreMot };
}
const attenue = r => (S.categorie && r.categorie_ar !== S.categorie) || (S.famille && (r.famille_ar || X.famDeCat.get(r.categorie_ar)) !== S.famille);

// ------------------------------------------------------------------ infobulle (délégation : tout élément avec data-tip)
const bulle = () => document.getElementById('bulle');
document.addEventListener('mousemove', (ev) => {
  const cible = ev.target.closest && ev.target.closest('[data-tip]');
  const b = bulle();
  if (!cible) { b.style.opacity = 0; return; }
  b.innerHTML = cible.getAttribute('data-tip');
  b.style.opacity = 1;
  const w = b.offsetWidth, h = b.offsetHeight;
  let x = ev.clientX - w - 14; if (x < 4) x = ev.clientX + 14;
  let y = ev.clientY + 16; if (y + h > innerHeight - 4) y = ev.clientY - h - 10;
  b.style.left = x + 'px'; b.style.top = y + 'px';
});
const tip = html => `data-tip="${esc(html)}"`;

// ------------------------------------------------------------------ composants
function carte(id, titre, sous, classe = 'c6', extra = '') {
  return `<section class="carte ${classe}" aria-labelledby="t-${id}"><h3 id="t-${id}">${titre}</h3>${sous ? `<p class="sous">${sous}</p>` : ''}<div id="${id}"></div>${extra}</section>`;
}
function note(html) { return `<p class="note">${html}</p>`; }

/* Barres horizontales en HTML : la barre part de la droite, la valeur suit son extrémité. */
function barres(el, items, o = {}) {
  const max = o.max != null ? o.max : d3.max(items, d => d.v) || 1;
  const L = o.part || 72;
  const ech = v => Math.max(0, v) / max * L;
  let h = `<div class="hbars" role="list" style="--lab:${o.lab || 150}px">`;
  if (o.ref != null) h += `<div class="hbar" aria-hidden="true"><div></div><div class="piste" style="height:16px"><span class="ref-lab" style="position:absolute;right:${ech(o.ref)}%;transform:translateX(50%);white-space:nowrap">${o.refLab}</span></div></div>`;
  items.forEach((d, i) => {
    const cls = ['hbar']; if (o.onClick) cls.push('cliquable'); if (d.attenue) cls.push('attenue'); if (d.choisi) cls.push('choisi');
    h += `<div class="${cls.join(' ')}" data-i="${i}" role="listitem" ${o.onClick ? 'tabindex="0"' : ''} ${d.tip ? tip(d.tip) : ''}>
      <div class="lab" title="${esc(d.lab)}">${d.labHtml || esc(d.lab)}</div>
      <div class="piste"><div class="barre" style="width:${ech(d.v)}%;background:${d.couleur || C.clair}"></div><span class="val">${d.valHtml != null ? d.valHtml : num(fN(d.v))}</span>${o.ref != null ? `<div class="ref" style="right:${ech(o.ref)}%"></div>` : ''}</div>
    </div>`;
  });
  el.innerHTML = h + '</div>';
  if (o.onClick) el.querySelectorAll('.hbar[data-i]').forEach(n => {
    const f = () => o.onClick(items[+n.dataset.i]);
    n.addEventListener('click', f); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } });
  });
}
function legendeFamilles(el, actives) {
  el.innerHTML = X.ordreFam.filter(f => !actives || actives.includes(f)).map(f =>
    `<button type="button" aria-pressed="${S.famille === f}" data-f="${esc(f)}"><i style="background:${couleurFam(f)}"></i>${esc(f)}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => basculer('famille', b.dataset.f)));
}
function svgDans(id, hauteur) {
  const el = document.getElementById(id); if (!el) return null;
  el.innerHTML = '';
  const W = Math.max(280, el.clientWidth);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', hauteur).attr('viewBox', `0 0 ${W} ${hauteur}`).attr('role', 'img');
  return { svg, W, H: hauteur, el };
}
function telecharger(nom, lignes, colonnes) {
  const csv = '\uFEFF' + d3.csvFormat(lignes, colonnes);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nom; document.body.appendChild(a); a.click(); a.remove();
}

// ------------------------------------------------------------------ menu, sélection, pied
function rendreMenu() {
  document.getElementById('menu').innerHTML = PAGES.map(p => `<a href="#${p.id}" ${S.page === p.id ? 'aria-current="page"' : ''}>${p.ar}</a>`).join('');
  const act = document.querySelector('#menu a[aria-current]'); if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function rendreSelection() {
  const el = document.getElementById('selection');
  const p = [];
  if (S.famille) p.push(['famille', 'العائلة', S.famille]);
  if (S.categorie) p.push(['categorie', 'القسم', S.categorie]);
  if (S.langue) { const l = D.langues.find(x => x.langue === S.langue); p.push(['langue', 'اللغة', l ? l.langue_ar : S.langue]); }
  el.classList.toggle('visible', p.length > 0);
  el.innerHTML = p.length ? 'التحديد في كل الصفحات: ' + p.map(([k, l, v]) => `<button class="pastille" data-k="${k}" title="إلغاء">${l}: <b>${esc(v)}</b> ✕</button>`).join('') +
    (S.page !== 'catalogue' ? ` <a href="#catalogue">عرض الكتب في الفهرس ←</a>` : '') : '';
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => maj({ [b.dataset.k]: null })));
}
function rendrePied() {
  document.getElementById('pied').innerHTML = `المصدر: ${CONFIG.source} · تاريخ البيانات: ${fDate(X.dateFin)} · الرخصة: <span class="num">${CONFIG.licence}</span> · <a href="${CONFIG.site}">iqraama3i.org</a><br>إعداد: ${CONFIG.auteurs.map(n => `<bdi>${esc(n)}</bdi>`).join(' و')} · مقرر «سرد البيانات» <span class="num">2026–2027</span>`;
}

// ================================================================== PAGE 1 · الملخص
function pageSynthese() {
  const { K, cu, moy, mois, anFin } = X;
  const m1 = X.moisAn(anFin), m0 = X.moisAn(anFin - 1), mAvant = X.moisAn(anFin - 2);
  const evo = m1 / m0 - 1;
  const debut = mois[0].mois;
  const nbCat = cu.length, nbFam = X.familles.length;
  const fiches = D.anomalies.length;
  const tuiles = [
    { v: fD(m1), l: `إعارة شهريا في ${anFin}`, c: `<span class="fleche">${evo >= 0 ? '▲' : '▼'}</span> ${num(sgn(evo, x => fP(x, 0)))} مقابل ${num(fD(m0))} شهريا في ${anFin - 1}`, cls: 'principale' },
    { v: fN(K.prets_total_mois), l: 'إعارة', c: `منذ ${fMois(debut)}، أي ${num(fD(moy, 2))} إعارة لكل كتاب` },
    { v: fN(K.exemplaires), l: 'نسخة على الرفوف', c: `في ${num(nbCat)} قسما و${num(nbFam)} عائلات` },
    { v: fN(K.titres), l: 'عنوانا مختلفا', c: `منها ${num(fN(K.titres_3_exemplaires_plus))} عنوانا بثلاث نسخ أو أكثر` },
    { v: fN(K.auteurs), l: 'مؤلفا', c: `بعد توحيد الطرق المختلفة لكتابة الاسم نفسه` },
    { v: fN(fiches), l: 'بطاقة تحتاج مراجعة', c: `أي ${num(fP(fiches / K.exemplaires))} من الفهرس، تفاصيلها في صفحة الجودة`, cls: 'alerte', lien: '#qualite' }
  ];
  const monte = m1 > m0;
  const message = monte ? `الإعارات ترتفع من جديد في ${anFin}${m0 < mAvant ? ` بعد سنة ${anFin - 1} أهدأ` : ''}` : `الإعارات أقل في ${anFin} منها في ${anFin - 1}`;

  const top = cu.slice().sort((a, b) => b.ecart_points - a.ecart_points)[0];
  const rot = cu.slice().sort((a, b) => b.prets / b.livres - a.prets / a.livres)[0];
  const dorm = cu.filter(r => r.prets / r.livres < 0.1);
  const fr = fraction(top.part_fonds), frp = fraction(top.part_prets);
  const conclusions = [
    `<b>${esc(top.categorie_ar)}</b> ${fr || num(fP(top.part_fonds))} الرصيد لكن ${frp || num(fP(top.part_prets))} الإعارات (${num(fP(top.part_fonds))} مقابل ${num(fP(top.part_prets))}): أول قسم يجب تغذيته.`,
    `<b>${esc(rot.categorie_ar)}</b>: ${num(fD(rot.prets / rot.livres, 2))} إعارة لكل كتاب، أي ${num(fD(rot.prets / rot.livres / moy, 1))} مرة متوسط المكتبة (${num(fD(moy, 2))})، بـ${num(fN(rot.livres))} كتابا فقط: القسم الذي ينقص أكثر في الرفوف.`,
    dorm.length ? `${num(dorm.length)} أقسام أقل من ${num('0,1')} إعارة لكل كتاب (${dorm.map(d => esc(d.categorie_ar)).join('، ')}): ${num(fN(d3.sum(dorm, d => d.livres)))} كتابا شبه نائمة، يجب إبرازها أو التوقف عن اقتنائها.` :
      `كل الأقسام تُعير أكثر من ${num('0,1')} إعارة لكل كتاب.`
  ];
  const ecCat = K.prets_total_mois - K.prets_total_categories, ecDur = K.prets_total_mois - d3.sum(D.durees, d => d.prets);
  document.getElementById('contenu').innerHTML = `
    <h1 class="page-titre">${message}</h1>
    <p class="page-question">${PAGES[0].q}</p>
    <div class="tuiles">${tuiles.map(t => `<${t.lien ? `a href="${t.lien}"` : 'div'} class="tuile ${t.cls || ''}"><div class="valeur">${num(t.v)}</div><div class="libelle">${t.l}</div><div class="contexte">${t.c}</div></${t.lien ? 'a' : 'div'}>`).join('')}</div>
    <div class="grille" style="margin-top:16px">
      <section class="carte c7"><h3>ثلاث خلاصات</h3><ol class="conclusions">${conclusions.map(c => `<li>${c}</li>`).join('')}</ol></section>
      <section class="carte c5"><h3>الإعارات الشهرية منذ ${fMois(debut)}</h3><p class="sous">آخر شهر ناقص: البيانات تتوقف في ${fDate(X.dateFin)}</p><div id="v-spark"></div></section>
      <section class="carte c12"><h3>عن هذه البيانات</h3>
        <dl class="meta">
          <div><dt>المصدر: </dt><dd>${CONFIG.source}، فهرس الكتب وسجل الإعارات.</dd></div>
          <div><dt>تاريخ البيانات: </dt><dd>${fDate(X.dateFin)} (الإعارات منذ ${fMois(debut)}).</dd></div>
          <div><dt>الرخصة: </dt><dd>${num(CONFIG.licence)}: يمكن إعادة الاستعمال مع ذكر المصدر.</dd></div>
          <div><dt>حدود البيانات: </dt><dd>لا توجد أي معلومة عن المستعيرين؛ الإعارات معروفة <b>حسب القسم</b> لا حسب العنوان؛ سنة ${anFin} ناقصة (حتى ${fDate(X.dateFin)}) فنقارن السنوات بمتوسط الإعارات <b>الشهري</b> لا بالمجموع.</dd></div>
          <div><dt>المجاميع: </dt><dd>${num(fN(K.prets_total_mois))} إعارة مسجلة حسب الأشهر والأيام؛ ${num(fN(K.prets_total_categories))} فقط منسوبة إلى قسم (${num(fN(ecCat))} إعارة بلا قسم معروف)، و${num(fN(K.prets_total_mois - ecDur))} لها مدة معروفة (${num(fN(ecDur))} إعارة لم تُسجَّل عودتها بعد على الأرجح).</dd></div>
        </dl>
      </section>
    </div>`;
  DESSINS.push(() => sparkline('v-spark'));
}
function sparkline(id) {
  const z = svgDans(id, 90); if (!z) return;
  const { svg, W } = z, m = X.mois;
  const x = d3.scalePoint().domain(m.map(d => d.mois)).range([W - 6, 6]);
  const y = d3.scaleLinear().domain([0, d3.max(m, d => d.prets)]).range([62, 8]);
  const complets = m.filter(d => !d.mois_incomplet);
  svg.append('path').datum(complets).attr('fill', 'none').attr('stroke', C.petrole).attr('stroke-width', 2).attr('d', d3.line().x(d => x(d.mois)).y(d => y(d.prets)));
  const inc = m.filter(d => d.mois_incomplet);
  if (inc.length) {
    const av = complets[complets.length - 1];
    svg.append('path').attr('fill', 'none').attr('stroke', C.alerte).attr('stroke-dasharray', '3 3').attr('stroke-width', 2).attr('d', d3.line()([[x(av.mois), y(av.prets)], [x(inc[0].mois), y(inc[0].prets)]]));
    svg.append('circle').attr('cx', x(inc[0].mois)).attr('cy', y(inc[0].prets)).attr('r', 4).attr('fill', '#fff').attr('stroke', C.alerte).attr('stroke-width', 2);
  }
  const rec = m.reduce((a, b) => b.prets > a.prets ? b : a);
  svg.append('circle').attr('cx', x(rec.mois)).attr('cy', y(rec.prets)).attr('r', 3.5).attr('fill', C.petrole);
  svg.append('text').attr('x', x(rec.mois) - 6).attr('y', y(rec.prets) + 4).attr('text-anchor', A.droite).attr('class', 'annot').attr('fill', C.petrole).text(`${fN(rec.prets)} (${fMois(rec.mois)})`);
  svg.append('text').attr('x', W - 4).attr('y', 84).attr('text-anchor', A.droite).attr('fill', C.second).text(fMois(m[0].mois));
  const der = m[m.length - 1];
  svg.append('text').attr('x', 4).attr('y', 84).attr('text-anchor', A.gauche).attr('fill', der.mois_incomplet ? C.alerte : C.second).text(fMois(der.mois) + (der.mois_incomplet ? ' (ناقص)' : ''));
  svg.selectAll('rect.z').data(m).join('rect').attr('x', d => x(d.mois) - 5).attr('width', 10).attr('y', 0).attr('height', 66).attr('fill', 'transparent')
    .attr('data-tip', d => `${fMois(d.mois)}: <b>${fN(d.prets)}</b> إعارة${d.mois_incomplet ? ' (شهر ناقص)' : ''}`);
}

// ================================================================== PAGE 2 · الرصيد
function pageFonds() {
  const { cu, familles, totLivres } = X;
  const top = cu[0], frt = fraction(top.livres / totLivres);
  const lgs = D.langues.slice().sort((a, b) => b.livres - a.livres);
  const ar = lgs[0];
  const fam0 = familles[0];
  const aut = D.auteurs_top.slice().sort((a, b) => b.titres - a.titres || b.exemplaires - a.exemplaires).slice(0, 15);
  const variantes = D.auteurs_top.map(a => ({ a, n: a.ecritures ? a.ecritures.split(' | ').length : 1 })).sort((p, q) => q.n - p.n)[0];
  document.getElementById('contenu').innerHTML = `
    <h1 class="page-titre">${esc(top.categorie_ar)} وحدها ${frt ? frt : num(fP(top.livres / totLivres))} الرصيد، والعربية ${num(fP(ar.part, 0))} من الكتب</h1>
    <p class="page-question">${PAGES[1].q} · اضغطوا على قسم أو عائلة لتحديدها في كل الصفحات.</p>
    <div class="grille">
      ${carte('v-cats', `${esc(top.categorie_ar)} ${num(fN(top.livres))} نسخة من ${num(fN(totLivres))}: أكبر أقسام الرصيد بفارق كبير`, `عدد النسخ في كل قسم من الأقسام الـ${num(cu.length)}، ملوّنة حسب العائلة`, 'c7', X.K.exemplaires !== totLivres ? note(`مجموع الأقسام (${num(fN(totLivres))}) يأتي من جدول الأقسام، والفهرس يضم ${num(fN(X.K.exemplaires))} نسخة: الفارق (${num(fN(X.K.exemplaires - totLivres))}) يوافق على الأرجح النسخ ذات أرقام التصنيف المكررة.`) : '')}
      <div class="c5" style="display:flex;flex-direction:column;gap:16px;min-width:0">
        ${carte('v-fams', `${esc(fam0.famille_ar)} أكبر العائلات: ${num(fP(fam0.part_fonds))} من الرصيد`, 'عدد النسخ وحصة كل عائلة من الرصيد', '')}
        ${carte('v-langues', `${num(Math.round(ar.part * 10))} كتب من كل 10 ب${esc(ar.langue_ar)}`, 'لغة الكتب (حسب حروف العنوان ورقم التصنيف)', '')}
      </div>
      ${carte('v-auteurs', `${esc(aut[0].auteur_reference)} أكثر المؤلفين حضورا: ${num(fN(aut[0].titres))} عنوانا و${num(fN(aut[0].exemplaires))} نسخة`, 'المؤلفون الـ15 الأكثر حضورا، حسب عدد العناوين المختلفة', 'c12',
        note(`جُمعت الطرق المختلفة لكتابة اسم المؤلف الواحد: مثلا «${esc(variantes.a.auteur_reference)}» مكتوب بـ${num(variantes.n)} طرق في الفهرس (${esc(variantes.a.ecritures.split(' | ').join('، '))}). مرّروا الفأرة على اسم لرؤية كتاباته. البطاقات التي تحتاج مراجعة غير محسوبة هنا.`))}
    </div>`;
  const cont = document.getElementById('v-cats');
  cont.insertAdjacentHTML('beforebegin', '<div class="legende" id="leg-cats"></div>');
  legendeFamilles(document.getElementById('leg-cats'));
  barres(cont, cu.map(r => ({
    lab: r.categorie_ar, v: r.livres, couleur: couleurFam(r.famille_ar), attenue: attenue(r), choisi: S.categorie === r.categorie_ar,
    valHtml: `${num(fN(r.livres))} <small>· ${esc(r.famille_ar)}</small>`,
    tip: `<b>${esc(r.categorie_ar)}</b> (${esc(r.categorie_fr)})<br>${fN(r.livres)} نسخة · ${fN(r.titres)} عنوان · ${fP(r.part_fonds)} من الرصيد<br>العائلة: ${esc(r.famille_ar)}`, cat: r.categorie_ar
  })), { lab: 150, part: 62, onClick: d => basculer('categorie', d.cat) });
  barres(document.getElementById('v-fams'), familles.map(f => ({
    lab: f.famille_ar, v: f.livres, couleur: couleurFam(f.famille_ar), attenue: S.famille && S.famille !== f.famille_ar, choisi: S.famille === f.famille_ar,
    valHtml: `${num(fN(f.livres))} <small>· ${num(fP(f.part_fonds))}</small>`, fam: f.famille_ar,
    tip: `<b>${esc(f.famille_ar)}</b><br>${fN(f.livres)} نسخة، ${fP(f.part_fonds)} من الرصيد`
  })), { lab: 150, part: 55, onClick: d => basculer('famille', d.fam) });
  barres(document.getElementById('v-langues'), lgs.map((l, i) => ({
    lab: l.langue_ar, v: l.livres, couleur: i === 0 ? C.petrole : C.clair, attenue: S.langue && S.langue !== l.langue, choisi: S.langue === l.langue,
    valHtml: `${num(fN(l.livres))} <small>· ${num(fP(l.part))}</small>`, lg: l.langue
  })), { lab: 150, part: 55, onClick: d => basculer('langue', d.lg) });
  barres(document.getElementById('v-auteurs'), aut.map((a, i) => ({
    lab: a.auteur_reference, v: a.titres, couleur: i === 0 ? C.petrole : C.clair,
    valHtml: `${num(fN(a.titres))} <small>عنوانا · ${num(fN(a.exemplaires))} نسخة · ${esc(a.categorie_principale)}</small>`,
    tip: `<b>${esc(a.auteur_reference)}</b><br>${fN(a.titres)} عنوانا، ${fN(a.exemplaires)} نسخة<br>طرق الكتابة في الفهرس: ${esc(a.ecritures).split(' | ').join('، ')}`
  })), { lab: 170, part: 45 });
}

// ================================================================== PAGE 3 · الاستخدام
function pageUsage() {
  const { cu, moy, K, anFin } = X;
  const parEcart = cu.slice().sort((a, b) => b.ecart_points - a.ecart_points);
  const parRot = cu.slice().sort((a, b) => b.prets / b.livres - a.prets / a.livres);
  const t = parEcart[0], r0 = parRot[0];
  const quad = d3.rollup(cu, v => v.length, d => d.quadrant);
  const top8 = cu.slice().sort((a, b) => b.prets - a.prets).slice(0, 8);
  const k0 = `prets_mois_${anFin - 1}`, k1 = `prets_mois_${anFin}`;
  const hausse = top8.filter(c => c[k0] > 0).sort((a, b) => b[k1] / b[k0] - a[k1] / a[k0])[0];

  // recommandations calculées
  const renforcer = cu.filter(c => c.prets / c.livres >= moy).sort((a, b) => b.prets / b.livres - a.prets / a.livres).slice(0, 3);
  const reevaluer = cu.filter(c => c.livres >= CONFIG.seuilLivres && c.prets / c.livres < moy).sort((a, b) => a.prets / a.livres - b.prets / b.livres).slice(0, 3);
  const pr = c => c.prets / c.livres;
  const tendance = c => c[k0] > 0 && c[k1] >= 2 * c[k0] ? ` <b>لكن</b> إعاراته الشهرية ارتفعت من ${num(fD(c[k0], 2))} إلى ${num(fD(c[k1], 2))} في ${anFin}: يُعرض بشكل أفضل قبل أي سحب.` : '';
  const ecCat = K.prets_total_mois - K.prets_total_categories;

  document.getElementById('contenu').innerHTML = `
    <h1 class="page-titre">${esc(t.categorie_ar)} و${esc(r0.categorie_ar)} تُعار أكثر من حجمها في الرفوف: هناك نشتري</h1>
    <p class="page-question">${PAGES[2].q}</p>
    <div class="grille">
      ${carte('v-halt', `${esc(t.categorie_ar)}: ${num(fP(t.part_prets))} من الإعارات مقابل ${num(fP(t.part_fonds))} فقط من الرصيد`, 'حصة كل قسم من الرصيد ومن الإعارات، مرتبة حسب الفارق (بالنقاط)', 'c6')}
      ${carte('v-rot', `${esc(r0.categorie_ar)}: ${num(fD(pr(r0), 2))} إعارة لكل كتاب، ${num(fD(pr(r0) / moy, 1))} مرة متوسط المكتبة`, `عدد الإعارات منذ ${fMois(X.mois[0].mois)} مقسوما على عدد الكتب في الرفوف؛ الخط المتقطع = متوسط المكتبة (${num(fD(moy, 2))})`, 'c6')}
      ${carte('v-matrice', `مصفوفة القرار: ${num(quad.get('pilier') || 0)} أقسام «${esc(X.quadAr.pilier || 'ركيزة')}» و${num(quad.get('à renforcer') || 0)} «${esc(X.quadAr['à renforcer'] || '')}»، و${num(quad.get('à réévaluer') || 0)} أقسام كبيرة «${esc(X.quadAr['à réévaluer'] || '')}»`,
        `كل نقطة قسم: يمينا ويسارا عدد الكتب في الرفوف (سلّم لوغاريتمي)، عموديا الإعارات لكل كتاب. الخطان: ${num(CONFIG.seuilLivres)} كتاب و${num(fD(moy, 2))} إعارة لكل كتاب.`, 'c12', '<div class="legende" id="leg-mat" style="margin-top:8px"></div>')}
      ${carte('v-pentes', hausse ? `${esc(hausse.categorie_ar)}: من ${num(fD(hausse[k0], 1))} إلى ${num(fD(hausse[k1], 1))} إعارة شهريا بين ${anFin - 1} و${anFin}` : 'تطور الإعارات',
        `متوسط الإعارات الشهري للأقسام الثمانية الأكثر إعارة، ${X.annees.join(' و')}. ${anFin} محسوبة حتى ${fDate(X.dateFin)}؛ لكل قسم سلّمه الخاص.`, 'c12')}
      <section class="carte c12"><h3>توصيات</h3>
        <div class="recos">
          <div><h4>أقسام نعزّزها (شراء أو طلب هبات)</h4><ol>${renforcer.map(c => `<li><b>${esc(c.categorie_ar)}</b>: ${num(fD(pr(c), 2))} إعارة لكل كتاب (${num(fD(pr(c) / moy, 1))} مرة المتوسط)، ${num(fP(c.part_prets))} من الإعارات مقابل ${num(fP(c.part_fonds))} من الرصيد، بـ${num(fN(c.livres))} كتابا.</li>`).join('')}</ol></div>
          <div><h4>أقسام نعيد تقييمها (عرض أفضل، لا شراء جديد)</h4><ol>${reevaluer.map(c => `<li><b>${esc(c.categorie_ar)}</b>: ${num(fN(c.livres))} كتابا و${num(fN(c.prets))} إعارة فقط منذ ${X.annees[0]} (${num(fD(pr(c), 2))} لكل كتاب).${tendance(c)}</li>`).join('')}</ol></div>
        </div>
        ${note(`حصص الإعارات محسوبة على ${num(fN(K.prets_total_categories))} إعارة منسوبة إلى قسم، من أصل ${num(fN(K.prets_total_mois))} إعارة مسجلة: ${num(fN(ecCat))} إعارة (${num(fP(ecCat / K.prets_total_mois))}) لا يُعرف قسمها، على الأرجح لأن رقم تصنيف الكتاب غير موجود في الفهرس أو لم يُسجّل. الإعارات معروفة حسب القسم فقط، لا حسب العنوان.`)}
      </section>
    </div>`;
  // haltères (HTML)
  const el = document.getElementById('v-halt');
  const max = d3.max(cu, d => Math.max(d.part_fonds, d.part_prets));
  const L = 70, e = v => v / max * L;
  el.innerHTML = `<div class="legende"><span><i style="background:#fff;border:2px solid ${C.moyen};border-radius:50%"></i>حصة الرصيد</span><span><i style="background:${C.petrole};border-radius:50%"></i>حصة الإعارات</span></div>
    <div class="hbars halteres" style="--lab:150px">${parEcart.map(c => {
      const a = e(c.part_fonds), b = e(c.part_prets), lo = Math.min(a, b), hi = Math.max(a, b);
      return `<div class="hbar cliquable ${attenue(c) ? 'attenue' : ''} ${S.categorie === c.categorie_ar ? 'choisi' : ''}" data-c="${esc(c.categorie_ar)}" tabindex="0"
        ${tip(`<b>${esc(c.categorie_ar)}</b><br>الرصيد: ${fP(c.part_fonds)} · الإعارات: ${fP(c.part_prets)}<br>الفارق: ${sgn(c.ecart_points, v => fD(v))} نقطة`)}>
        <div class="lab">${esc(c.categorie_ar)}</div>
        <div class="piste"><div class="trait" style="right:${lo}%;width:${hi - lo}%"></div><div class="pt fonds" style="right:${a}%"></div><div class="pt prets" style="right:${b}%"></div>
        <span class="ecart" style="right:calc(${hi}% + 12px);color:${c.ecart_points >= 0 ? C.petrole : C.second}">${num(sgn(c.ecart_points, v => fD(v)))}</span></div></div>`;
    }).join('')}</div>`;
  el.querySelectorAll('[data-c]').forEach(n => n.addEventListener('click', () => basculer('categorie', n.dataset.c)));
  // prêts par livre
  barres(document.getElementById('v-rot'), parRot.map((c, i) => ({
    lab: c.categorie_ar, v: pr(c), couleur: i === 0 ? C.petrole : C.clair, attenue: attenue(c), choisi: S.categorie === c.categorie_ar, cat: c.categorie_ar,
    valHtml: num(fD(pr(c), 2)), tip: `<b>${esc(c.categorie_ar)}</b><br>${fN(c.prets)} إعارة ÷ ${fN(c.livres)} كتاب = ${fD(pr(c), 2)}`
  })), { lab: 150, part: 80, ref: moy, refLab: `المتوسط ${fD(moy, 2)}`, onClick: d => basculer('categorie', d.cat) });
  legendeFamilles(document.getElementById('leg-mat'));
  DESSINS.push(() => matrice('v-matrice'), () => pentes('v-pentes', top8, anFin));
}
function matrice(id) {
  const el = document.getElementById(id); if (!el) return;
  const etroit = el.clientWidth < 600;
  const z = svgDans(id, etroit ? 440 : 520); const { svg, W, H } = z;
  const m = { t: 30, r: 16, b: 44, l: 44 };
  const cu = X.cu, moy = X.moy;
  const x = d3.scaleLog().domain([d3.min(cu, d => d.livres) * 0.8, d3.max(cu, d => d.livres) * 1.25]).range([W - m.r, m.l]);   // plus de livres → à gauche
  const yMax = d3.max(cu, d => d.prets / d.livres) * 1.1;
  const y = d3.scaleLinear().domain([-yMax * 0.07, yMax]).range([H - m.b, m.t]);
  const xs = x(CONFIG.seuilLivres), ys = y(moy);
  const fondQ = [['à renforcer', xs, m.t, W - m.r, ys, '#f3f6f9'], ['pilier', m.l, m.t, xs, ys, '#f8fafc'], ['niche', xs, ys, W - m.r, H - m.b, '#f8fafc'], ['à réévaluer', m.l, ys, xs, H - m.b, '#f3f6f9']];
  svg.selectAll('rect.q').data(fondQ).join('rect').attr('x', d => d[1]).attr('y', d => d[2]).attr('width', d => d[3] - d[1]).attr('height', d => d[4] - d[2]).attr('fill', d => d[5]);
  svg.selectAll('text.q').data(fondQ).join('text').attr('class', 'annot q')
    .attr('x', d => d[0] === 'à renforcer' || d[0] === 'niche' ? d[3] - 8 : d[1] + 8).attr('y', d => d[0] === 'niche' || d[0] === 'à réévaluer' ? d[4] - 10 : d[2] + 18)
    .attr('text-anchor', d => d[0] === 'à renforcer' || d[0] === 'niche' ? A.droite : A.gauche).attr('fill', C.second).text(d => X.quadAr[d[0]] || d[0]);
  const gx = svg.append('g').attr('class', 'axe').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues([20, 50, 100, 200, 500, 1000].filter(v => v >= x.domain()[0] && v <= x.domain()[1])).tickFormat(fN).tickSizeOuter(0));
  gx.append('text').attr('x', (W) / 2).attr('y', 36).attr('text-anchor', 'middle').text('عدد الكتب في الرفوف ←  (سلّم لوغاريتمي)');
  const gy = svg.append('g').attr('class', 'axe').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(y).tickValues(y.ticks(6).filter(v => v >= 0)).tickFormat(v => fD(v, 1)).tickSizeOuter(0));
  gy.selectAll('text').attr('text-anchor', A.droite).attr('x', -6).attr('dx', 0);
  gy.selectAll('.tick line').attr('x2', -(W - m.l - m.r)).attr('stroke', '#eef2f6');
  svg.append('text').attr('class', 'axe').attr('x', W - m.r - 4).attr('y', m.t - 12).attr('text-anchor', A.droite).attr('fill', C.second).style('font-size', '12px').text('إعارة لكل كتاب ↑');
  svg.append('line').attr('x1', xs).attr('x2', xs).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.texte).attr('stroke-dasharray', '4 3');
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys).attr('y2', ys).attr('stroke', C.texte).attr('stroke-dasharray', '4 3');
  svg.append('text').attr('x', m.l + 4).attr('y', ys - 5).attr('text-anchor', A.gauche).style('font-size', '12px').text(`المتوسط ${fD(moy, 2)}`);
  svg.append('text').attr('x', xs).attr('y', m.t - 4).attr('text-anchor', 'middle').style('font-size', '12px').text(`${fN(CONFIG.seuilLivres)} كتاب`);
  const pts = svg.append('g').selectAll('g').data(cu).join('g').attr('class', 'pt').style('cursor', 'pointer')
    .attr('opacity', d => attenue(d) ? 0.25 : 1)
    .attr('data-tip', d => `<b>${esc(d.categorie_ar)}</b> · ${esc(d.quadrant_ar)}<br>${fN(d.livres)} كتاب · ${fN(d.prets)} إعارة · ${fD(d.prets / d.livres, 2)} لكل كتاب`)
    .on('click', (ev, d) => basculer('categorie', d.categorie_ar));
  pts.append('circle').attr('cx', d => x(d.livres)).attr('cy', d => y(d.prets / d.livres)).attr('r', d => S.categorie === d.categorie_ar ? 8 : 6)
    .attr('fill', d => couleurFam(d.famille_ar)).attr('stroke', '#fff').attr('stroke-width', 1.5);
  const labs = pts.append('text').attr('x', d => x(d.livres) - 9).attr('y', d => y(d.prets / d.livres) + 4).attr('text-anchor', A.droite)
    .style('font-size', etroit ? '11px' : '12.5px').style('font-weight', d => S.categorie === d.categorie_ar ? 700 : 400).style('paint-order', 'stroke').attr('stroke', '#fff').attr('stroke-width', 3).text(d => d.categorie_ar);
  // placement des étiquettes : on essaie plusieurs positions autour du point et on garde la première libre
  const obst = cu.map(d => ({ x0: x(d.livres) - 7, y0: y(d.prets / d.livres) - 7, x1: x(d.livres) + 7, y1: y(d.prets / d.livres) + 7 }));
  svg.selectAll('text.q').each(function () { const b = this.getBBox(); obst.push({ x0: b.x - 2, y0: b.y - 2, x1: b.x + b.width + 2, y1: b.y + b.height + 2 }); });
  const place = [];
  const inter = (p, q) => Math.max(0, Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0)) * Math.max(0, Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0));
  const ordre = cu.map((d, i) => i).sort((i, j) => cu[j].livres - cu[i].livres);
  ordre.forEach(i => {
    const d = cu[i], node = labs.nodes()[i];
    const w = node.getComputedTextLength(), h = 14, cx = x(d.livres), cy = y(d.prets / d.livres);
    const cands = [[-9 - w, -7], [9, -7], [-w / 2, -22], [-w / 2, 8], [-9 - w, -19], [-9 - w, 5], [9, -19], [9, 5], [-w / 2, -34], [-w / 2, 20], [-9 - w, -31], [9, 17], [-9 - w, 17], [9, -31]];
    let best = null, bestScore = Infinity;
    for (const [dx, dy] of cands) {
      const bx = { x0: cx + dx, y0: cy + dy, x1: cx + dx + w, y1: cy + dy + h };
      if (bx.x0 < m.l + 2 || bx.x1 > W - m.r - 30 || bx.y0 < m.t || bx.y1 > H - m.b) continue;
      let sc = 0;
      for (const q of place) sc += inter(bx, q) * 3;
      obst.forEach((q, k) => { if (k !== i) sc += inter(bx, q); });
      if (sc < bestScore) { bestScore = sc; best = bx; if (sc === 0) break; }
    }
    if (!best) best = { x0: cx - 9 - w, y0: cy - 7, x1: cx - 9, y1: cy + 7 };
    place.push(best);
    d3.select(node).attr('text-anchor', 'middle').attr('x', (best.x0 + best.x1) / 2).attr('y', best.y0 + 11);
  });
}
function pentes(id, cats, anFin) {
  const el = document.getElementById(id); if (!el) return;
  el.innerHTML = '';
  const cols = el.clientWidth < 600 ? 2 : 4;
  const w = Math.floor((el.clientWidth - (cols - 1) * 12) / cols), h = 150;
  const wrap = d3.select(el).append('div').style('display', 'grid').style('grid-template-columns', `repeat(${cols}, 1fr)`).style('gap', '12px');
  const ans = X.annees;
  cats.forEach(c => {
    const vals = ans.map(a => ({ a, v: c['prets_mois_' + a] }));
    const svg = wrap.append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).style('opacity', attenue(c) ? 0.3 : 1).style('cursor', 'pointer').on('click', () => basculer('categorie', c.categorie_ar));
    svg.append('text').attr('x', w - 2).attr('y', 14).attr('text-anchor', A.droite).style('font-weight', 700).text(c.categorie_ar);
    const x = d3.scalePoint().domain(ans).range([w - 24, 24]);
    const y = d3.scaleLinear().domain([0, d3.max(vals, d => d.v) * 1.15 || 1]).range([h - 26, 34]);
    svg.append('line').attr('x1', 10).attr('x2', w - 10).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.bord);
    svg.append('path').datum(vals).attr('fill', 'none').attr('stroke', couleurFam(c.famille_ar)).attr('stroke-width', 2.5).attr('d', d3.line().x(d => x(d.a)).y(d => y(d.v)));
    svg.selectAll('circle').data(vals).join('circle').attr('cx', d => x(d.a)).attr('cy', d => y(d.v)).attr('r', 4).attr('fill', couleurFam(c.famille_ar));
    svg.selectAll('text.v').data(vals).join('text').attr('class', 'v').attr('x', d => x(d.a)).attr('y', d => y(d.v) - 9).attr('text-anchor', 'middle').style('font-size', '12px').text(d => fD(d.v, 1));
    svg.selectAll('text.a').data(vals).join('text').attr('class', 'a').attr('x', d => x(d.a)).attr('y', h - 8).attr('text-anchor', 'middle').attr('fill', d => +d.a === anFin ? C.alerte : C.second).style('font-size', '12px').text(d => +d.a === anFin ? d.a + '*' : d.a);
    svg.attr('data-tip', `<b>${esc(c.categorie_ar)}</b><br>${vals.map(d => `${d.a}: ${fD(d.v, 2)} إعارة شهريا`).join('<br>')}`);
  });
  d3.select(el).append('p').attr('class', 'note').html(`* ${anFin} ناقصة: متوسط شهري محسوب على الفترة حتى ${fDate(X.dateFin)}.`);
}

// ================================================================== PAGE 4 · الإعارات عبر الزمن
function pageTemps() {
  const { K, mois, anFin } = X;
  const m1 = X.moisAn(anFin), m0 = X.moisAn(anFin - 1);
  const complets = mois.filter(m => !m.mois_incomplet);
  const parMois = d3.rollups(complets, v => d3.mean(v, d => d.prets), d => d.mois_num).sort((a, b) => a[1] - b[1]);
  const moisCalme = MOIS_AR[parMois[0][0] - 1];
  const sem = D.prets_jour_semaine.slice().sort((a, b) => a.ordre - b.ordre);
  const jTop = sem.reduce((a, b) => b.moyenne_par_jour_avec_pret > a.moyenne_par_jour_avec_pret ? b : a);
  const jMin = sem.reduce((a, b) => b.moyenne_par_jour_avec_pret < a.moyenne_par_jour_avec_pret ? b : a);
  const jours = D.prets_jour, sans = jours.filter(j => j.jour_sans_pret).length;
  const totDur = d3.sum(D.durees, d => d.prets), ecDur = K.prets_total_mois - totDur;
  const med = K.duree_mediane_jours, p30 = K.part_plus_30_jours;
  document.getElementById('contenu').innerHTML = `
    <h1 class="page-titre">${m1 > m0 ? 'الإعارات ترتفع من جديد' : 'الإعارات أقل'} في ${anFin}: ${num(fD(m1))} إعارة شهريا مقابل ${num(fD(m0))} في ${anFin - 1}</h1>
    <p class="page-question">${PAGES[3].q}</p>
    <div class="grille">
      ${carte('v-mois', `أفضل شهر ما زال ${fMois(mois.reduce((a, b) => b.prets > a.prets ? b : a).mois)}، والمتوسط على 3 أشهر يصعد من جديد منذ نهاية ${anFin - 1}`, 'الإعارات كل شهر، والمتوسط المتحرك على 3 أشهر', 'c12',
        '<div class="legende" style="margin-top:8px"><span><i style="background:#bfd7e3"></i>الإعارات الشهرية</span><span><i style="background:#284a5d;height:3px"></i>المتوسط على 3 أشهر</span><span><i style="background:#fff;border:2px dashed #b91c1c"></i>شهر ناقص (البيانات تتوقف في ' + fDate(X.dateFin) + ')</span></div>')}
      ${carte('v-annees', `كل سنة تهدأ الإعارات في ${moisCalme}`, 'خط لكل سنة، من يناير إلى ديسمبر', 'c6')}
      ${carte('v-semaine', `${esc(jTop.jour_ar)} أكثر الأيام إعارة: ${num(fD(jTop.moyenne_par_jour_avec_pret, 1))} إعارة في المتوسط، مقابل ${num(fD(jMin.moyenne_par_jour_avec_pret, 1))} يوم ${esc(jMin.jour_ar)}`, 'متوسط الإعارات في الأيام التي سُجّلت فيها إعارة واحدة على الأقل، من السبت إلى الجمعة', 'c6')}
      ${carte('v-cal', `${num(fN(sans))} يوما بلا أي إعارة من أصل ${num(fN(jours.length))} (${num(fP(sans / jours.length, 0))})`, 'كل مربع يوم؛ كلما كان اللون أغمق كانت الإعارات أكثر. المربعات البيضاء: أيام بلا إعارة.', 'c12', '<div class="legende" id="leg-cal" style="margin-top:8px"></div>')}
      ${carte('v-durees', `نصف الإعارات ${num(fN(med))} يوما أو أقل، لكن ${num(fP(p30))} تتجاوز 30 يوما`, 'عدد الإعارات حسب مدتها بالأيام؛ آخر عمود = 91 يوما أو أكثر', 'c8',
        note(`المدد معروفة لـ${num(fN(totDur))} إعارة فقط من أصل ${num(fN(K.prets_total_mois))}: الـ${num(fN(ecDur))} الباقية لم تُسجَّل عودتها، على الأرجح لأنها كانت ما تزال خارج المكتبة في ${fDate(X.dateFin)} أو لأن العودة لم تُدوَّن. لذلك فنسبة الإعارات الطويلة أقرب إلى حدّ أدنى.`))}
      ${carte('v-tranches', 'حسب الفئة', 'نسبة الإعارات في كل فئة مدة', 'c4')}
    </div>`;
  DESSINS.push(() => serieMois('v-mois'), () => parAnnee('v-annees'), () => semaine('v-semaine', sem, jTop), () => calendrier('v-cal'), () => durees('v-durees', med));
  const tr = D.durees_tranches;
  const TR_AR = t => t.replace('91 j ou plus', '91 يوما أو أكثر').replace(/(\d+)–(\d+) j/, (s, a, b) => `${a}–${b} يوما`);
  barres(document.getElementById('v-tranches'), tr.map(t => {
    const long = parseInt(t.tranche, 10) > 30;
    return { lab: TR_AR(t.tranche), labHtml: TR_AR(t.tranche).replace(/^([\d–]+)/, m => num(m)), v: t.part, couleur: long ? C.petrole : C.clair, valHtml: `${num(fP(t.part))} <small>· ${num(fN(t.prets))}</small>` };
  }), { lab: 120, part: 60 });
}
function serieMois(id) {
  const el = document.getElementById(id); if (!el) return;
  const z = svgDans(id, 300); const { svg, W, H } = z, m = X.mois;
  const mg = { t: 30, r: 34, b: 44, l: 8 };
  const x = d3.scaleBand().domain(m.map(d => d.mois)).range([W - mg.r, mg.l]).padding(0.18);
  const y = d3.scaleLinear().domain([0, d3.max(m, d => d.prets) * 1.12]).range([H - mg.b, mg.t]).nice();
  const gy = svg.append('g').attr('class', 'axe grille-l').attr('transform', `translate(${W - mg.r + 4},0)`).call(d3.axisRight(y).ticks(5).tickSize(0).tickFormat(fN));
  gy.select('.domain').remove(); gy.selectAll('text').attr('x', 30).attr('text-anchor', A.droite);
  svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', y).attr('y2', y).attr('stroke', '#eef2f6');
  svg.append('g').selectAll('rect').data(m).join('rect').attr('x', d => x(d.mois)).attr('width', x.bandwidth()).attr('y', d => y(d.prets)).attr('height', d => y(0) - y(d.prets))
    .attr('fill', d => d.mois_incomplet ? '#fff' : C.clair).attr('stroke', d => d.mois_incomplet ? C.alerte : 'none').attr('stroke-width', 2).attr('stroke-dasharray', d => d.mois_incomplet ? '4 2' : null)
    .attr('data-tip', d => `${fMois(d.mois)}: <b>${fN(d.prets)}</b> إعارة${d.mois_incomplet ? ` <b>(شهر ناقص حتى ${fDate(X.dateFin)})</b>` : ''}<br>المتوسط على 3 أشهر: ${fD(d.moyenne_3_mois)}`);
  const c = x.bandwidth() / 2;
  svg.append('path').datum(m.filter(d => d.moyenne_3_mois != null)).attr('fill', 'none').attr('stroke', C.petrole).attr('stroke-width', 2.5).attr('d', d3.line().x(d => x(d.mois) + c).y(d => y(d.moyenne_3_mois)).curve(d3.curveMonotoneX));
  // axe : mois tous les 3, années
  const etroit = W < 560;
  svg.append('g').selectAll('text').data(m.filter(d => !etroit && (d.mois_num - 1) % 3 === 0)).join('text').attr('x', d => x(d.mois) + c).attr('y', H - mg.b + 16).attr('text-anchor', 'middle').attr('fill', C.second).style('font-size', '11.5px').text(d => d.mois_ar);
  X.annees.forEach(a => {
    const ms = m.filter(d => d.annee === a); if (!ms.length) return;
    const x1 = x(ms[0].mois) + x.bandwidth(), x0 = x(ms[ms.length - 1].mois);
    svg.append('text').attr('x', (x0 + x1) / 2).attr('y', H - mg.b + (etroit ? 18 : 34)).attr('text-anchor', 'middle').style('font-weight', 700).text(a);
    svg.append('line').attr('x1', x1 + 2).attr('x2', x1 + 2).attr('y1', mg.t).attr('y2', H - mg.b + 36).attr('stroke', C.bord);
  });
  // annotations : le record et le creux (mois complets)
  const comp = m.filter(d => !d.mois_incomplet);
  const rec = comp.reduce((a, b) => b.prets > a.prets ? b : a), creux = comp.reduce((a, b) => b.prets < a.prets ? b : a);
  [[rec, `الرقم القياسي: ${fN(rec.prets)}`], [creux, `أدنى شهر: ${fN(creux.prets)} (${fMois(creux.mois)})`]].forEach(([d, t], i) => {
    const px = x(d.mois) + c, py = y(d.prets) - 6;
    const gauche = px < W / 2;
    svg.append('line').attr('x1', px).attr('x2', px).attr('y1', py).attr('y2', py - (i ? 46 : 12)).attr('stroke', C.texte);
    svg.append('text').attr('class', 'annot').attr('x', px + (gauche ? -4 : 4)).attr('y', py - (i ? 50 : 16)).attr('text-anchor', gauche ? A.gauche : A.droite).text(t);
  });
  const inc = m.find(d => d.mois_incomplet);
  if (inc) svg.append('text').attr('class', 'annot').attr('fill', C.alerte).attr('x', x(inc.mois) + c).attr('y', y(inc.prets) - 8).attr('text-anchor', A.droite).attr('dx', 10).text('ناقص');
}
function parAnnee(id) {
  const z = svgDans(id, 260); if (!z) return; const { svg, W, H } = z;
  const mg = { t: 16, r: 34, b: 28, l: 52 };
  const x = d3.scalePoint().domain(d3.range(1, 13)).range([W - mg.r, mg.l]);
  const y = d3.scaleLinear().domain([0, d3.max(X.mois, d => d.prets) * 1.08]).range([H - mg.b, mg.t]).nice();
  svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', y).attr('y2', y).attr('stroke', '#eef2f6');
  svg.append('g').selectAll('text').data(y.ticks(4)).join('text').attr('x', W - mg.r + 30).attr('y', d => y(d) + 4).attr('text-anchor', A.droite).attr('fill', C.second).style('font-size', '12px').text(fN);
  const etroit = W < 420;
  svg.append('g').selectAll('text').data(d3.range(1, 13).filter(i => !etroit || i % 2 === 1)).join('text').attr('x', d => x(d)).attr('y', H - 8).attr('text-anchor', 'middle').attr('fill', C.second).style('font-size', '11.5px').text(d => MOIS_AR[d - 1]);
  const ans = X.annees, coul = a => ['#8a96a3', '#6f9bb3', C.petrole].slice(-ans.length)[ans.indexOf(a)] || C.petrole;
  ans.forEach(a => {
    const ms = X.mois.filter(d => d.annee === a);
    const pleins = ms.filter(d => !d.mois_incomplet);
    svg.append('path').datum(pleins).attr('fill', 'none').attr('stroke', coul(a)).attr('stroke-width', a === X.anFin ? 3 : 2).attr('d', d3.line().x(d => x(d.mois_num)).y(d => y(d.prets)));
    svg.selectAll(null).data(ms).join('circle').attr('cx', d => x(d.mois_num)).attr('cy', d => y(d.prets)).attr('r', d => d.mois_incomplet ? 4 : 2.5)
      .attr('fill', d => d.mois_incomplet ? '#fff' : coul(a)).attr('stroke', d => d.mois_incomplet ? C.alerte : 'none').attr('stroke-width', 2)
      .attr('data-tip', d => `${fMois(d.mois)}: <b>${fN(d.prets)}</b>${d.mois_incomplet ? ' (ناقص)' : ''}`);
    const inc = ms.find(d => d.mois_incomplet), der = pleins[pleins.length - 1];
    if (inc && der) svg.append('path').attr('fill', 'none').attr('stroke', C.alerte).attr('stroke-dasharray', '3 3').attr('stroke-width', 2).attr('d', d3.line()([[x(der.mois_num), y(der.prets)], [x(inc.mois_num), y(inc.prets)]]));
    const fin = ms[ms.length - 1];
    const lx = x(fin.mois_num) - 7;
    svg.append('text').attr('x', lx).attr('y', y(fin.prets) + 4).attr('text-anchor', A.droite).style('font-weight', 700).attr('fill', coul(a)).style('paint-order', 'stroke').attr('stroke', '#fff').attr('stroke-width', 3).text(a);
  });
}
function semaine(id, sem, jTop) {
  const z = svgDans(id, 260); if (!z) return; const { svg, W, H } = z;
  const mg = { t: 24, r: 8, b: 30, l: 8 };
  const x = d3.scaleBand().domain(sem.map(d => d.jour_ar)).range([W - mg.r, mg.l]).padding(0.25);
  const y = d3.scaleLinear().domain([0, d3.max(sem, d => d.moyenne_par_jour_avec_pret) * 1.15]).range([H - mg.b, mg.t]);
  svg.append('g').selectAll('rect').data(sem).join('rect').attr('x', d => x(d.jour_ar)).attr('width', x.bandwidth()).attr('y', d => y(d.moyenne_par_jour_avec_pret)).attr('height', d => y(0) - y(d.moyenne_par_jour_avec_pret))
    .attr('fill', d => d === jTop ? C.petrole : C.clair).attr('rx', 3)
    .attr('data-tip', d => `<b>${esc(d.jour_ar)}</b>: ${fD(d.moyenne_par_jour_avec_pret, 2)} إعارة في المتوسط<br>${fN(d.prets)} إعارة في ${fN(d.jours_avec_pret)} يوما فيها إعارة (من ${fN(d.jours)})`);
  svg.append('g').selectAll('text').data(sem).join('text').attr('x', d => x(d.jour_ar) + x.bandwidth() / 2).attr('y', d => y(d.moyenne_par_jour_avec_pret) - 6).attr('text-anchor', 'middle').style('font-weight', d => d === jTop ? 700 : 400).text(d => fD(d.moyenne_par_jour_avec_pret, 1));
  svg.append('g').selectAll('text').data(sem).join('text').attr('x', d => x(d.jour_ar) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').attr('fill', C.second).style('font-size', W < 380 ? '11px' : '13px').text(d => d.jour_ar);
  svg.append('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.bord);
}
function calendrier(id) {
  const el = document.getElementById(id); if (!el) return;
  el.innerHTML = ''; el.classList.add('defile');
  const parse = d3.utcParse('%Y-%m-%d');
  const jours = D.prets_jour.map(d => ({ ...d, dt: parse(d.date) }));
  const ans = Array.from(new Set(jours.map(d => d.dt.getUTCFullYear()))).sort();
  const cel = 13, lab = 54, haut = 7 * cel + 24;
  const nonNuls = jours.filter(d => d.prets > 0).map(d => d.prets).sort(d3.ascending);
  const seuils = [d3.quantile(nonNuls, 0.25), d3.quantile(nonNuls, 0.5), d3.quantile(nonNuls, 0.75), d3.quantile(nonNuls, 0.92)].map(Math.round);
  const uniq = Array.from(new Set(seuils)).filter(v => v > 1);
  const coul = v => v === 0 ? '#fff' : SEQ[Math.min(SEQ.length - 1, d3.bisectRight(uniq, v - 1))];
  const sat = dt => (dt.getUTCDay() + 1) % 7;     // samedi = 0
  const W = lab + 54 * cel + 8;
  ans.forEach(a => {
    const ja = jours.filter(d => d.dt.getUTCFullYear() === a);
    const j1 = Date.UTC(a, 0, 1), dec = sat(new Date(j1));
    const col = d => Math.floor(((d.dt - j1) / 864e5 + dec) / 7);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', haut + 6).attr('viewBox', `0 0 ${W} ${haut + 6}`);
    const xr = c => W - lab - (c + 1) * cel;     // semaine 1 à droite
    svg.append('text').attr('x', W - 2).attr('y', 12).attr('text-anchor', A.droite).style('font-weight', 700).text(a);
    JOURS_SAMEDI.forEach((j, i) => { if (i % 2 === 0) svg.append('text').attr('x', W - 6).attr('y', 24 + i * cel + 10).attr('text-anchor', A.droite).attr('fill', C.second).style('font-size', '11px').text(j); });
    for (let mo = 0; mo < 12; mo++) {
      const d0 = { dt: new Date(Date.UTC(a, mo, 1)) }; if (!ja.some(d => d.dt.getUTCMonth() === mo)) continue;
      svg.append('text').attr('x', xr(col(d0)) + cel).attr('y', 20).attr('text-anchor', A.droite).attr('fill', C.second).style('font-size', '11px').text(MOIS_AR[mo]);
    }
    svg.selectAll('rect').data(ja).join('rect').attr('x', d => xr(col(d))).attr('y', d => 24 + sat(d.dt) * cel).attr('width', cel - 2).attr('height', cel - 2).attr('rx', 2)
      .attr('fill', d => coul(d.prets)).attr('stroke', d => d.prets === 0 ? '#cbd5e1' : 'none')
      .attr('data-tip', d => `${esc(d.jour_ar)} ${fDate(d.date)}: <b>${d.prets ? fN(d.prets) + ' إعارة' : 'لا إعارة'}</b>`);
  });
  const bornes = [0].concat(uniq);
  const leg = document.getElementById('leg-cal');
  if (leg) leg.innerHTML = '<span>عدد الإعارات في اليوم:</span>' + bornes.map((b, i) => {
    const t = i === 0 ? '0' : (i === bornes.length - 1 ? `${b} فأكثر` : (bornes[i + 1] - 1 > b ? `${b}–${bornes[i + 1] - 1}` : `${b}`));
    const lo = i === 0 ? 0 : b;
    return `<span><i style="background:${coul(i === 0 ? 0 : lo)};${i === 0 ? 'border:1px solid #cbd5e1' : ''}"></i>${num(i === 1 && b > 1 ? `1–${bornes[i + 1] ? bornes[i + 1] - 1 : b}` : t)}</span>`;
  }).join('');
}
function durees(id, med) {
  const z = svgDans(id, 300); if (!z) return; const { svg, W, H } = z;
  const d = D.durees.slice().sort((a, b) => a.jours - b.jours);
  const maxJ = d3.max(d, e => e.jours);
  const mg = { t: 40, r: 34, b: 34, l: 8 };
  const x = d3.scaleBand().domain(d.map(e => e.jours)).range([W - mg.r, mg.l]).padding(0.12);
  const y = d3.scaleLinear().domain([0, d3.max(d, e => e.prets) * 1.15]).range([H - mg.b, mg.t]).nice();
  svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', y).attr('y2', y).attr('stroke', '#eef2f6');
  svg.append('g').selectAll('text').data(y.ticks(4)).join('text').attr('x', W - mg.r + 30).attr('y', v => y(v) + 4).attr('text-anchor', A.droite).attr('fill', C.second).style('font-size', '12px').text(fN);
  const defs = svg.append('defs');
  defs.append('pattern').attr('id', 'hachure').attr('width', 5).attr('height', 5).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
    .append('rect').attr('width', 2.5).attr('height', 5).attr('fill', C.petrole);
  svg.append('g').selectAll('rect').data(d).join('rect').attr('x', e => x(e.jours)).attr('width', x.bandwidth()).attr('y', e => y(e.prets)).attr('height', e => y(0) - y(e.prets))
    .attr('fill', e => e.jours === maxJ ? 'url(#hachure)' : e.jours > 30 ? C.petrole : C.clair).attr('stroke', e => e.jours === maxJ ? C.petrole : 'none')
    .attr('data-tip', e => `<b>${e.jours === maxJ ? maxJ + ' يوما أو أكثر' : e.jours + ' يوما'}</b>: ${fN(e.prets)} إعارة`);
  const c = x.bandwidth() / 2;
  [0, 7, 14, 21, 30, 45, 60, 75, maxJ].forEach(j => { if (x(j) != null) svg.append('text').attr('x', x(j) + c).attr('y', H - mg.b + 16).attr('text-anchor', 'middle').attr('fill', C.second).style('font-size', '12px').text(j === maxJ ? maxJ + '+' : j); });
  svg.append('text').attr('x', W / 2).attr('y', H - 2).attr('text-anchor', 'middle').attr('fill', C.second).style('font-size', '12px').text('مدة الإعارة بالأيام ←');
  // pics : les deux durées les plus fréquentes entre 1 et 90 jours
  const pics = d.filter(e => e.jours > 0 && e.jours < maxJ).sort((a, b) => b.prets - a.prets).slice(0, 2);
  pics.forEach(p => svg.append('text').attr('class', 'annot').attr('x', x(p.jours) + c).attr('y', y(p.prets) - 6).attr('text-anchor', 'middle').text(`${p.jours} أيام`.replace(/^(\d{2,}) أيام/, '$1 يوما')));
  if (x(med) != null) {
    const xm = x(med) + c;
    svg.append('line').attr('x1', xm).attr('x2', xm).attr('y1', mg.t - 26).attr('y2', H - mg.b).attr('stroke', C.texte).attr('stroke-dasharray', '4 3');
    svg.append('text').attr('class', 'annot').attr('x', xm - 4).attr('y', mg.t - 16).attr('text-anchor', A.gauche).text(`الوسيط: ${fN(med)} يوما`);
  }
  if (x(31) != null) {
    const xa = x(31) + x.bandwidth();
    svg.append('text').attr('class', 'annot').attr('fill', C.petrole).attr('x', xa - 6).attr('y', mg.t + 8).attr('text-anchor', A.droite).text(`أكثر من 30 يوما: ${fP(X.K.part_plus_30_jours)} من الإعارات ←`);
  }
  svg.append('text').attr('class', 'annot').attr('x', x(maxJ) + c).attr('y', y(d.find(e => e.jours === maxJ).prets) - 6).attr('text-anchor', A.gauche).attr('dx', 10).text(`${maxJ}+ يوما`);
}

// ================================================================== PAGE 5 · الرفوف
function pageRayons() {
  const ex = D.exemplaires.filter(e => e.exemplaires >= 3).sort((a, b) => b.exemplaires - a.exemplaires);
  const exF = ex.filter(e => !attenue(e));
  const dist = D.exemplaires_distribution;
  const totT = d3.sum(dist, d => d.titres);
  const se = D.series.filter(s => !s.complete).sort((a, b) => b.nb_manquants - a.nb_manquants || b.dernier - a.dernier);
  const seF = se.filter(s => !attenue(s));
  const nComp = D.series.filter(s => s.complete).length;
  const miss = d3.sum(se, s => s.nb_manquants);
  const t0 = ex[0];
  const cotes = s => { const l = String(s.cotes).split(' ').filter(Boolean); return l.length > 2 ? `${l[0]} … ${l[l.length - 1]}` : l.join(' · '); };
  document.getElementById('contenu').innerHTML = `
    <h1 class="page-titre">${num(fN(X.K.titres_3_exemplaires_plus))} عنوانا بثلاث نسخ أو أكثر، و${num(fN(se.length))} سلسلة ينقصها ${num(fN(miss))} جزءا</h1>
    <p class="page-question">${PAGES[4].q}</p>
    <div class="grille">
      ${carte('v-ex', t0 ? `«${esc(t0.titre_oeuvre)}${t0.volume ? ' ج ' + esc(t0.volume) : ''}» في ${num(fN(t0.exemplaires))} نسخة: أكثر العناوين تكرارا على الرفوف` : 'العناوين المكررة',
        `العناوين الموجودة في 3 نسخ أو أكثر${S.categorie || S.famille ? ` (حسب التحديد: ${num(fN(exF.length))} عنوانا)` : ''}، مع أرقام التصنيف (الأول … الأخير). نسختان أو ثلاث تكفي غالبا لمكتبة بهذا الحجم.`, 'c7')}
      ${carte('v-dist', `${num(fP(dist[0].titres / totT, 0))} من العناوين في نسخة واحدة فقط`, 'عدد العناوين حسب عدد نسخها', 'c5',
        note('العنوان هنا = عمل + جزء + قسم. العناوين في 5 نسخ أو أكثر هي أول ما يُنقل إلى المخزن أو يُهدى لمكتبات أخرى.'))}
      <section class="carte c12" aria-labelledby="t-se"><h3 id="t-se">${num(fN(se.length))} سلسلة ناقصة: ${num(fN(miss))} جزءا نبحث عنها عند المتبرعين</h3>
        <p class="sous">لكل سلسلة: الأجزاء الموجودة (مربع ممتلئ) والناقصة (مربع أحمر فارغ)، حتى آخر جزء موجود في الرفوف. ${num(fN(nComp))} سلسلة أخرى كاملة.</p>
        <div class="actions"><button class="btn secondaire" id="exp-se">تنزيل قائمة الأجزاء الناقصة (CSV)</button>
        <span class="legende" style="margin:0"><span><i style="background:${C.petrole}"></i>جزء موجود</span><span><i style="background:#fff;border:2px solid ${C.alerte}"></i>جزء ناقص</span></span></div>
        <div class="haut-max"><table class="tab cartes"><thead><tr><th>العمل</th><th>القسم</th><th>المؤلف</th><th>الأجزاء</th><th>الناقص</th></tr></thead><tbody>
        ${seF.map(s => {
          const pres = new Set(String(s.volumes_presents).split(' ').map(Number));
          const cases = d3.range(1, s.dernier + 1).map(i => `<span class="${pres.has(i) ? 'p' : 'm'}" title="${pres.has(i) ? 'موجود' : 'ناقص'}: ج ${i}">${i}</span>`).join('');
          return `<tr><td data-l="العمل"><b>${esc(s.titre_oeuvre)}</b></td><td data-l="القسم">${esc(s.categorie_ar)}</td><td data-l="المؤلف">${esc(s.auteur)}</td><td data-l="الأجزاء"><div class="cases">${cases}</div></td>
            <td data-l="الناقص" style="color:${C.alerte};font-weight:600">${num(fN(s.nb_manquants))} <small style="color:${C.second};font-weight:400">(${num(s.volumes_manquants)})</small></td></tr>`;
        }).join('')}</tbody></table></div>
      </section>
    </div>`;
  const elx = document.getElementById('v-ex'); elx.classList.add('haut-max');
  barres(elx, exF.map((e, i) => ({
    lab: e.titre_oeuvre + (e.volume ? ' ج ' + e.volume : ''), v: e.exemplaires, couleur: e === t0 ? C.petrole : C.clair,
    labHtml: `${esc(e.titre_oeuvre)}${e.volume ? ' <small>ج ' + esc(e.volume) + '</small>' : ''}`,
    valHtml: `${num(fN(e.exemplaires))} <small>· <span class="num">${esc(cotes(e))}</span></small>`,
    tip: `<b>${esc(e.titre_oeuvre)}</b>${e.volume ? ' ج ' + esc(e.volume) : ''}<br>${esc(e.auteur || '')} · ${esc(e.categorie_ar)}<br>${fN(e.exemplaires)} نسخة: <span class="num">${esc(e.cotes)}</span>`
  })), { lab: 190, part: 45, max: d3.max(ex, e => e.exemplaires) });
  if (!exF.length) elx.innerHTML = '<p class="sous">لا يوجد عنوان بثلاث نسخ أو أكثر في هذا التحديد.</p>';
  barres(document.getElementById('v-dist'), dist.map((d, i) => ({ lab: d.exemplaires === '1' ? 'نسخة واحدة' : d.exemplaires === '2' ? 'نسختان' : String(d.exemplaires).replace('5 et plus', '5 نسخ فأكثر').replace(/^(\d)$/, '$1 نسخ'), v: d.titres, couleur: i === 0 ? C.petrole : C.clair, valHtml: `${num(fN(d.titres))} <small>· ${num(fP(d.titres / totT))}</small>` })), { lab: 110, part: 60 });
  document.getElementById('exp-se').addEventListener('click', () => telecharger('ajzaa_naqisa_volumes_manquants.csv',
    se.map(s => ({ 'العمل': s.titre_oeuvre, 'القسم': s.categorie_ar, 'المؤلف': s.auteur, 'الأجزاء الموجودة': s.volumes_presents, 'الأجزاء الناقصة': s.volumes_manquants, 'عدد الناقص': s.nb_manquants })),
    ['العمل', 'القسم', 'المؤلف', 'الأجزاء الموجودة', 'الأجزاء الناقصة', 'عدد الناقص']));
}

// ================================================================== PAGE 6 · الفهرس
const RE_COTE = /^\d{1,3}\.\d*(-b)?$/;
function chercher() {
  const qT = S.titre.trim(), qA = normaliser(S.auteur);
  const cote = RE_COTE.test(qT) ? qT : null;
  const motsT = cote ? [] : normaliser(qT).split(' ').filter(Boolean), motsA = qA.split(' ').filter(Boolean);
  let r = D.catalogue.filter(b =>
    (!S.famille || b.famille_ar === S.famille) && (!S.categorie || b.categorie_ar === S.categorie) && (!S.langue || b.langue === S.langue) &&
    (!cote || b.book_id === cote || b.id_unique === cote || (cote.endsWith('.') && b.book_id.startsWith(cote)) || b.book_id.startsWith(cote + '')) &&
    motsT.every(m => b._t.includes(m) || b.recherche.includes(m)) && motsA.every(m => b._a.includes(m)));
  if (cote) r = r.filter(b => b.book_id === cote || b.id_unique === cote).length ? r.filter(b => b.book_id === cote || b.id_unique === cote) : r;
  return r.sort((a, b) => a._c - b._c || d3.ascending(a.id_unique, b.id_unique));
}
function pageCatalogue() {
  const cats = X.ordreFam.map(f => `<optgroup label="${esc(f)}">${X.cu.filter(c => c.famille_ar === f).sort((a, b) => d3.ascending(a.categorie_ar, b.categorie_ar)).map(c => `<option value="${esc(c.categorie_ar)}" ${S.categorie === c.categorie_ar ? 'selected' : ''}>${esc(c.categorie_ar)}</option>`).join('')}</optgroup>`).join('');
  document.getElementById('contenu').innerHTML = `
    <h1 class="page-titre">ابحثوا عن كتاب بالعنوان أو المؤلف أو رقم التصنيف، حتى مع إملاء تقريبي</h1>
    <p class="page-question">${PAGES[5].q} البحث لا يتأثر بالهمزات ولا بالتشكيل ولا بالتاء المربوطة والألف المقصورة: «اجاثا كريستى» تجد «أجاثا كريستي».</p>
    <section class="carte">
      <form class="recherche" id="form" role="search" onsubmit="return false">
        <div><label for="f-titre">العنوان أو رقم التصنيف</label><input id="f-titre" type="search" placeholder="مثلا: الايام أو 810.367" value="${esc(S.titre)}" autocomplete="off"></div>
        <div><label for="f-auteur">المؤلف</label><input id="f-auteur" type="search" placeholder="مثلا: طه حسين" value="${esc(S.auteur)}" autocomplete="off"></div>
        <div><label for="f-cat">القسم</label><select id="f-cat"><option value="">كل الأقسام</option>${cats}</select></div>
        <div><label for="f-fam">العائلة</label><select id="f-fam"><option value="">كل العائلات</option>${X.ordreFam.map(f => `<option ${S.famille === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></div>
        <div><label for="f-lg">اللغة</label><select id="f-lg"><option value="">كل اللغات</option>${D.langues.map(l => `<option value="${esc(l.langue)}" ${S.langue === l.langue ? 'selected' : ''}>${esc(l.langue_ar)}</option>`).join('')}</select></div>
        <div><button class="btn" id="f-ok" type="submit">بحث</button></div>
      </form>
      <div class="actions" style="margin-bottom:0"><span class="meta">أمثلة:</span>
        <button class="pastille" data-ex="t:الايام|a:طه حسين">الايام · طه حسين</button>
        <button class="pastille" data-ex="t:|a:اجاثا كريستى">اجاثا كريستى</button>
        <button class="pastille" data-ex="t:810.775|a:">810.775</button>
        <button class="pastille" data-ex="t:|a:" id="f-vider">مسح البحث</button></div>
    </section>
    <section class="carte" style="margin-top:16px" aria-live="polite"><div id="resultats"></div></section>`;
  const $ = s => document.getElementById(s);
  let minuteur = null;
  const lancer = () => { S.titre = $('f-titre').value; S.auteur = $('f-auteur').value; S.limite = 50; resultats(); };
  ['f-titre', 'f-auteur'].forEach(i => $(i).addEventListener('input', () => { clearTimeout(minuteur); minuteur = setTimeout(lancer, 180); }));
  $('form').addEventListener('submit', lancer);
  $('f-cat').addEventListener('change', e => maj({ categorie: e.target.value || null, famille: e.target.value ? X.famDeCat.get(e.target.value) : S.famille }));
  $('f-fam').addEventListener('change', e => maj({ famille: e.target.value || null, categorie: e.target.value && S.categorie && X.famDeCat.get(S.categorie) !== e.target.value ? null : S.categorie }));
  $('f-lg').addEventListener('change', e => maj({ langue: e.target.value || null }));
  document.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => {
    const [t, a] = b.dataset.ex.split('|').map(s => s.slice(2));
    $('f-titre').value = t; $('f-auteur').value = a;
    if (b.id === 'f-vider') { S.categorie = S.famille = S.langue = null; rendreSelection(); $('f-cat').value = $('f-fam').value = $('f-lg').value = ''; }
    lancer();
  }));
  resultats();
}
function resultats() {
  const el = document.getElementById('resultats'); if (!el) return;
  const r = chercher();
  const titres = new Set(r.map(b => b.titre_oeuvre + '|' + b.volume)).size;
  const aff = r.slice(0, S.limite);
  el.innerHTML = `<p class="compte">عدد النسخ: <b>${num(fN(r.length))}</b> · عدد العناوين: <b>${num(fN(titres))}</b> ${r.length > aff.length ? `· تُعرض أول ${num(fN(aff.length))}` : ''}</p>
    ${r.length ? `<div class="defile"><table class="tab cartes"><thead><tr><th>رقم التصنيف</th><th>العنوان</th><th>المؤلف</th><th>القسم</th><th>نسخ العنوان</th></tr></thead><tbody>
    ${aff.map(b => `<tr><td class="cote" data-l="رقم التصنيف"><b>${esc(b.book_id)}</b></td><td data-l="العنوان">${esc(b.title) || '<span style="color:#64748b">(بلا عنوان)</span>'}${b.a_verifier ? ` <span style="color:${C.alerte};font-size:13px" title="${esc(b.motif_ar)}">⚠ تحتاج مراجعة</span>` : ''}</td>
      <td data-l="المؤلف">${esc(b.auteur_reference) || '<span style="color:#64748b">غير مذكور</span>'}${b.author && b.author !== b.auteur_reference ? ` <small style="color:#64748b">(${esc(b.author)})</small>` : ''}</td>
      <td data-l="القسم">${esc(b.categorie_ar)}</td><td data-l="نسخ العنوان">${num(fN(b.exemplaires_du_titre))}</td></tr>`).join('')}</tbody></table></div>
    ${r.length > aff.length ? `<div class="actions"><button class="btn secondaire" id="plus">عرض ${num(fN(Math.min(100, r.length - aff.length)))} نتيجة أخرى</button></div>` : ''}`
    : '<p>لا توجد نتيجة. جرّبوا كلمة واحدة من العنوان، أو اسم المؤلف وحده، أو أزيلوا تحديد القسم.</p>'}`;
  const p = document.getElementById('plus'); if (p) p.addEventListener('click', () => { S.limite += 100; resultats(); });
}

// ================================================================== PAGE 7 · الجودة
function pageQualite() {
  const an = D.anomalies, tot = X.K.exemplaires;
  const motifs = d3.rollups(an, v => v.length, d => d.motif_verification).sort((a, b) => b[1] - a[1]);
  const m0 = motifs[0];
  const apc = D.anomalies_par_categorie;
  const cols = motifs.map(m => m[0]);
  const lignes = apc.map(r => ({ cat: r.categorie_ar, v: cols.map(c => r[c] || 0), t: d3.sum(cols, c => r[c] || 0) })).filter(r => r.t > 0).sort((a, b) => b.t - a.t);
  const maxC = d3.max(lignes, l => d3.max(l.v)) || 1;
  const coulC = v => v === 0 ? '#fff' : SEQ[Math.min(4, 1 + Math.floor((v / maxC) * 3.999))];
  const liste = an.filter(a => (!S.motif || a.motif_verification === S.motif) && !attenue(a)).sort((a, b) => d3.ascending(a.categorie_ar, b.categorie_ar) || d3.ascending(a.id_unique, b.id_unique));
  const j = D.journal_nettoyage;
  const regle = r => { const k = String(r).split(' ')[0]; return REGLES_AR[k] ? `${REGLES_AR[k]} <small class="num" style="color:#64748b">(${esc(k)})</small>` : esc(r); };
  document.getElementById('contenu').innerHTML = `
    <h1 class="page-titre">${num(fN(an.length))} بطاقة تحتاج مراجعة، ${fraction(m0[1] / an.length) ? fraction(m0[1] / an.length) + 'ها' : num(fP(m0[1] / an.length, 0)) + ' منها'}: ${esc(X.motifAr[m0[0]] || m0[0])}</h1>
    <p class="page-question">${PAGES[6].q}</p>
    <div class="tuiles">
      <div class="tuile alerte"><div class="valeur">${num(fN(an.length))}</div><div class="libelle">بطاقة تحتاج مراجعة</div><div class="contexte">من ${num(fN(tot))} نسخة، أي ${num(fP(an.length / tot))} من الفهرس</div></div>
      <div class="tuile"><div class="valeur">${num(fN(m0[1]))}</div><div class="libelle">${esc(X.motifAr[m0[0]] || m0[0])}</div><div class="contexte">أول سبب، ${num(fP(m0[1] / an.length, 0))} من البطاقات${m0[0] === 'auteur/titre décalés' ? ': إدخال منزاح في مجموعات متتالية من أرقام التصنيف' : ''}</div></div>
      <div class="tuile"><div class="valeur">${num(fN(j.length))}</div><div class="libelle">تصحيحا آليا</div><div class="contexte">قام بها البرنامج دون خطر، وكلها مسجلة في الأسفل</div></div>
    </div>
    <div class="grille" style="margin-top:16px">
      ${carte('v-motifs', `${esc(X.motifAr[m0[0]] || m0[0])}: ${num(fN(m0[1]))} بطاقة من ${num(fN(an.length))}`, 'عدد البطاقات حسب سبب المراجعة · اضغطوا على سبب لتصفية القائمة', 'c5')}
      ${carte('v-chaleur', lignes.length ? `${esc(lignes[0].cat)} أكثر الأقسام حاجة إلى المراجعة: ${num(fN(lignes[0].t))} بطاقة` : 'لا بطاقات', 'عدد البطاقات حسب القسم والسبب (الأقسام التي فيها بطاقة واحدة على الأقل) · اضغطوا على خانة للتصفية', 'c7')}
      <section class="carte c12"><h3>قائمة البطاقات التي يجب تصحيحها: ${num(fN(liste.length))} بطاقة${S.motif || S.categorie || S.famille ? ' حسب التحديد' : ''}</h3>
        <div class="actions">
          <label for="q-motif">السبب:</label><select id="q-motif"><option value="">كل الأسباب</option>${motifs.map(m => `<option value="${esc(m[0])}" ${S.motif === m[0] ? 'selected' : ''}>${esc(X.motifAr[m[0]] || m[0])} (${fN(m[1])})</option>`).join('')}</select>
          <label for="q-cat">القسم:</label><select id="q-cat"><option value="">كل الأقسام</option>${lignes.map(l => `<option ${S.categorie === l.cat ? 'selected' : ''}>${esc(l.cat)}</option>`).join('')}</select>
          <button class="btn" id="exp-an">تنزيل القائمة (CSV)</button>
        </div>
        <p class="meta">عند فتح الملف في جدول بيانات، اختاروا نوع «نص» لعمود رقم التصنيف حتى لا يصبح 840.10 هو 840.1.</p>
        <div class="haut-max"><table class="tab cartes"><thead><tr><th>رقم التصنيف</th><th>القسم</th><th>السبب</th><th>المؤلف المسجل</th><th>العنوان المسجل</th></tr></thead><tbody>
        ${liste.map(a => `<tr><td class="cote" data-l="رقم التصنيف"><b>${esc(a.id_unique)}</b></td><td data-l="القسم">${esc(a.categorie_ar)}</td><td data-l="السبب" style="color:${C.alerte}">${esc(a.motif_ar)}</td><td data-l="المؤلف">${esc(a.author) || '—'}</td><td data-l="العنوان">${esc(a.title) || '—'}</td></tr>`).join('')}
        </tbody></table></div>
      </section>
      <section class="carte c12"><h3>سجل التصحيحات الآلية: ${num(fN(j.length))} تصحيحا، كلها قابلة للتراجع</h3>
        <p class="sous">ما صحّحه برنامج التحضير (prep.py) تلقائيا، لأنه لا خطر فيه. أما البطاقات أعلاه فلا يمكن تصحيحها دون الرجوع إلى الكتاب نفسه.</p>
        <div class="haut-max"><table class="tab cartes"><thead><tr><th>رقم التصنيف</th><th>الخانة</th><th>قبل</th><th>بعد</th><th>القاعدة</th></tr></thead><tbody>
        ${j.map(r => `<tr><td class="cote" data-l="رقم التصنيف">${esc(r.book_id)}</td><td data-l="الخانة">${CHAMP_AR[r.champ] || esc(r.champ)}</td><td data-l="قبل"><s style="color:#64748b">${esc(r.avant)}</s></td><td data-l="بعد">${esc(r.apres) || '<i>(فارغ)</i>'}</td><td data-l="القاعدة">${regle(r.regle)}</td></tr>`).join('')}
        </tbody></table></div>
      </section>
    </div>`;
  barres(document.getElementById('v-motifs'), motifs.map((m, i) => ({
    lab: X.motifAr[m[0]] || m[0], v: m[1], couleur: i === 0 ? C.petrole : C.clair, motif: m[0], attenue: S.motif && S.motif !== m[0], choisi: S.motif === m[0],
    valHtml: `${num(fN(m[1]))} <small>· ${num(fP(m[1] / an.length, 0))}</small>`
  })), { lab: 170, part: 55, onClick: d => maj({ motif: S.motif === d.motif ? null : d.motif }) });
  const ch = document.getElementById('v-chaleur'); ch.classList.add('defile');
  ch.innerHTML = `<table class="chaleur"><thead><tr><th></th>${cols.map(c => `<th>${esc(X.motifAr[c] || c)}</th>`).join('')}<th>المجموع</th></tr></thead><tbody>
    ${lignes.map(l => `<tr class="${S.categorie === l.cat ? 'choisi' : ''}"><th>${esc(l.cat)}</th>${l.v.map((v, i) => `<td class="${v ? '' : 'zero'}" data-c="${esc(l.cat)}" data-m="${esc(cols[i])}" style="background:${coulC(v)};color:${v / maxC > 0.45 ? '#fff' : C.texte}" ${tip(`<b>${esc(l.cat)}</b><br>${esc(X.motifAr[cols[i]] || cols[i])}: ${fN(v)}`)}>${v || ''}</td>`).join('')}<td style="font-weight:700">${num(fN(l.t))}</td></tr>`).join('')}
    </tbody></table>`;
  ch.querySelectorAll('td[data-c]').forEach(td => td.addEventListener('click', () => maj({ categorie: td.dataset.c, motif: td.dataset.m })));
  document.getElementById('q-motif').addEventListener('change', e => maj({ motif: e.target.value || null }));
  document.getElementById('q-cat').addEventListener('change', e => maj({ categorie: e.target.value || null }));
  document.getElementById('exp-an').addEventListener('click', () => telecharger('bitaqat_lil_muraja_fiches_a_verifier.csv',
    liste.map(a => ({ 'رقم التصنيف': a.id_unique, 'القسم': a.categorie_ar, 'السبب': a.motif_ar, 'المؤلف المسجل': a.author, 'العنوان المسجل': a.title, 'التصحيح': '' })),
    ['رقم التصنيف', 'القسم', 'السبب', 'المؤلف المسجل', 'العنوان المسجل', 'التصحيح']));
}

// ------------------------------------------------------------------ rendu
const RENDUS = { synthese: pageSynthese, fonds: pageFonds, usage: pageUsage, temps: pageTemps, rayons: pageRayons, catalogue: pageCatalogue, qualite: pageQualite };
let derniereLargeur = 0;
function rendre() {
  if (!D) return;
  DESSINS = [];
  rendreMenu(); rendreSelection();
  const p = PAGES.find(q => q.id === S.page) || PAGES[0];
  document.title = `${p.ar} · لوحة متابعة مكتبة اقرأ معي`;
  const y = window.scrollY;
  RENDUS[p.id]();
  DESSINS.forEach(f => f());
  derniereLargeur = window.innerWidth;
  window.scrollTo(0, y);
}
function lireAdresse() {
  const id = location.hash.replace('#', '');
  const p = PAGES.find(q => q.id === id) ? id : 'synthese';
  if (p !== S.page) { S.page = p; window.scrollTo(0, 0); }
  rendre();
}
window.addEventListener('hashchange', lireAdresse);
let attente = null;
window.addEventListener('resize', () => {
  clearTimeout(attente);
  attente = setTimeout(() => { if (Math.abs(window.innerWidth - derniereLargeur) > 20) { derniereLargeur = window.innerWidth; DESSINS.forEach(f => f()); } }, 150);
});

(async function demarrer() {
  try {
    D = await charger();
    X = deriver(D);
    rendrePied();
    const id = location.hash.replace('#', '');
    S.page = PAGES.find(q => q.id === id) ? id : 'synthese';
    rendre();
    const t = window.testerNormaliser ? window.testerNormaliser() : [];
    const ko = t.filter(c => !c.ok);
    if (ko.length) console.warn('normaliser() : cas en échec', ko); else console.info(`normaliser() : ${t.length} cas OK`);
  } catch (e) {
    console.error(e);
    document.getElementById('contenu').innerHTML = `<div class="erreur"><b>تعذّر تحميل البيانات.</b><br>تأكدوا من وجود ملفات <span class="num">data/*.csv</span> بجانب الصفحة، أو شغّلوا <span class="num">python mettre_a_jour.py</span> من جديد (انظروا دليل LISEZMOI).<br><small class="num">${esc(e.message)}</small></div>`;
  }
})();
