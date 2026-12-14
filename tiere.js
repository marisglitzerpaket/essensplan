/* Gezeichnete Tiere für die Kinder (SVG, 100×100) und ihre Farben */
(function () {
  function eyes(y, dx, r) {
    r = r || 5;
    return '<circle cx="' + (50 - dx) + '" cy="' + y + '" r="' + r + '" fill="#3a2740"/><circle cx="' + (50 + dx) + '" cy="' + y + '" r="' + r + '" fill="#3a2740"/>' +
      '<circle cx="' + (51.6 - dx) + '" cy="' + (y - 1.8) + '" r="' + (r * 0.36) + '" fill="#fff"/><circle cx="' + (51.6 + dx) + '" cy="' + (y - 1.8) + '" r="' + (r * 0.36) + '" fill="#fff"/>';
  }
  function cheeks(y, dx) {
    return '<ellipse cx="' + (50 - dx) + '" cy="' + y + '" rx="6" ry="4" fill="#ff8fab" opacity=".45"/><ellipse cx="' + (50 + dx) + '" cy="' + y + '" rx="6" ry="4" fill="#ff8fab" opacity=".45"/>';
  }
  var smile = '<path d="M44 70q6 5 12 0" fill="none" stroke="#3a2740" stroke-width="2.6" stroke-linecap="round"/>';

  var T = {
    katze: { name: 'Katze', svg:
      '<path d="M20 46L24 12l24 20zM80 46L76 12 52 32z" fill="#f4a462"/><path d="M27 38l2-17 13 11zM73 38l-2-17-13 11z" fill="#ffc6d3"/>' +
      '<ellipse cx="50" cy="58" rx="36" ry="32" fill="#f4a462"/><path d="M38 30q12-6 24 0l-4 8q-8-4-16 0z" fill="#e2884a"/>' +
      eyes(55, 14) + cheeks(66, 22) + '<path d="M46 63h8l-4 4.5z" fill="#e0607e"/>' + smile +
      '<path d="M14 62l16 2M14 70l16-2M86 62l-16 2M86 70l-16-2" stroke="#b5643a" stroke-width="1.8" stroke-linecap="round"/>' },
    hund: { name: 'Hund', svg:
      '<ellipse cx="50" cy="56" rx="33" ry="32" fill="#e9c29b"/>' +
      '<path d="M22 30q-14 6-10 34 2 10 12 6 6-14 6-34z" fill="#a8774f"/><path d="M78 30q14 6 10 34-2 10-12 6-6-14-6-34z" fill="#a8774f"/>' +
      '<ellipse cx="62" cy="46" rx="11" ry="9" fill="#d4a57a"/>' + eyes(50, 13) +
      '<ellipse cx="50" cy="70" rx="17" ry="13" fill="#f7e3cc"/><ellipse cx="50" cy="63" rx="6" ry="4.5" fill="#3a2740"/>' +
      '<path d="M50 67v4M44 73q6 5 12 0" fill="none" stroke="#3a2740" stroke-width="2.4" stroke-linecap="round"/><path d="M47 76q3 7 6 0z" fill="#ff8fab"/>' },
    hase: { name: 'Hase', svg:
      '<ellipse cx="36" cy="24" rx="9" ry="22" fill="#f3eef7" transform="rotate(-10 36 24)"/><ellipse cx="64" cy="24" rx="9" ry="22" fill="#f3eef7" transform="rotate(10 64 24)"/>' +
      '<ellipse cx="36" cy="25" rx="4.5" ry="15" fill="#ffc6d3" transform="rotate(-10 36 25)"/><ellipse cx="64" cy="25" rx="4.5" ry="15" fill="#ffc6d3" transform="rotate(10 64 25)"/>' +
      '<ellipse cx="50" cy="62" rx="32" ry="29" fill="#f3eef7"/>' + eyes(58, 13) + cheeks(68, 21) +
      '<path d="M47 66h6l-3 3.5z" fill="#e0607e"/><path d="M50 69.5v4M44 73q3 3 6 0q3 3 6 0" fill="none" stroke="#3a2740" stroke-width="2.2" stroke-linecap="round"/>' +
      '<rect x="46.5" y="76" width="7" height="6" rx="1.5" fill="#fff" stroke="#d9cfe0"/>' },
    baer: { name: 'Bär', svg:
      '<circle cx="24" cy="28" r="12" fill="#b9845b"/><circle cx="76" cy="28" r="12" fill="#b9845b"/><circle cx="24" cy="28" r="6" fill="#e7b98f"/><circle cx="76" cy="28" r="6" fill="#e7b98f"/>' +
      '<circle cx="50" cy="56" r="34" fill="#b9845b"/>' + eyes(51, 13) +
      '<ellipse cx="50" cy="69" rx="15" ry="12" fill="#e7c9a5"/><ellipse cx="50" cy="64" rx="6" ry="4.2" fill="#3a2740"/>' +
      '<path d="M50 68v3M45 72q5 4 10 0" fill="none" stroke="#3a2740" stroke-width="2.4" stroke-linecap="round"/>' + cheeks(66, 25) },
    fuchs: { name: 'Fuchs', svg:
      '<path d="M18 48L22 10l28 22zM82 48L78 10 50 32z" fill="#f08a4b"/><path d="M25 40l2-21 15 12zM75 40l-2-21-15 12z" fill="#3a2740" opacity=".75"/>' +
      '<path d="M50 90C24 90 14 66 16 48c8-14 22-18 34-18s26 4 34 18c2 18-8 42-34 42z" fill="#f08a4b"/>' +
      '<path d="M50 90c-14 0-26-8-30-24 10 0 20 4 30 12 10-8 20-12 30-12-4 16-16 24-30 24z" fill="#fff6ee"/>' +
      eyes(55, 14) + '<ellipse cx="50" cy="76" rx="5" ry="3.6" fill="#3a2740"/>' },
    panda: { name: 'Panda', svg:
      '<circle cx="24" cy="28" r="12" fill="#3a2740"/><circle cx="76" cy="28" r="12" fill="#3a2740"/>' +
      '<circle cx="50" cy="56" r="34" fill="#fbfafc"/>' +
      '<ellipse cx="36" cy="52" rx="9" ry="12" fill="#3a2740" transform="rotate(25 36 52)"/><ellipse cx="64" cy="52" rx="9" ry="12" fill="#3a2740" transform="rotate(-25 64 52)"/>' +
      '<circle cx="37" cy="51" r="4" fill="#fff"/><circle cx="63" cy="51" r="4" fill="#fff"/><circle cx="37.6" cy="50.4" r="2.2" fill="#3a2740"/><circle cx="62.4" cy="50.4" r="2.2" fill="#3a2740"/>' +
      '<ellipse cx="50" cy="65" rx="5.5" ry="4" fill="#3a2740"/>' + smile + cheeks(68, 24) },
    frosch: { name: 'Frosch', svg:
      '<circle cx="30" cy="30" r="15" fill="#7fd38c"/><circle cx="70" cy="30" r="15" fill="#7fd38c"/>' +
      '<ellipse cx="50" cy="62" rx="40" ry="28" fill="#7fd38c"/>' +
      '<circle cx="30" cy="29" r="9" fill="#fff"/><circle cx="70" cy="29" r="9" fill="#fff"/><circle cx="31" cy="30" r="5" fill="#3a2740"/><circle cx="71" cy="30" r="5" fill="#3a2740"/>' +
      '<circle cx="32.5" cy="28" r="1.8" fill="#fff"/><circle cx="72.5" cy="28" r="1.8" fill="#fff"/>' +
      '<path d="M30 64q20 16 40 0" fill="none" stroke="#2f7a45" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="45" cy="52" r="1.6" fill="#2f7a45"/><circle cx="55" cy="52" r="1.6" fill="#2f7a45"/>' + cheeks(62, 30) },
    eule: { name: 'Eule', svg:
      '<path d="M20 34L24 12l14 14zM80 34L76 12 62 26z" fill="#9f82c9"/>' +
      '<ellipse cx="50" cy="58" rx="34" ry="34" fill="#b79ad6"/><path d="M28 74q22-14 44 0q-6 16-22 16t-22-16z" fill="#e6dbf4"/>' +
      '<circle cx="36" cy="48" r="13" fill="#fff"/><circle cx="64" cy="48" r="13" fill="#fff"/>' +
      '<circle cx="37" cy="49" r="6.5" fill="#3a2740"/><circle cx="63" cy="49" r="6.5" fill="#3a2740"/><circle cx="39" cy="46.5" r="2.2" fill="#fff"/><circle cx="65" cy="46.5" r="2.2" fill="#fff"/>' +
      '<path d="M45 58h10l-5 8z" fill="#f6b04b"/>' +
      '<path d="M38 80l3 4 3-4M47 82l3 4 3-4M56 80l3 4 3-4" fill="none" stroke="#b79ad6" stroke-width="2" stroke-linecap="round"/>' },
    loewe: { name: 'Löwe', svg:
      '<circle cx="50" cy="54" r="40" fill="#e9a23b"/>' +
      '<g fill="#d48a28"><circle cx="18" cy="40" r="9"/><circle cx="82" cy="40" r="9"/><circle cx="16" cy="62" r="9"/><circle cx="84" cy="62" r="9"/><circle cx="30" cy="20" r="9"/><circle cx="70" cy="20" r="9"/><circle cx="50" cy="14" r="9"/><circle cx="30" cy="86" r="9"/><circle cx="70" cy="86" r="9"/><circle cx="50" cy="92" r="8"/></g>' +
      '<circle cx="50" cy="56" r="28" fill="#f7c873"/><circle cx="30" cy="34" r="6" fill="#f7c873"/><circle cx="70" cy="34" r="6" fill="#f7c873"/>' +
      eyes(52, 11) + '<path d="M45 61h10l-5 5z" fill="#a0522d"/>' +
      '<path d="M50 66v3M44 70q6 5 12 0" fill="none" stroke="#3a2740" stroke-width="2.4" stroke-linecap="round"/>' + cheeks(64, 18) },
    einhorn: { name: 'Einhorn', svg:
      '<path d="M50 4l7 26H43z" fill="#ffe08a"/><path d="M45.5 22l9-3M44.5 27l11-3M47 15l6-2" stroke="#f2b84b" stroke-width="2"/>' +
      '<path d="M26 40L28 18l16 14zM74 40L72 18 56 32z" fill="#fbf7ff"/><path d="M30 34l1-10 7 7zM70 34l-1-10-7 7z" fill="#ffc6d3"/>' +
      '<ellipse cx="50" cy="58" rx="31" ry="31" fill="#fbf7ff"/>' +
      '<path d="M22 46q-6 20 6 40q2-20 8-30zM26 36q-8 4-8 14 8-6 16-6z" fill="#cdb4fb"/><path d="M30 34q4-6 14-6-4 6-4 12z" fill="#a9d6ff"/><path d="M24 54q-2 14 6 24 0-14 4-22z" fill="#ffb3c8"/>' +
      '<path d="M53 55q5 4 10 0M37 55q5 4 10 0" fill="none" stroke="#3a2740" stroke-width="2.8" stroke-linecap="round"/>' + cheeks(66, 18) + smile }
  };
  var C = [
    { key: 'rosa', name: 'Rosa', c: '#ffb3c8' }, { key: 'flieder', name: 'Flieder', c: '#cdb4fb' },
    { key: 'himmel', name: 'Himmelblau', c: '#a9d6ff' }, { key: 'mint', name: 'Mint', c: '#a8e6cf' },
    { key: 'zitrone', name: 'Zitrone', c: '#fff09a' }, { key: 'pfirsich', name: 'Pfirsich', c: '#ffc9a3' },
    { key: 'tuerkis', name: 'Türkis', c: '#9ee6e6' }, { key: 'koralle', name: 'Koralle', c: '#ff9e9e' }
  ];
  window.TIERE = T;
  window.KINDFARBEN = C;
  window.tierSvg = function (key) {
    var t = T[key] || T.katze;
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' + t.svg + '</svg>';
  };
})();
