// Recuerdos visibles para ella: bloques tipo página, como un álbum.
import { esc, fmtDate } from '../lib/dom.js';
import { sparkle, heartHug } from '../lib/art.js';

function dateLabel(m) {
  if (!m.date) return '';
  if (m.date_precision === 'year') return m.date.slice(0, 4);
  if (m.date_precision === 'month') return fmtDate(m.date, { month: 'long', year: 'numeric' });
  if (m.date_precision === 'none') return '';
  return fmtDate(m.date);
}

export async function renderMemories(app) {
  const mems = await app.be.memories();
  app.root.innerHTML = `<section class="view" aria-labelledby="mem-t">
    <h1 class="view-title" id="mem-t">Recuerdos</h1>
    <p class="view-lede">Cosas que no quiero que se pierdan.</p>
    ${mems.length ? `<ol class="museum">${mems.map((m) => `<li><span class="deco">${sparkle()}</span>
      ${dateLabel(m) ? `<time datetime="${esc(m.date)}">${dateLabel(m)}</time>` : ''}
      <h3>${esc(m.title)}</h3>
      <p>${esc(m.description)}</p>
      ${m.photos?.length ? `<div class="photos">${m.photos.map((p, i) => `<figure style="--r:${i % 2 ? 1.2 : -1.4}deg"><img data-path="${esc(p.path)}" alt="${esc(p.caption || m.title)}" loading="lazy" ${p.width ? `width="${p.width}" height="${p.height}"` : ''}>${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
    </li>`).join('')}</ol>`
    : `<div class="empty">${heartHug()}<p>Aquí iré dejando recuerdos para que vuelvas a ellos cuando quieras.</p></div>`}
  </section>`;
  app.root.querySelectorAll('img[data-path]').forEach(async (img) => {
    const u = await app.be.signedUrl(img.dataset.path);
    if (u) img.src = u; else img.closest('figure').remove();
  });
}
