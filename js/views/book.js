// Libro del año: recopilación de cartas, recuerdos y respuestas. Se imprime / guarda en PDF.
import { icon } from '../lib/icons.js';
import { $, esc, fmtDate, fmtMonth, paragraphsHtml } from '../lib/dom.js';
import { KIND_LABEL } from '../shared/categories.js';
import { heartWalker } from '../lib/art.js';

export async function renderBook(app, year) {
  let data;
  try { data = await app.be.book(year); } catch (e) {
    app.root.innerHTML = `<section class="view"><div class="empty">${icon('book')}<p>${esc(e.message || 'Este libro todavía no está listo.')}</p></div></section>`;
    return;
  }
  const months = {};
  data.letters.forEach((l) => { (months[l.date.slice(0, 7)] = months[l.date.slice(0, 7)] || { letters: [], memories: [], answers: [] }).letters.push(l); });
  data.memories.forEach((m) => { if (m.date) (months[m.date.slice(0, 7)] = months[m.date.slice(0, 7)] || { letters: [], memories: [], answers: [] }).memories.push(m); });
  data.answers.forEach((a) => { if (a.date) (months[a.date.slice(0, 7)] = months[a.date.slice(0, 7)] || { letters: [], memories: [], answers: [] }).answers.push(a); });
  const favs = data.letters.filter((l) => l.favorite).length;

  app.root.innerHTML = `<section class="view book" aria-labelledby="book-t">
    <div class="book-cover">
      ${heartWalker()}
      <h1 id="book-t">${data.season ? `Navidad<br>${year}` : year}</h1>
      <p>${data.letters.length} cartas para ${esc(data.reader_name || 'ti')}${favs ? `, ${favs} favoritas` : ''}</p>
      <div class="book-tools"><button class="btn btn-gold" type="button" id="print">${icon('print', 'icon-sm')} Guardar en PDF</button><a class="btn" href="#/mas">Volver</a></div>
    </div>
    ${Object.keys(months).sort().map((ym) => {
      const g = months[ym];
      return `<h2 class="book-month">${fmtMonth(ym + '-01')}</h2>
      ${g.letters.map((l) => `<article class="paper"><div class="paper-meta"><time>${fmtDate(l.date)}</time>${l.kind !== 'daily' ? `<span class="paper-kind">${esc(l.future_from_label || KIND_LABEL[l.kind])}</span>` : ''}</div>
        <h2>${esc(l.title || '')}</h2><div class="letter-body">${paragraphsHtml(l.body)}</div></article>`).join('')}
      ${g.memories.length ? `<h3 class="section-title">Recuerdos</h3><ol class="museum">${g.memories.map((m) => `<li><time>${fmtDate(m.date)}</time><h3>${esc(m.title)}</h3><p>${esc(m.description)}</p></li>`).join('')}</ol>` : ''}
      ${g.answers.length ? `<h3 class="section-title">Tus respuestas</h3><ul class="book-answers">${g.answers.map((a) => `<li><q>${esc(a.question)}</q><p>${esc(a.answer)}</p></li>`).join('')}</ul>` : ''}`;
    }).join('')}
  </section>`;
  $('#print', app.root).addEventListener('click', () => {
    document.title = data.season ? `Navidad ${year}-${year + 1}` : `365 días para ti — ${year}`;
    window.print();
  });
}
