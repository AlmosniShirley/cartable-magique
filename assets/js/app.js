/* =====================================================================
   Les Devoirs Magiques — page d'accueil et conversation avec la machine
   La page ne parle jamais à Dust directement : elle passe par le relais
   (worker/), qui garde la clé secrète et vérifie le code d'accès.
   ===================================================================== */
(function () {
  "use strict";
  var C = window.CARTABLE || {};
  var API = String(C.API || "").replace(/\/$/, "");
  var $ = function (id) { return document.getElementById(id); };
  var POLL_MS = 3000, POLL_MAX = 300;           // ~15 min d'attente avant de proposer « réessayer »
  var PHOTO_MAX_PX = 1600;
  var ATTENTES = [
    [0, "La machine lit le devoir… (environ 30 secondes à 1 minute)"],
    [4, "Elle installe le devoir dans ton univers…"],
    [9, "Elle dessine l'image de ta mission… 🎨"],
    [16, "Elle met les couleurs…"],
    [24, "Encore un petit instant, la mission est presque prête…"],
    [40, "C'est un peu plus long que d'habitude, mais ça arrive…"],
    [70, "Ton devoir est long : la machine prend le temps de tout transformer…"],
    [130, "Encore un peu de patience, elle termine les dernières épreuves…"]
  ];

  var code = localStorage.getItem("cm-code") || sessionStorage.getItem("cm-code") || "";
  var conversationId = null;

  /* ---------- Sauvegarde sur l'appareil : retrouver la mission si la page se ferme ----------
     Texte seulement (pas les photos), 7 jours maximum, effacée par « Nouvelle mission ». */
  var CLE = "dm-mission", DUREE = 7 * 24 * 3600 * 1000;
  var sauvegarde = null;
  function lireSauvegarde() {
    try {
      var s = JSON.parse(localStorage.getItem(CLE) || "null");
      if (s && s.v === 1 && Date.now() - s.quand < DUREE) return s;
    } catch (e) {}
    localStorage.removeItem(CLE);
    return null;
  }
  function ecrire() {
    if (!sauvegarde) return;
    sauvegarde.quand = Date.now();
    sauvegarde.conversationId = conversationId;
    if (!sauvegarde.id) sauvegarde.id = Date.now().toString(36);
    try { localStorage.setItem(CLE, JSON.stringify(sauvegarde)); } catch (e) {}
    archiver(sauvegarde);
  }

  /* ---------- 📚 Mes missions : les 10 dernières, 30 jours, sur l'appareil seulement ---------- */
  var CLE_HISTO = "dm-historique", MAX_HISTO = 10, DUREE_HISTO = 30 * 24 * 3600 * 1000;
  function lireHisto() {
    try {
      var h = JSON.parse(localStorage.getItem(CLE_HISTO) || "[]");
      return (Array.isArray(h) ? h : []).filter(function (m) { return m && m.id && Date.now() - m.quand < DUREE_HISTO; });
    } catch (e) { return []; }
  }
  function ecrireHisto(h) {
    h.sort(function (a, b) { return b.quand - a.quand; });
    h = h.slice(0, MAX_HISTO);
    while (h.length) {
      try { localStorage.setItem(CLE_HISTO, JSON.stringify(h)); break; } catch (e) { h.pop(); } // mémoire pleine : on retire la plus ancienne
    }
    if (!h.length) localStorage.removeItem(CLE_HISTO);
  }
  function archiver(sv) {
    if (!sv.fil.some(function (b) { return b.qui === "machine"; })) return; // rien à revoir tant que la machine n'a pas répondu
    var h = lireHisto().filter(function (m) { return m.id !== sv.id; });
    h.push(JSON.parse(JSON.stringify(sv)));
    ecrireHisto(h);
  }
  function titreDe(m) {
    var titres = [];
    m.fil.forEach(function (b) {
      if (b.qui !== "machine") return;
      (b.md.match(/^#{1,3}\s+(.+)$/gm) || []).forEach(function (l) { titres.push(l.replace(/^#+\s+/, "").replace(/[*_`]/g, "")); });
    });
    return titres.filter(function (t) { return /mission/i.test(t); }).pop() || titres[0] || "Mission";
  }
  function afficherHisto() {
    var box = $("historique"), liste = $("historique-liste"), h = lireHisto();
    if (!box) return;
    box.hidden = !h.length || !$("salle").hidden;
    liste.innerHTML = "";
    h.forEach(function (m) {
      var li = document.createElement("li");
      var t = document.createElement("span"); t.className = "histo-titre"; t.textContent = titreDe(m);
      var d = document.createElement("span"); d.className = "histo-date";
      d.textContent = new Date(m.quand).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + (m.univers ? " · " + m.univers : "");
      var ouvrir = document.createElement("button"); ouvrir.type = "button"; ouvrir.className = "btn btn-petit"; ouvrir.textContent = "📖 Rouvrir";
      ouvrir.addEventListener("click", function () { rouvrir(m.id); });
      var suppr = document.createElement("button"); suppr.type = "button"; suppr.className = "histo-suppr"; suppr.textContent = "🗑️";
      suppr.setAttribute("aria-label", "Supprimer la mission « " + titreDe(m) + " »");
      suppr.addEventListener("click", function () {
        ecrireHisto(lireHisto().filter(function (x) { return x.id !== m.id; }));
        afficherHisto();
      });
      var txt = document.createElement("span"); txt.className = "histo-texte"; txt.appendChild(t); txt.appendChild(d);
      li.appendChild(txt); li.appendChild(ouvrir); li.appendChild(suppr);
      liste.appendChild(li);
    });
  }
  function rouvrir(id) {
    var m = lireHisto().filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    $("reprise").hidden = true;
    generation++;
    if (synthese) synthese.cancel();
    sauvegarde = JSON.parse(JSON.stringify(m));
    sauvegarde.enCours = false;
    try { localStorage.setItem(CLE, JSON.stringify(sauvegarde)); } catch (e) {}
    afficherSauvegarde("📖 Mission rouverte : tu peux la revoir, ou continuer à parler à la machine.");
  }
  function effacerSauvegarde() { sauvegarde = null; localStorage.removeItem(CLE); }
  var MAX_PHOTOS = 5;
  var photos = { depart: [], suite: [] };       // listes de dataUrl (JPEG réduits)

  /* ---------- Affichage du markdown de la machine ---------- */
  /* ---------- Formules mathématiques (LaTeX) → texte lisible ----------
     L'agent écrit parfois $$\frac{2}{5}$$ : on le transforme en vraie fraction empilée. */
  var SYMBOLES = {
    times: "×", div: "÷", cdot: "·", pm: "±", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠",
    approx: "≈", pi: "π", infty: "∞", degree: "°", circ: "°", rightarrow: "→", to: "→", Rightarrow: "⇒",
    ldots: "…", dots: "…", cdots: "…", percent: "%", lt: "<", gt: ">", quad: " ", qquad: "  "
  };
  function latexVersHtml(t) {
    var echappe = function (x) { return x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
    t = t.replace(/\\(?:text|mathrm|mathbf|textbf|operatorname)\s*\{([^{}]*)\}/g, "$1");
    t = t.replace(/\\left|\\right|\\displaystyle/g, "");
    t = t.replace(/\\[,;:!]|~/g, " ").replace(/\\%/g, "%").replace(/\\ /g, " ");
    t = echappe(t);
    // Fractions (en partant des plus intérieures)
    var avant;
    do {
      avant = t;
      t = t.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, function (_, n, d) {
        return "<span class=\"frac\" role=\"img\" aria-label=\"" + n.replace(/<[^>]+>/g, "") + " sur " + d.replace(/<[^>]+>/g, "") + "\"><span>" + n + "</span><span>" + d + "</span></span>";
      });
      t = t.replace(/\\sqrt\s*\{([^{}]*)\}/g, "√<span class=\"racine\">$1</span>");
      t = t.replace(/\^\s*\{([^{}]*)\}/g, "<sup>$1</sup>").replace(/_\s*\{([^{}]*)\}/g, "<sub>$1</sub>");
    } while (t !== avant);
    t = t.replace(/\^\s*([A-Za-z0-9])/g, "<sup>$1</sup>");
    t = t.replace(/\\([A-Za-z]+)/g, function (m, nom) { return SYMBOLES[nom] !== undefined ? SYMBOLES[nom] : nom; });
    return t.replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
  }
  function formules(md) {
    // Blocs de code laissés intacts
    return md.split(/(```[\s\S]*?```|`[^`\n]*`)/).map(function (bout, i) {
      if (i % 2) return bout;
      return bout
        .replace(/\$\$([\s\S]+?)\$\$/g, function (_, f) { return latexVersHtml(f); })
        .replace(/\\\[([\s\S]+?)\\\]/g, function (_, f) { return latexVersHtml(f); })
        .replace(/\\\(([\s\S]+?)\\\)/g, function (_, f) { return latexVersHtml(f); })
        // $…$ simple : seulement s'il contient une commande LaTeX ou ^ (évite les prix)
        .replace(/\$([^$\n]+?)\$/g, function (m, f) { return /\\[A-Za-z]|\^/.test(f) ? latexVersHtml(f) : m; });
    }).join("");
  }

  function rendre(markdown, el, convId, etat) {
    markdown = String(markdown || "").replace(/[ \t]*:cite\[[^\]]*\]/g, "");
    // Fichiers ou contenus interactifs de Dust (:preview_file{…}) : illisibles ici, on les retire
    markdown = markdown.replace(/[ \t]*:[a-z_]+\{[^}\n]*\}/gi, "");
    markdown = formules(markdown);
    // Cases à cocher du rituel (☐) : cochables d'un toucher
    markdown = markdown.replace(/☐/g, "<span class=\"case\" role=\"checkbox\" aria-checked=\"false\" tabindex=\"0\">☐</span>");
    var html = window.marked ? window.marked.parse(markdown) : "";
    var safe = html && window.DOMPurify ? window.DOMPurify.sanitize(html) : "";
    if (safe) el.innerHTML = safe;
    else { var pre = document.createElement("pre"); pre.textContent = markdown; el.innerHTML = ""; el.appendChild(pre); }
    Array.prototype.forEach.call(el.querySelectorAll("a"), function (a) { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    rangerPourAdulte(el);
    brancherSurprises(el, etat);
    Array.prototype.forEach.call(el.querySelectorAll(".case"), function (c) {
      var basculer = function () {
        var coche = c.getAttribute("aria-checked") !== "true";
        c.setAttribute("aria-checked", String(coche));
        c.textContent = coche ? "✅" : "☐";
      };
      c.addEventListener("click", basculer);
      c.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); basculer(); } });
    });
    // Images créées par la machine : référencées « fil_… » chez Dust, servies par le relais
    Array.prototype.forEach.call(el.querySelectorAll("img"), function (img) {
      var src = img.getAttribute("src") || "";
      if (/^fil_[A-Za-z0-9]+$/.test(src)) {
        if (!convId) { img.remove(); return; }
        img.src = API + "/image?c=" + encodeURIComponent(convId) + "&f=" + encodeURIComponent(src);
        img.loading = "lazy";
        if (!img.alt || /\.(png|jpe?g|webp)$/i.test(img.alt)) img.alt = "Image de la mission";
        img.onerror = function () { img.remove(); };
      }
    });
  }

  // Les sections finales « Note pour l'adulte » (réponses) et « Repère orthopédagogique »
  // sont rangées dans un encadré replié, pour que l'enfant ne voie pas les réponses.
  // Seules les sections « Note pour l'adulte » (les réponses) et « Repère orthopédagogique » sont rangées
  // dans l'encadré replié. On range chaque section seule (son titre + son contenu jusqu'au titre suivant),
  // jamais le reste du message : le rituel, les épreuves et le mot aux parents restent visibles.
  function rangerPourAdulte(el) {
    var motif = /note (pour|à|a) l['’]adulte|r[ée]ponses attendues|rep[èe]re (d['’]inspiration )?orthop[ée]dagogique/i;
    var niveau = function (n) {
      if (/^H[1-6]$/.test(n.tagName)) return +n.tagName[1];
      if (n.tagName === "P" && n.firstElementChild && /^(STRONG|B)$/.test(n.firstElementChild.tagName) &&
          n.textContent.trim().indexOf(n.firstElementChild.textContent.trim()) <= 3) return 7; // paragraphe-titre en gras
      return 0;
    };
    var texteTitre = function (n) {
      if (n.tagName === "DETAILS") return (n.querySelector("summary") || n).textContent;
      if (n.tagName === "P") return n.firstElementChild.textContent;
      return n.textContent;
    };
    var enfants = Array.prototype.slice.call(el.children), aRanger = [];
    for (var i = 0; i < enfants.length; i++) {
      var n = enfants[i], niv = niveau(n);
      if (n.tagName === "DETAILS" && motif.test(texteTitre(n))) { aRanger.push(n); continue; }
      if (!niv || !motif.test(texteTitre(n))) continue;
      aRanger.push(n);
      // Le contenu de la section, jusqu'au prochain titre de même niveau ou plus important
      for (var k = i + 1; k < enfants.length; k++) {
        var nk = niveau(enfants[k]);
        if (nk && (niv === 7 || nk <= niv)) break;
        aRanger.push(enfants[k]);
      }
      i = k - 1;
    }
    if (!aRanger.length) return;
    var boite = document.createElement("details");
    boite.className = "pour-adulte";
    var resume = document.createElement("summary");
    resume.textContent = "👨‍👩‍👧 Réservé à l'adulte : réponses et conseils";
    boite.appendChild(resume);
    var contenu = document.createElement("div");
    aRanger.forEach(function (n) {
      // Un trait de séparation juste avant une section rangée part avec elle
      var avant = n.previousElementSibling;
      if (avant && avant.tagName === "HR") avant.remove();
      if (n.tagName === "HR") { n.remove(); return; }
      if (n.tagName === "DETAILS") n.open = true;
      contenu.appendChild(n);
    });
    // Libellé : « Repère d'inspiration orthopédagogique »
    Array.prototype.forEach.call(contenu.querySelectorAll("h1,h2,h3,h4,strong,summary"), function (t) {
      if (/rep[èe]re orthop[ée]dagogique/i.test(t.textContent)) t.textContent = t.textContent.replace(/rep[èe]re orthop[ée]dagogique/i, "Repère d'inspiration orthopédagogique");
    });
    boite.appendChild(contenu);
    el.appendChild(boite);
  }

  /* ---------- Voix magique (synthèse vocale du navigateur, rien n'est envoyé) ---------- */
  var synthese = window.speechSynthesis || null, voixFr = null, voixChargees = false, voixListe = [];
  // Menu « Voix » : choisir parmi les voix naturelles du téléphone, et l'essayer
  function remplirChoixVoix() {
    Array.prototype.forEach.call(document.querySelectorAll(".choix-voix"), function (sel) {
      sel.innerHTML = "";
      voixListe.forEach(function (v) {
        var o = document.createElement("option");
        o.value = v.name;
        o.textContent = v.name.replace(/\s*\(.*\)\s*/, "") + (/CA/i.test(v.lang) ? " (Québec)" : "") + (/premium|enhanced|améliorée/i.test(v.name) ? " ★" : "");
        o.selected = voixFr && v.name === voixFr.name;
        sel.appendChild(o);
      });
    });
  }
  var sonActif = localStorage.getItem("dm-son") !== "off";
  function chargerVoix() {
    if (!synthese) return;
    var vs = synthese.getVoices();
    if (!vs.length) return;
    voixChargees = true;
    // Comme la première version : la première voix française de France du téléphone
    var fr = vs.filter(function (v) { return /^fr/i.test(v.lang); });
    voixListe = fr;
    voixFr = fr.filter(function (v) { return /fr[-_]FR/i.test(v.lang); })[0] || fr[0] || null;
    majInterrupteurs();
  }
  if (synthese) { chargerVoix(); synthese.onvoiceschanged = chargerVoix; }
  function voixDispo() { return !!synthese && (!voixChargees || !!voixFr); }
  function texteParle(t) {
    return String(t || "").replace(/\p{Extended_Pictographic}|️|‍/gu, "").replace(/[«»"*_]/g, "").replace(/\s+/g, " ").trim();
  }
  var CRIS = ["Youpi !", "Hourra !", "Waouh !", "Génial !", "Bravo bravo !", "Super !", "Trop fort !"];
  function parler(texte, ton, vitesse) {
    var u = new SpeechSynthesisUtterance(texteParle(texte));
    u.lang = "fr-FR";
    if (voixFr) u.voice = voixFr;
    u.pitch = ton; u.rate = vitesse; u.volume = 1;
    synthese.speak(u);
  }
  // Voix joyeuse : un petit cri de joie, plus aigu et rapide, puis la phrase sur un ton enjoué
  function dire(texte, forcer) {
    if (!synthese || (!sonActif && !forcer) || (voixChargees && !voixFr)) return;
    synthese.cancel();
    parler(texte, 1.15, 0.9); // réglages d'origine
  }
  function majInterrupteurs() {
    Array.prototype.forEach.call(document.querySelectorAll(".interrupteur-son"), function (b) {
      b.hidden = !voixDispo();
      if (b.nextElementSibling && b.nextElementSibling.classList.contains("voix-bloc")) b.nextElementSibling.hidden = !voixDispo() || voixListe.length < 1;
      b.setAttribute("aria-pressed", String(sonActif));
      b.textContent = sonActif ? "🔊 Voix magique : activée" : "🔇 Voix magique : coupée";
    });
    Array.prototype.forEach.call(document.querySelectorAll(".btn-reecouter"), function (b) { b.hidden = !voixDispo(); });
  }
  function reglerSon(actif) {
    sonActif = actif;
    try { localStorage.setItem("dm-son", actif ? "on" : "off"); } catch (e) {}
    if (!actif && synthese) synthese.cancel();
    majInterrupteurs();
  }
  Array.prototype.forEach.call(document.querySelectorAll(".interrupteur-son"), function (b) {
    b.addEventListener("click", function () { reglerSon(!sonActif); });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".choix-voix"), function (sel) {
    sel.addEventListener("change", function () {
      voixFr = voixListe.filter(function (v) { return v.name === sel.value; })[0] || voixFr;
      try { localStorage.setItem("dm-voix", sel.value); } catch (e) {}
      remplirChoixVoix();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".essayer-voix"), function (b) {
    b.addEventListener("click", function () { dire("Tu gagnes une plume magique ! Tu n'as rien lâché, bravo !", true); });
  });

  /* ---------- Récompenses et trésor : des surprises à ouvrir ---------- */
  var RECOMPENSE = /^\s*(?:🎁|🎒|🏅|⭐)?\s*\**\s*r[ée]compense(?:\s+[àa]\s+gagner)?\s*\**\s*:\s*/i;
  var reduitMouvement = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Emojis de l'univers : pris dans le titre de la mission et dans le texte de la récompense
  var STRUCTURE = ["🎁", "🎒", "🎬", "⚔", "🏆", "👉", "🧭", "👨", "👩", "👧", "🖐", "✋", "⏱", "📝", "✏", "❓", "❗", "✅"];
  function emojisDe(texte) {
    var trouves = String(texte || "").match(/\p{Extended_Pictographic}/gu) || [], vus = [];
    trouves.forEach(function (e) { if (STRUCTURE.indexOf(e) < 0 && vus.indexOf(e) < 0) vus.push(e); });
    return vus.slice(0, 8);
  }

  function pluie(depuis, emojis) {
    if (reduitMouvement) return;
    var r = depuis.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    var choix = emojis.concat(["✨", "⭐", "🌟", "✨"]);
    for (var i = 0; i < 26; i++) {
      var e = document.createElement("span");
      e.className = "eclat";
      e.textContent = choix[i % choix.length];
      var angle = Math.random() * Math.PI * 2, dist = 90 + Math.random() * 160;
      e.style.left = x + "px"; e.style.top = y + "px";
      e.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      e.style.setProperty("--dy", Math.sin(angle) * dist - 60 + "px");
      e.style.animationDelay = Math.random() * 120 + "ms";
      document.body.appendChild(e);
      setTimeout(function (n) { n.remove(); }.bind(null, e), 1700);
    }
  }

  // Univers de l'enfant (saisi dans le formulaire) pour choisir les phrases de récompense
  var contexte = { univers: "", tsa: false };
  function sansAccents(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function phrasesPour(el) {
    var b = banquePour(el);
    return b ? b.phrases : (window.PHRASES_GENERALES || ["Bravo ! 🌟"]);
  }
  // Habillage visuel de la mission selon l'univers (couleurs, bandeau, motifs)
  function appliquerTheme(bulle, mission) {
    var b = banquePour(mission);
    Array.prototype.slice.call(bulle.classList).forEach(function (c) { if (/^theme-/.test(c)) bulle.classList.remove(c); });
    if (b && b.theme) bulle.classList.add("theme-" + b.theme);
  }
  function banquePour(el) {
    var banques = window.PHRASES_MAGIQUES || [], sources = [contexte.univers, (el.querySelector("h1, h2") || {}).textContent];
    for (var i = 0; i < sources.length; i++) {
      var t = sansAccents(sources[i]);
      if (!t) continue;
      for (var j = 0; j < banques.length; j++) {
        if (banques[j].mots.some(function (m) {
          return m.slice(-1) === "=" ? new RegExp("(^|[^a-z])" + m.slice(0, -1).replace(/-/g, "\\-") + "[sx]?($|[^a-z])").test(t) : t.indexOf(m) >= 0;
        })) return banques[j];
      }
    }
    return null;
  }
  // Tirage sans répétition tant que la réserve n'est pas épuisée
  function tireur(liste) {
    var pioche = [];
    return function () {
      if (!pioche.length) pioche = liste.slice().sort(function () { return Math.random() - 0.5; });
      return pioche.pop();
    };
  }

  function brancherSurprises(el, etat) {
    var phrase = tireur(phrasesPour(el)), gentille = tireur(window.PHRASES_GENTILLES || ["Bravo pour tes efforts !"]), numero = 0;
    etat = etat || null;
    var total = 0, ouverts = 0, majCoffre = function () {};
    var univers = emojisDe(el.textContent);

    // 1. Chaque « 🎁 Récompense : … » devient un bouton à ouvrir après l'épreuve
    Array.prototype.forEach.call(el.querySelectorAll("p, li"), function (n) {
      if (n.closest(".pour-adulte") || !RECOMPENSE.test(n.textContent)) return;
      var contenu = document.createElement("span");
      contenu.innerHTML = n.innerHTML;
      // On retire le libellé « 🎁 Récompense : » pour ne garder que l'objet gagné
      var debut = contenu.textContent.match(RECOMPENSE)[0].length, vu = 0;
      (function couper(noeud) {
        Array.prototype.slice.call(noeud.childNodes).forEach(function (c) {
          if (vu >= debut) return;
          if (c.nodeType === 3) {
            var reste = debut - vu, t = c.textContent;
            if (t.length <= reste) { vu += t.length; c.remove(); }
            else { c.textContent = t.slice(reste); vu = debut; }
          } else { couper(c); if (!c.textContent) c.remove(); }
        });
      })(contenu);
      var boite = document.createElement("div");
      boite.className = "recompense";
      var bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "btn-recompense";
      var rang = numero++, estGentille = rang % 2 === 0;
      bouton.innerHTML = "🎁 <span>J'ai fini l'épreuve&nbsp;: je reçois ma récompense" +
        (contexte.tsa ? (estGentille ? " + une phrase gentille 💛" : " + une phrase drôle 😂") : "") + "</span>";
      var revele = document.createElement("p");
      revele.className = "recompense-revelee";
      revele.hidden = true;
      revele.setAttribute("aria-live", "polite");
      revele.innerHTML = "<span class=\"recompense-icone\" aria-hidden=\"true\">🎉</span> <span>Tu gagnes&nbsp;: </span>";
      revele.appendChild(contenu);
      var drole = document.createElement("span");
      drole.className = "recompense-phrase";
      revele.appendChild(drole);
      var reecouter = document.createElement("button");
      reecouter.type = "button";
      reecouter.className = "btn-reecouter";
      reecouter.textContent = "🔊 Réécouter";
      reecouter.hidden = !voixDispo();
      revele.appendChild(reecouter);
      boite.appendChild(bouton);
      boite.appendChild(revele);
      total++;
      var aDire = "";
      var ouvrirRecompense = function (anime) {
        bouton.hidden = true;
        var texte = estGentille ? gentille() : phrase();
        drole.textContent = (estGentille ? "💛 " : "😂 ") + texte;
        aDire = "Tu gagnes " + contenu.textContent + ". " + texte;
        revele.hidden = false;
        ouverts++; majCoffre();
        if (anime) { pluie(revele, emojisDe(contenu.textContent).concat(univers)); dire(aDire); }
      };
      reecouter.addEventListener("click", function () { dire(aDire, true); });
      bouton.addEventListener("click", function () {
        ouvrirRecompense(true);
        if (etat && etat.ouverts.indexOf(rang) < 0) { etat.ouverts.push(rang); ecrire(); }
      });
      if (etat && etat.ouverts.indexOf(rang) >= 0) ouvrirRecompense(false);
      if (n.tagName === "LI") { n.innerHTML = ""; n.appendChild(boite); } else n.replaceWith(boite);
    });

    // 2. Le Trésor final (et l'inventaire qui suit) se cache derrière un coffre à ouvrir
    var enfants = Array.prototype.slice.call(el.children), idx = -1;
    for (var i = 0; i < enfants.length; i++) {
      if (/^H[1-4]$/.test(enfants[i].tagName) && /tr[ée]sor/i.test(enfants[i].textContent)) { idx = i; break; }
    }
    if (idx < 0) return;
    var cache = document.createElement("div");
    cache.className = "tresor-cache";
    cache.hidden = true;
    for (var j = idx + 1; j < enfants.length; j++) {
      if (enfants[j].classList.contains("pour-adulte")) break;
      cache.appendChild(enfants[j]);
    }
    if (!cache.children.length) return;
    var coffre = document.createElement("button");
    coffre.type = "button";
    coffre.className = "btn-tresor";
    coffre.innerHTML = "<span class=\"coffre\" aria-hidden=\"true\">🧰</span><span>J'ai fini toutes les épreuves&nbsp;: j'ouvre le trésor&nbsp;!</span>";
    enfants[idx].after(coffre);
    coffre.after(cache);
    var droleTresor = document.createElement("p");
    droleTresor.className = "tresor-phrase";
    cache.insertBefore(droleTresor, cache.firstChild);
    var texteCoffre = coffre.innerHTML;
    majCoffre = function () {
      var bloque = ouverts < total;
      coffre.disabled = bloque;
      coffre.classList.toggle("verrouille", bloque);
      coffre.innerHTML = bloque
        ? "<span class=\"coffre\" aria-hidden=\"true\">🔒</span><span>Ouvre d'abord tes récompenses (" + ouverts + "/" + total + ")</span>"
        : texteCoffre;
    };
    majCoffre();
    // Portail bonus : mis en valeur
    Array.prototype.forEach.call(cache.querySelectorAll("p, li"), function (n) {
      if (/^\s*(🎬\s*)?\**\s*portail bonus/i.test(n.textContent)) n.classList.add("portail-bonus");
    });
    var encore = document.createElement("div");
    encore.className = "encore";
    encore.innerHTML = "<p class=\"encore-titre\">🌟 Mission terminée, bravo&nbsp;!</p><p>Envie d'une nouvelle aventure&nbsp;? Un autre devoir, une leçon à revoir, ou le même univers pour une nouvelle quête.</p>";
    var relancer = document.createElement("button");
    relancer.type = "button";
    relancer.className = "btn btn-encore";
    // Dans l'exemple : « À toi de jouer » ; dans une vraie mission, bulleMachine() remplace par « nouvelle mission »
    relancer.textContent = "🚀 À toi de jouer : commencer une mission";
    relancer.addEventListener("click", function () {
      if (synthese) synthese.cancel();
      if (el.closest("#fil")) $("nouvelle").click();
      else $("mission").scrollIntoView({ behavior: "smooth" });
    });
    encore.appendChild(relancer);
    cache.appendChild(encore);
    var ouvrirTresor = function (anime) {
      coffre.hidden = true;
      var texte = gentille();
      droleTresor.textContent = "🎉 Mission accomplie ! 💛 " + texte;
      cache.hidden = false;
      if (anime) { pluie(enfants[idx], univers.concat(["🏆", "💎", "👑"])); dire("Mission accomplie ! " + texte); }
      Array.prototype.forEach.call(cache.querySelectorAll("img"), function (im) { im.loading = "eager"; });
    };
    coffre.addEventListener("click", function () {
      ouvrirTresor(true);
      if (etat && !etat.tresor) { etat.tresor = true; ecrire(); }
    });
    if (etat && etat.tresor) ouvrirTresor(false);
  }

  /* ---------- Exemple ---------- */
  var ex = window.CARTABLE_EXEMPLE;
  if (ex) {
    contexte.univers = ((ex.demande || "").match(/univers préféré : ([^.]+)/) || [])[1] || "";
    $("exemple-demande").textContent = ex.demande;
    rendre(ex.mission, $("exemple-mission"));
    appliquerTheme($("exemple-mission").closest(".bulle-machine"), $("exemple-mission"));
  }

  /* ---------- Contact ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-contact]"), function (a) {
    if (C.EMAIL) a.href = "mailto:" + C.EMAIL + "?subject=" + encodeURIComponent("Code d'accès Les Devoirs Magiques");
  });

  if (C.PAYHIP) Array.prototype.forEach.call(document.querySelectorAll("[data-payhip]"), function (a) { a.href = C.PAYHIP; });

  /* ---------- Appels au relais ---------- */
  function api(path, body) {
    var opts = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) { var e = new Error(data.error || "La machine ne répond pas. Réessayez dans un instant."); e.status = r.status; throw e; }
        return data;
      });
    }, function () { throw new Error("Connexion impossible. Vérifiez Internet, puis réessayez."); });
  }

  function montrerErreur(id, msg) { var el = $(id); el.textContent = msg; el.hidden = !msg; }

  /* ---------- Étape 1 : le parent ouvre la porte magique ---------- */
  function ouvrir() {
    $("porte").hidden = true;
    if (!$("salle").hidden) return; // mission retrouvée : on reste dessus
    $("depart").hidden = false;
    afficherHisto();
  }

  $("porte").addEventListener("submit", function (e) {
    e.preventDefault();
    var saisie = $("code").value.trim(), accord = $("accord").checked;
    $("code").removeAttribute("aria-invalid");
    if (!saisie) { $("code").setAttribute("aria-invalid", "true"); montrerErreur("porte-erreur", "Entrez le code d'accès."); $("code").focus(); return; }
    if (!accord) { montrerErreur("porte-erreur", "Cochez la case pour confirmer que vous accompagnez votre enfant."); $("accord").focus(); return; }
    var btn = this.querySelector("[type=submit]");
    btn.disabled = true; montrerErreur("porte-erreur", "");
    // Vérification du code sans contacter la machine : avec un bon code et un
    // message vide, le relais répond « message vide » (400) au lieu de 401.
    api("/start", { accessCode: saisie, message: "" }).then(function () { return true; }, function (err) {
      if (err.status === 400) return true;
      throw err;
    }).then(function () {
      code = saisie;
      localStorage.setItem("cm-code", code);
      ouvrir();
      $("classe").focus();
    }).catch(function (err) {
      if (err.status === 401) { $("code").setAttribute("aria-invalid", "true"); montrerErreur("porte-erreur", "Ce code ne fonctionne pas. Copiez-collez la « clé de licence » reçue par e-mail, ou obtenez un code gratuit avec le bouton 🎁 ci-dessus."); }
      else montrerErreur("porte-erreur", err.message);
    }).then(function () { btn.disabled = false; });
  });

  /* ---------- Photos : réduites avant l'envoi ---------- */
  // Lecture d'une photo, avec plusieurs méthodes de secours (certains téléphones en refusent une)
  function estHeic(file) { return /hei[cf]/i.test((file.type || "") + " " + (file.name || "")); }
  // Une étape de lecture qui ne répond pas est abandonnée au bout de 12 secondes
  function avecDelai(promesse) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error("delai")); }, 12000);
      promesse.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }
  function chargerImage(src) {
    return avecDelai(new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("image")); };
      img.src = src;
    }));
  }
  function decoder(file) {
    var url = URL.createObjectURL(file);
    return chargerImage(url).then(function (img) { URL.revokeObjectURL(url); return img; }, function () {
      URL.revokeObjectURL(url);
      if (!window.createImageBitmap) throw new Error("bitmap");
      return avecDelai(createImageBitmap(file, { imageOrientation: "from-image" }));
    }).catch(function () {
      return avecDelai(new Promise(function (resolve, reject) {
        var lecteur = new FileReader();
        lecteur.onload = function () { chargerImage(lecteur.result).then(resolve, reject); };
        lecteur.onerror = function () { reject(new Error("lecture")); };
        lecteur.readAsDataURL(file);
      }));
    });
  }
  function reduirePhoto(file) {
    if (!file || (file.type && !/^image\//.test(file.type) && !estHeic(file))) return Promise.reject(new Error("Ce fichier n'est pas une photo."));
    return decoder(file).then(function (img) {
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      var k = Math.min(1, PHOTO_MAX_PX / Math.max(w, h));
      var cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
      var ctx = cv.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      if (img.close) img.close();
      return cv.toDataURL("image/jpeg", 0.85);
    }, function () {
      throw new Error(estHeic(file)
        ? "Cette photo est au format HEIC, que ce navigateur ne sait pas lire. Faites plutôt une capture d'écran de la photo, ou utilisez le bouton « 📷 Prendre en photo »."
        : "Impossible de lire cette photo. Essayez le bouton « 📷 Prendre en photo », ou une capture d'écran.");
    });
  }

  function brancherPhoto(cle) {
    var entrees = [$("photo-" + cle), $("photo-" + cle + "-camera")].filter(Boolean);
    var boutons = entrees.map(function (i) { return document.querySelector('label[for="' + i.id + '"]'); });
    var apercu = $("apercu-" + cle), statut = $("statut-" + cle), errId = cle + "-erreur";
    var enCours = 0;
    function afficher() {
      apercu.innerHTML = "";
      photos[cle].forEach(function (dataUrl, i) {
        var f = document.createElement("figure");
        var im = document.createElement("img"); im.src = dataUrl; im.alt = "Photo " + (i + 1);
        var b = document.createElement("button"); b.type = "button"; b.textContent = "Retirer";
        b.setAttribute("aria-label", "Retirer la photo " + (i + 1));
        b.addEventListener("click", function () { photos[cle].splice(i, 1); afficher(); });
        f.appendChild(im); f.appendChild(b); apercu.appendChild(f);
      });
      apercu.hidden = photos[cle].length === 0;
      var plein = photos[cle].length >= MAX_PHOTOS;
      entrees.forEach(function (i) { i.disabled = plein; });
      boutons.forEach(function (b) { if (b) b.classList.toggle("inactif", plein); });
      if (plein) montrerErreur(errId, MAX_PHOTOS + " photos maximum : retirez-en une pour en ajouter une autre.");
      // Après une première photo, les boutons invitent à en ajouter une autre
      boutons.forEach(function (b) {
        if (!b || !b.lastChild) return;
        if (!b.hasAttribute("data-texte")) b.setAttribute("data-texte", b.lastChild.textContent);
        var court = b.getAttribute("data-texte").length < 10;
        b.lastChild.textContent = photos[cle].length && !court
          ? (/Prendre/.test(b.getAttribute("data-texte")) ? " Prendre une autre photo" : " Ajouter d'autres photos")
          : b.getAttribute("data-texte");
      });
    }
    function vider() { photos[cle] = []; entrees.forEach(function (i) { i.value = ""; }); afficher(); }
    entrees.forEach(function (input) {
      input.addEventListener("change", function () {
        var fichiers = Array.prototype.slice.call(input.files || []);
        if (!fichiers.length) return;
        var place = MAX_PHOTOS - photos[cle].length;
        if (fichiers.length > place) montrerErreur(errId, MAX_PHOTOS + " photos maximum : les photos en trop n'ont pas été ajoutées.");
        else montrerErreur(errId, "");
        enCours++;
        statut.textContent = fichiers.length > 1 ? "⏳ Préparation des photos…" : "⏳ Préparation de la photo…";
        statut.hidden = false;
        Promise.all(fichiers.slice(0, place).map(function (f) {
          return reduirePhoto(f).then(function (d) { return d; }, function (err) { montrerErreur(errId, err.message); return null; });
        })).then(function (liste) {
          liste.forEach(function (d) { if (d && photos[cle].length < MAX_PHOTOS) photos[cle].push(d); });
          afficher();
        }).then(function () {
          input.value = ""; // remis à zéro APRÈS la lecture (sinon certains téléphones perdent le fichier)
          if (--enCours <= 0) { enCours = 0; statut.hidden = true; }
        });
      });
    });
    return vider;
  }
  // Navigateur intégré à une application : prévenir que l'ajout de photos peut y être bloqué
  if (/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Messenger|Snapchat|Line\/|LinkedInApp|GSA\/|; wv\)/i.test(navigator.userAgent || "")) {
    Array.prototype.forEach.call(document.querySelectorAll(".alerte-appli"), function (p) { p.hidden = false; });
  }
  var viderDepart = brancherPhoto("depart"), viderSuite = brancherPhoto("suite");

  /* ---------- Puces de passions ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-passion]"), function (b) {
    b.addEventListener("click", function () {
      $("passion").value = b.getAttribute("data-passion");
      Array.prototype.forEach.call(document.querySelectorAll("[data-passion]"), function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    });
  });

  /* ---------- Fil de la conversation ---------- */
  function bulleEnfant(texte, liste, nbPhotos) {
    var d = document.createElement("div"); d.className = "bulle bulle-enfant";
    var p = document.createElement("p"); p.textContent = texte; d.appendChild(p);
    if (nbPhotos && !(liste && liste.length)) {
      var n = document.createElement("p"); n.className = "photos-envoyees";
      n.textContent = nbPhotos > 1 ? "📷 " + nbPhotos + " photos envoyées" : "📷 1 photo envoyée";
      d.appendChild(n);
    }
    if (liste && liste.length) {
      var g = document.createElement("div"); g.className = "vignettes";
      liste.forEach(function (dataUrl, i) { var im = document.createElement("img"); im.src = dataUrl; im.alt = "Photo " + (i + 1) + " envoyée"; g.appendChild(im); });
      d.appendChild(g);
    }
    $("fil").appendChild(d);
    d.scrollIntoView({ behavior: "smooth", block: "end" });
  }

  function bulleMachine(markdown, erreur, reprendre, etat) {
    var d = document.createElement("div"); d.className = "bulle bulle-machine" + (erreur ? " bulle-erreur" : "");
    var m = document.createElement("div"); m.className = "mission";
    if (erreur) {
      var p = document.createElement("p"); p.textContent = markdown; m.appendChild(p);
      if (reprendre) {
        var b = document.createElement("button"); b.type = "button"; b.className = "btn btn-petit";
        b.textContent = "Voir si la mission est prête";
        b.addEventListener("click", function () { d.remove(); reprendre(); });
        m.appendChild(b);
      }
    }
    else { rendre(markdown, m, conversationId, etat); appliquerTheme(d, m); }
    d.appendChild(m);
    $("fil").appendChild(d);
    Array.prototype.forEach.call(d.querySelectorAll(".btn-encore"), function (x) { x.textContent = "🚀 Faire une nouvelle mission"; });
    d.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function occupe(oui) {
    $("attente").hidden = !oui;
    $("suite").hidden = oui;
    $("suite").querySelector("[type=submit]").disabled = oui;
    // « Nouvelle mission » reste toujours utilisable, même pendant que la machine travaille
    Array.prototype.forEach.call(document.querySelectorAll(".outils-fin button:not(#nouvelle)"), function (b) { b.disabled = oui; });
    if (oui) $("attente-texte").textContent = ATTENTES[0][1];
  }

  function attendre(n, ratees, g, premierDelai) {
    ratees = ratees || 0;
    if (g === undefined) g = generation;
    if (g !== generation) return Promise.reject({ abandon: true }); // mission abandonnée : on arrête d'interroger
    return new Promise(function (r) { setTimeout(r, premierDelai !== undefined ? premierDelai : POLL_MS); }).then(function () {
      return api("/result?c=" + encodeURIComponent(conversationId)).catch(function (err) {
        // Coupure réseau passagère (téléphone, Wi-Fi…) : on réessaie sans abandonner
        if (ratees < 5) return { status: "reseau" };
        err.reprendre = true; throw err;
      });
    }).then(function (data) {
      if (data.status === "done") return data.content;
      if (data.status === "error") throw new Error(data.error || "La machine n'a pas pu répondre.");
      if (data.status === "reseau") return attendre(n + 1, ratees + 1, g);
      if (n >= POLL_MAX) {
        var e = new Error("La machine travaille encore sur ce long devoir. Votre mission n'est pas perdue : cliquez ci-dessous dans un petit moment pour la récupérer.");
        e.reprendre = true; throw e;
      }
      // Étape réelle de la machine quand le relais la connaît, sinon messages minutés
      var actions = (data.actions || []).join(" ");
      var images = (actions.match(/generate_image/g) || []).length;
      if (images) $("attente-texte").textContent = images > 1 ? "Elle dessine les images de ta mission… 🎨 (" + images + " images)" : "Elle dessine l'image de ta mission… 🎨";
      else if (/enable/.test(actions)) $("attente-texte").textContent = "Elle prépare ses pinceaux et ses outils…";
      else ATTENTES.forEach(function (a) { if (n === a[0]) $("attente-texte").textContent = a[1]; });
      return attendre(n + 1, 0, g);
    });
  }

  var PLACEHOLDER = $("reponse").placeholder;
  // Bouton « Je suis prêt ! » : visible juste après le rituel de préparation (1er message de la machine)
  function majVasy() {
    var f = sauvegarde ? sauvegarde.fil : [];
    var installation = f.length === 2 && f[1].qui === "machine" && !sauvegarde.enCours;
    $("vas-y").hidden = !installation;
    // La case de réponse dit clairement quoi écrire
    var lab = $("reponse-label");
    lab.className = installation ? "reponse-label-visible" : "visuel-masque";
    lab.textContent = installation ? "✍️ Écris « Je suis prêt ! » ici pour lancer la mission :" : "Ta réponse à la machine";
    $("reponse").placeholder = installation ? "Je suis prêt ! (ou : Je suis prête !)" : PLACEHOLDER;
  }

  function recevoir(contenu) {
    var etat = { ouverts: [], tresor: false };
    if (sauvegarde) { sauvegarde.fil.push({ qui: "machine", md: contenu, etat: etat }); sauvegarde.enCours = false; ecrire(); }
    bulleMachine(contenu, false, null, etat);
    majVasy();
    prechargerMission(contenu);
  }

  /* ---------- Préchargement : la mission se prépare pendant que l'enfant lit le rituel ----------
     Dès que le rituel arrive (il se termine par « dis "Je suis prêt !" »), on envoie discrètement
     « Je suis prêt ! » à la machine. Quand l'enfant touche le bouton, la mission est déjà prête. */
  var precharge = null;
  var PRET = /pr[eê]te?\b|vas[- ]?y|c'?est parti|on y va|\bgo\b|\bok\b|\boui\b/i;
  function prechargerMission(contenu) {
    if (!sauvegarde || !conversationId || sauvegarde.prechargee) return;
    if (sauvegarde.fil.length !== 2 || !/je suis pr[eê]t/i.test(contenu)) return; // seulement après le rituel
    var g = generation;
    sauvegarde.prechargee = "envoi"; ecrire();
    precharge = api("/reply", { accessCode: code, conversationId: conversationId, message: "Je suis prêt !" }).then(function () {
      if (g === generation && sauvegarde) { sauvegarde.prechargee = "ok"; ecrire(); }
    }, function () {
      if (g === generation && sauvegarde) { sauvegarde.prechargee = false; ecrire(); }
    });
  }
  function lancerMissionPrechargee(texte) {
    bulleEnfant(texte);
    sauvegarde.fil.push({ qui: "enfant", texte: texte, photos: 0 });
    sauvegarde.enCours = true; sauvegarde.prechargee = false; ecrire();
    majVasy();
    occupe(true);
    $("attente-texte").textContent = "La mission arrive… ✨";
    var g = generation;
    return Promise.resolve(precharge).then(function () { return attendre(0, 0, g, 200); })
      .then(siActuelle(g, recevoir)).catch(siActuelle(g, signaler)).then(siActuelle(g, function () { occupe(false); }));
  }

  // Numéro de mission : une réponse qui arrive après « Nouvelle mission » est ignorée
  var generation = 0;
  function siActuelle(g, f) { return function (x) { if (g === generation) return f(x); }; }

  function patienter() {
    var g = generation;
    occupe(true);
    return attendre(0).then(siActuelle(g, recevoir)).catch(siActuelle(g, signaler)).then(siActuelle(g, function () { occupe(false); }));
  }

  function signaler(err) {
    if (err.status === 401) { localStorage.removeItem("cm-code"); sessionStorage.removeItem("cm-code"); bulleMachine("Le code d'accès ne fonctionne plus. Rechargez la page et entrez un nouveau code.", true); }
    else bulleMachine(err.message, true, err.reprendre && conversationId ? patienter : null);
  }

  function envoyer(chemin, corps, texte, liste) {
    bulleEnfant(texte, liste);
    if (!sauvegarde) sauvegarde = { v: 1, univers: contexte.univers, fil: [] };
    sauvegarde.fil.push({ qui: "enfant", texte: texte, photos: (liste || []).length });
    sauvegarde.enCours = true; ecrire();
    majVasy();
    occupe(true);
    var g = generation;
    var avant = precharge; // un envoi discret en cours doit être terminé avant le suivant
    return Promise.resolve(avant).then(function () { return api(chemin, corps); }).then(function (data) {
      if (g !== generation) throw { abandon: true };
      if (data.conversationId) { conversationId = data.conversationId; ecrire(); }
      return attendre(0);
    }).then(siActuelle(g, recevoir)).catch(function (err) {
      if (g !== generation || (err && err.abandon)) return;
      // Le message n'est jamais parti : on ne le garde pas comme « en cours »
      if (sauvegarde && !conversationId) effacerSauvegarde();
      else if (sauvegarde && !err.reprendre) {
        sauvegarde.enCours = false;
        if (sauvegarde.fil.length && sauvegarde.fil[sauvegarde.fil.length - 1].qui === "enfant") sauvegarde.fil.pop();
        ecrire();
      }
      signaler(err);
    }).then(siActuelle(g, function () { occupe(false); }));
  }

  /* ---------- Étapes 2 et 3 : lancer la mission ---------- */
  $("depart").addEventListener("submit", function (e) {
    e.preventDefault();
    var prenom = $("prenom").value.replace(/[^\p{L}\p{N} '’-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 30);
    var classe = $("classe").value, passion = $("passion").value.trim(), devoir = $("devoir").value.trim(), liste = photos.depart.slice(), photo = liste.length > 0;
    Array.prototype.forEach.call(this.querySelectorAll("[aria-invalid]"), function (el) { el.removeAttribute("aria-invalid"); });
    var manque = !classe ? "classe" : !passion ? "passion" : (!devoir && !photo) ? "devoir" : null;
    if (manque) {
      $(manque).setAttribute("aria-invalid", "true"); $(manque).focus();
      montrerErreur("depart-erreur", manque === "devoir" ? "Écrivez le devoir, ou ajoutez une photo de l'exercice." : manque === "classe" ? "Choisissez la classe." : "Dites ce que votre enfant adore.");
      return;
    }
    // Profil facultatif : fonctionnement (donnée de santé → accord explicite) et préférences
    var coches = function (sel) { return Array.prototype.map.call(document.querySelectorAll(sel + ":checked"), function (i) { return i.value; }); };
    var fonctionnement = coches('input[name="fonctionnement"]');
    var preferences = coches('input[name="preference"]').concat(coches('input[name="univers"]'));
    var autre = $("profil-autre").value.trim();
    if ((fonctionnement.length || autre) && !$("accord-profil").checked) {
      montrerErreur("depart-erreur", "Pour transmettre les informations sur le fonctionnement de votre enfant, cochez la case d'accord (ou décochez ces informations).");
      $("accord-profil").focus();
      return;
    }
    var profil = [];
    if (fonctionnement.length) profil.push("mon fonctionnement : " + fonctionnement.join(", "));
    if (preferences.length) profil.push("je préfère " + preferences.join(" et "));
    if (autre) profil.push("à savoir aussi : " + autre);
    montrerErreur("depart-erreur", "");
    var texte = (prenom ? "Mon prénom (ou pseudo) : " + prenom + ". " : "") + "Je suis en " + classe + ". Mon univers préféré : " + passion + ". " +
      (profil.length ? "Infos de mon parent pour adapter la mission : " + profil.join(" ; ") + ". " : "") +
      (devoir ? "Mon devoir : " + devoir : (liste.length > 1 ? "Mon devoir est sur les " + liste.length + " photos." : "Mon devoir est sur la photo.")) +
      (devoir && photo ? (liste.length > 1 ? " (Il y a aussi " + liste.length + " photos de l'exercice.)" : " (Il y a aussi une photo de l'exercice.)") : "");
    contexte.univers = passion;
    contexte.tsa = fonctionnement.some(function (f) { return /TSA/.test(f); });
    // Son coupé au départ pour un enfant avec un TSA ou une hypersensibilité
    if (fonctionnement.some(function (f) { return /TSA|hypersensib/i.test(f); })) reglerSon(false);
    var corps = { accessCode: code, message: texte };
    if (photo) corps.images = liste.map(function (d) { return { dataUrl: d }; });
    $("depart").hidden = true;
    $("salle").hidden = false;
    $("fil").innerHTML = "";
    effacerSauvegarde();
    $("historique").hidden = true;
    $("reprise").hidden = true;
    conversationId = null;
    try { localStorage.setItem("dm-profil", JSON.stringify({ prenom: $("prenom").value, classe: classe, passion: passion })); } catch (err) {}
    envoyer("/start", corps, texte, liste);
    viderDepart();
  });

  /* ---------- Étape 4 : répondre à la machine ---------- */
  $("suite").addEventListener("submit", function (e) {
    e.preventDefault();
    var texte = $("reponse").value.trim(), liste = photos.suite.slice(), photo = liste.length > 0;
    if (!texte && !photo) { montrerErreur("suite-erreur", "Écris un message à la machine."); $("reponse").focus(); return; }
    if (!conversationId) { montrerErreur("suite-erreur", "Commence d'abord une nouvelle mission."); return; }
    montrerErreur("suite-erreur", "");
    if (!texte) texte = liste.length > 1 ? "Voici mes " + liste.length + " photos." : "Voici une photo.";
    $("reponse").value = "";
    if (sauvegarde && sauvegarde.prechargee === "ok" || (sauvegarde && sauvegarde.prechargee === "envoi" && precharge)) {
      if (!photo && PRET.test(texte) && texte.length < 60) { lancerMissionPrechargee(texte); return; }
      sauvegarde.prechargee = false;
    }
    var corps = { accessCode: code, conversationId: conversationId, message: texte };
    if (photo) corps.images = liste.map(function (d) { return { dataUrl: d }; });
    envoyer("/reply", corps, texte, liste);
    viderSuite();
  });
  $("reponse").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("suite").requestSubmit(); }
  });

  $("btn-vas-y").addEventListener("click", function () {
    $("reponse").value = "Je suis prêt(e) !";
    $("suite").requestSubmit();
  });

  // Tous les boutons « Nouvelle mission » (en haut, dans le bandeau « Mission retrouvée »…)
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-nouvelle]");
    if (b) nouvelleMission();
    if (e.target.closest && e.target.closest("[data-historique]")) {
      nouvelleMission();
      setTimeout(function () { $("historique").scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
    }
  });

  $("imprimer").addEventListener("click", function () { window.print(); });
  $("nouvelle").addEventListener("click", function () { nouvelleMission(); });
  function nouvelleMission() {
    generation++;
    precharge = null;
    if (sauvegarde) archiver(sauvegarde); // la mission quittée reste dans « Mes missions »
    conversationId = null;
    effacerSauvegarde();
    if (synthese) synthese.cancel();
    occupe(false);
    majVasy();
    viderSuite();
    $("fil").innerHTML = "";
    $("salle").hidden = true;
    // Sans code d'accès enregistré, on repasse par la porte
    if (code) $("depart").hidden = false; else { $("porte").hidden = false; $("depart").hidden = true; }
    $("devoir").value = "";
    afficherHisto();
    $("mission").scrollIntoView({ behavior: "smooth" });
    $("devoir").focus({ preventScroll: true });
  }

  /* ---------- Démarrage ---------- */
  majInterrupteurs();
  if (!API) { $("porte").hidden = true; $("ferme").hidden = false; return; }
  if (code) { $("code").value = code; $("accord").checked = false; }

  // Profil de la dernière mission (prénom, classe, univers) pré-rempli
  try {
    var pr = JSON.parse(localStorage.getItem("dm-profil") || "null");
    if (pr) { $("prenom").value = pr.prenom || ""; $("classe").value = pr.classe || ""; $("passion").value = pr.passion || ""; }
  } catch (e) {}

  // Mission retrouvée après une fermeture ou un rechargement de la page
  // On ne la rouvre JAMAIS d'elle-même : on arrive toujours sur une page neuve.
  // Si elle a été interrompue il y a moins de 3 heures, un encadré propose de la reprendre ;
  // sinon elle reste disponible dans « Mes missions ».
  sauvegarde = lireSauvegarde();
  if (sauvegarde && sauvegarde.fil.length) {
    archiver(sauvegarde);
    var terminee = sauvegarde.fil.some(function (b) { return b.etat && b.etat.tresor; });
    var recente = Date.now() - sauvegarde.quand < 3 * 3600 * 1000;
    if (recente && (sauvegarde.enCours || !terminee)) {
      var minutes = Math.max(1, Math.round((Date.now() - sauvegarde.quand) / 60000));
      $("reprise-texte").textContent = (sauvegarde.enCours ? "⏳ Une mission était en préparation" : "📌 Une mission n'est pas terminée") +
        " (il y a " + (minutes < 60 ? minutes + " min" : Math.round(minutes / 60) + " h") + ")." + " Voulez-vous la reprendre ?";
      $("reprise").hidden = false;
      var gardee = sauvegarde;
      sauvegarde = null;
      $("btn-reprendre").addEventListener("click", function () {
        $("reprise").hidden = true;
        sauvegarde = gardee;
        afficherSauvegarde("✨ Mission reprise : tu peux continuer là où tu l'avais laissée.");
      });
      $("btn-ignorer").addEventListener("click", function () {
        $("reprise").hidden = true;
        localStorage.removeItem(CLE);
        afficherHisto();
      });
    } else { effacerSauvegarde(); }
  } else { sauvegarde = null; }
  afficherHisto();

  function afficherSauvegarde(message) {
    occupe(false);
    conversationId = sauvegarde.conversationId || null;
    contexte.univers = sauvegarde.univers || "";
    if (code) { $("porte").hidden = true; }
    $("depart").hidden = true;
    $("salle").hidden = false;
    $("fil").innerHTML = "";
    archiver(sauvegarde);
    var info = document.createElement("p");
    info.className = "retrouvee";
    info.textContent = message;
    info.appendChild(document.createElement("br"));
    var neuve = document.createElement("button");
    neuve.type = "button"; neuve.className = "btn btn-petit"; neuve.setAttribute("data-nouvelle", "");
    neuve.textContent = "✨ Ou commencer une nouvelle mission";
    info.appendChild(neuve);
    $("fil").appendChild(info);
    sauvegarde.fil.forEach(function (b) {
      if (b.qui === "enfant") bulleEnfant(b.texte, null, b.photos);
      else { b.etat = b.etat || { ouverts: [], tresor: false }; bulleMachine(b.md, false, null, b.etat); }
    });
    if (sauvegarde.enCours) {
      if (conversationId) patienter();
      else { sauvegarde.enCours = false; ecrire(); bulleMachine("La mission n'avait pas eu le temps de partir. Cliquez sur « Nouvelle mission » pour la relancer.", true); }
    }
    majVasy();
    afficherHisto();
    setTimeout(function () { $("mission").scrollIntoView({ block: "start" }); }, 50);
  }
})();
