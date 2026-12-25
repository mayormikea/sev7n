// Member page: edit gamer tag and division in a proper form
document.body.insertAdjacentHTML('beforeend', `<dialog id="edit" class="rounded-2xl p-6 w-80 bg-[#120521] text-white border border-purple-500/50">
<form id="edit-form" class="space-y-3"><h2 class="font-display font-bold text-xl">Edit profile</h2>
<label class="block">Gamer tag<input name="tag" required maxlength="30" class="w-full px-3 py-2 rounded bg-black/40"></label>
<label class="block">Division game<select name="game" class="w-full px-3 py-2 rounded bg-black">${GAMES.map(g => `<option>${g}</option>`).join('')}</select></label>
<p id="edit-msg" role="status" class="text-rose-300 text-sm"></p>
<button class="w-full py-2 rounded bg-purple-600">Save</button>
<button type="button" onclick="document.getElementById('edit').close()" class="w-full text-purple-300">Cancel</button></form></dialog>`);
window.editProfile = async () => {
  const p = await getProfile(); const f = document.getElementById('edit-form');
  f.elements.tag.value = p.gamer_tag; f.elements.game.value = p.main_game;
  document.getElementById('edit-msg').textContent = '';
  document.getElementById('edit').showModal();
};
document.getElementById('edit-form').onsubmit = async e => {
  e.preventDefault();
  const { tag, game } = e.target.elements;
  const { error } = await sb.rpc('update_me', { tag: tag.value.trim(), game: game.value });
  if (error) return document.getElementById('edit-msg').textContent = /duplicate/i.test(error.message) ? 'That gamer tag is taken.' : error.message;
  document.getElementById('edit').close(); loadProfile();
};
