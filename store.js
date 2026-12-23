import { uid } from './kit.js';
export const LABELS = [['Срочно', '#d62f17', '#fff'], ['Дизайн', '#ffd23f', '#231815'], ['Код', '#2451d6', '#fff'], ['Тексты', '#1c7f4d', '#fff'], ['Клиент', '#8b2c86', '#fff'], ['Идея', '#8fd8ff', '#231815']];
export const COLORS = ['#ff7a4d', '#ffcf40', '#37b98a', '#5aa9ff', '#d95f9b', '#2b3a55'];
const card = (title, more = {}) => ({ id: uid(), title, text: '', labels: [], due: '', list: [], ...more });
const column = (name, cards = [], limit = 0) => ({ id: uid(), name, limit, cards });
const day = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const emptyBoard = (name, color) => ({ id: uid(), name, color, cols: [column('Надо сделать'), column('В работе', [], 3), column('Готово')] });
export function demo() {
  const b = emptyBoard('Сайт для пекарни', COLORS[0]);
  b.cols[0].cards = [card('Снять хлеб и витрину для первого экрана', { labels: [1, 4], due: day(5) }), card('Собрать отзывы из карт', { labels: [3], text: 'Взять 6–8 свежих, у каждого спросить разрешение.' }), card('Форма заказа торта на дату', { labels: [2] })];
  b.cols[1].cards = [card('Меню с ценами и составом', { labels: [3, 4], due: day(1), list: [{ t: 'Хлеб', d: true }, { t: 'Выпечка', d: true }, { t: 'Торты', d: false }] }), card('Главная страница на телефоне', { labels: [1] })];
  b.cols[2].cards = [card('Согласовать цвета и шрифт', { labels: [1] })];
  return { boards: [b], current: b.id };
}
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
/** Приводит чужой файл к нашей форме: лишнее отбрасывается, номера выдаются заново */
export function clean(data) {
  if (!data || !Array.isArray(data.boards) || !data.boards.length) return null;
  const boards = data.boards.slice(0, 50).map((b) => ({
    id: uid(), name: str(b?.name, 80) || 'Доска', color: COLORS.includes(b?.color) ? b.color : COLORS[0],
    cols: (Array.isArray(b?.cols) ? b.cols : []).slice(0, 30).map((c) => ({
      id: uid(), name: str(c?.name, 60) || 'Колонка', limit: Math.min(99, Math.max(0, Math.round(Number(c?.limit)) || 0)),
      cards: (Array.isArray(c?.cards) ? c.cards : []).slice(0, 2000).map((k) => ({
        id: uid(), title: str(k?.title, 300) || 'Без названия', text: str(k?.text, 10000), due: /^\d{4}-\d\d-\d\d$/.test(k?.due) ? k.due : '',
        labels: [...new Set(Array.isArray(k?.labels) ? k.labels : [])].filter((l) => LABELS[l] && Number.isInteger(l)),
        list: (Array.isArray(k?.list) ? k.list : []).slice(0, 200).map((t) => ({ t: str(t?.t, 300), d: !!t?.d })).filter((t) => t.t),
      })),
    })),
  }));
  return { boards, current: boards[0].id };
}
/** Переносит карточку: в колонку to перед карточкой before (null — в конец) */
export function move(board, id, to, before) {
  const from = board.cols.find((c) => c.cards.some((k) => k.id === id)), target = board.cols.find((c) => c.id === to);
  if (!from || !target || before === id) return false;
  const [k] = from.cards.splice(from.cards.findIndex((x) => x.id === id), 1), at = before ? target.cards.findIndex((x) => x.id === before) : -1;
  target.cards.splice(at < 0 ? target.cards.length : at, 0, k);
  return true;
}
/** Сколько дней до срока: отрицательное число означает просрочку */
export function daysTo(due, now = new Date()) {
  const [y, m, d] = due.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
}
