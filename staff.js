// Shared by leader and admin pages: tryout inbox and member search
const box = document.querySelector('body > div');
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5">
  <h2 class="font-display font-bold text-xl text-white mb-3">Tryout applications</h2><div id="inbox" class="space-y-3 text-sm"></div></section>`);
document.querySelector('table').parentElement.insertAdjacentHTML('beforebegin',
  `<div class="p-3"><input id="search" type="search" placeholder="Search members" aria-label="Search members" class="w-full px-3 py-2 rounded-lg bg-[#120521] border border-purple-500/30 text-sm text-white"></div>`);
const filterRows = () => {
  const q = document.getElementById('search').value.toLowerCase();
  document.querySelectorAll('tbody tr').forEach(r => r.hidden = !r.cells[0].textContent.toLowerCase().includes(q));
};
document.getElementById('search').oninput = filterRows;
new MutationObserver(filterRows).observe(document.querySelector('tbody'), { childList: true });
async function loadInbox() {
  const { data, error } = await sb.from('applications').select('*').order('created_at', { ascending: false });
  const { data: waiting } = await sb.from('profiles').select('id').eq('approved', false);
  const pending = new Set((waiting || []).map(p => p.id));
  document.getElementById('inbox').innerHTML = error ? 'Could not load applications.' : (data.length ? data.map(a => `
    <article class="border-t border-purple-500/20 pt-3">
      <div class="flex justify-between gap-3"><strong>${esc(a.gamer_tag)}, ${esc(a.game)}</strong>${pending.has(a.user_id) ? `<button onclick="approve('${a.user_id}', ${Number(a.id)})" class="ml-auto text-emerald-300">Approve</button>` : ''}<button onclick="dismiss(${Number(a.id)})" class="text-rose-300">Delete</button></div>
      <div class="text-purple-300">${esc(a.contact)}</div><p>${esc(a.message)}</p>
    </article>`).join('') : 'No applications yet. New tryouts from the main page appear here.');
}
async function approve(userId, appId) {
  if (!confirm('Make this person an official member?')) return;
  const { data: app } = await sb.from('applications').select('game').eq('id', appId).maybeSingle();
  const changes = GAMES.includes(app?.game) ? { approved: true, main_game: app.game } : { approved: true };
  const { data, error } = await sb.from('profiles').update(changes).eq('id', userId).select();
  if (error || !data.length) return alert(error?.message || 'Could not approve.');
  await sb.from('applications').delete().eq('id', appId);
  loadInbox(); (window.loadRoster || window.loadAdminData)();
}
async function dismiss(id) { if (confirm('Delete this application?')) { await sb.from('applications').delete().eq('id', id); loadInbox(); } }
loadInbox(); setInterval(loadInbox, 30000);

// Events and pre-orders
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Events</h2>
<form id="event-form" class="flex flex-wrap gap-2"><input name="title" required placeholder="Event title" aria-label="Event title" class="flex-1 px-3 py-2 rounded bg-[#120521]"><input name="starts_at" type="datetime-local" required aria-label="Date and time" class="px-3 py-2 rounded bg-[#120521]"><button class="px-4 rounded bg-purple-600">Add event</button></form><div id="events"></div></section>
<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Pre-orders</h2><div id="orders"></div></section>`);
async function loadList(table, el, sort, text) {
  const { data, error } = await sb.from(table).select('*').order(sort);
  document.getElementById(el).innerHTML = error ? 'Could not load. Check that update.sql was run.' : data.map(r => `<p class="flex justify-between gap-3 py-2"><span>${text(r)}</span><button onclick="removeRow('${table}', ${Number(r.id)})" class="text-rose-300">Delete</button></p>`).join('') || 'Nothing here yet.';
}
const loadExtras = () => {
  loadList('events', 'events', 'starts_at', r => `${esc(r.title)}, ${new Date(r.starts_at).toLocaleString()}`);
  loadList('orders', 'orders', 'created_at', r => `${esc(r.item)} ${esc(r.size)}: ${esc(r.name)}, ${esc(r.contact)}`);
};
async function removeRow(table, id) { if (confirm('Delete this?')) { await sb.from(table).delete().eq('id', id); loadExtras(); } }
document.getElementById('event-form').onsubmit = async e => {
  e.preventDefault(); const f = new FormData(e.target);
  const { error } = await sb.from('events').insert({ title: f.get('title'), starts_at: new Date(f.get('starts_at')).toISOString() });
  if (error) return alert(error.message);
  e.target.reset(); loadExtras();
};
loadExtras();

// Phones: show each member as a card instead of a wide table
document.head.insertAdjacentHTML('beforeend', `<style>@media (max-width:640px){
table,tbody,tr,td{display:block;width:100%;text-align:left!important}thead{display:none}tr{padding:.5rem 0}tr[hidden]{display:none}
td::before{content:attr(data-label);display:block;font-size:10px;text-transform:uppercase;color:#d8b4fe}}</style>`);
const heads = [...document.querySelectorAll('thead th')].map(h => h.textContent.trim());
const labelCells = () => document.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => c.dataset.label = heads[i]));
new MutationObserver(labelCells).observe(document.querySelector('tbody'), { childList: true });
labelCells();

// One table per game (game is the third column on both pages)
const source = document.querySelector('tbody'), mainTable = source.closest('table');
const groups = document.createElement('div');
mainTable.parentElement.after(groups);
mainTable.parentElement.hidden = true;
const gameOf = r => ({ Admin: 'Admins', Applicant: 'Applicants' })[r.cells[3].textContent.trim()] ?? r.cells[2].querySelector('select')?.value ?? r.cells[2].textContent.trim();
const hideEmptyGroups = () => {
  const searching = document.getElementById('search').value;
  [...groups.children].forEach(s => s.hidden = !!searching && !s.querySelector('tbody tr:not([hidden])'));
};
function groupRows() {
  const rows = [...source.rows]; if (!rows.length) return;
  groups.innerHTML = '';
  [...GAMES, 'Admins', 'Applicants'].forEach(game => {
    const list = rows.filter(r => gameOf(r) === game);
    if (!GAMES.includes(game) && !list.length) return;
    const section = document.createElement('div');
    section.innerHTML = `<h3 class="font-display font-bold uppercase tracking-widest text-fuchsia-300 px-4 pt-5 pb-2">${game} (${list.length})</h3><div class="overflow-x-auto"></div>`;
    const table = mainTable.cloneNode(true), body = table.querySelector('tbody');
    body.removeAttribute('id');
    body.replaceChildren(...list);
    if (list.length) section.lastElementChild.append(table);
    else section.lastElementChild.innerHTML = '<p class="px-4 pb-3 text-xs text-purple-300">No members yet.</p>';
    groups.append(section);
  });
  hideEmptyGroups();
}
new MutationObserver(groupRows).observe(source, { childList: true });
document.getElementById('search').addEventListener('input', hideEmptyGroups);
groupRows();

// Accounts that are not clan members yet: a leader or admin can turn them on
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Not yet members</h2><div id="pending"></div></section>`);
async function loadPending() {
  const { data, error } = await sb.from('profiles').select('id, gamer_tag, email').eq('approved', false).order('gamer_tag');
  document.getElementById('pending').innerHTML = error ? 'Could not load accounts.' : data.map(u => `<p class="flex justify-between gap-3 py-2"><span>${esc(u.gamer_tag)} (${esc(u.email)})</span><button onclick="makeMember('${u.id}')" class="text-emerald-300">Make member</button></p>`).join('') || 'Everyone is a member.';
}
async function makeMember(id) {
  const { data } = await sb.from('applications').select('id').eq('user_id', id).limit(1);
  await approve(id, data?.[0]?.id ?? 0);
  loadPending();
}
loadPending(); setInterval(loadPending, 30000);

// Choose who appears on the landing page roster
box.insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Show on landing page</h2><div id="shown"></div></section>`);
async function loadShown() {
  const { data, error } = await sb.from('profiles').select('id, gamer_tag, main_game, show_on_roster').eq('approved', true).neq('role', 'Admin').order('gamer_tag');
  document.getElementById('shown').innerHTML = error ? 'Could not load. Run the show_on_roster SQL first.' : data.map(u => `<label class="flex items-center gap-3 py-2"><input type="checkbox" ${u.show_on_roster ? 'checked' : ''} onchange="setShown('${u.id}', this)"><span>${esc(u.gamer_tag)} (${esc(u.main_game)})</span></label>`).join('') || 'No members yet.';
}
async function setShown(id, input) {
  const { data, error } = await sb.from('profiles').update({ show_on_roster: input.checked }).eq('id', id).select();
  if (error || !data.length) { input.checked = !input.checked; alert(error?.message || 'Could not save.'); }
}
loadShown(); setInterval(loadShown, 30000);
