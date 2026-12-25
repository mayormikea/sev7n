// Member page: apply to the clan
2
(async () => {
3
  const p = await getProfile(); if (!p || p.approved) return;
4
  document.querySelector('body > div').insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-6">
5
  <h2 class="font-display font-bold text-xl text-white mb-3">Apply to become an official member</h2>
6
  <form id="apply" class="space-y-3"><select name="game" aria-label="Game" class="w-full px-3 py-2 rounded bg-[#120521]">${GAMES.map(g => `<option>${g}</option>`).join('')}</select>
7
  <textarea name="message" maxlength="1000" required aria-label="About you" placeholder="Tell us about yourself and your game experience" class="w-full px-3 py-2 rounded bg-[#120521]"></textarea>
8
  <button class="w-full py-2 rounded bg-purple-600">Send application</button></form><p id="apply-msg" role="status" class="text-sm text-fuchsia-300 mt-2"></p></section>`);
9


  const form = document.getElementById('apply'), msg = document.getElementById('apply-msg');
10
  const sent = () => { form.hidden = true; msg.textContent = 'Your application was sent. A leader will review it.'; };
11
  const { data } = await sb.from('applications').select('id').eq('user_id', p.id).limit(1);
12
  if (data?.length) return sent();
13
  form.onsubmit = async e => {
14
    e.preventDefault();
15
    const { error } = await sb.from('applications').insert({ gamer_tag: p.gamer_tag, contact: p.email, game: form.elements.game.value, message: form.elements.message.value.trim() });
16
    if (error) msg.textContent = 'Could not send. ' + error.message; else sent();
17
  };
18
})();
19
