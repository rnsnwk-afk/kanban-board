import { $, $$, esc, load, store, uid, toast, give, pickFile, icon, icons, plural } from './kit.js';
import { LABELS, COLORS, emptyBoard, demo, clean, move, daysTo } from './store.js';

let data = load('potok', null);
if (!data?.boards?.length) data = demo();
let past = [], future = [], adding = null, editing = null;
const board = () => data.boards.find((b) => b.id === data.current) || data.boards[0];
const place = (id) => { for (const col of board().cols) { const i = col.cards.findIndex((k) => k.id === id); if (i >= 0) return { col, i, card: col.cards[i] }; } return null; };
function write() { if (!store('potok', data)) toast('Место в браузере кончилось. Сохраните доски в файл'); }
/** Любое изменение проходит здесь: шаг попадает в отмену и сразу сохраняется */
function change(fn) {
  const before = JSON.stringify(data);
  fn();
  if (JSON.stringify(data) === before) return;
  past.push(before);
  if (past.length > 60) past.shift();
  future = [];
  write();
  paint();
}
function step(from, to) { if (!from.length) return; to.push(JSON.stringify(data)); data = JSON.parse(from.pop()); write(); paint(); }
const undo = () => step(past, future), redo = () => step(future, past);
addEventListener('storage', (e) => { if (e.key === 'potok' && e.newValue && !drag && !$('dialog[open]')) { data = load('potok', data); past = []; future = []; paint(); } });

const dueText = (due) => { const n = daysTo(due); return n === 0 ? 'сегодня' : n === 1 ? 'завтра' : n === -1 ? 'вчера' : new Date(due + 'T12:00').toLocaleDateString('ru', { day: 'numeric', month: 'short' }); };
const label = (l) => `<span class="lb" style="--l:${LABELS[l][1]};--lt:${LABELS[l][2]}">${LABELS[l][0]}</span>`;
function cardView(k, last) {
  const n = k.due ? daysTo(k.due) : 9, done = k.list.filter((t) => t.d).length;
  const meta = [k.due && `<span class="${last ? '' : n < 0 ? 'late' : n < 2 ? 'soon' : ''}">${icon('calendar', 17)}${n < 0 && !last ? 'просрочено, ' : ''}${dueText(k.due)}</span>`, k.list.length && `<span>${icon('check', 17)}${done} из ${k.list.length}</span>`, k.text && `<span>${icon('menu', 17)}<i class="vh">есть описание</i></span>`].filter(Boolean).join('');
  return `<li class="card" data-id="${k.id}"><button type="button">${k.labels.length ? `<div class="ls">${k.labels.map(label).join('')}</div>` : ''}<b>${esc(k.title)}</b>${meta ? `<div class="meta">${meta}</div>` : ''}</button></li>`;
}
const visible = (k) => { const q = $('#search').value.trim().toLowerCase(), f = $('#filter').value; return (!q || (k.title + ' ' + k.text + ' ' + k.list.map((t) => t.t).join(' ')).toLowerCase().includes(q)) && (!f || (f === 'late' ? k.due && daysTo(k.due) < 0 : f === 'week' ? k.due && daysTo(k.due) <= 7 : k.labels.includes(Number(f)))); };
const filtered = () => $('#search').value.trim() || $('#filter').value;

function paint() {
  const b = board(), box = $('.board'), x = box.scrollLeft, tops = Object.fromEntries($$('.col').map((c) => [c.dataset.col, $('.cards', c).scrollTop]));
  document.body.style.setProperty('--board', b.color);
  document.body.style.setProperty('--on', b.color === '#2b3a55' ? '#ffffff' : '#231815');
  $('h1 span').textContent = b.name;
  document.title = b.name + ': Поток';
  $('#undo').disabled = !past.length;
  $('#redo').disabled = !future.length;
  box.innerHTML = b.cols.map((c, i) => {
    const show = c.cards.filter(visible), over = c.limit && c.cards.length > c.limit;
    return `<section class="col ${over ? 'over' : ''}" data-col="${c.id}" aria-label="${esc(c.name)}"><div class="ch"><h2>${esc(c.name)}</h2><span ${over ? 'title="Задач больше, чем вы разрешили себе"' : ''}>${filtered() ? `${show.length} из ` : ''}${c.cards.length}${c.limit ? (filtered() ? `, предел ${c.limit}` : ` из ${c.limit}`) : ''}</span><button type="button" class="ib" data-set="${c.id}" aria-label="Настройки колонки ${esc(c.name)}">${icon('more')}</button></div>
    <ul class="cards">${show.map((k) => cardView(k, i === b.cols.length - 1)).join('')}</ul>
    <div class="cf">${adding === c.id ? `<form data-new="${c.id}"><textarea class="in" rows="2" maxlength="300" placeholder="Что нужно сделать" aria-label="Новая карточка"></textarea><div class="row"><button class="btn main">Добавить</button><button type="button" class="ib" data-cancel aria-label="Отмена">${icon('close')}</button></div></form>` : `<button type="button" class="btn" data-add="${c.id}">${icon('plus')}Добавить карточку</button>`}</div></section>`;
  }).join('') + `<button type="button" class="btn addcol" id="addCol">${icon('plus')}Новая колонка</button>`;
  box.scrollLeft = x;
  for (const c of $$('.col')) $('.cards', c).scrollTop = tops[c.dataset.col] || 0;
}

// ---------- перетаскивание: мышь сразу, палец после короткого удержания ----------
let drag = null, press = null, justDragged = false;
$('.board').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.card');
  if (!el || e.button || drag) return;
  press = { el, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
  if (press.touch) press.timer = setTimeout(() => { if (press) { navigator.vibrate?.(12); begin(); } }, 260);
});
function begin() {
  const { el, x, y } = press, r = el.getBoundingClientRect(), ghost = el.cloneNode(true);
  ghost.classList.add('ghost');
  ghost.style.width = r.width + 'px';
  document.body.append(ghost);
  el.classList.add('hole');
  $('.board').classList.add('move');
  drag = { el, ghost, dx: x - r.left, dy: y - r.top, x, y, home: [el.parentNode, el.nextSibling] };
  follow();
  drag.frame = requestAnimationFrame(auto);
}
function follow() {
  const { ghost, dx, dy, x, y, el } = drag;
  ghost.style.left = x - dx + 'px';
  ghost.style.top = y - dy + 'px';
  const col = document.elementFromPoint(x, y)?.closest('.col') || $$('.col').find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right; });
  if (!col) return;
  const list = $('.cards', col), next = [...list.children].find((c) => c !== el && y < c.getBoundingClientRect().top + c.offsetHeight / 2) || null;
  if (el.parentNode !== list || el.nextElementSibling !== next) list.insertBefore(el, next);
}
function auto() {
  if (!drag) return;
  const { x, y } = drag, b = $('.board'), edge = 54, r = b.getBoundingClientRect();
  const h = x < r.left + edge ? -9 : x > r.right - edge ? 9 : 0, list = drag.el.parentNode, l = list.getBoundingClientRect(), v = y < l.top + 40 ? -8 : y > l.bottom - 40 ? 8 : 0;
  if (h) b.scrollLeft += h;
  if (v) list.scrollTop += v;
  if (h || v) follow();
  drag.frame = requestAnimationFrame(auto);
}
addEventListener('pointermove', (e) => {
  if (drag) { if (e.pointerId !== press.id) return; drag.x = e.clientX; drag.y = e.clientY; return follow(); }
  if (!press || e.pointerId !== press.id) return;
  const far = Math.hypot(e.clientX - press.x, e.clientY - press.y);
  if (press.touch) { if (far > 9) cancel(); } else if (far > 5) { begin(); drag.x = e.clientX; drag.y = e.clientY; follow(); }
});
function cancel() { clearTimeout(press?.timer); press = null; }
function end(drop) {
  if (!drag) return cancel();
  const { el, ghost, frame, home } = drag;
  cancelAnimationFrame(frame);
  ghost.remove();
  el.classList.remove('hole');
  $('.board').classList.remove('move');
  const to = el.closest('.col').dataset.col, before = el.nextElementSibling?.dataset.id || null, moved = el.parentNode !== home[0] || el.nextSibling !== home[1];
  drag = null;
  cancel();
  justDragged = true;
  setTimeout(() => { justDragged = false; }, 60);
  if (drop && moved) change(() => move(board(), el.dataset.id, to, before)); else paint();
}
addEventListener('pointerup', (e) => { if (press && e.pointerId === press.id) end(true); });
addEventListener('pointercancel', (e) => { if (press && e.pointerId === press.id) end(false); });
// пока карточка в руке, страница под пальцем не прокручивается
document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
$('.board').addEventListener('contextmenu', (e) => { if (e.target.closest('.card') && press?.touch) e.preventDefault(); });

// ---------- карточка ----------
function openCard(id) {
  const p = place(id);
  if (!p) return;
  editing = { id, list: p.card.list.map((t) => ({ ...t })) };
  $('#cTitle').value = p.card.title;
  $('#cText').value = p.card.text;
  $('#cDue').value = p.card.due;
  $('#cCol').innerHTML = board().cols.map((c) => `<option value="${c.id}" ${c === p.col ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  $('#cLabels').innerHTML = LABELS.map(([n, c, t], i) => `<label style="--l:${c};--lt:${t}"><input type="checkbox" value="${i}" ${p.card.labels.includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('');
  todo();
  $('#card').showModal();
}
function todo() {
  const l = editing.list, done = l.filter((t) => t.d).length;
  $('.prog').hidden = !l.length;
  $('.prog').style.setProperty('--p', l.length ? (done / l.length) * 100 + '%' : 0);
  $('.todo').innerHTML = l.map((t, i) => `<li><input type="checkbox" data-k="${i}" ${t.d ? 'checked' : ''} aria-label="Готово"><input class="in" data-t="${i}" value="${esc(t.t)}" maxlength="300" aria-label="Пункт"><button type="button" class="ib" data-x="${i}" aria-label="Убрать пункт">${icon('close', 18)}</button></li>`).join('');
}
$('.todo').addEventListener('input', (e) => { const { k, t } = e.target.dataset; if (k) { editing.list[k].d = e.target.checked; todo(); $(`[data-k="${k}"]`).focus(); } if (t) editing.list[t].t = e.target.value; });
$('.todo').addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (b) { editing.list.splice(Number(b.dataset.x), 1); todo(); } });
const addTodo = () => { const i = $('#cNew'), t = i.value.trim(); if (t) { editing.list.push({ t, d: false }); i.value = ''; todo(); } i.focus(); };
$('#cAdd').onclick = addTodo;
$('#card').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { if (e.target.id === 'cNew' || e.target.dataset.t) { e.preventDefault(); addTodo(); } if (e.target.id === 'cTitle' || e.ctrlKey || e.metaKey) { e.preventDefault(); $('#card').close(); } } });
// окно сохраняет всё при любом закрытии, потерять правку нельзя
$('#card').addEventListener('close', () => {
  const e = editing, p = e && place(e.id);
  editing = null;
  const extra = $('#cNew').value.trim();
  $('#cNew').value = '';
  if (!p || e.gone) return;
  change(() => {
    Object.assign(p.card, { title: $('#cTitle').value.trim() || p.card.title, text: $('#cText').value.trim(), due: $('#cDue').value, labels: $$('#cLabels :checked').map((i) => Number(i.value)), list: [...e.list, ...(extra ? [{ t: extra, d: false }] : [])].map((t) => ({ t: t.t.trim(), d: t.d })).filter((t) => t.t) });
    if ($('#cCol').value !== p.col.id) move(board(), e.id, $('#cCol').value, null);
  });
  $(`[data-id="${e.id}"] button`)?.focus({ preventScroll: true });
});
$('#cDel').onclick = () => { const { id } = editing; editing.gone = true; $('#card').close(); change(() => { const p = place(id); p.col.cards.splice(p.i, 1); }); toast('Карточка удалена', { label: 'Вернуть', run: undo }); };
$('#cCopy').onclick = () => { const { id } = editing; $('#card').close(); change(() => { const p = place(id); p.col.cards.splice(p.i + 1, 0, { ...JSON.parse(JSON.stringify(p.card)), id: uid() }); }); toast('Копия рядом с оригиналом'); };

// ---------- доска ----------
let colId = null;
$('.board').addEventListener('click', (e) => {
  if (justDragged) return;
  const c = e.target.closest('.card'), b = e.target.closest('button');
  if (c) return openCard(c.dataset.id);
  if (!b) return;
  if (b.dataset.add) { adding = b.dataset.add; paint(); const t = $('[data-new] textarea'); t.focus(); }
  if ('cancel' in b.dataset) { adding = null; paint(); }
  if (b.id === 'addCol') { const id = uid(); change(() => board().cols.push({ id, name: 'Новая колонка', limit: 0, cards: [] })); column(id); }
  if (b.dataset.set) column(b.dataset.set);
});
function addCard(form) {
  // каждая строка вставленного списка становится отдельной карточкой
  const titles = $('textarea', form).value.split('\n').map((t) => t.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean), id = form.dataset.new;
  if (!titles.length) return $('textarea', form).focus();
  const keep = Number($('#filter').value);
  change(() => board().cols.find((c) => c.id === id).cards.push(...titles.slice(0, 200).map((title) => ({ id: uid(), title: title.slice(0, 300), text: '', labels: $('#filter').value && Number.isInteger(keep) ? [keep] : [], due: '', list: [] }))));
  const list = $(`[data-col="${id}"] .cards`);
  list.scrollTop = list.scrollHeight;
  $('[data-new] textarea').focus();
  if (titles.length > 1) toast(`Добавлено: ${plural(titles.length, 'карточка', 'карточки', 'карточек')}`, { label: 'Отменить', run: undo });
}
$('.board').addEventListener('submit', (e) => { e.preventDefault(); addCard(e.target); });
$('.board').addEventListener('keydown', (e) => {
  const f = e.target.closest('[data-new]');
  if (f && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); addCard(f); }
  if (f && e.key === 'Escape') { adding = null; paint(); }
  // Alt и стрелки двигают карточку с клавиатуры
  const c = e.target.closest('.card');
  if (c && e.altKey && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const { id } = c.dataset, p = place(id), cols = board().cols, k = cols.indexOf(p.col);
    change(() => {
      if (e.key === 'ArrowUp' && p.i) move(board(), id, p.col.id, p.col.cards[p.i - 1].id);
      if (e.key === 'ArrowDown' && p.i < p.col.cards.length - 1) move(board(), id, p.col.id, p.col.cards[p.i + 2]?.id || null);
      const to = cols[k + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)];
      if (to && to !== p.col) move(board(), id, to.id, to.cards[Math.min(p.i, to.cards.length)]?.id || null);
    });
    const el = $(`[data-id="${id}"]`);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('button', el)?.focus();
  }
});
function column(id) {
  colId = id;
  const c = board().cols.find((x) => x.id === id), i = board().cols.indexOf(c);
  $('#kName').value = c.name;
  $('#kLimit').value = c.limit || '';
  $('#kLeft').disabled = !i;
  $('#kRight').disabled = i === board().cols.length - 1;
  $('#col').showModal();
  $('#kName').select();
}
$('#col').addEventListener('close', () => { const id = colId; colId = null; if (id) change(() => { const c = board().cols.find((x) => x.id === id); c.name = $('#kName').value.trim().slice(0, 60) || c.name; c.limit = Math.min(99, Math.max(0, Math.round(Number($('#kLimit').value)) || 0)); }); });
$('#col').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); $('#col').close(); } });
const shift = (d) => { const id = colId; $('#col').close(); change(() => { const c = board().cols, i = c.findIndex((x) => x.id === id), [x] = c.splice(i, 1); c.splice(i + d, 0, x); }); $(`[data-col="${id}"]`).scrollIntoView({ inline: 'center', block: 'nearest' }); };
$('#kLeft').onclick = () => shift(-1);
$('#kRight').onclick = () => shift(1);
$('#kDel').onclick = () => { const id = colId; colId = null; $('#col').close(); const c = board().cols.find((x) => x.id === id); change(() => { board().cols = board().cols.filter((x) => x.id !== id); }); toast(c.cards.length ? `Колонка удалена, в ней ${plural(c.cards.length, 'карточка', 'карточки', 'карточек')}` : 'Колонка удалена', { label: 'Вернуть', run: undo }); };

function boards() {
  $('.boards').innerHTML = data.boards.map((b) => `<button type="button" class="btn ${b === board() ? 'main' : ''}" data-b="${b.id}"><i style="--c:${b.color}"></i>${esc(b.name)}</button>`).join('');
  $('#bName').value = board().name;
  $('#bColors').innerHTML = COLORS.map((c) => `<label class="c" style="--l:${c}"><input type="radio" name="bc" value="${c}" aria-label="Цвет ${c}" ${c === board().color ? 'checked' : ''}><span></span></label>`).join('');
  $('#bDel').disabled = data.boards.length < 2;
}
$('h1 button').onclick = () => { boards(); $('#boards').showModal(); };
$('.boards').onclick = (e) => { const b = e.target.closest('[data-b]'); if (b) { data.current = b.dataset.b; adding = null; write(); paint(); $('.board').scrollLeft = 0; $('#boards').close(); } };
$('#bNew').onclick = () => { change(() => { const b = emptyBoard('Новая доска', COLORS[data.boards.length % COLORS.length]); data.boards.push(b); data.current = b.id; }); boards(); $('#bName').select(); };
$('#bName').onchange = (e) => { change(() => { board().name = e.target.value.trim().slice(0, 80) || board().name; }); boards(); };
$('#bColors').onchange = (e) => { change(() => { board().color = e.target.value; }); $('.boards .main i')?.style.setProperty('--c', board().color); };
$('#bDel').onclick = () => { $('#boards').close(); const { name } = board(); change(() => { data.boards = data.boards.filter((b) => b !== board()); data.current = data.boards[0].id; }); toast(`Доска «${name}» удалена`, { label: 'Вернуть', run: undo }); };
$('#bSave').onclick = () => give(new Blob([JSON.stringify({ app: 'potok', ...data }, null, 1)], { type: 'application/json' }), `boards-${new Date().toISOString().slice(0, 10)}.json`);
$('#bLoad').onclick = async () => {
  const [f] = await pickFile('.json,application/json');
  if (!f) return;
  let d = null;
  try { d = clean(JSON.parse(await f.text())); } catch { /* сообщим ниже */ }
  if (!d) return toast('Это не файл с досками');
  change(() => { data.boards.push(...d.boards); data.current = d.current; });
  $('#boards').close();
  toast(`Добавлено: ${plural(d.boards.length, 'доска', 'доски', 'досок')}`, { label: 'Отменить', run: undo });
};
$('#filter').insertAdjacentHTML('beforeend', LABELS.map(([n], i) => `<option value="${i}">${n}</option>`).join(''));
$('#search').oninput = $('#filter').onchange = paint;
$('#undo').onclick = undo;
$('#redo').onclick = redo;
addEventListener('keydown', (e) => {
  if (drag && e.key === 'Escape') { const { home, el } = drag; home[0].insertBefore(el, home[1]); return end(false); }
  if (e.target.closest('input,textarea,dialog') || !(e.ctrlKey || e.metaKey)) return;
  if (e.code === 'KeyZ') { e.preventDefault(); (e.shiftKey ? redo : undo)(); }
  if (e.code === 'KeyY') { e.preventDefault(); redo(); }
});
icons();
paint();
