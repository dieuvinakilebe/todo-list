// ToDo-лист на чистом JS, через DOM, без innerHTML.

var tasks = [];
var sortMode = "none";     // none | date-asc | date-desc
var statusMode = "all";    // all | todo | done
var searchText = "";

var ui = {
  list: null,
  titleInput: null,
  dateInput: null,
  addBtn: null,
  searchInput: null,
  filterSelect: null,
  sortSelect: null,
  counter: null
};

document.addEventListener("DOMContentLoaded", function () {
  addStyles();
  buildPage();
  loadFromStorage();
  render();
});

function addStyles() {
  var style = document.createElement("style");
  style.type = "text/css";
  style.textContent = `
body { margin: 0; font-family: Arial, sans-serif; background:#f2f2f2; color:#222; }
.wrap { max-width: 800px; margin: 0 auto; padding: 12px; }
h1 { margin: 8px 0 12px; font-size: 22px; }
.panel, .box { background:#fff; border:1px solid #ddd; border-radius:8px; padding:10px; }
.row { display:flex; gap:8px; flex-wrap:wrap; }
.row > * { flex: 1 1 180px; }
input[type="text"], input[type="date"], select { padding:8px; border:1px solid #ccc; border-radius:6px; }
button { padding:8px 10px; border:1px solid #ccc; border-radius:6px; background:#fff; cursor:pointer; }
button:hover { background:#f5f5f5; }
.small { color:#666; font-size:12px; margin-top:6px; }
ul { list-style:none; margin:0; padding:0; }
li.task { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px; border-bottom:1px solid #eee; background:#fff; }
li.task:last-child { border-bottom:none; }
.left { display:flex; align-items:center; gap:10px; min-width:0; }
.title { max-width:48vw; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.time { font-size:12px; color:#555; }
.done .title { text-decoration: line-through; opacity: 0.7; }
.dragging { opacity: .5; }
.counter { margin-left:auto; }
  `;
  document.head.appendChild(style);
}

function buildPage() {
  var wrap = document.createElement("div");
  wrap.className = "wrap";

  var h1 = document.createElement("h1");
  h1.textContent = "ToDo";
  wrap.appendChild(h1);

  // форма добавления
  var panel = document.createElement("div");
  panel.className = "panel";

  var form = document.createElement("form");
  form.className = "row";
  form.autocomplete = "off";

  var title = document.createElement("input");
  title.type = "text";
  title.placeholder = "Что сделать";
  title.required = true;

  var date = document.createElement("input");
  date.type = "date";

  var add = document.createElement("button");
  add.type = "submit";
  add.textContent = "Добавить";

  form.appendChild(title);
  form.appendChild(date);
  form.appendChild(add);
  panel.appendChild(form);
  wrap.appendChild(panel);

  // панель управления
  var box = document.createElement("div");
  box.className = "box";

  var controls = document.createElement("div");
  controls.className = "row";

  var search = document.createElement("input");
  search.type = "text";
  search.placeholder = "Поиск по названию или дате";

  var filter = document.createElement("select");
  var optAll = document.createElement("option"); optAll.value = "all"; optAll.textContent = "Все";
  var optTodo = document.createElement("option"); optTodo.value = "todo"; optTodo.textContent = "Невыполнено";
  var optDone = document.createElement("option"); optDone.value = "done"; optDone.textContent = "Выполнено";
  filter.appendChild(optAll); filter.appendChild(optTodo); filter.appendChild(optDone);

  var sort = document.createElement("select");
  var o0 = document.createElement("option"); o0.value = "none"; o0.textContent = "Без сортировки";
  var o1 = document.createElement("option"); o1.value = "date-asc"; o1.textContent = "По дате ↑";
  var o2 = document.createElement("option"); o2.value = "date-desc"; o2.textContent = "По дате ↓";
  sort.appendChild(o0); sort.appendChild(o1); sort.appendChild(o2);

  var counter = document.createElement("div");
  counter.className = "counter small";
  counter.textContent = "0 задач";

  controls.appendChild(search);
  controls.appendChild(filter);
  controls.appendChild(sort);
  controls.appendChild(counter);

  box.appendChild(controls);
  wrap.appendChild(box);

  // список
  var listBox = document.createElement("div");
  listBox.className = "box";
  var ul = document.createElement("ul");
  listBox.appendChild(ul);
  wrap.appendChild(listBox);

  // подсказка
  var tip = document.createElement("div");
  tip.className = "small";
  tip.textContent = "Перетаскивание работает только когда сортировка — «Без сортировки». Данные сохраняются в localStorage.";
  wrap.appendChild(tip);

  document.body.appendChild(wrap);

  // ссылки на элементы
  ui.list = ul;
  ui.titleInput = title;
  ui.dateInput = date;
  ui.addBtn = add;
  ui.searchInput = search;
  ui.filterSelect = filter;
  ui.sortSelect = sort;
  ui.counter = counter;

  // события
  form.addEventListener("submit", onAdd);
  search.addEventListener("input", function () {
    searchText = search.value.trim().toLowerCase();
    render();
  });
  filter.addEventListener("change", function () {
    statusMode = filter.value;
    render();
  });
  sort.addEventListener("change", function () {
    sortMode = sort.value;
    render();
  });
}

function onAdd(e) {
  e.preventDefault();
  var t = ui.titleInput.value.trim();
  var d = ui.dateInput.value; // "" или "YYYY-MM-DD"
  if (t === "") return;
  var item = {
    id: String(Date.now()),
    title: t,
    due: d || "",
    done: false,
    order: tasks.length + 1
  };
  tasks.push(item);
  saveToStorage();
  ui.titleInput.value = "";
  ui.dateInput.value = "";
  ui.titleInput.focus();
  render();
}

function render() {
  // очистка
  while (ui.list.firstChild) ui.list.removeChild(ui.list.firstChild);

  var view = tasks.slice();

  // фильтр по статусу
  if (statusMode === "todo") {
    view = view.filter(function (x) { return !x.done; });
  } else if (statusMode === "done") {
    view = view.filter(function (x) { return x.done; });
  }

  // поиск и по названию, и по дате строкой
  if (searchText) {
    view = view.filter(function (x) {
      var byTitle = x.title.toLowerCase().indexOf(searchText) !== -1;
      var byDate = x.due && x.due.toLowerCase().indexOf(searchText) !== -1;
      var byDatePretty = formatDate(x.due).toLowerCase().indexOf(searchText) !== -1;
      return byTitle || byDate || byDatePretty;
    });
  }

  // сортировка
  if (sortMode === "date-asc" || sortMode === "date-desc") {
    view.sort(function (a, b) {
      var av = a.due ? Date.parse(a.due) : Infinity;
      var bv = b.due ? Date.parse(b.due) : Infinity;
      if (av === bv) return 0;
      return sortMode === "date-asc" ? av - bv : bv - av;
    });
  } else {
    // без сортировки — по order
    view.sort(function (a, b) { return a.order - b.order; });
  }

  // рендер списка
  for (var i = 0; i < view.length; i++) {
    var t = view[i];
    var li = document.createElement("li");
    li.className = "task";
    if (t.done) li.classList.add("done");
    li.setAttribute("data-id", t.id);

    // dnd только без сортировки
    if (sortMode === "none") {
      li.draggable = true;
      li.addEventListener("dragstart", onDragStart);
      li.addEventListener("dragend", onDragEnd);
      li.addEventListener("dragover", onDragOver);
      li.addEventListener("drop", onDrop);
    }

    var left = document.createElement("div");
    left.className = "left";

    var cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = t.done;
    cb.addEventListener("change", (function (id) {
      return function () {
        var idx = findIndex(id);
        if (idx !== -1) {
          tasks[idx].done = this.checked;
          saveToStorage();
          render();
        }
      };
    })(t.id));

    var span = document.createElement("span");
    span.className = "title";
    span.textContent = t.title;

    left.appendChild(cb);
    left.appendChild(span);

    var right = document.createElement("div");

    var time = document.createElement("span");
    time.className = "time";
    time.textContent = t.due ? formatDate(t.due) : "без срока";

    var edit = document.createElement("button");
    edit.textContent = "Редакт.";
    edit.addEventListener("click", (function (id) {
      return function () { editTask(id); };
    })(t.id));

    var del = document.createElement("button");
    del.textContent = "Удалить";
    del.addEventListener("click", (function (id) {
      return function () { removeTask(id); };
    })(t.id));

    right.appendChild(time);
    right.appendChild(edit);
    right.appendChild(del);

    li.appendChild(left);
    li.appendChild(right);
    ui.list.appendChild(li);
  }

  // счетчик
  var total = view.length;
  var doneCount = 0;
  for (var j = 0; j < view.length; j++) if (view[j].done) doneCount++;
  ui.counter.textContent = total + " задач · выполнено: " + doneCount;
}

function editTask(id) {
  var idx = findIndex(id);
  if (idx === -1) return;
  var cur = tasks[idx];

  var nt = window.prompt("Название задачи:", cur.title);
  if (nt === null) return;
  nt = nt.trim();
  if (!nt) return;

  var nd = window.prompt("Дата (ГГГГ-ММ-ДД) или пусто:", cur.due);
  if (nd === null) return;
  nd = (nd || "").trim();
  if (nd && !/^\d{4}-\d{2}-\d{2}$/.test(nd)) {
    window.alert("Дата должна быть в формате ГГГГ-ММ-ДД или пустой.");
    return;
  }

  cur.title = nt;
  cur.due = nd;
  saveToStorage();
  render();
}

function removeTask(id) {
  var idx = findIndex(id);
  if (idx === -1) return;
  tasks.splice(idx, 1);
  // переустановим порядок по текущему списку
  for (var i = 0; i < tasks.length; i++) tasks[i].order = i + 1;
  saveToStorage();
  render();
}

function findIndex(id) {
  for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return i;
  return -1;
}

function formatDate(yyyy_mm_dd) {
  if (!yyyy_mm_dd) return "";
  var p = yyyy_mm_dd.split("-");
  if (p.length !== 3) return yyyy_mm_dd;
  return p[2] + "." + p[1] + "." + p[0];
}

// ХРАНИЛИЩЕ
function saveToStorage() {
  try {
    localStorage.setItem("todo_simple_v1", JSON.stringify(tasks));
  } catch (e) { /* пусто */ }
}

function loadFromStorage() {
  try {
    var raw = localStorage.getItem("todo_simple_v1");
    if (!raw) { tasks = []; return; }
    var arr = JSON.parse(raw);
    if (!Array.isArray(arr)) { tasks = []; return; }
    tasks = [];
    for (var i = 0; i < arr.length; i++) {
      var x = arr[i] || {};
      tasks.push({
        id: String(x.id || Date.now() + "-" + i),
        title: String(x.title || ""),
        due: x.due ? String(x.due) : "",
        done: Boolean(x.done),
        order: Number(x.order || (i + 1))
      });
    }
  } catch (e) {
    tasks = [];
  }
}

// DRAG & DROP 
var dragId = null;

function onDragStart(e) {
  dragId = e.currentTarget.getAttribute("data-id");
  e.currentTarget.classList.add("dragging");
  e.dataTransfer.effectAllowed = "move";
}
function onDragEnd(e) {
  e.currentTarget.classList.remove("dragging");
  dragId = null;
}
function onDragOver(e) {
  e.preventDefault();
}
function onDrop(e) {
  e.preventDefault();
  if (!dragId) return;
  var targetId = e.currentTarget.getAttribute("data-id");
  if (!targetId || targetId === dragId) return;

  // Переставим элементы в массиве: просто вырезать и вставить перед target
  var from = findIndex(dragId);
  var to = findIndex(targetId);
  if (from === -1 || to === -1) return;

  var item = tasks.splice(from, 1)[0];
  tasks.splice(to, 0, item);

  // Перенумеруем order по текущему порядку массива
  for (var i = 0; i < tasks.length; i++) tasks[i].order = i + 1;

  saveToStorage();
  render();
}
