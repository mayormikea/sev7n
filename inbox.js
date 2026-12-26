// Website inbox for every account, and a message sender for admins
(async () => {
  const me = await getProfile(); if (!me) return;
  const home = document.getElementById('go-leader'); // member page
  const add = (html, first) => home && first ? home.insertAdjacentHTML('afterend', html)
    : document.querySelector('body > div').insertAdjacentHTML('beforeend', html);
  const field = 'w-full px-3 py-2 rounded bg-[#120521] text-white border border-purple-500/30';

  if (home) {
    add(`<section id="inbox-box" class="glass-card rounded-2xl p-5 text-sm" hidden>
      <h2 class="font-display font-bold text-xl text-white mb-3">Messages from the admins</h2><div id="my-messages" class="space-y-3"></div></section>`, true);
    const list = document.getElementById('my-messages');
    const load = async () => {
      const { data } = await sb.from('messages').select('*').eq('to_user', me.id).order('id', { ascending: false }).limit(20);
      document.getElementById('inbox-box').hidden = !data?.length;
      list.innerHTML = (data || []).map(m => `<article class="border-t border-purple-500/20 pt-3">
        <div class="flex justify-between gap-3"><strong class="text-white">${esc(m.title)}</strong><button type="button" data-del="${Number(m.id)}" class="text-rose-300">Delete</button></div>
        <p class="whitespace-pre-wrap break-words">${esc(m.body)}</p><small class="text-purple-300">${new Date(m.created_at).toLocaleString()}</small></article>`).join('');
    };
    list.onclick = async e => {
      const id = Number(e.target.dataset.del);
      if (!id || !confirm('Delete this message?')) return;
      await sb.from('messages').delete().eq('id', id); load();
    };
    load(); setInterval(load, 30000);
  }

  if (me.role !== 'Admin') return;
  add(`<section class="glass-card rounded-2xl p-5 text-sm"><h2 class="font-display font-bold text-xl text-white mb-3">Send a message</h2>
    <form id="send-form" class="space-y-3">
      <label class="block">Send to<select id="to" class="${field}"></select></label>
      <label class="block">Other Gmail addresses (optional, separate with commas)<input id="extra" class="${field}"></label>
      <input id="subject" required maxlength="120" placeholder="Subject" aria-label="Subject" class="${field}">
      <textarea id="text" required maxlength="2000" rows="5" placeholder="Your message" aria-label="Your message" class="${field}"></textarea>
      <div class="flex flex-wrap gap-2"><button name="site" class="px-4 py-2 rounded bg-purple-600 text-white">Send to website accounts</button>
      <button name="gmail" class="px-4 py-2 rounded border border-purple-400 text-white">Open in Gmail</button></div>
      <p id="send-msg" role="status" class="text-fuchsia-300"></p></form></section>`);
  const $ = id => document.getElementById(id);
  const { data: people, error } = await sb.from('profiles').select('id, gamer_tag, email, approved').order('gamer_tag');
  if (error) return $('send-msg').textContent = 'Could not load accounts.';
  $('to').innerHTML = '<option value="all">Everyone with an account</option><option value="members">Clan members</option><option value="waiting">Not yet members</option><option value="none">Only the other addresses below</option>'
    + people.map(p => `<option value="${p.id}">${esc(p.gamer_tag)} (${esc(p.email)})</option>`).join('');
  const chosen = () => {
    const to = $('to').value;
    return people.filter(p => to === 'all' || (to === 'members' && p.approved) || (to === 'waiting' && !p.approved) || p.id === to);
  };
  $('send-form').onsubmit = async e => {
    e.preventDefault();
    const title = $('subject').value.trim(), body = $('text').value.trim(), msg = $('send-msg');
    if (!title || !body) return msg.textContent = 'Write a subject and a message.';
    if (e.submitter.name === 'gmail') {
      const emails = [...new Set([...chosen().map(p => p.email), ...$('extra').value.split(',').map(x => x.trim()).filter(Boolean)])];
      if (!emails.length) return msg.textContent = 'Choose someone or type an address.';
      const q = new URLSearchParams({ view: 'cm', fs: '1', bcc: emails.join(','), su: title, body });
      window.open(`https://mail.google.com/mail/?${q}`, '_blank', 'noopener');
      return msg.textContent = `Gmail draft opened for ${emails.length} address(es). Press Send in Gmail.`;
    }
    const rows = chosen().map(p => ({ to_user: p.id, title, body }));
    if (!rows.length) return msg.textContent = 'Choose at least one account.';
    if (!confirm(`Send to ${rows.length} account(s)?`)) return;
    const { error } = await sb.from('messages').insert(rows);
    msg.textContent = error ? 'Could not send. ' + error.message : `Sent to ${rows.length} account(s).`;
  };
})();
