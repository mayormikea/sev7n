// Shared by leader and admin pages: tryout inbox and member search
2
const box = document.querySelector('body > div');
3
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5">
4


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
  const { data: app } = await sb.from('applications').select('game').eq('id', appId).maybeSingle();
26
  const changes = GAMES.includes(app?.game) ? { approved: true, main_game: app.game } : { approved: true };
27
  const { data, error } = await sb.from('profiles').update(changes).eq('id', userId).select();
28
  if (error || !data.length) return alert(error?.message || 'Could not approve.');
29
  await sb.from('applications').delete().eq('id', appId);
30
  loadInbox(); (window.loadRoster || window.loadAdminData)();
31
}
32
async function dismiss(id) { if (confirm('Delete this application?')) { await sb.from('applications').delete().eq('id', id); loadInbox(); } }
33
loadInbox(); setInterval(loadInbox, 30000);
34

35
// Events and pre-orders
36
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Events</h2>
37
<form id="event-form" class="flex flex-wrap gap-2"><input name="title" required placeholder="Event title" aria-label="Event title" class="flex-1 px-3 py-2 rounded bg-[#120521]"><input name="starts_at" type="datetime-local" required aria-label="Date and time" class="px-3 py-2 rounded bg-[#120521]"><button class="px-4 rounded bg-purple-600">Add event</button></form><div id="events"></div></section>
38
<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Pre-orders</h2><div id="orders"></div></section>`);
39
async function loadList(table, el, sort, text) {
40
  const { data, error } = await sb.from(table).select('*').order(sort);
41
  document.getElementById(el).innerHTML = error ? 'Could not load. Check that update.sql was run.' : data.map(r => `<p class="flex justify-between gap-3 py-2"><span>${text(r)}</span><button onclick="removeRow('${table}', ${Number(r.id)})" class="text-rose-300">Delete</button></p>`).join('') || 'Nothing here yet.';
42
}
43
const loadExtras = () => {
44
  loadList('events', 'events', 'starts_at', r => `${esc(r.title)}, ${new Date(r.starts_at).toLocaleString()}`);
45
  loadList('orders', 'orders', 'created_at', r => `${esc(r.item)} ${esc(r.size)}: ${esc(r.name)}, ${esc(r.contact)}`);
46
};
47
async function removeRow(table, id) { if (confirm('Delete this?')) { await sb.from(table).delete().eq('id', id); loadExtras(); } }
48
document.getElementById('event-form').onsubmit = async e => {
49
  e.preventDefault(); const f = new FormData(e.target);
50
  const { error } = await sb.from('events').insert({ title: f.get('title'), starts_at: new Date(f.get('starts_at')).toISOString() });
51
  if (error) return alert(error.message);
52
  e.target.reset(); loadExtras();
53
};
54
loadExtras();
55

56
// Phones: show each member as a card instead of a wide table
57
document.head.insertAdjacentHTML('beforeend', `<style>@media (max-width:640px){
58
table,tbody,tr,td{display:block;width:100%;text-align:left!important}thead{display:none}tr{padding:.5rem 0}tr[hidden]{display:none}
59
td::before{content:attr(data-label);display:block;font-size:10px;text-transform:uppercase;color:#d8b4fe}}</style>`);
60
const heads = [...document.querySelectorAll('thead th')].map(h => h.textContent.trim());
61
const labelCells = () => document.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => c.dataset.label = heads[i]));
62
new MutationObserver(labelCells).observe(document.querySelector('tbody'), { childList: true });
63
labelCells();
64

65
// One table per game (game is the third column on both pages)
66
const source = document.querySelector('tbody'), mainTable = source.closest('table');
67
const groups = document.createElement('div');
68
mainTable.parentElement.after(groups);
69
mainTable.parentElement.hidden = true;
70
const gameOf = r => ({ Admin: 'Admins', Applicant: 'Applicants' })[r.cells[3].textContent.trim()] ?? r.cells[2].querySelector('select')?.value ?? r.cells[2].textContent.trim();
71
const hideEmptyGroups = () => {
72
  const searching = document.getElementById('search').value;
73
  [...groups.children].forEach(s => s.hidden = !!searching && !s.querySelector('tbody tr:not([hidden])'));
74
};
75
function groupRows() {
76
  const rows = [...source.rows]; if (!rows.length) return;
77
  groups.innerHTML = '';
78
  [...GAMES, 'Admins', 'Applicants'].forEach(game => {
79
    const list = rows.filter(r => gameOf(r) === game);
80
    if (!GAMES.includes(game) && !list.length) return;
81
    const section = document.createElement('div');
82
    section.innerHTML = `<h3 class="font-display font-bold uppercase tracking-widest text-fuchsia-300 px-4 pt-5 pb-2">${game} (${list.length})</h3><div class="overflow-x-auto"></div>`;
83
    const table = mainTable.cloneNode(true), body = table.querySelector('tbody');
84
    body.removeAttribute('id');
85
    body.replaceChildren(...list);
86
    if (list.length) section.lastElementChild.append(table);
87
    else section.lastElementChild.innerHTML = '<p class="px-4 pb-3 text-xs text-purple-300">No members yet.</p>';
88
    groups.append(section);
89
  });
90
  hideEmptyGroups();
91
}
92
new MutationObserver(groupRows).observe(source, { childList: true });
93
document.getElementById('search').addEventListener('input', hideEmptyGroups);
94
groupRows();
95

96
// Accounts that are not clan members yet: a leader or admin can turn them on
97
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Not yet members</h2><div id="pending"></div></section>`);
98
async function loadPending() {
99
  const { data, error } = await sb.from('profiles').select('id, gamer_tag, email').eq('approved', false).order('gamer_tag');
100
  document.getElementById('pending').innerHTML = error ? 'Could not load accounts.' : data.map(u => `<p class="flex justify-between gap-3 py-2"><span>${esc(u.gamer_tag)} (${esc(u.email)})</span><button onclick="makeMember('${u.id}')" class="text-emerald-300">Make member</button></p>`).join('') || 'Everyone is a member.';
101
}
102
async function makeMember(id) {
103
  const { data } = await sb.from('applications').select('id').eq('user_id', id).limit(1);
104
  await approve(id, data?.[0]?.id ?? 0);
105
  loadPending();
106
}
107
loadPending(); setInterval(loadPending, 30000);
108

109
// Choose who appears on the landing page roster
110
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Show on landing page</h2><div id="shown"></div></section>`);
111
async function loadShown() {
112
  const { data, error } = await sb.from('profiles').select('id, gamer_tag, main_game, show_on_roster').eq('approved', true).neq('role', 'Admin').order('gamer_tag');
113
  document.getElementById('shown').innerHTML = error ? 'Could not load. Run the show_on_roster SQL first.' : data.map(u => `<label class="flex items-center gap-3 py-2"><input type="checkbox" ${u.show_on_roster ? 'checked' : ''} onchange="setShown('${u.id}', this)"><span>${esc(u.gamer_tag)} (${esc(u.main_game)})</span></label>`).join('') || 'No members yet.';
114
}
115
async function setShown(id, input) {
116
  const { data, error } = await sb.from('profiles').update({ show_on_roster: input.checked }).eq('id', id).select();
117
  if (error || !data.length) { input.checked = !input.checked; alert(error?.message || 'Could not save.'); }
118
}
119
loadShown(); setInterval(loadShown, 30000);
120
