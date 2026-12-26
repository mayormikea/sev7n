// Every signed-in account: profile menu in the top bar, edit name and picture
(async () => {
  const p = await getProfile(); if (!p) return;
  const item = 'block w-full text-left px-3 py-2 rounded-lg text-[11px] font-bold uppercase tracking-widest text-purple-100 hover:bg-purple-700/40';
  const face = p.avatar_url
    ? `<img src="${esc(p.avatar_url)}" alt="" class="w-7 h-7 rounded-full object-cover">`
    : `<span class="w-7 h-7 rounded-full bg-purple-700 flex items-center justify-center">${esc(p.gamer_tag.slice(0, 1).toUpperCase())}</span>`;

  document.body.insertAdjacentHTML('beforeend', `<dialog id="acct" class="rounded-2xl p-6 w-80 bg-[#120521] text-white border border-purple-500/50">
  <form id="acct-form" class="space-y-3"><h2 class="text-xl font-bold">Edit profile</h2>
  <label class="block text-sm">Name (SΞVG | is added for you)<input name="tag" required maxlength="30" class="w-full px-3 py-2 rounded bg-black/40"></label>
  <label class="block text-sm">Profile picture (JPG, PNG or WebP, up to 10 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" class="w-full text-xs mt-1"></label>
  <p id="acct-msg" role="status" class="text-rose-300 text-sm"></p>
  <button class="w-full py-2 rounded bg-purple-600">Save</button>
  <button type="button" id="acct-cancel" class="w-full text-purple-300">Cancel</button></form></dialog>`);
  const dialog = document.getElementById('acct'), form = document.getElementById('acct-form');
  const msg = t => document.getElementById('acct-msg').textContent = t;
  const open = () => { form.reset(); form.elements.tag.value = bareTag(p.gamer_tag); msg(''); dialog.showModal(); };
  document.getElementById('acct-cancel').onclick = () => dialog.close();

  let menu = document.getElementById('user-menu'); // landing page already has one
  if (menu) {
    menu.querySelector('summary').insertAdjacentHTML('afterbegin', face);
    menu.querySelector('div').insertAdjacentHTML('afterbegin', `<button type="button" data-edit class="${item}">Edit profile</button>`);
  } else {
    const bar = document.querySelector('header') || document.querySelector('body > div > div');
    const links = [['index.html', 'Landing page', true], ['admin.html', 'Admin page', p.role === 'Admin'],
      ['leader.html', 'Leader page', p.role !== 'User'], ['member.html', 'Member page', true], ['account.html', 'My account', true]];
    bar.lastElementChild.outerHTML = `<details id="user-menu" class="relative">
      <summary class="list-none cursor-pointer flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-600/20 border border-purple-400/40 text-xs font-bold text-white">${face}<span>${esc(p.gamer_tag)}</span><span aria-hidden="true">▾</span></summary>
      <div class="absolute right-0 mt-2 w-44 p-2 rounded-xl bg-[#120521] border border-purple-500/40 shadow-xl">
        <button type="button" data-edit class="${item}">Edit profile</button>
        ${links.filter(l => l[2]).map(l => `<a href="${l[0]}" class="${item}">${l[1]}</a>`).join('')}
        <button type="button" onclick="logout()" class="${item}">Logout</button></div></details>`;
    // Glass top bar that scrolls away with the page
    Object.assign(bar.style, { position: 'relative', zIndex: '40', background: 'rgba(48,18,84,.35)', backdropFilter: 'blur(18px) saturate(160%)', webkitBackdropFilter: 'blur(18px) saturate(160%)', border: '1px solid rgba(233,213,255,.18)', borderRadius: '1.4rem', padding: '1rem' });
    menu = document.getElementById('user-menu');
  }
  menu.querySelector('[data-edit]').onclick = () => { menu.open = false; open(); };
  document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; });

  const shrink = async file => {
    const img = await createImageBitmap(file);
    const side = Math.min(img.width, img.height), canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const g = canvas.getContext('2d');
    g.fillStyle = '#120521'; g.fillRect(0, 0, 512, 512);
    g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 512, 512);
    return new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.9));
  };

  form.onsubmit = async e => {
    e.preventDefault();
    const name = bareTag(form.elements.tag.value), tag = clanTag(name), file = form.elements.photo.files[0];
    if (!name) return msg('Enter a name.');
    if (file && file.size > 10485760) return msg('That picture is over 10 MB.');
    msg('Saving...');
    if (tag !== p.gamer_tag) {
      const { error } = await sb.rpc('update_me', { tag, game: p.main_game });
      if (error) return msg(/duplicate/i.test(error.message) ? 'That name is taken.' : error.message);
    }
    if (file) {
      const path = `${p.id}/avatar`, bucket = sb.storage.from('avatars');
      let photo;
      try { photo = await shrink(file); } catch { return msg('That file is not a readable picture.'); }
      const up = await bucket.upload(path, photo, { upsert: true, contentType: 'image/jpeg' });
      if (up.error) return msg(up.error.message);
      const { error } = await sb.rpc('set_avatar', { url: `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}` });
      if (error) return msg(error.message);
    }
    location.reload();
  };
})();
