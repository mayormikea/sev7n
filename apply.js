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
