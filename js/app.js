/* Le Mystère d'Anaïs — moteur du calendrier */
(() => {
'use strict';

const ANNEE = 2026;
const DECEMBRE = 11;
const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, html) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const params = new URLSearchParams(location.search);

/* ---------- Contenu (encodé pour éviter les spoilers dans le code source) ---------- */
function decoder(b64) {
  const k = 'anais-noel';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) ^ k.charCodeAt(i % k.length);
  return new TextDecoder().decode(bytes);
}
new Function(decoder(window.__D))();
const C = window.CONTENU;

/* ---------- Mode aperçu (pour toi) ---------- */
const APERCU = params.get('apercu') === C.config.codeApercu;
const CLE = APERCU ? 'mystere-anais-apercu' : 'mystere-anais';
if (APERCU && params.has('reset')) {
  try { localStorage.removeItem('mystere-anais-apercu'); localStorage.removeItem('mystere-anais'); } catch (e) {}
  params.delete('reset');
  history.replaceState(null, '', location.pathname + '?' + params.toString());
}

function jourActuel() {
  if (APERCU) {
    const j = parseInt(params.get('jour') ?? '24', 10);
    return Math.max(0, Math.min(24, isNaN(j) ? 24 : j));
  }
  const d = new Date();
  if (d.getFullYear() > ANNEE) return 24;
  if (d.getFullYear() < ANNEE || d.getMonth() < DECEMBRE) return 0;
  return Math.min(24, d.getDate());
}
function cleDuJour() {
  if (APERCU) return 'apercu-' + jourActuel();
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

/* ---------- Sauvegarde ---------- */
const S = Object.assign(
  { ouvertes: {}, resolues: {}, essais: {}, wordle: {}, devinettes: [], refus: 0, theme: 'feerique' },
  (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } })()
);
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) {} }

/* ---------- Textes des deux ambiances ---------- */
const T = {
  feerique: {
    kicker: "Calendrier de l'Avent",
    titre: "Le Mystère d'Anaïs",
    sous: "Chaque jour de décembre, une fenêtre s'éclaire et révèle un indice sur ton cadeau. Le 24, tout s'illumine.",
    agent: '',
    progLabel: 'Le voile se lève…',
    bouton: "Je pense que c'est…",
    carnet: 'Indices recueillis',
    devinettes: 'Tes intuitions',
    item: (n) => 'Jour ' + n,
    aOuvrir: 'À ouvrir',
    ouverte: (j) => j.categorie,
    fermee: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    refus: [
      "Patience… cette fenêtre ne s'ouvre que le {d} décembre ✨",
      'Hé ! Pas de triche, petite curieuse. Rendez-vous le {d} décembre.',
      'La magie de Noël garde cette fenêtre fermée jusqu’au {d} décembre.',
      "J'ai tout vu 👀 Le {d} décembre, pas avant !"
    ],
    vide: 'Aucun indice pour l’instant. Ouvre ta première fenêtre !',
    enCours: 'Mystère en cours de résolution…',
    bravo: 'Bien joué !',
    couleurs: ['#F2C66D', '#9CC7FF', '#FFFFFF', '#EAF1FF', '#F7A8C4']
  },
  dossier: {
    kicker: 'Dossier N° 24-12 · Opération Noël',
    titre: 'Mission : identifier le cadeau',
    sous: '',
    agent: '<span>Agent : <strong>Anaïs Saintpierre</strong></span><span>Accréditation : <strong>Niveau Cœur</strong></span><span>Échéance : <strong>24/12, 00h00</strong></span>',
    progLabel: 'du mystère élucidé',
    bouton: 'SOUMETTRE MA DÉDUCTION',
    carnet: 'Rapport · pièces à conviction',
    devinettes: 'Déductions soumises',
    item: (n) => 'Pièce #' + n,
    aOuvrir: 'À ouvrir ▸',
    ouverte: () => 'Classé',
    fermee: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Scellé',
    refus: [
      'ACCÈS REFUSÉ. Dossier scellé jusqu’au {d}/12.',
      'Tentative d’effraction détectée, agent Saintpierre. Revenez le {d} décembre.',
      'Niveau d’accréditation insuffisant avant le {d} décembre.',
      'Cette tentative a été consignée dans votre dossier. 😏'
    ],
    vide: 'Aucune pièce versée au dossier. Ouvrez la première chemise.',
    enCours: 'Analyse en cours…',
    bravo: 'Pièce élucidée',
    couleurs: ['#A3221B', '#2B2620', '#E3CF9F', '#FFFFFF', '#6B5A3A']
  }
};
const th = () => T[S.theme] || T.feerique;

/* ---------- Utilitaires ---------- */
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function correspond(saisie, liste) {
  const s = norm(saisie);
  if (!s) return false;
  return liste.some((r) => {
    const x = norm(r);
    return s === x || s.replace(/ /g, '') === x.replace(/ /g, '') || (x.length >= 4 && (' ' + s + ' ').includes(' ' + x + ' '));
  });
}
const hasard = (arr) => arr[Math.floor(Math.random() * arr.length)];
const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('visible'), 3200);
}

/* ---------- Rendu principal ---------- */
function appliquerTheme() {
  document.body.className = 'theme-' + S.theme;
  document.querySelectorAll('.switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === S.theme)));
  document.querySelector('meta[name="theme-color"]').content = S.theme === 'dossier' ? '#2E2721' : '#0C1633';
  const t = th();
  $('#kicker').textContent = t.kicker;
  $('#titre').textContent = t.titre;
  $('#sous').textContent = t.sous;
  $('#agent').innerHTML = t.agent;
  $('#progLabel').textContent = t.progLabel;
  $('#btnDeviner').textContent = t.bouton;
  $('#btnDevinerM').textContent = t.bouton;
  $('#carnetTitre').textContent = t.carnet;
  neige.basculer(S.theme === 'feerique');
}

function renderGrille() {
  const J = jourActuel();
  const g = $('#grille');
  g.innerHTML = '';
  C.jours.forEach((j) => {
    const n = j.n;
    let etat, etiq;
    if (n > J) { etat = 'fermee'; etiq = th().fermee; }
    else if (S.ouvertes[n]) { etat = 'ouverte'; etiq = th().ouverte(j); }
    else { etat = 'jour'; etiq = th().aOuvrir; }
    const b = el('button', {
      type: 'button',
      class: 'case ' + etat,
      'aria-label': th().item(n) + (etat === 'fermee' ? ' — verrouillé' : etat === 'jour' ? ' — à ouvrir' : ' — déjà ouvert'),
      onclick: () => clicCase(n, etat)
    }, '<span class="onglet" aria-hidden="true"></span><span class="num">' + n + '</span><span class="etiquette">' + etiq + '</span>');
    g.appendChild(b);
  });
}

function renderProgression() {
  const nb = Object.keys(S.resolues).length;
  const p = Math.round(Math.min(24, nb) / 24 * 100);
  $('#pct').textContent = p + ' %';
  $('#barre').style.width = p + '%';
  const J = jourActuel();
  let note = '';
  if (J === 0) note = "L'enquête commence le 1er décembre.";
  else if (J >= 24) note = 'Plus besoin de deviner : tout est dans la case 24.';
  else if (S.devinettes.some((d) => d.cle === cleDuJour())) note = 'Tentative du jour utilisée · reviens demain';
  else note = "1 tentative par jour · disponible aujourd'hui";
  $('#noteDeviner').textContent = note;
}

function renderCarnet() {
  const J = jourActuel();
  const liste = $('#carnetListe');
  liste.innerHTML = '';
  const ouverts = C.jours.filter((j) => j.n <= J && S.ouvertes[j.n] && j.type !== 'revelation');
  if (!ouverts.length) {
    liste.appendChild(el('div', { class: 'entree vide' }, '<span class="t">' + th().vide + '</span>'));
  }
  ouverts.forEach((j) => {
    const res = S.resolues[j.n];
    liste.appendChild(el('div', { class: 'entree' + (res ? '' : ' vide') },
      '<span class="k">' + th().item(j.n) + ' · ' + j.categorie + '</span><span class="t">' + (res ? j.resume : th().enCours) + '</span>'));
  });
  const dl = $('#devinettesListe');
  dl.innerHTML = '';
  $('#devinettesTitre').textContent = S.devinettes.length ? th().devinettes : '';
  S.devinettes.slice().reverse().forEach((d) => {
    dl.appendChild(el('div', { class: 'entree' },
      '<span class="k">' + th().item(d.jour) + '</span><span class="t">« ' + echapper(d.texte) + ' » → <span class="verdict v-' + d.niveau + '">' + NIVEAUX[d.niveau].label + '</span></span>'));
  });
}
const echapper = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderCompte() {
  const J = jourActuel();
  const c = $('#compte');
  if (APERCU || J >= 24) { c.textContent = ''; return; }
  const maintenant = new Date();
  const cible = J === 0 ? new Date(ANNEE, DECEMBRE, 1) : new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 1);
  let s = Math.max(0, Math.floor((cible - maintenant) / 1000));
  const jj = Math.floor(s / 86400); s -= jj * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60);
  const duree = (jj ? jj + ' j ' : '') + h + ' h ' + String(m).padStart(2, '0') + ' min';
  c.textContent = (J === 0 ? 'La première case s’ouvre dans ' : 'Prochaine case dans ') + duree;
}

let dernierJour = jourActuel();
function tout() {
  appliquerTheme();
  renderGrille();
  renderProgression();
  renderCarnet();
  renderCompte();
}
setInterval(() => {
  const j = jourActuel();
  if (j !== dernierJour) { dernierJour = j; tout(); }
  else renderCompte();
}, 20000);

/* ---------- Ouverture d'une case ---------- */
function clicCase(n, etat) {
  if (etat === 'fermee') {
    S.refus = (S.refus || 0) + 1; sauver();
    const t = th();
    const msg = S.refus % 4 === 0 ? t.refus[3] : hasard(t.refus.slice(0, 3));
    toast(msg.replace('{d}', n));
    return;
  }
  const premier = !S.ouvertes[n];
  if (premier) { S.ouvertes[n] = true; sauver(); confettis(40); }
  ouvrirModal(n);
  renderGrille(); renderCarnet();
}

const modal = $('#modal');
const nettoyages = [];
function fermerModal() { if (modal.open) modal.close(); }
modal.addEventListener('close', () => {
  while (nettoyages.length) nettoyages.pop()();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
});
modal.addEventListener('click', (e) => { if (e.target === modal) fermerModal(); });
$('#fermer').addEventListener('click', fermerModal);

function ouvrirModal(n) {
  const j = C.jours[n - 1];
  const box = $('#modalContenu');
  box.innerHTML = '';
  box.appendChild(el('p', { class: 'm-kicker' }, th().item(n) + ' · ' + j.categorie));
  if (j.titre) box.appendChild(el('h2', { class: 'm-titre' }, j.titre));
  if (j.texte) box.appendChild(el('p', { class: 'm-texte' }, j.texte));
  const deja = !!S.resolues[n];
  const resoudre = (revele) => {
    if (S.resolues[n]) return;
    S.resolues[n] = true; sauver();
    afficherBravo(box, j, revele);
    if (!revele) confettis(120);
    renderProgression(); renderCarnet();
  };
  (JEUX[j.type] || JEUX.douceur)(j, box, resoudre, deja);
  if (deja && j.type !== 'douceur' && j.type !== 'revelation') afficherBravo(box, j, false);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}

function afficherBravo(box, j, revele) {
  if (box.querySelector('.bravo')) return;
  const rep = j.reponseAffichee || (j.reponses && j.reponses[0]) || j.mot || '';
  const html = '<span class="tampon-ok">' + (revele ? 'Réponse' : th().bravo) + '</span><br>' +
    (revele && rep ? 'C’était : <strong>' + rep + '</strong>. ' : '') + (j.bravo || '');
  box.appendChild(el('div', { class: 'bravo' }, html));
  box.querySelectorAll('.zone-jeu').forEach((z) => z.remove());
}

/* ---------- Mini-jeux ---------- */
function widgetReponse(j, box, resoudre) {
  const zone = el('div', { class: 'zone-jeu', style: 'display:flex;flex-direction:column;gap:12px' });
  if (j.question) zone.appendChild(el('p', { class: 'question' }, j.question));
  const form = el('form', { class: 'form-rep', autocomplete: 'off' });
  const input = el('input', { type: 'text', 'aria-label': 'Ta réponse', placeholder: 'Ta réponse…', autocapitalize: 'off', spellcheck: 'false' });
  form.appendChild(input);
  form.appendChild(el('button', { type: 'submit' }, 'Valider'));
  const msg = el('p', { class: 'msg', role: 'status' });
  zone.appendChild(form);
  zone.appendChild(msg);
  const MAUVAIS = ['Hmm… non, pas tout à fait.', 'Raté ! Essaie encore.', 'Pas ça… relis bien la question !','Non non non 😄'];
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    if (correspond(input.value, j.reponses)) { resoudre(false); return; }
    S.essais[j.n] = (S.essais[j.n] || 0) + 1; sauver();
    msg.className = 'msg ko'; msg.textContent = hasard(MAUVAIS);
    form.classList.remove('secoue'); void form.offsetWidth; form.classList.add('secoue');
    input.select();
    majAides();
  });
  function majAides() {
    const n = S.essais[j.n] || 0;
    if (n >= 2 && j.indice && !zone.querySelector('.indice')) zone.appendChild(el('p', { class: 'indice' }, '💡 ' + j.indice));
    if (n >= 4 && !zone.querySelector('.btn-lien')) zone.appendChild(el('button', { type: 'button', class: 'btn-lien', onclick: () => resoudre(true) }, 'Je donne ma langue au chat'));
  }
  majAides();
  box.appendChild(zone);
  setTimeout(() => { if (window.matchMedia('(pointer: fine)').matches) input.focus(); }, 80);
}

function widgetQcm(j, box, resoudre) {
  const zone = el('div', { class: 'zone-jeu', style: 'display:flex;flex-direction:column;gap:12px' });
  if (j.question) zone.appendChild(el('p', { class: 'question' }, j.question));
  const grille = el('div', { class: 'qcm' });
  const msg = el('p', { class: 'msg', role: 'status' });
  j.options.forEach((opt, i) => {
    const b = el('button', { type: 'button' }, opt);
    b.addEventListener('click', () => {
      if (i === j.bonne) { b.classList.add('juste'); setTimeout(() => resoudre(false), 450); }
      else { b.classList.add('faux'); b.disabled = true; msg.className = 'msg ko'; msg.textContent = hasard(['Non !', 'Perdu, essaie encore.', 'Pas du tout 😄']); }
    });
    grille.appendChild(b);
  });
  zone.appendChild(grille);
  zone.appendChild(msg);
  box.appendChild(zone);
}

function imageIllus(j, flou) {
  const d = el('div', { class: 'illus' });
  const img = el('img', { src: svgUrl(C.images[j.image]), alt: 'Illustration mystère' });
  if (flou) img.style.filter = 'blur(' + flou + 'px)';
  d.appendChild(img);
  return d;
}

const JEUX = {
  enigme(j, box, resoudre, deja) { if (!deja) widgetReponse(j, box, resoudre); },

  qcm(j, box, resoudre, deja) { if (!deja) widgetQcm(j, box, resoudre); },

  rebus(j, box, resoudre, deja) {
    box.appendChild(el('div', { class: 'rebus', role: 'img', 'aria-label': 'Rébus' }, j.emojis));
    if (deja) return;
    j.options ? widgetQcm(j, box, resoudre) : widgetReponse(j, box, resoudre);
  },

  code(j, box, resoudre, deja) {
    box.appendChild(el('div', { class: 'code-secret', role: 'img', 'aria-label': 'Message codé' }, j.code));
    if (j.aide) box.appendChild(el('p', { class: 'm-texte', style: 'text-align:center;font-size:14px' }, j.aide));
    if (!deja) widgetReponse(j, box, resoudre);
  },

  carte(j, box, resoudre, deja) {
    box.appendChild(el('div', { class: 'carte' }, C.images[j.image]));
    if (j.infos) box.appendChild(el('ul', { class: 'puces' }, j.infos.map((i) => '<li>' + i + '</li>').join('')));
    if (!deja) widgetQcm(j, box, resoudre);
  },

  douceur(j, box, resoudre) {
    box.appendChild(el('div', { class: 'lettre' }, j.lettre));
    resoudre(true);
    box.querySelector('.bravo')?.remove();
  },

  flou(j, box, resoudre, deja) {
    let niveau = deja ? 0 : (j.flou || 22);
    const cadre = imageIllus(j, niveau);
    const img = cadre.querySelector('img');
    box.appendChild(cadre);
    if (deja) return;
    const zone = el('div', { class: 'zone-jeu', style: 'display:flex;justify-content:center' });
    const b = el('button', { type: 'button', class: 'btn-sec' }, 'Y voir un peu plus clair');
    b.addEventListener('click', () => {
      niveau = Math.max(0, niveau - 5);
      img.style.filter = niveau ? 'blur(' + niveau + 'px)' : 'none';
      if (!niveau) { b.disabled = true; b.textContent = 'Image nette !'; }
    });
    zone.appendChild(b);
    box.appendChild(zone);
    const orig = resoudre;
    widgetReponse(j, box, (r) => { img.style.filter = 'none'; orig(r); });
  },

  son(j, box, resoudre, deja) {
    const lect = el('div', { class: 'lecteur' });
    const play = el('button', { type: 'button', class: 'play', 'aria-label': 'Écouter' },
      '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>');
    const ondes = el('div', { class: 'ondes', 'aria-hidden': 'true' }, '<span></span>'.repeat(18));
    lect.appendChild(play); lect.appendChild(ondes);
    box.appendChild(lect);
    play.addEventListener('click', () => {
      const duree = jouerSon(j.audio);
      ondes.classList.add('joue');
      setTimeout(() => ondes.classList.remove('joue'), duree);
    });
    if (j.audio.transcription) {
      const t = el('button', { type: 'button', class: 'btn-lien' }, 'Je n’entends rien');
      t.addEventListener('click', () => { t.replaceWith(el('p', { class: 'transcription' }, j.audio.transcription)); });
      box.appendChild(t);
    }
    if (!deja) widgetReponse(j, box, resoudre);
  },

  taquin(j, box, resoudre, deja) {
    if (deja) { box.appendChild(imageIllus(j)); return; }
    const N = j.taille || 3, VIDE = N * N - 1;
    const url = svgUrl(C.images[j.image]);
    let t = [...Array(N * N).keys()];
    const voisins = (p) => {
      const r = Math.floor(p / N), c = p % N, v = [];
      if (r > 0) v.push(p - N); if (r < N - 1) v.push(p + N);
      if (c > 0) v.push(p - 1); if (c < N - 1) v.push(p + 1);
      return v;
    };
    do {
      let vide = t.indexOf(VIDE), prec = -1;
      for (let k = 0; k < 60 * N; k++) {
        const opts = voisins(vide).filter((x) => x !== prec);
        const p = hasard(opts);
        [t[vide], t[p]] = [t[p], t[vide]];
        prec = vide; vide = p;
      }
    } while (t.every((v, i) => v === i));
    const zone = el('div', { class: 'zone-jeu', style: 'display:flex;flex-direction:column;gap:12px' });
    const plateau = el('div', { class: 'taquin', role: 'group', 'aria-label': 'Puzzle glissant', style: 'grid-template-columns:repeat(' + N + ',1fr)' });
    const coups = el('p', { class: 'msg', style: 'text-align:center' }, 'Touche une pièce voisine de la case vide pour la déplacer.');
    let nb = 0;
    function dessiner() {
      plateau.innerHTML = '';
      t.forEach((v, p) => {
        const b = el('button', { type: 'button', 'aria-label': v === VIDE ? 'Case vide' : 'Pièce ' + (v + 1) });
        if (v === VIDE) b.className = 'vide';
        else {
          b.style.backgroundImage = 'url("' + url + '")';
          b.style.backgroundSize = (N * 100) + '% ' + (N * 100) + '%';
          b.style.backgroundPosition = ((v % N) * 100 / (N - 1)) + '% ' + (Math.floor(v / N) * 100 / (N - 1)) + '%';
        }
        b.addEventListener('click', () => bouger(p));
        plateau.appendChild(b);
      });
    }
    function bouger(p) {
      const vide = t.indexOf(VIDE);
      if (!voisins(vide).includes(p)) return;
      [t[vide], t[p]] = [t[p], t[vide]];
      nb++;
      coups.textContent = nb + ' déplacement' + (nb > 1 ? 's' : '');
      dessiner();
      if (t.every((v, i) => v === i)) {
        zone.remove();
        box.insertBefore(imageIllus(j), box.querySelector('.bravo'));
        resoudre(false);
      }
    }
    dessiner();
    zone.appendChild(plateau);
    zone.appendChild(coups);
    const aide = el('button', { type: 'button', class: 'btn-lien', style: 'align-self:center' }, 'Voir le modèle');
    aide.addEventListener('click', () => {
      const m = zone.querySelector('.modele');
      if (m) { m.remove(); aide.textContent = 'Voir le modèle'; }
      else { zone.insertBefore(el('div', { class: 'modele' }, '<img alt="Modèle" src="' + url + '">'), plateau); aide.textContent = 'Cacher le modèle'; }
    });
    zone.appendChild(aide);
    box.appendChild(zone);
  },

  wordle(j, box, resoudre, deja) {
    const MOT = norm(j.mot).replace(/ /g, '').toUpperCase();
    const L = MOT.length, MAX = 6;
    const essais = S.wordle[j.n] || (S.wordle[j.n] = []);
    let courant = '';
    if (deja) {
      box.appendChild(grilleWordle());
      return;
    }
    const zone = el('div', { class: 'zone-jeu', style: 'display:flex;flex-direction:column;gap:14px' });
    zone.appendChild(el('p', { class: 'question', style: 'text-align:center' }, 'Trouve le mot de ' + L + ' lettres en ' + MAX + ' essais.'));
    let g = grilleWordle();
    zone.appendChild(g);
    const msg = el('p', { class: 'msg', role: 'status', style: 'text-align:center' });
    zone.appendChild(msg);
    const clavier = el('div', { class: 'clavier' });
    zone.appendChild(clavier);
    box.appendChild(zone);
    dessinerClavier();

    function evaluer(mot) {
      const res = Array(L).fill('non');
      const reste = {};
      for (let i = 0; i < L; i++) { if (mot[i] === MOT[i]) res[i] = 'bon'; else reste[MOT[i]] = (reste[MOT[i]] || 0) + 1; }
      for (let i = 0; i < L; i++) { if (res[i] !== 'bon' && reste[mot[i]]) { res[i] = 'mal'; reste[mot[i]]--; } }
      return res;
    }
    function grilleWordle() {
      const w = el('div', { class: 'wordle' });
      for (let r = 0; r < MAX; r++) {
        const ligne = el('div', { class: 'w-ligne', style: 'grid-template-columns:repeat(' + L + ',auto)' });
        const mot = essais[r] || (r === essais.length && typeof courant === 'string' ? courant : '');
        const ev = essais[r] ? evaluer(essais[r]) : null;
        for (let i = 0; i < L; i++) {
          const ch = mot[i] || '';
          ligne.appendChild(el('div', { class: 'w-case' + (ch ? ' plein' : '') + (ev ? ' ' + ev[i] : '') }, ch));
        }
        w.appendChild(ligne);
      }
      return w;
    }
    function redessiner() { const ng = grilleWordle(); g.replaceWith(ng); g = ng; dessinerClavier(); }
    function dessinerClavier() {
      const etat = {};
      const rang = { non: 1, mal: 2, bon: 3 };
      essais.forEach((m) => evaluer(m).forEach((e, i) => { if (!etat[m[i]] || rang[e] > rang[etat[m[i]]]) etat[m[i]] = e; }));
      clavier.innerHTML = '';
      ['AZERTYUIOP', 'QSDFGHJKLM', '⏎WXCVBN⌫'].forEach((rangee) => {
        const l = el('div', { class: 'c-ligne' });
        [...rangee].forEach((k) => {
          const b = el('button', { type: 'button', class: (k === '⏎' || k === '⌫' ? 'large ' : '') + (etat[k] || '') }, k === '⏎' ? 'OK' : k);
          if (k === '⌫') b.setAttribute('aria-label', 'Effacer');
          b.addEventListener('click', () => touche(k));
          l.appendChild(b);
        });
        clavier.appendChild(l);
      });
    }
    function touche(k) {
      if (S.resolues[j.n]) return;
      if (k === '⌫') courant = courant.slice(0, -1);
      else if (k === '⏎') return valider();
      else if (/^[A-Z]$/.test(k) && courant.length < L) courant += k;
      redessiner();
    }
    function valider() {
      if (courant.length < L) { msg.className = 'msg ko'; msg.textContent = 'Il faut ' + L + ' lettres.'; g.classList.remove('secoue'); void g.offsetWidth; g.classList.add('secoue'); return; }
      essais.push(courant); sauver();
      const gagne = courant === MOT;
      courant = '';
      redessiner();
      msg.textContent = '';
      if (gagne) setTimeout(() => resoudre(false), 600);
      else if (essais.length >= MAX) setTimeout(() => resoudre(true), 600);
    }
    const clavierPhysique = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') { e.preventDefault(); touche('⏎'); }
      else if (e.key === 'Backspace') { e.preventDefault(); touche('⌫'); }
      else { const k = norm(e.key).toUpperCase(); if (/^[A-Z]$/.test(k)) touche(k); }
    };
    document.addEventListener('keydown', clavierPhysique);
    nettoyages.push(() => document.removeEventListener('keydown', clavierPhysique));
  },

  revelation(j, box, resoudre, deja) {
    const r = C.revelation;
    const montrer = () => {
      box.querySelector('.cadeau-btn')?.remove();
      box.appendChild(el('div', { class: 'revelation' }, r.html));
      carrousel(box);
      resoudre(true);
      box.querySelector('.bravo')?.remove();
      confettis(260);
      setTimeout(() => confettis(200), 1200);
    };
    if (deja) { box.appendChild(el('div', { class: 'revelation' }, r.html)); carrousel(box); return; }
    const b = el('button', { type: 'button', class: 'cadeau-btn' },
      '<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M12 8c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/></svg><span>' + r.bouton + '</span>');
    b.addEventListener('click', montrer);
    box.appendChild(b);
  }
};

/* ---------- Carrousel photo (écran final) ---------- */
function carrousel(box) {
  const zone = box.querySelector('[data-carrousel]');
  const photos = (C.revelation.photos || []);
  if (!zone || !photos.length) { zone?.remove(); return; }
  zone.innerHTML = '';
  const piste = el('div', { class: 'car-piste' });
  photos.forEach((p, i) => {
    piste.appendChild(el('figure', { class: 'car-diapo' + (p.entiere ? ' entiere' : '') },
      (p.entiere ? '<img class="fond" src="' + p.src + '" alt="" aria-hidden="true">' : '') +
      '<img src="' + p.src + '" alt="' + p.legende.replace(/"/g, '&quot;') + '" loading="' + (i < 2 ? 'eager' : 'lazy') + '" referrerpolicy="no-referrer"' + (p.position ? ' style="object-position:' + p.position + '"' : '') + '>' +
      '<figcaption><span>' + p.legende + '</span>' + (p.credit ? '<small>Photo : ' + p.credit + '</small>' : '') + '</figcaption>'));
  });
  const prec = el('button', { type: 'button', class: 'car-btn car-prec', 'aria-label': 'Photo précédente' }, '‹');
  const suiv = el('button', { type: 'button', class: 'car-btn car-suiv', 'aria-label': 'Photo suivante' }, '›');
  const points = el('div', { class: 'car-points' });
  photos.forEach((_, i) => points.appendChild(el('button', { type: 'button', 'aria-label': 'Photo ' + (i + 1), onclick: () => { stop(); aller(i); } })));
  zone.append(piste, prec, suiv, points);
  let idx = 0, timer;
  const aller = (i) => { idx = (i + photos.length) % photos.length; piste.scrollTo({ left: idx * piste.clientWidth, behavior: 'smooth' }); };
  const maj = () => { idx = Math.round(piste.scrollLeft / piste.clientWidth); [...points.children].forEach((b, i) => b.classList.toggle('actif', i === idx)); };
  const stop = () => clearInterval(timer);
  piste.addEventListener('scroll', maj, { passive: true });
  piste.addEventListener('pointerdown', stop);
  prec.addEventListener('click', () => { stop(); aller(idx - 1); });
  suiv.addEventListener('click', () => { stop(); aller(idx + 1); });
  maj();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => aller(idx + 1), 4500);
  nettoyages.push(stop);
}

/* ---------- Sons ---------- */
let audioCtx;
function ctx() {
  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function cloche(c, f, t, dur, vol) {
  const g = c.createGain();
  g.connect(c.destination);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  [[1, 1], [2, 0.45], [2.76, 0.25], [5.4, 0.08], [0.5, 0.3]].forEach(([m, a]) => {
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'sine'; o.frequency.value = f * m; og.gain.value = a;
    o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.05);
  });
}
function dingDong() {
  const c = ctx(), t = c.currentTime + 0.05;
  cloche(c, 659.25, t, 1.4, 0.25);
  cloche(c, 523.25, t + 0.55, 1.8, 0.25);
  return 1300;
}
function carillon() {
  const c = ctx();
  const F = { E3: 164.81, B3: 246.94, E4: 329.63, 'F#4': 369.99, 'G#4': 415.3 };
  const phrases = [['G#4', 'F#4', 'E4', 'B3'], ['E4', 'G#4', 'F#4', 'B3'], ['E4', 'F#4', 'G#4', 'E4'], ['G#4', 'E4', 'F#4', 'B3']];
  let t = c.currentTime + 0.1;
  phrases.forEach((ph) => {
    ph.forEach((n, i) => { cloche(c, F[n], t, i === 3 ? 2.2 : 1.4, 0.28); t += i === 3 ? 1.05 : 0.52; });
    t += 0.35;
  });
  t += 0.6;
  for (let k = 0; k < 3; k++) { cloche(c, F.E3, t, 3.2, 0.45); t += 1.9; }
  return (t - c.currentTime) * 1000;
}
function parler(texte, lang) {
  if (!('speechSynthesis' in window)) { toast('Ton navigateur ne sait pas lire ce message… clique sur « Je n’entends rien ».'); return 0; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = lang; u.rate = 0.92;
  const voix = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()));
  if (voix) u.voice = voix;
  speechSynthesis.speak(u);
  return texte.length * 75;
}
function jouerSon(a) {
  if (a.type === 'carillon') return carillon();
  const d = a.ding ? dingDong() : 0;
  setTimeout(() => parler(a.texte, a.lang), d);
  return d + a.texte.length * 75;
}
if ('speechSynthesis' in window) speechSynthesis.getVoices();

/* ---------- Devinette du jour ---------- */
const NIVEAUX = {
  froid: { label: 'Froid ❄️', idx: 1 },
  tiede: { label: 'Tiède 🌤️', idx: 2 },
  chaud: { label: 'Chaud 🔥', idx: 3 },
  brulant: { label: 'Brûlant 🔥🔥🔥', idx: 4 }
};
function verdict(texte) {
  const D = C.devinette;
  if (correspond(texte, D.brulant)) return { niveau: 'brulant', message: hasard(D.messages.brulant) };
  if (correspond(texte, D.chaud)) return { niveau: 'chaud', message: hasard(D.messages.chaud) };
  if (correspond(texte, D.autresVilles)) return { niveau: 'tiede', message: D.messages.autreVille };
  if (correspond(texte, D.tiede)) return { niveau: 'tiede', message: hasard(D.messages.tiede) };
  return { niveau: 'froid', message: hasard(D.messages.froid) };
}
function thermo(niveau) {
  const i = NIVEAUX[niveau].idx;
  return '<div class="thermo" aria-hidden="true">' + ['froid', 'tiede', 'chaud', 'brulant'].map((k, x) => '<span class="' + (x < i ? 'on ' + niveau : '') + '"></span>').join('') + '</div>';
}
function ouvrirDevinette() {
  const J = jourActuel();
  const box = $('#modalContenu');
  box.innerHTML = '';
  box.appendChild(el('p', { class: 'm-kicker' }, S.theme === 'dossier' ? 'Formulaire de déduction' : 'Ton intuition'));
  box.appendChild(el('h2', { class: 'm-titre' }, S.theme === 'dossier' ? 'Quel est le cadeau, agent ?' : 'Alors, c’est quoi mon cadeau ?'));
  const deja = S.devinettes.find((d) => d.cle === cleDuJour());
  if (J === 0) {
    box.appendChild(el('p', { class: 'm-texte' }, 'Pas si vite ! L’enquête commence le 1er décembre. 😉'));
  } else if (J >= 24) {
    box.appendChild(el('p', { class: 'm-texte' }, 'Plus besoin de deviner… tout t’attend dans la case 24 ! 🎁'));
  } else if (deja) {
    box.appendChild(el('p', { class: 'm-texte' }, 'Tu as déjà tenté ta chance aujourd’hui avec « <strong>' + echapper(deja.texte) + '</strong> ».'));
    box.appendChild(el('div', { class: 'verdict-grand v-' + deja.niveau }, NIVEAUX[deja.niveau].label));
    box.appendChild(el('div', {}, thermo(deja.niveau)));
    box.appendChild(el('p', { class: 'm-texte', style: 'text-align:center' }, 'Une seule tentative par jour… reviens demain !'));
  } else {
    box.appendChild(el('p', { class: 'm-texte' }, 'Tu n’as droit qu’à <strong>une tentative par jour</strong>. Je te dirai si tu es froide, tiède, chaude ou brûlante… mais je ne confirmerai rien avant le 24. 😇'));
    const form = el('form', { class: 'form-rep', autocomplete: 'off' });
    const input = el('input', { type: 'text', maxlength: '80', 'aria-label': 'Ta proposition', placeholder: 'Je pense que c’est…' });
    form.appendChild(input);
    form.appendChild(el('button', { type: 'submit' }, 'Envoyer'));
    box.appendChild(form);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const texte = input.value.trim();
      if (texte.length < 2) return;
      const v = verdict(texte);
      S.devinettes.push({ cle: cleDuJour(), jour: J, texte, niveau: v.niveau });
      sauver();
      form.remove();
      box.appendChild(el('div', { class: 'verdict-grand v-' + v.niveau }, NIVEAUX[v.niveau].label));
      box.appendChild(el('div', {}, thermo(v.niveau)));
      box.appendChild(el('p', { class: 'm-texte', style: 'text-align:center' }, v.message));
      if (v.niveau === 'brulant') confettis(80);
      renderProgression(); renderCarnet();
    });
    setTimeout(() => { if (window.matchMedia('(pointer: fine)').matches) input.focus(); }, 80);
  }
  if (!modal.open) modal.showModal();
}
$('#btnDeviner').addEventListener('click', ouvrirDevinette);
$('#btnDevinerM').addEventListener('click', ouvrirDevinette);

/* ---------- Switch d'ambiance ---------- */
document.querySelectorAll('.switch button').forEach((b) => b.addEventListener('click', () => {
  S.theme = b.dataset.theme; sauver(); tout();
}));

/* ---------- Neige ---------- */
const neige = (() => {
  const cv = $('#neige'), c = cv.getContext('2d');
  let flocons = [], actif = false, raf;
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function taille() {
    cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
    const n = Math.round(Math.min(90, innerWidth / 14));
    flocons = Array.from({ length: n }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: (Math.random() * 2.2 + 0.8) * devicePixelRatio, v: Math.random() * 0.6 + 0.3, d: Math.random() * Math.PI * 2, o: Math.random() * 0.5 + 0.3 }));
  }
  function boucle() {
    c.clearRect(0, 0, cv.width, cv.height);
    flocons.forEach((f) => {
      if (!calme) { f.y += f.v * devicePixelRatio; f.d += 0.01; f.x += Math.sin(f.d) * 0.4 * devicePixelRatio; }
      if (f.y > cv.height + 5) { f.y = -5; f.x = Math.random() * cv.width; }
      c.globalAlpha = f.o; c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
    });
    if (actif && !calme) raf = requestAnimationFrame(boucle);
  }
  addEventListener('resize', taille);
  taille();
  return {
    basculer(on) {
      if (on === actif) return;
      actif = on;
      cancelAnimationFrame(raf);
      if (on) boucle(); else c.clearRect(0, 0, cv.width, cv.height);
    }
  };
})();

/* ---------- Confettis ---------- */
function confettis(n) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#confettis'), c = cv.getContext('2d');
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const cols = th().couleurs;
  const ps = Array.from({ length: n }, () => ({
    x: cv.width / 2 + (Math.random() - 0.5) * cv.width * 0.3, y: cv.height * 0.45,
    vx: (Math.random() - 0.5) * 18 * dpr, vy: (-Math.random() * 16 - 6) * dpr,
    r: (Math.random() * 5 + 4) * dpr, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
    col: hasard(cols), etoile: Math.random() < 0.3
  }));
  let t = 0;
  (function anim() {
    c.clearRect(0, 0, cv.width, cv.height);
    ps.forEach((p) => {
      p.vy += 0.45 * dpr; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col;
      c.globalAlpha = Math.max(0, 1 - t / 160);
      if (p.etoile) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, rr = i % 2 ? p.r * 0.45 : p.r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.fill(); }
      else c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      c.restore();
    });
    if (++t < 170) requestAnimationFrame(anim); else c.clearRect(0, 0, cv.width, cv.height);
  })();
}

/* ---------- Démarrage ---------- */
if (APERCU) {
  const b = $('#apercuBadge');
  b.hidden = false;
  b.innerHTML = 'Mode aperçu — jour simulé : ' + jourActuel() + ' décembre. Change <code>&amp;jour=</code> dans l’adresse, ajoute <code>&amp;reset</code> pour tout remettre à zéro.';
}
tout();
})();
