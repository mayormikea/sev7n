// Member page: chat (text, photos, voice messages) and voice call for clan members of the same game

// Voice relay (TURN) for phones and strict networks: paste the servers from your TURN provider between the brackets
const RELAY = [];

(async () => {
  const me = await getProfile(); if (!me) return;
  setInterval(async () => { // reload if membership or game changes
    const p = await getProfile();
    if (p && (p.approved !== me.approved || p.main_game !== me.main_game)) location.reload();
  }, 15000);
  if (!me.approved) return;

  document.head.insertAdjacentHTML('beforeend', `<style>
  #ch{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text',Inter,sans-serif;background:#000;border:1px solid #2c2c2e;border-radius:28px;overflow:hidden;color:#fff}
  #ch [hidden]{display:none!important}
  #ch button{border:0;color:#fff;cursor:pointer}
  #ch button:hover{transform:none;box-shadow:none}
  .ch-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:14px 16px;background:#1c1c1e}
  #call-join{background:#30d158;border-radius:99px;padding:8px 16px;font-weight:600}
  #call{background:#1e1f22;padding:12px}
  #tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
  .tile{position:relative;background:#2b2d31;border-radius:12px;height:130px;display:flex;align-items:center;justify-content:center;border:2px solid transparent}
  .tile .face{width:64px;height:64px;font-size:24px}
  .tile.talk{border-color:#23a55a}
  .tile small{position:absolute;left:8px;bottom:6px;right:8px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ctrl{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:12px}
  .ctrl button{background:#404249;border-radius:99px;padding:10px 16px}
  .ctrl button.off{background:#f2f3f5;color:#111}
  #ch .ctrl button.off{color:#111}
  .ctrl #call-leave{background:#f23f42}
  .face{border-radius:50%;object-fit:cover;background:#5865f2;display:flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px}
  #chat-log{height:26rem;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
  .row{display:flex;align-items:flex-end;gap:6px}
  .row.mine{justify-content:flex-end}
  .col{display:flex;flex-direction:column;align-items:flex-start;max-width:75%}
  .mine .col{align-items:flex-end}
  .col small{font-size:10px;color:#8e8e93;margin:2px 8px}
  .bubble{background:#262629;border-radius:20px;padding:8px 13px;font-size:15px;white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%}
  .mine .bubble{background:#0a84ff}
  .col img.photo{max-width:100%;max-height:260px;border-radius:18px;display:block}
  .col audio{width:230px;max-width:100%}
  #ch .del{background:none;color:#ff453a;font-size:10px;margin-left:8px}
  #chat-form{display:flex;align-items:center;gap:8px;padding:10px;background:#1c1c1e}
  #chat-form>button{width:36px;height:36px;border-radius:50%;background:#2c2c2e;flex:none;font-size:18px}
  #chat-form>#send{background:#0a84ff}
  #chat-form>#rec.on{background:#ff453a}
  #chat-text{flex:1;min-width:0;background:#000;border:1px solid #3a3a3c;border-radius:99px;padding:8px 14px;color:#fff;font-size:16px}
  </style>`);

  document.querySelector('body > div').insertAdjacentHTML('beforeend', `<section id="ch">
    <div class="ch-head"><strong>${esc(me.main_game)}</strong><button type="button" id="call-join">📞 Join call</button></div>
    <div id="call" hidden><div id="tiles"></div><div class="ctrl">
      <button type="button" id="call-mute">🎤 Mute</button><button type="button" id="call-deaf">🎧 Deafen</button>
      <button type="button" id="call-hear" hidden>Tap to hear</button><button type="button" id="call-leave">Leave</button></div></div>
    <p id="call-info" role="status" style="font-size:12px;color:#8e8e93;padding:4px 16px"></p>
    <div id="chat-log"></div>
    <p id="chat-msg" role="status" style="color:#ff453a;font-size:12px;padding:0 16px"></p>
    <form id="chat-form">
      <button type="button" id="pick" aria-label="Send a photo">＋</button><input id="photo" type="file" accept="image/*" hidden>
      <input id="chat-text" maxlength="1000" autocomplete="off" aria-label="Message" placeholder="iMessage">
      <button type="button" id="rec" aria-label="Record a voice message">🎙</button><button id="send" aria-label="Send">↑</button>
    </form><div id="call-audio"></div></section>`);
  const $ = id => document.getElementById(id);
  const log = $('chat-log'), seen = new Set(), files = () => sb.storage.from('chat');
  const note = t => $('chat-msg').textContent = t || '';
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });
  const face = (name, url) => url ? Object.assign(el('img', 'face'), { src: url, alt: '' }) : el('span', 'face', bareTag(name).slice(0, 1).toUpperCase());

  const show = m => {
    if (seen.has(m.id) || m.game !== me.main_game) return;
    seen.add(m.id);
    const mine = m.user_id === me.id, row = el('div', mine ? 'row mine' : 'row'), col = el('div', 'col');
    row.dataset.id = m.id;
    if (!mine) { row.append(face(m.name, m.avatar)); col.append(el('small', '', m.name)); }
    if (m.kind === 'text') col.append(el('div', 'bubble', m.body));
    else {
      const media = m.kind === 'image' ? Object.assign(el('img', 'photo'), { alt: 'Photo' }) : Object.assign(el('audio'), { controls: true, preload: 'metadata' });
      if (m.kind === 'image') media.onload = () => log.scrollTop = log.scrollHeight;
      col.append(media);
      files().createSignedUrl(m.path, 86400).then(({ data }) => { if (data) media.src = data.signedUrl; });
    }
    const meta = el('small', '', new Date(m.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
    if (mine) {
      const del = Object.assign(el('button', 'del', 'Delete'), { type: 'button' });
      del.onclick = async () => {
        if (!confirm('Delete this message for everyone?')) return;
        if (m.path) {
          const { error } = await files().remove([m.path]);
          if (error) return note(error.message);
        }
        const { data, error } = await sb.from('chat').delete().eq('id', m.id).select();
        if (error || !data.length) return note(error?.message || 'Could not delete.');
        note(); row.remove();
      };
      meta.append(del);
    }
    col.append(meta); row.append(col);
    log.insertBefore(row, [...log.children].find(c => Number(c.dataset.id) > m.id) || null);
    log.scrollTop = log.scrollHeight;
  };
  const history = async () => {
    const { data, error } = await sb.from('chat').select('*').order('id', { ascending: false }).limit(50);
    if (error) return note('Could not load chat. Check that chat.sql was run.');
    data.reverse().forEach(show);
  };
  sb.channel('chat-db').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat' }, e => show(e.new))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat' }, e => log.querySelector(`[data-id="${Number(e.old.id)}"]`)?.remove())
    .subscribe(status => { if (status === 'SUBSCRIBED') history(); });
  history();

  const post = async row => {
    const { data, error } = await sb.from('chat').insert(row).select().single();
    note(error?.message);
    if (!error) show(data);
    return !error;
  };
  const sendFile = async (blob, kind, ext) => {
    note('Sending...');
    const path = `${me.main_game}/${me.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await files().upload(path, blob, { contentType: blob.type });
    if (error) return note(error.message);
    if (!await post({ kind, path, body: kind === 'image' ? 'Photo' : 'Voice message' })) await files().remove([path]);
  };
  $('chat-form').onsubmit = async e => {
    e.preventDefault();
    const body = $('chat-text').value.trim();
    if (body && await post({ body })) $('chat-text').value = '';
  };
  $('pick').onclick = () => $('photo').click();
  $('photo').onchange = async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    let img;
    try { img = await createImageBitmap(file); } catch { return note('That picture cannot be read.'); }
    const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    c.toBlob(b => sendFile(b, 'image', 'jpg'), 'image/jpeg', 0.85);
  };
  let recorder, starting = false;
  $('rec').onclick = async () => {
    if (recorder) return recorder.stop();
    if (starting) return;
    starting = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t));
      const parts = [], r = recorder = new MediaRecorder(stream, { mimeType: type });
      const limit = setTimeout(() => r.state === 'recording' && r.stop(), 120000);
      r.ondataavailable = e => parts.push(e.data);
      r.onstop = () => {
        clearTimeout(limit); stream.getTracks().forEach(t => t.stop()); recorder = null;
        $('rec').classList.remove('on'); $('rec').textContent = '🎙';
        const mime = type.split(';')[0];
        sendFile(new Blob(parts, { type: mime }), 'audio', mime.split('/')[1]);
      };
      r.start();
      $('rec').classList.add('on'); $('rec').textContent = '■'; note('Recording... tap ■ to send.');
    } catch { note('Could not record. Allow microphone access.'); }
    starting = false;
  };

  // Voice call: audio goes directly between browsers, Supabase only introduces them
  const myId = crypto.randomUUID(), peers = new Map(), meters = new Map();
  let channel, mic, ctx, timer, muted = false, deaf = false;
  const send = (to, data) => channel.send({ type: 'broadcast', event: 'signal', payload: { from: myId, to, ...data } });
  const listen = (id, stream) => {
    const a = ctx.createAnalyser(); a.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(a);
    meters.set(id, a);
  };
  const talking = () => meters.forEach((a, id) => {
    const d = new Uint8Array(a.fftSize); a.getByteTimeDomainData(d);
    const loud = d.some(v => Math.abs(v - 128) > 8) && !(id === myId && muted);
    $('tiles').querySelector(`[data-peer="${CSS.escape(id)}"]`)?.classList.toggle('talk', loud);
  });
  const draw = () => {
    if (!channel) return;
    const people = Object.entries(channel.presenceState());
    $('tiles').replaceChildren(...people.map(([id, metas]) => {
      const p = metas.at(-1), tile = el('div', 'tile'), state = id === myId ? '' : peers.get(id)?.pc.connectionState;
      tile.dataset.peer = id;
      tile.append(face(p.name, p.avatar), el('small', '', `${p.muted ? '🔇 ' : ''}${p.name}${state && state !== 'connected' ? ' (connecting)' : ''}`));
      return tile;
    }));
    $('call-info').textContent = `${people.length} in voice`;
  };
  const hear = () => peers.forEach(p => p.audio.play().then(() => $('call-hear').hidden = true).catch(() => {}));
  const offer = async (id, iceRestart) => {
    const { pc } = connect(id);
    await pc.setLocalDescription(await pc.createOffer({ iceRestart }));
    send(id, { sdp: pc.localDescription });
  };
  const drop = id => {
    const peer = peers.get(id); if (!peer) return;
    peer.pc.close(); peer.audio.remove(); peers.delete(id); meters.delete(id);
  };
  const connect = id => {
    if (peers.has(id)) return peers.get(id);
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...RELAY] });
    const audio = Object.assign(el('audio'), { autoplay: true, muted: deaf });
    $('call-audio').append(audio);
    const peer = { pc, audio, waiting: [], queue: Promise.resolve() };
    peers.set(id, peer);
    mic.getTracks().forEach(t => pc.addTrack(t, mic));
    pc.ontrack = e => {
      if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 0;
      audio.srcObject = e.streams[0];
      audio.play().catch(() => $('call-hear').hidden = false);
      listen(id, e.streams[0]);
    };
    pc.onicecandidate = e => e.candidate && send(id, { ice: e.candidate });
    pc.onconnectionstatechange = () => {
      draw();
      if (pc.connectionState !== 'failed') return;
      note('Could not connect to a teammate. This network may need the voice relay.');
      if (id > myId && !peer.retried) { peer.retried = true; offer(id, true); }
    };
    return peer;
  };
  const handle = ({ from, to, sdp, ice }) => {
    if (to !== myId || !mic) return;
    const peer = connect(from), { pc } = peer;
    peer.queue = peer.queue.then(async () => {
      if (sdp) {
        await pc.setRemoteDescription(sdp);
        for (const c of peer.waiting.splice(0)) await pc.addIceCandidate(c);
        if (sdp.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          send(from, { sdp: pc.localDescription });
        }
      } else if (pc.remoteDescription) await pc.addIceCandidate(ice);
      else peer.waiting.push(ice);
    }).catch(err => console.warn(err));
  };
  const sync = () => {
    const ids = Object.keys(channel.presenceState());
    [...peers.keys()].filter(id => !ids.includes(id)).forEach(drop);
    ids.filter(id => id > myId && !peers.has(id)).forEach(id => offer(id));
    draw();
  };
  const track = () => channel.track({ name: me.gamer_tag, avatar: me.avatar_url, muted });
  const toggles = () => {
    $('call-mute').textContent = muted ? '🔇 Unmute' : '🎤 Mute';
    $('call-mute').classList.toggle('off', muted);
    $('call-deaf').textContent = deaf ? '🎧 Undeafen' : '🎧 Deafen';
    $('call-deaf').classList.toggle('off', deaf);
  };
  const leave = async reason => {
    [...peers.keys()].forEach(drop); meters.clear(); clearInterval(timer);
    mic?.getTracks().forEach(t => t.stop()); mic = null;
    ctx?.close(); ctx = null;
    if (channel) { const old = channel; channel = null; await sb.removeChannel(old); }
    $('call').hidden = $('call-hear').hidden = true;
    $('call-join').hidden = false; $('call-join').disabled = false;
    $('call-info').textContent = reason || '';
  };
  $('call-join').onclick = async () => {
    $('call-join').disabled = true; $('call-info').textContent = 'Connecting...';
    ctx = new AudioContext();
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { return leave('Allow microphone access to join the call.'); }
    muted = deaf = false; toggles(); ctx.resume(); listen(myId, mic);
    await sb.realtime.setAuth();
    channel = sb.channel(`voice:${me.main_game}`, { config: { private: true, presence: { key: myId } } });
    channel.on('broadcast', { event: 'signal' }, e => handle(e.payload))
      .on('presence', { event: 'sync' }, () => channel && sync())
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          $('call').hidden = false; $('call-join').hidden = true;
          timer = setInterval(talking, 100);
          await track();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') leave('Could not join the call. Check that chat.sql was run.');
      });
  };
  $('call-mute').onclick = () => {
    muted = !muted; mic.getAudioTracks()[0].enabled = !muted; toggles(); track();
  };
  $('call-deaf').onclick = () => { deaf = !deaf; peers.forEach(p => p.audio.muted = deaf); toggles(); };
  $('call-hear').onclick = hear;
  $('call-leave').onclick = () => leave();
})();
