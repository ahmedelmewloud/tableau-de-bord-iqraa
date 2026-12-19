/* normaliser() : la même règle que prep.py, réécrite en JavaScript.
   Python :  NFKC → supprime le tashkil et la tatweel → أإآٱ→ا, ى→ي, ة→ه, ؤ→و, ئ→ي
             → toute ponctuation devient une espace → espaces réduites → minuscules. */
(function (global) {
  var TASHKIL = /[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g;
  function normaliser(texte) {
    var s = String(texte == null ? '' : texte).normalize('NFKC');
    s = s.replace(TASHKIL, '');
    s = s.replace(/[أإآٱ]/g, 'ا');
    s = s.replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    // Python [^\w\s] : \w = lettres, chiffres et _ (Unicode)
    s = s.replace(/[^\p{L}\p{N}_\s]/gu, ' ');
    return s.replace(/\s+/g, ' ').trim().toLowerCase();
  }
  // Les mêmes cas que dans prep.py et le notebook : chaque paire doit donner la même clé.
  var CAS = [
    ['اجاثا كريستى', 'أجاثا كريستي'],
    ['أَجَاثَا كْرِيسْتِي', 'اجاثا كريستي'],
    ['الايام', 'الأيام'],
    ['طه حسين', 'طـه حُسين'],
    ['مكتبة', 'مكتبه'],
    ['مسؤول', 'مسوول'],
    ['شاطئ', 'شاطي'],
    ['ابن تيميه', 'ابن تيمية'],
    ['Le Petit Prince', 'le petit  prince'],
    ['د. علي محمد الصلابي', 'د علي محمد الصلابي']
  ];
  function tester() {
    return CAS.map(function (c) { return { a: c[0], b: c[1], na: normaliser(c[0]), nb: normaliser(c[1]), ok: normaliser(c[0]) === normaliser(c[1]) }; });
  }
  global.normaliser = normaliser;
  global.testerNormaliser = tester;
})(typeof window !== 'undefined' ? window : globalThis);
