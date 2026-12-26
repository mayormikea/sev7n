// Member page: apply to the clan
(async () => {
  const p = await getProfile(); if (!p || p.approved) return;
  document.querySelector('body > div').insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-6">
  <h2 class="font-display font-bold text-xl text-white mb-3">Apply to become an official member</h2>
  <form id="apply" class="space-y-3"><label class="block text-sm text-purple-300" for="apply-game">Which game roster do you want to join?</label><select id="apply-game" name="game" required class="w-full px-3 py-2 rounded bg-[#120521]"><option value="" disabled selected>Choose a game</option>${GAMES.map(g => `<option>${g}</option>`).join('')}</select>
  <textarea name="message" maxlength="1000" required aria-label="About you" placeholder="Tell us about yourself and your game experience" class="w-full px-3 py-2 rounded bg-[#120521]"></textarea>
  <button class="w-full py-2 rounded bg-purple-600">Send application</button></form><p id="apply-msg" role="status" class="text-sm text-fuchsia-300 mt-2"></p></section>`);
  const form = document.getElementById('apply'), msg = document.getElementById('apply-msg');
  const sent = () => { form.hidden = true; msg.textContent = 'Your application was sent. A leader will review it.'; };
  const { data } = await sb.from('applications').select('id').eq('user_id', p.id).limit(1);
  if (data?.length) return sent();
  form.onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.from('applications').insert({ gamer_tag: p.gamer_tag, contact: p.email, game: form.elements.game.value, message: form.elements.message.value.trim() });
    if (error) msg.textContent = 'Could not send. ' + error.message; else sent();
  };
})();

// Admins: see who applied and confirm them
(async () => {
  const me = await getProfile(); if (me?.role !== 'Admin') return;
  document.getElementById('go-leader').insertAdjacentHTML('afterend', `<section class="glass-card rounded-2xl p-5 text-sm">
    <h2 id="apps-title" class="font-display font-bold text-xl text-white mb-3">Applications</h2><div id="apps" class="space-y-3"></div>
    <p id="apps-msg" role="status" class="text-rose-300"></p></section>`);
  const box = document.getElementById('apps'), msg = document.getElementById('apps-msg');
  let list = [];
  const load = async () => {
    const apps = await sb.from('applications').select('*').order('created_at', { ascending: false });
    const waiting = await sb.from('profiles').select('id').eq('approved', false);
    if (apps.error || waiting.error) return box.textContent = 'Could not load applications.';
    const pending = new Set(waiting.data.map(p => p.id));
    list = apps.data.filter(a => pending.has(a.user_id));
    document.getElementById('apps-title').textContent = `Applications (${list.length})`;
    box.innerHTML = list.map(a => `<article class="border-t border-purple-500/20 pt-3">
      <strong class="text-white">${esc(a.gamer_tag)}</strong> · ${esc(a.game)}
      <div class="text-purple-300">${esc(a.contact)}</div><p class="break-words">${esc(a.message)}</p>
      <div class="flex gap-2 mt-2"><button type="button" data-ok="${Number(a.id)}" class="px-4 py-2 rounded bg-emerald-700 text-white">Confirm</button>
      <button type="button" data-no="${Number(a.id)}" class="px-4 py-2 rounded border border-rose-400 text-rose-300">Decline</button></div></article>`).join('') || 'No one is waiting.';
  };
  box.onclick = async e => {
    const { ok, no } = e.target.dataset, app = list.find(a => a.id === Number(ok || no));
    if (!app || !confirm(ok ? `Make ${app.gamer_tag} an official member?` : `Decline ${app.gamer_tag}?`)) return;
    msg.textContent = '';
    if (ok) {
      const changes = GAMES.includes(app.game) ? { approved: true, main_game: app.game } : { approved: true };
      const { data, error } = await sb.from('profiles').update(changes).eq('id', app.user_id).select();
      if (error || !data.length) return msg.textContent = error?.message || 'Could not confirm.';
    }
    const { error } = await sb.from('applications').delete().eq('id', app.id);
    if (error) msg.textContent = error.message;
    load();
  };
  load(); setInterval(load, 15000);
})();
