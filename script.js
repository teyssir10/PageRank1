// =====================================================================
//  script.js  —  FAIT FONCTIONNER LA PAGE
//  Il ne calcule PAS le PageRank : il envoie les pages et les liens
//  à Python (server.py), reçoit le résultat, et l'affiche.
// =====================================================================

// ---------- 1) LES DONNÉES DU SITE EN COURS ----------
let pages = [];        // ex : ["Accueil", "Formations", ...]
let liens = [];        // ex : [["Accueil", "Formations"], ...]
let resultat = null;   // la réponse de Python après le calcul
let exemples = {};     // les exemples envoyés par Python

const COULEURS = ["#4e6ef0", "#e8833a", "#1f9e89", "#d6456b", "#8a5cd6", "#c9a227", "#3a9ad9", "#6b8e23"];
const couleur = page => COULEURS[pages.indexOf(page) % COULEURS.length];
const pourcent = (x, chiffres = 1) => (x * 100).toFixed(chiffres) + " %";
const $ = id => document.getElementById(id);


// ---------- 2) PARLER À PYTHON ----------
// Envoie pages + liens + d à server.py et récupère le résultat.
async function demanderCalcul(lesPages, lesLiens, d) {
  const reponse = await fetch("/calcul", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pages: lesPages, liens: lesLiens, d: d }),
  });
  const donnees = await reponse.json();
  if (donnees.erreur) throw new Error(donnees.erreur);
  return donnees;
}

function afficherMessage(texte) {
  $("message").textContent = texte;
}


// ---------- 3) LA PARTIE GAUCHE : PAGES ET LIENS ----------
function afficherEditeur() {
  // la liste des pages, avec (liens reçus / liens envoyés)
  $("listePages").innerHTML = pages.map(p => {
    const recus = liens.filter(l => l[1] === p).length;
    const envoyes = liens.filter(l => l[0] === p).length;
    return `<li><span class="pastille" style="background:${couleur(p)}"></span>${p}
            <small>${recus} reçus / ${envoyes} envoyés</small>
            <button onclick="supprimerPage('${p}')">×</button></li>`;
  }).join("");

  // la liste des liens
  $("listeLiens").innerHTML = liens.map((l, i) =>
    `<li>${l[0]} → ${l[1]} <button onclick="supprimerLien(${i})">×</button></li>`).join("");

  // les menus déroulants qui contiennent les pages
  const options = pages.map(p => `<option>${p}</option>`).join("");
  for (const id of ["lienDepart", "lienArrivee", "expDepart", "expArrivee", "expCible"]) {
    $(id).innerHTML = options;
  }
  // par défaut, la page d'arrivée est différente de la page de départ
  if (pages.length > 1) { $("lienArrivee").selectedIndex = 1; $("expArrivee").selectedIndex = 1; }
}

function ajouterPage() {
  const nom = $("nouvellePage").value.trim();
  if (nom === "") return;
  if (pages.includes(nom)) return afficherMessage("Cette page existe déjà.");
  pages.push(nom);
  $("nouvellePage").value = "";
  afficherEditeur();
}

function supprimerPage(nom) {
  pages = pages.filter(p => p !== nom);
  liens = liens.filter(l => l[0] !== nom && l[1] !== nom);   // on enlève aussi ses liens
  afficherEditeur();
}

function ajouterLien() {
  const depart = $("lienDepart").value, arrivee = $("lienArrivee").value;
  if (depart === arrivee) return afficherMessage("Une page ne peut pas faire un lien vers elle-même.");
  if (liens.some(l => l[0] === depart && l[1] === arrivee)) return afficherMessage("Ce lien existe déjà.");
  liens.push([depart, arrivee]);
  afficherEditeur();
}

function supprimerLien(i) {
  liens.splice(i, 1);
  afficherEditeur();
}

function chargerSite(site) {
  pages = [...site.pages];
  liens = site.liens.map(l => [...l]);
  afficherEditeur();
  calculer();
}


// ---------- 4) LE BOUTON « CALCULER » ----------
async function calculer() {
  const d = parseFloat($("curseurD").value);
  try {
    resultat = await demanderCalcul(pages, liens, d);
    afficherMessage("");
    afficherClassement();
    afficherConvergence();
    afficherMatrices();
    afficherVerification();
  } catch (erreur) {
    afficherMessage("Erreur : " + erreur.message + " (le serveur Python est-il lancé ?)");
  }
}


// ---------- 5) ONGLET CLASSEMENT ----------
function afficherClassement() {
  const r = resultat;
  const [premiere, scoreMax] = r.classement[0];

  $("resume").innerHTML = `
    <div><small>Page la plus importante</small><b>${premiere}</b>${pourcent(scoreMax)}</div>
    <div><small>Nombre de tours</small><b>${r.iterations}</b>avant stabilité</div>
    <div><small>Somme des scores</small><b>${r.somme.toFixed(6)}</b>doit valoir 1</div>
    <div><small>d</small><b>${r.d}</b>${r.pages.length} pages, ${r.liens.length} liens</div>`;

  // les barres : largeur proportionnelle au score
  $("barres").innerHTML = r.classement.map(([page, score]) => `
    <div class="barre-ligne">
      <span>${page}</span>
      <div class="barre"><div style="width:${score / scoreMax * 100}%; background:${couleur(page)}"></div></div>
      <b>${pourcent(score)}</b>
    </div>`).join("");

  // le tableau avec une explication pour chaque page
  $("tableClassement").innerHTML = `<tr><th>Rang</th><th>Page</th><th>Score</th><th>Reçus</th><th>Envoyés</th><th>Pourquoi</th></tr>` +
    r.classement.map(([page, score], i) => {
      const sources = r.liens.filter(l => l[1] === page).map(l => l[0]);
      let pourquoi;
      if (sources.length === 0) pourquoi = "Aucun lien vers elle : son score vient seulement des sauts au hasard.";
      else if (sources.length === 1 && sources[0] === premiere) pourquoi = `Un seul lien, mais il vient de ${premiere}, la page la plus importante.`;
      else pourquoi = `Reçoit ${sources.length} lien(s) : ${sources.join(", ")}.`;
      if (r.sortants[page] === 0) pourquoi += " Page cul-de-sac : sa ligne de P vaut 1/n.";
      return `<tr><td>${i + 1}</td><td><span class="pastille" style="background:${couleur(page)}"></span>${page}</td>
              <td><b>${pourcent(score)}</b></td><td>${r.entrants[page]}</td><td>${r.sortants[page]}</td><td>${pourquoi}</td></tr>`;
    }).join("");

  dessinerGraphe();
}

// Le graphe : les pages sont placées sur un cercle, la taille du rond dépend du score.
function dessinerGraphe() {
  const r = resultat, n = r.pages.length;
  const scoreMax = Math.max(...r.pi);
  const position = {};
  r.pages.forEach((page, i) => {
    const angle = -Math.PI / 2 + 2 * Math.PI * i / n;
    position[page] = {
      x: 200 + 110 * Math.cos(angle),
      y: 155 + 100 * Math.sin(angle),
      rayon: 10 + 22 * Math.sqrt(r.pi[i] / scoreMax),
    };
  });

  let svg = `<defs><marker id="fleche" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
               <path d="M0,0 L10,5 L0,10 z" fill="#9aa6b8"/></marker></defs>`;

  // les flèches (un peu courbées pour voir les deux sens A→B et B→A)
  for (const [depart, arrivee] of r.liens) {
    const a = position[depart], b = position[arrivee];
    const dx = b.x - a.x, dy = b.y - a.y, longueur = Math.hypot(dx, dy);
    const ux = dx / longueur, uy = dy / longueur;
    const x1 = a.x + ux * a.rayon, y1 = a.y + uy * a.rayon;
    const x2 = b.x - ux * (b.rayon + 2), y2 = b.y - uy * (b.rayon + 2);
    const cx = (a.x + b.x) / 2 - uy * 15, cy = (a.y + b.y) / 2 + ux * 15;
    svg += `<path d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}" fill="none" stroke="#9aa6b8" stroke-width="1.3" marker-end="url(#fleche)"/>`;
  }

  // les ronds + le nom + le pourcentage
  r.pages.forEach((page, i) => {
    const p = position[page];
    svg += `<circle cx="${p.x}" cy="${p.y}" r="${p.rayon}" fill="${couleur(page)}" stroke="white" stroke-width="2"/>
            <text x="${p.x}" y="${p.y < 150 ? p.y - p.rayon - 6 : p.y + p.rayon + 13}" text-anchor="middle" class="nom">${page} · ${pourcent(r.pi[i], 0)}</text>`;
  });
  $("graphe").innerHTML = svg;
}


// ---------- 6) ONGLET CONVERGENCE ----------
function afficherConvergence() {
  const r = resultat, h = r.historique, tours = h.length - 1;
  const maxi = Math.max(...h.flat());

  // la courbe : x = numéro du tour, y = score
  const X = k => 40 + k / Math.max(tours, 1) * 545;
  const Y = v => 235 - v / maxi * 215;
  let svg = `<line x1="40" y1="235" x2="590" y2="235" stroke="#ccd3df"/><line x1="40" y1="15" x2="40" y2="235" stroke="#ccd3df"/>
             <text x="590" y="252" text-anchor="end" class="axe">tour ${tours}</text><text x="40" y="252" class="axe">0</text>
             <text x="34" y="20" text-anchor="end" class="axe">${pourcent(maxi, 0)}</text>`;
  r.pages.forEach((page, i) => {
    const points = h.map((etape, k) => `${X(k)},${Y(etape[i])}`).join(" ");
    svg += `<polyline points="${points}" fill="none" stroke="${couleur(page)}" stroke-width="2"/>`;
  });
  $("courbe").innerHTML = svg;
  $("legendeCourbe").innerHTML = r.pages.map(p => `<span><span class="pastille" style="background:${couleur(p)}"></span>${p}</span>`).join("");

  // le tableau : chaque tour, le score de chaque page et l'écart
  $("tableTours").innerHTML = `<tr><th>Tour</th>${r.pages.map(p => `<th>${p}</th>`).join("")}<th>Écart</th></tr>` +
    h.map((etape, k) => `<tr${k === tours ? ' class="final"' : ""}><td>${k}</td>
      ${etape.map(v => `<td>${v.toFixed(4)}</td>`).join("")}
      <td>${k === 0 ? "–" : r.ecarts[k - 1].toExponential(1)}</td></tr>`).join("");
}


// ---------- 7) ONGLET MATRICES ----------
function tableauMatrice(M) {
  const r = resultat;
  return `<tr><th>de \\ vers</th>${r.pages.map(p => `<th>${p}</th>`).join("")}<th>Somme</th></tr>` +
    M.map((ligne, i) => `<tr><th>${r.pages[i]}</th>
      ${ligne.map(v => `<td style="background:rgba(78,110,240,${v * 0.45})">${v.toFixed(3)}</td>`).join("")}
      <td><b>${ligne.reduce((a, b) => a + b, 0).toFixed(2)}</b></td></tr>`).join("");
}

function afficherMatrices() {
  const r = resultat, n = r.pages.length;
  $("tableP").innerHTML = tableauMatrice(r.P);
  $("tableG").innerHTML = tableauMatrice(r.G);
  $("formuleG").textContent = `G = d × P + (1 − d) / n = ${r.d} × P + ${((1 - r.d) / n).toFixed(4)}`;
}


// ---------- 8) ONGLET VÉRIFICATION ----------
function afficherVerification() {
  const r = resultat;
  const lignesOk = M => M.every(ligne => Math.abs(ligne.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const verifs = [
    [Math.abs(r.somme - 1) < 1e-9, `La somme des scores vaut 1 (${r.somme.toFixed(8)})`],
    [lignesOk(r.P) && lignesOk(r.G), "Chaque ligne de P et de G vaut 1"],
    [r.ecart_methodes < 1e-5, `Les 2 méthodes donnent le même résultat (écart ${r.ecart_methodes.toExponential(1)})`],
  ];
  // cas du cercle : chaque page a 1 lien reçu et 1 lien envoyé
  const estCercle = r.pages.every(p => r.entrants[p] === 1 && r.sortants[p] === 1);
  if (estCercle) verifs.push([r.pi.every(v => Math.abs(v - 1 / r.pages.length) < 1e-6), "Cercle : toutes les pages ont le même score"]);
  else verifs.push([null, "Cas du cercle : choisis l'exemple « Cercle » pour le vérifier"]);

  $("listeVerifs").innerHTML = verifs.map(([ok, texte]) =>
    `<li class="${ok === null ? "neutre" : ok ? "oui" : "non"}">${ok === null ? "–" : ok ? "✓" : "✗"} ${texte}</li>`).join("");

  $("tableMethodes").innerHTML = `<tr><th>Page</th><th>Méthode des puissances</th><th>Résolution du système</th></tr>` +
    r.pages.map((p, i) => `<tr><td>${p}</td><td>${r.pi[i].toFixed(6)}</td><td>${r.pi_systeme[i].toFixed(6)}</td></tr>`).join("");
}


// ---------- 9) ONGLET EXPÉRIENCES ----------
// Chaque expérience refait le calcul avec un site un peu modifié, puis compare.

async function experienceD() {
  let html = `<table><tr><th>d</th><th>Tours</th><th>Classement</th><th>Score le plus bas</th></tr>`;
  for (const d of [0.5, 0.85, 0.95, 1]) {
    const r = await demanderCalcul(pages, liens, d);
    const dernier = r.classement[r.classement.length - 1];
    html += `<tr><td>${d}</td><td>${r.iterations}</td><td>${r.classement.map(c => c[0]).join(" › ")}</td>
             <td>${dernier[0]} : ${pourcent(dernier[1])}</td></tr>`;
  }
  $("resultatExpD").innerHTML = html + `</table>
    <p class="aide">d petit → scores proches et peu de tours. d grand → plus d'écarts et plus de tours.
    Avec d = 1 (pas de saut), une page sans lien entrant tombe à 0 %.</p>`;
}

async function experienceLien() {
  const depart = $("expDepart").value, arrivee = $("expArrivee").value;
  if (depart === arrivee || liens.some(l => l[0] === depart && l[1] === arrivee)) {
    return $("resultatExpLien").innerHTML = "<p>Choisis un lien qui n'existe pas encore.</p>";
  }
  const d = parseFloat($("curseurD").value);
  const avant = await demanderCalcul(pages, liens, d);
  const apres = await demanderCalcul(pages, [...liens, [depart, arrivee]], d);
  $("resultatExpLien").innerHTML = `<table><tr><th>Page</th><th>Avant</th><th>Après</th><th>Différence</th></tr>` +
    pages.map((p, i) => {
      const diff = (apres.pi[i] - avant.pi[i]) * 100;
      return `<tr${p === arrivee ? ' class="final"' : ""}><td>${p}</td><td>${pourcent(avant.pi[i])}</td><td>${pourcent(apres.pi[i])}</td>
              <td>${diff > 0.005 ? "+" : ""}${Math.abs(diff) < 0.005 ? "0.00" : diff.toFixed(2)} points</td></tr>`;
    }).join("") + `</table>`;
}

async function experienceQualite() {
  const cible = $("expCible").value, d = parseFloat($("curseurD").value);
  const avant = await demanderCalcul(pages, liens, d);
  // les pages qui ne font pas encore de lien vers la cible, de la plus forte à la plus faible
  const candidates = avant.classement.map(c => c[0]).filter(p => p !== cible && !liens.some(l => l[0] === p && l[1] === cible));
  if (candidates.length < 2) return $("resultatExpQualite").innerHTML = "<p>Pas assez de pages pour comparer.</p>";
  const forte = candidates[0], faible = candidates[candidates.length - 1];
  const i = pages.indexOf(cible);
  const avecForte = await demanderCalcul(pages, [...liens, [forte, cible]], d);
  const avecFaible = await demanderCalcul(pages, [...liens, [faible, cible]], d);
  const gainForte = (avecForte.pi[i] - avant.pi[i]) * 100, gainFaible = (avecFaible.pi[i] - avant.pi[i]) * 100;
  $("resultatExpQualite").innerHTML = `<table>
    <tr><th>Nouveau lien</th><th>Score de ${cible}</th><th>Gain</th></tr>
    <tr><td>sans nouveau lien</td><td>${pourcent(avant.pi[i])}</td><td>–</td></tr>
    <tr><td>${forte} → ${cible} (page forte)</td><td>${pourcent(avecForte.pi[i])}</td><td><b>+${gainForte.toFixed(2)} points</b></td></tr>
    <tr><td>${faible} → ${cible} (page faible)</td><td>${pourcent(avecFaible.pi[i])}</td><td>+${gainFaible.toFixed(2)} points</td></tr>
  </table>`;
}


// ---------- 10) ENREGISTRER SES SITES (dans le navigateur) ----------
function lireSauves() {
  try { return JSON.parse(localStorage.getItem("sitesPageRank")) || {}; } catch { return {}; }
}

function afficherSauves() {
  const sauves = lireSauves();
  $("listeSauves").innerHTML = Object.keys(sauves).map(nom =>
    `<li><a href="#" onclick="chargerSite(lireSauves()['${nom}']); return false">${nom}</a>
     <button onclick="supprimerSauve('${nom}')">×</button></li>`).join("") || "<li>Aucun site enregistré.</li>";
}

function sauver() {
  const nom = $("nomSite").value.trim();
  if (nom === "") return afficherMessage("Donne un nom au site avant de l'enregistrer.");
  const sauves = lireSauves();
  sauves[nom] = { pages, liens };
  localStorage.setItem("sitesPageRank", JSON.stringify(sauves));
  $("nomSite").value = "";
  afficherSauves();
}

function supprimerSauve(nom) {
  const sauves = lireSauves();
  delete sauves[nom];
  localStorage.setItem("sitesPageRank", JSON.stringify(sauves));
  afficherSauves();
}


// ---------- 11) LES ONGLETS ET LE CURSEUR ----------
function changerOnglet(nom) {
  document.querySelectorAll(".onglet").forEach(div => div.classList.toggle("cache", div.id !== nom));
  document.querySelectorAll("#onglets button").forEach(b => b.classList.toggle("actif", b.dataset.onglet === nom));
}

function majTexteD() {
  const d = parseFloat($("curseurD").value);
  $("valeurD").textContent = d.toFixed(2);
  $("texteD").textContent = `L'internaute suit un lien ${Math.round(d * 100)} % du temps et saute au hasard ${Math.round((1 - d) * 100)} % du temps.`;
}


// ---------- 12) AU DÉMARRAGE ----------
async function demarrer() {
  // relier chaque bouton à sa fonction
  $("btnAjouterPage").onclick = ajouterPage;
  $("nouvellePage").onkeydown = e => { if (e.key === "Enter") ajouterPage(); };
  $("btnAjouterLien").onclick = ajouterLien;
  $("btnCalculer").onclick = calculer;
  $("btnSauver").onclick = sauver;
  $("btnExpD").onclick = experienceD;
  $("btnExpLien").onclick = experienceLien;
  $("btnExpQualite").onclick = experienceQualite;
  $("curseurD").oninput = majTexteD;
  document.querySelectorAll("#onglets button").forEach(b => b.onclick = () => changerOnglet(b.dataset.onglet));

  majTexteD();
  afficherSauves();

  // demander les exemples à Python, puis charger le premier
  try {
    exemples = await (await fetch("/exemples")).json();
  } catch {
    return afficherMessage("Le serveur Python n'est pas lancé : tape « python server.py ».");
  }
  $("choixExemple").innerHTML = Object.keys(exemples).map(nom => `<option>${nom}</option>`).join("") +
    `<option value="">Site vide (créer le mien)</option>`;
  $("choixExemple").onchange = () => {
    const nom = $("choixExemple").value;
    if (nom === "") { pages = []; liens = []; afficherEditeur(); }
    else chargerSite(exemples[nom]);
  };
  chargerSite(exemples["Site d'université"]);
}

demarrer();
