// Tallrulle som på børsene: hvert siffer er en kolonne 0–9 som glir til det nye sifferet,
// kantene tones ut (maske). Ikke-sifre (+, −, °, m/s) forblir vanlig tekst. Stil: global.css (.roll).
const DIGITS = '0123456789';

export function roll(el: HTMLElement, text: string) {
  if (el.dataset.roll === text) return;
  el.classList.add('roll');
  // Skjermlesere får verdien fra en skjult tekst (.sr-only); sifferhjulene er aria-hidden. (aria-label er ikke lov på
  // dd og span uten rolle, og role=img på et tall er feil.)
  const shape = text.replace(/\d/g, '#');
  const cols = el.querySelectorAll<HTMLElement>('.roll-s');
  if (el.dataset.rollShape !== shape || !cols.length) {
    // Ny form (annet tegn, f.eks. "0°" → "+1°", eller annen lengde, f.eks. 9 → 10): bygges på nytt.
    // Hvis det tidligere var et tall, starter kolonnene fra de gamle sifrene (justert fra høyre: enere med enere,
    // tiere med tiere; nye fra 0) og ruller til de nye.
    const prev = cols.length && el.dataset.roll ? [...el.dataset.roll].filter((ch) => /\d/.test(ch)) : null;
    const next = [...text].filter((ch) => /\d/.test(ch));
    el.dataset.rollShape = shape;
    const sr = document.createElement('span');
    sr.className = 'sr-only'; sr.textContent = text;
    el.replaceChildren(sr, ...[...text].map((ch) => {
      if (!/\d/.test(ch)) {
        const s = document.createElement('span');
        s.className = 'roll-c'; s.setAttribute('aria-hidden', 'true'); s.textContent = ch;
        return s;
      }
      const d = document.createElement('span');
      d.className = 'roll-d'; d.setAttribute('aria-hidden', 'true');
      const st = document.createElement('span');
      st.className = 'roll-s';
      st.innerHTML = [...DIGITS].map((x) => `<span>${x}</span>`).join('');
      st.style.transform = `translateY(${-+ch * 10}%)`;
      d.append(st);
      return d;
    }));
    if (prev) {
      const fresh = el.querySelectorAll<HTMLElement>('.roll-s');
      const from = (k: number) => +(prev[prev.length - (next.length - k)] ?? 0);
      fresh.forEach((st, k) => { st.style.transition = 'none'; st.style.transform = `translateY(${-from(k) * 10}%)`; });
      void el.offsetHeight; // startposisjonen er tegnet, nå overgang til de nye sifrene
      fresh.forEach((st, k) => { st.style.transition = ''; st.style.transform = `translateY(${-+next[k]! * 10}%)`; });
    }
  } else {
    let k = 0;
    const digits = [...text].filter((ch) => /\d/.test(ch));
    for (const st of cols) st.style.transform = `translateY(${-+digits[k++]! * 10}%)`;
    const sr = el.querySelector('.sr-only');
    if (sr) sr.textContent = text;
    let i = 0;
    const plain = el.querySelectorAll<HTMLElement>('.roll-c');
    for (const ch of text) if (!/\d/.test(ch)) { const p = plain[i++]; if (p && p.textContent !== ch) p.textContent = ch; }
  }
  el.dataset.roll = text;
}
