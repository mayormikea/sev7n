// Shared by leader and admin pages: tryout inbox and member search
2
const box = document.querySelector('body > div');
3
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5">
4
  <h2 class="font-display font-bold text-xl text-white mb-3">Tryout applications</h2><div id="inbox" class="space-y-3 text-sm"></div></section>`);
5
document.querySelector('table').parentElement.insertAdjacentHTML('beforebegin',
6
  `<div class="p-3"><input id="search" type="search" placeholder="Search members" aria-label="Search members" class="w-full px-3 py-2 rounded-lg bg-[#120521] border border-purple-500/30 text-sm text-white"></div>`);
7
const filterRows = () => {
8
  const q = document.getElementById('search').value.toLowerCase();
9
  document.querySelectorAll('tbody tr').forEach(r => r.hidden = !r.cells[0].textContent.toLowerCase().includes(q));
10
};
11
document.getElementById('search').oninput = filterRows;
12


new MutationObserver(filterRows).observe(document.querySelector('tbody'), { childList: true });
13
async function loadInbox() {
14
  const { data, error } = await sb.from('applications').select('*').order('created_at', { ascending: false });
15
  document.getElementById('inbox').innerHTML = error ? 'Could not load applications.' : (data.length ? data.map(a => `
16
    <article class="border-t border-purple-500/20 pt-3">
17
      <div class="flex justify-between gap-3"><strong>${esc(a.gamer_tag)}, ${esc(a.game)}</strong><button onclick="dismiss(${Number(a.id)})" class="text-rose-300">Delete</button></div>
18
      <div class="text-purple-300">${esc(a.contact)}</div><p>${esc(a.message)}</p>
19
    </article>`).join('') : 'No applications yet. New tryouts from the main page appear here.');
20
}
21
async function dismiss(id) { if (confirm('Delete this application?')) { await sb.from('applications').delete().eq('id', id); loadInbox(); } }
22
loadInbox(); setInterval(loadInbox, 30000);
23

24
// Events and pre-orders
25
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Events</h2>
26
<form id="event-form" class="flex flex-wrap gap-2"><input name="title" required placeholder="Event title" aria-label="Event title" class="flex-1 px-3 py-2 rounded bg-[#120521]"><input name="starts_at" type="datetime-local" required aria-label="Date and time" class="px-3 py-2 rounded bg-[#120521]"><button class="px-4 rounded bg-purple-600">Add event</button></form><div id="events"></div></section>
27
<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Pre-orders</h2><div id="orders"></div></section>`);
28
async function loadList(table, el, sort, text) {
29
  const { data, error } = await sb.from(table).select('*').order(sort);
30
  document.getElementById(el).innerHTML = error ? 'Could not load. Check that update.sql was run.' : data.map(r => `<p class="flex justify-between gap-3 py-2"><span>${text(r)}</span><button onclick="removeRow('${table}', ${Number(r.id)})" class="text-rose-300">Delete</button></p>`).join('') || 'Nothing here yet.';
31
}
32
const loadExtras = () => {
33
  loadList('events', 'events', 'starts_at', r => `${esc(r.title)}, ${new Date(r.starts_at).toLocaleString()}`);
34
  loadList('orders', 'orders', 'created_at', r => `${esc(r.item)} ${esc(r.size)}: ${esc(r.name)}, ${esc(r.contact)}`);
35
};
36
async function removeRow(table, id) { if (confirm('Delete this?')) { await sb.from(table).delete().eq('id', id); loadExtras(); } }
37
document.getElementById('event-form').onsubmit = async e => {
38
  e.preventDefault(); const f = new FormData(e.target);
39
  const { error } = await sb.from('events').insert({ title: f.get('title'), starts_at: new Date(f.get('starts_at')).toISOString() });
40
  if (error) return alert(error.message);
41
  e.target.reset(); loadExtras();
42
};
43
loadExtras();
44

45
// Phones: show each member as a card instead of a wide table
46
document.head.insertAdjacentHTML('beforeend', `<style>@media (max-width:640px){
47
table,tbody,tr,td{display:block;width:100%;text-align:left!important}thead{display:none}tr{padding:.5rem 0}tr[hidden]{display:none}
48
td::before{content:attr(data-label);display:block;font-size:10px;text-transform:uppercase;color:#d8b4fe}}</style>`);
49
const heads = [...document.querySelectorAll('thead th')].map(h => h.textContent.trim());
50
const labelCells = () => document.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => c.dataset.label = heads[i]));
51
new MutationObserver(labelCells).observe(document.querySelector('tbody'), { childList: true });
52
labelCells();
53

54
// One table per game (game is the third column on both pages)
55
const source = document.querySelector('tbody'), mainTable = source.closest('table');
56
const groups = document.createElement('div');
57
mainTable.parentElement.after(groups);
58
mainTable.parentElement.hidden = true;
59
const gameOf = r => r.cells[2].querySelector('select')?.value ?? r.cells[2].textContent.trim();
60
const hideEmptyGroups = () => {
61
  const searching = document.getElementById('search').value;
62
  [...groups.children].forEach(s => s.hidden = !!searching && !s.querySelector('tbody tr:not([hidden])'));
63
};
64
function groupRows() {
65
  const rows = [...source.rows]; if (!rows.length) return;
66
  groups.innerHTML = '';
67
  GAMES.forEach(game => {
68
    const list = rows.filter(r => gameOf(r) === game);
69
    const section = document.createElement('div');
70
    section.innerHTML = `<h3 class="font-display font-bold uppercase tracking-widest text-fuchsia-300 px-4 pt-5 pb-2">${game} (${list.length})</h3><div class="overflow-x-auto"></div>`;
71
    const table = mainTable.cloneNode(true), body = table.querySelector('tbody');
72
    body.removeAttribute('id');
73
    body.replaceChildren(...list);
74
    if (list.length) section.lastElementChild.append(table);
75
    else section.lastElementChild.innerHTML = '<p class="px-4 pb-3 text-xs text-purple-300">No members yet.</p>';
76
    groups.append(section);
77
  });
78
  hideEmptyGroups();
79
}
80
new MutationObserver(groupRows).observe(source, { childList: true });
81
document.getElementById('search').addEventListener('input', hideEmptyGroups);
82
groupRows();
83
