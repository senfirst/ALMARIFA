// Mode réel : actif seulement si config.js renseigne API_URL. Sinon le site reste en démo.
(function () {
  var C = window.CFG || {};
  if (!C.API_URL) { $('#demo').hidden = false; return; }
  var tok = '', BL = [], YEAR = '';
  NAMES.S1 = 'Premier semestre'; NAMES.S2 = 'Deuxième semestre';
  function fmtD(d) { return d ? String(d).split('-').reverse().join('/') : ''; }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { return v == null ? '–' : Number(v).toFixed(2); };
  function call(body) {
    return fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.ANON_KEY, Authorization: 'Bearer ' + C.ANON_KEY, 'x-parent-token': tok }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Erreur. Réessayez.'); e.status = r.status; throw e; } return j; }); });
  }
  $('#f1').onsubmit = function (e) {
    e.preventDefault(); var m = $('#m1'); m.className = 'msg';
    call({ action: 'login', name: $('#nom').value, matricule: $('#mat').value, code: $('#code').value }).then(function (r) {
      tok = r.token; BL = r.bulletins; YEAR = r.year; S.auth = true;
      var ids = $$('#v-list .id b');
      [r.student.name, r.student.matricule, r.student.classe, r.year].forEach(function (v, i) { ids[i].textContent = v; });
      render(); show('v-list');
    }).catch(function (er) { m.className = 'msg er'; m.textContent = er.status ? er.message : 'Connexion impossible. Vérifiez votre réseau.'; });
  };
  function render() {
    var h = '';
    ['T1', 'T2', 'T3', 'S1', 'S2'].filter(function (k) { return k[0] === 'T' || BL.some(function (b) { return b.period === k; }); }).forEach(function (k) {
      var ok = BL.some(function (b) { return b.period === k; });
      h += '<div class="card"><span class="tag' + (ok ? '' : ' off') + '">' + (ok ? 'Publié' : 'Pas encore disponible') + '</span><h3>' + NAMES[k] + '</h3><small style="color:var(--mu)">Année scolaire ' + esc(YEAR) + '</small>' +
        (ok ? '<div class="acts"><button class="btn sm" data-open="' + k + '" type="button">Consulter</button><button class="btn alt" data-pdf="' + k + '" type="button">Télécharger en PDF</button></div>'
          : '<p class="note">L’administration publiera ce bulletin dès sa validation.</p>') + '</div>';
    });
    $('#cards').innerHTML = h;
  }
  function fmt(v) { return v == null ? '–' : String(v).replace('.', ','); }
  var DEF_ENT = ['MINISTÈRE DE L’ÉDUCATION', 'IA RUFISQUE – IEF SANGALKAM', 'Tél. : 77 403 64 24'];
  function tpl(b, k) {
    var st = b.student, tc = 0, rows = b.subjects.map(function (s) {
      tc += Number(s.coef);
      var ex = (s.exams || []).map(function (e) { return esc(e.label) + ' : ' + fmt(e.note) + '/' + esc(e.max); }).join('<br>');
      return '<tr><td>' + esc(s.name) + '</td><td class="n">' + esc(s.coef) + '</td><td>' + ex + '</td><td class="n">' + num(s.avg) + '</td><td>' + esc(s.comment) + '</td></tr>';
    }).join('');
    var ent = b.entete && b.entete.length ? b.entete : DEF_ENT, rk = b.show_rank !== false, sx = st.sexe === 'M' ? 'Masculin' : st.sexe === 'F' ? 'Féminin' : '';
    return '<div class="ent">' + ent.map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>' +
      '<div class="hd"><img src="' + $('.bar img').src + '" alt=""><div><h2>INSTITUT AL MAARIFA THIERNO DJIBRIL OUSMANE BA</h2><p>L’excellence au service de la réussite</p></div></div>' +
      '<h3>BULLETIN DE NOTES – ' + NAMES[k].toUpperCase() + ' – ANNÉE SCOLAIRE ' + esc(b.year) + '</h3>' +
      '<table><tr><td><b>Élève :</b> ' + esc(st.name) + '</td><td><b>Matricule :</b> ' + esc(st.matricule) + '</td></tr><tr><td><b>Classe :</b> ' + esc(st.classe) + '</td><td><b>Code famille :</b> ' + esc(b.code_famille || '') + '</td></tr>' +
      '<tr><td><b>Effectif :</b> ' + esc(st.effectif) + ' élèves</td><td>' + (st.birth ? '<b>Né(e) le :</b> ' + esc(fmtD(st.birth)) : '') + (sx ? (st.birth ? ' · ' : '') + '<b>Sexe :</b> ' + sx : '') + '</td></tr></table>' +
      '<table><thead><tr><th>Matière</th><th>Coef.</th><th>Notes obtenues / barème</th><th>Moyenne /20</th><th>Appréciation</th></tr></thead><tbody>' + rows +
      '<tr class="tot"><td>Moyenne générale</td><td class="n">' + tc + '</td><td></td><td class="n">' + num(b.general) + '/20</td><td>' + (rk ? 'Rang : ' + esc(b.rank) + ' sur ' + esc(st.effectif) : '') + (b.mention ? (rk ? '<br>' : '') + esc(b.mention) : '') + '</td></tr></tbody></table>' +
      '<div class="g2"><div><b>Absences et retards</b><table><tr><th>Absences justifiées</th><td class="n">' + esc(b.absences.justified) + '</td></tr><tr><th>Absences injustifiées</th><td class="n">' + esc(b.absences.unjustified) + '</td></tr><tr><th>Retards</th><td class="n">' + esc(b.absences.late) + '</td></tr></table></div>' +
      '<div class="box"><b>Décision du conseil de classe</b><br>' + esc(b.decision) + '<br><br><b>Observations du directeur</b><br>' + esc(b.observation) + '</div></div>' +
      '<div class="sig"><div style="text-align:center">Le responsable légal<div style="height:70px"></div>Signature</div><div class="stamp">Cachet de l’établissement</div><div style="text-align:center">Le Directeur<div style="height:70px"></div>Signature</div></div>';
  }
  function open(k, print) {
    call({ action: 'bulletin', period: k }).then(function (b) {
      $('#sheet').innerHTML = tpl(b, k); show('v-sheet');
      if (print) setTimeout(function () { window.print(); }, 400);
    }).catch(function (er) {
      toast(er.message); if (er.status === 401 && /expir/i.test(er.message)) { S.auth = false; show('v-home'); }
    });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.open) open(t.dataset.open, false);
    if (t.dataset.pdf) open(t.dataset.pdf, true);
    if (t.id === 'nav-out') tok = '';
  });
  var dl = $('[data-dl]'); if (dl) dl.onclick = function () { window.print(); };
})();
