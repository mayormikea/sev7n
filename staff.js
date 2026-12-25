// Shared by leader and admin pages: tryout inbox and member search
2
const box = document.querySelector('body > div');
3
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5">
4
  <h2 class="font-display font-bold text-xl text-white mb-3">Tryout applications</h2><div id="inbox" class="space-y-3 text-sm"></div></section>`);
5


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
new MutationObserver(filterRows).observe(document.querySelector('tbody'), { childList: true });
13
async function loadInbox() {
14
  const { data, error } = await sb.from('applications').select('*').order('created_at', { ascending: false });
15
  const { data: waiting } = await sb.from('profiles').select('id').eq('approved', false);
16
  const pending = new Set((waiting || []).map(p => p.id));
17
  document.getElementById('inbox').innerHTML = error ? 'Could not load applications.' : (data.length ? data.map(a => `
18
    <article class="border-t border-purple-500/20 pt-3">
19
      <div class="flex justify-between gap-3"><strong>${esc(a.gamer_tag)}, ${esc(a.game)}</strong>${pending.has(a.user_id) ? `<button onclick="approve('${a.user_id}', ${Number(a.id)})" class="ml-auto text-emerald-300">Approve</button>` : ''}<button onclick="dismiss(${Number(a.id)})" class="text-rose-300">Delete</button></div>
20
      <div class="text-purple-300">${esc(a.contact)}</div><p>${esc(a.message)}</p>
21
    </article>`).join('') : 'No applications yet. New tryouts from the main page appear here.');
22
}
23
async function approve(userId, appId) {
24
  if (!confirm('Make this person an official member?')) return;
25
  const { data, error } = await sb.from('profiles').update({ approved: true }).eq('id', userId).select();
26
  if (error || !data.length) return alert(error?.message || 'Could not approve.');
27
  await sb.from('applications').delete().eq('id', appId);
28
  loadInbox(); (window.loadRoster || window.loadAdminData)();
29
}
30
async function dismiss(id) { if (confirm('Delete this application?')) { await sb.from('applications').delete().eq('id', id); loadInbox(); } }
31
loadInbox(); setInterval(loadInbox, 30000);
32

33
// Events and pre-orders
34
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Events</h2>
35
<form id="event-form" class="flex flex-wrap gap-2"><input name="title" required placeholder="Event title" aria-label="Event title" class="flex-1 px-3 py-2 rounded bg-[#120521]"><input name="starts_at" type="datetime-local" required aria-label="Date and time" class="px-3 py-2 rounded bg-[#120521]"><button class="px-4 rounded bg-purple-600">Add event</button></form><div id="events"></div></section>
36
<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Pre-orders</h2><div id="orders"></div></section>`);
37
async function loadList(table, el, sort, text) {
38
  const { data, error } = await sb.from(table).select('*').order(sort);
39
  document.getElementById(el).innerHTML = error ? 'Could not load. Check that update.sql was run.' : data.map(r => `<p class="flex justify-between gap-3 py-2"><span>${text(r)}</span><button onclick="removeRow('${table}', ${Number(r.id)})" class="text-rose-300">Delete</button></p>`).join('') || 'Nothing here yet.';
40
}
41
const loadExtras = () => {
42
  loadList('events', 'events', 'starts_at', r => `${esc(r.title)}, ${new Date(r.starts_at).toLocaleString()}`);
43
  loadList('orders', 'orders', 'created_at', r => `${esc(r.item)} ${esc(r.size)}: ${esc(r.name)}, ${esc(r.contact)}`);
44
};
45
async function removeRow(table, id) { if (confirm('Delete this?')) { await sb.from(table).delete().eq('id', id); loadExtras(); } }
46
document.getElementById('event-form').onsubmit = async e => {
47
  e.preventDefault(); const f = new FormData(e.target);
48
  const { error } = await sb.from('events').insert({ title: f.get('title'), starts_at: new Date(f.get('starts_at')).toISOString() });
49
  if (error) return alert(error.message);
50
  e.target.reset(); loadExtras();
51
};
52
loadExtras();
53

54
// Phones: show each member as a card instead of a wide table
55
document.head.insertAdjacentHTML('beforeend', `<style>@media (max-width:640px){
56
table,tbody,tr,td{display:block;width:100%;text-align:left!important}thead{display:none}tr{padding:.5rem 0}tr[hidden]{display:none}
57
td::before{content:attr(data-label);display:block;font-size:10px;text-transform:uppercase;color:#d8b4fe}}</style>`);
58
const heads = [...document.querySelectorAll('thead th')].map(h => h.textContent.trim());
59
const labelCells = () => document.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => c.dataset.label = heads[i]));
60
new MutationObserver(labelCells).observe(document.querySelector('tbody'), { childList: true });
61
labelCells();
62

63
// One table per game (game is the third column on both pages)
64
const source = document.querySelector('tbody'), mainTable = source.closest('table');
65
const groups = document.createElement('div');
66
mainTable.parentElement.after(groups);
67
mainTable.parentElement.hidden = true;
68
const gameOf = r => r.cells[3].textContent.trim() === 'Admin' ? 'Admins' : r.cells[2].querySelector('select')?.value ?? r.cells[2].textContent.trim();
69
const hideEmptyGroups = () => {
70
  const searching = document.getElementById('search').value;
71
  [...groups.children].forEach(s => s.hidden = !!searching && !s.querySelector('tbody tr:not([hidden])'));
72
};
73
function groupRows() {
74
  const rows = [...source.rows]; if (!rows.length) return;
75
  groups.innerHTML = '';
76
  [...GAMES, 'Admins'].forEach(game => {
77
    const list = rows.filter(r => gameOf(r) === game);
78
    if (game === 'Admins' && !list.length) return;
79
    const section = document.createElement('div');
80
    section.innerHTML = `<h3 class="font-display font-bold uppercase tracking-widest text-fuchsia-300 px-4 pt-5 pb-2">${game} (${list.length})</h3><div class="overflow-x-auto"></div>`;
81
    const table = mainTable.cloneNode(true), body = table.querySelector('tbody');
82
    body.removeAttribute('id');
83
    body.replaceChildren(...list);
84
    if (list.length) section.lastElementChild.append(table);
85
    else section.lastElementChild.innerHTML = '<p class="px-4 pb-3 text-xs text-purple-300">No members yet.</p>';
86
    groups.append(section);
87
  });
88
  hideEmptyGroups();
89
}
90
new MutationObserver(groupRows).observe(source, { childList: true });
91
document.getElementById('search').addEventListener('input', hideEmptyGroups);
92
groupRows();
93
