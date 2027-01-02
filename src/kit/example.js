const $ = (id) => document.getElementById(id);
let books = [{ title: 'The Left Hand of Darkness', pages: 304, read: false }, { title: 'Thinking in Systems', pages: 240, read: true }, { title: 'A Pattern Language', pages: 1171, read: false }, { title: 'The Design of Everyday Things', pages: 368, read: false }];
let removed = null, timer = 0;

function row(book) {
  const line = $('rows').insertRow(), title = line.insertCell(), state = line.insertCell(), pages = line.insertCell(), actions = line.insertCell();
  title.textContent = book.title;
  const tag = document.createElement('span');
  tag.className = book.read ? 'tag good' : 'tag';
  tag.textContent = book.read ? 'Finished' : 'To read';
  state.append(tag);
  pages.className = 'num';
  pages.textContent = book.pages.toLocaleString();
  actions.className = 'actions';
  const button = (text, label, work) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button quiet small'; b.textContent = text; b.setAttribute('aria-label', `${label}: ${book.title}`); b.addEventListener('click', work); actions.append(b); };
  button(book.read ? 'Read again' : 'Finish', book.read ? 'Read again' : 'Mark as finished', () => { book.read = !book.read; draw(); });
  button('Remove', 'Remove', () => remove(book));
}

function draw() {
  const word = $('find').value.trim().toLowerCase(), shown = books.filter((b) => b.title.toLowerCase().includes(word));
  $('rows').replaceChildren();
  shown.forEach(row);
  $('table').hidden = !shown.length;
  $('none').hidden = shown.length > 0;
  $('none-title').textContent = books.length ? 'No book has this title' : 'Your list is empty';
  $('none-text').textContent = books.length ? 'Try another word.' : 'Add the first book you want to read.';
  $('count').textContent = `${shown.length} of ${books.length} books`;
  $('left').textContent = books.reduce((sum, b) => sum + (b.read ? 0 : b.pages), 0).toLocaleString();
}

function remove(book) {
  removed = { book, at: books.indexOf(book) };
  books = books.filter((b) => b !== book);
  $('toast-text').textContent = `"${book.title}" was removed.`;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').hidden = true; }, 8000);
  draw();
}

function check(id, problem) {
  $(id).setAttribute('aria-invalid', String(Boolean(problem)));
  $(`${id}-error`).textContent = problem;
  return !problem;
}

$('add').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('title').value.trim(), pages = Number($('pages').value);
  const good = [check('title', title ? '' : 'Write the title of the book.'), check('pages', Number.isInteger(pages) && pages >= 1 && pages <= 9999 ? '' : 'Write a whole number from 1 to 9,999.')];
  if (good.includes(false)) { $('add').querySelector('[aria-invalid=true]').focus(); return; }
  books.unshift({ title, pages, read: false });
  $('add').reset();
  $('title').focus();
  draw();
});
$('undo').addEventListener('click', () => { books.splice(removed.at, 0, removed.book); $('toast').hidden = true; draw(); });
$('find').addEventListener('input', draw);
draw();
