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
  #ch{position:relative;left:50%;transform:translateX(-50%);width:min(1150px,calc(100vw - 2rem));height:min(82vh,760px);min-height:540px;display:grid;grid-template-columns:240px minmax(0,1fr);grid-template-rows:minmax(0,1fr);border-radius:12px;overflow:hidden;background:#232129;color:#dddbe3;border:1px solid #3a3743}
  #ch [hidden]{display:none!important}
  #ch button{border:0;color:inherit;cursor:pointer;background:none}
  #ch button:hover{transform:none;box-shadow:none}
  #ch button:disabled{cursor:default}
  .side{display:flex;flex-direction:column;background:#1b1a20;min-height:0}
  .side h2{font-size:16px;font-weight:700;color:#fff;margin:0;padding:14px 16px;border-bottom:1px solid #111015;text-shadow:none}
  .chans{flex:1;padding:8px;overflow-y:auto}
  .chans small{display:block;font-size:12px;color:#96929f;margin:12px 8px 4px}
  .chan,#ch #call-join{display:block;width:100%;text-align:left;padding:7px 10px;border-radius:6px;color:#a9a5b3}
  .chan.on,#ch #call-join:hover,#ch #call-join.on{background:#36333e;color:#fff}
  #call-info{font-size:12px;color:#3ecf7a;padding:2px 10px;margin:0}
  .me{display:flex;align-items:center;gap:6px;padding:8px;background:#141318}
  .me b{flex:1;min-width:0;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .me button{padding:6px;border-radius:6px}
  .me button:disabled{opacity:.35}
  #ch .me button.off{background:#c93b45}
  #ch #call-leave{background:#c93b45;color:#fff}
  .main{display:flex;flex-direction:column;min-width:0;min-height:0}
  .top{padding:13px 16px;font-weight:700;color:#fff;border-bottom:1px solid #16151a}
  #call{background:#0f0e12;padding:8px;max-height:45%;overflow-y:auto;flex:none}
  #tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
  .tile{position:relative;background:#2b2932;border-radius:8px;height:110px;display:flex;align-items:center;justify-content:center;border:2px solid transparent}
  .tile .face{width:56px;height:56px;font-size:22px}
  .tile.talk{border-color:#2fbf6b}
  .tile small{position:absolute;left:8px;bottom:5px;right:8px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #ch #call-hear{background:#248a52;border-radius:6px;padding:8px 14px;margin-top:8px}
  .face{border-radius:50%;object-fit:cover;background:#7c3aed;color:#fff;display:flex;align-items:center;justify-content:center;flex:none;width:32px;height:32px}
  #chat-log{flex:1;min-height:0;overflow-y:auto;padding:8px 0;display:flex;flex-direction:column}
  .row{display:flex;flex-wrap:wrap;gap:0 14px;padding:2px 16px;margin-top:14px;flex:none}
  .row:hover{background:#28262f}
  .row[data-divider]::before{content:attr(data-divider);flex-basis:100%;text-align:center;font-size:12px;color:#96929f;border-bottom:1px solid #38353f;margin-bottom:12px;padding-bottom:4px}
  .row>.face{width:40px;height:40px}
  .col{flex:1;min-width:0}
  .who b{color:#d8b4fe;margin-right:8px}
  .row.mine .who b{color:#f0abfc}
  .who time{font-size:11px;color:#96929f}
  .row.cont{margin-top:0}
  .row.cont>.face{height:0;visibility:hidden}
  .row.cont .who b,.row.cont .who time{display:none}
  .row.cont .who{float:right}
  .bubble{font-size:15px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
  .col img.photo{max-width:min(400px,100%);max-height:300px;border-radius:8px;display:block;margin-top:4px}
  .col audio{width:300px;max-width:100%;margin-top:4px}
  #ch .del{font-size:11px;color:#ff7a80;margin-left:8px}
  @media (hover:hover){#ch .row:not(:hover) .del:not(:focus){opacity:0}}
  #chat-msg{color:#ff7a80;font-size:12px;padding:0 16px;margin:0}
  #chat-form{display:flex;align-items:center;gap:4px;margin:8px 12px 14px;padding:4px 8px;background:#34313c;border-radius:10px}
  #chat-form>button{width:36px;height:36px;flex:none;font-size:18px}
  #chat-form>#rec.on{background:#c93b45;border-radius:50%}
  #chat-text{flex:1;min-width:0;background:none;border:0;outline:0;box-shadow:none;padding:8px 4px;color:#fff;font-size:16px}
  @media (max-width:700px){
    #ch{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);height:85vh;height:85dvh}
    .side h2,.chans small,.chan{display:none}
    .chans{display:flex;align-items:center;gap:8px;flex:none;padding:6px}
    #ch #call-join{width:auto}
    .row{gap:0 10px;padding:2px 10px}
  }
  </style>`);

  document.querySelector('body > div').insertAdjacentHTML('beforeend', `<section id="ch">
    <div class="side"><h2>${esc(me.main_game)}</h2>
      <div class="chans"><small>Text Channels</small><div class="chan on"># general</div>
        <small>Voice Channels</small><button type="button" id="call-join">🔊 Voice Call</button><p id="call-info" role="status"></p></div>
      <div class="me">${me.avatar_url ? `<img class="face" alt="" src="${esc(me.avatar_url)}">` : `<span class="face">${esc(bareTag(me.gamer_tag).slice(0, 1))}</span>`}<b>${esc(me.gamer_tag)}</b>
        <button type="button" id="call-mute" disabled aria-label="Mute">🎤</button><button type="button" id="call-deaf" disabled aria-label="Deafen">🎧</button>
        <button type="button" id="call-leave" hidden>Leave</button></div></div>
    <div class="main"><div class="top"># general · ${esc(me.main_game)}</div>
      <div id="call" hidden><div id="tiles"></div><button type="button" id="call-hear" hidden>Tap to hear</button></div>
      <div id="chat-log"></div>
      <p id="chat-msg" role="status"></p>
      <form id="chat-form">
        <button type="button" id="pick" aria-label="Send a photo">＋</button><input id="photo" type="file" accept="image/*" hidden>
        <input id="chat-text" maxlength="1000" autocomplete="off" aria-label="Message" placeholder="Message #general">
        <button type="button" id="rec" aria-label="Record a voice message">🎙</button><button id="send" aria-label="Send">➤</button>
      </form></div><div id="call-audio" hidden></div></section>`);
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
    const when = new Date(m.created_at), who = el('div', 'who');
    who.append(el('b', '', m.name), el('time', '', when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })));
    row.dataset.user = m.user_id;
    row.dataset.at = when.getTime();
    row.append(face(m.name, m.avatar));
    col.append(who);
    if (m.kind === 'text') col.append(el('div', 'bubble', m.body));
    else {
      const media = m.kind === 'image' ? Object.assign(el('img', 'photo'), { alt: 'Photo' }) : Object.assign(el('audio'), { controls: true, preload: 'metadata' });
      if (m.kind === 'image') media.onload = () => log.scrollTop = log.scrollHeight;
      col.append(media);
      files().createSignedUrl(m.path, 86400).then(({ data }) => { if (data) media.src = data.signedUrl; });
    }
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
      who.append(del);
    }
    row.append(col);
    log.insertBefore(row, [...log.children].find(c => Number(c.dataset.id) > m.id) || null);
    log.scrollTop = log.scrollHeight;
  };
  // Date lines, and one header for messages sent close together
  new MutationObserver(() => {
    let last;
    [...log.children].forEach(r => {
      const day = new Date(+r.dataset.at).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
      const newDay = !last || new Date(+last.dataset.at).toDateString() !== new Date(+r.dataset.at).toDateString();
      if (newDay) r.dataset.divider = day; else delete r.dataset.divider;
      r.classList.toggle('cont', !newDay && last.dataset.user === r.dataset.user && r.dataset.at - last.dataset.at < 300000);
      last = r;
    });
  }).observe(log, { childList: true });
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
    $('call-mute').textContent = muted ? '🔇' : '🎤';
    $('call-mute').classList.toggle('off', muted);
    $('call-mute').setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
    $('call-deaf').classList.toggle('off', deaf);
    $('call-deaf').setAttribute('aria-label', deaf ? 'Undeafen' : 'Deafen');
  };
  const controls = on => {
    $('call').hidden = $('call-leave').hidden = !on;
    $('call-mute').disabled = $('call-deaf').disabled = !on;
    $('call-join').disabled = on;
    $('call-join').classList.toggle('on', on);
  };
  const leave = async reason => {
    [...peers.keys()].forEach(drop); meters.clear(); clearInterval(timer);
    mic?.getTracks().forEach(t => t.stop()); mic = null;
    ctx?.close(); ctx = null;
    if (channel) { const old = channel; channel = null; await sb.removeChannel(old); }
    muted = deaf = false; toggles(); controls(false); $('call-hear').hidden = true;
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
          controls(true);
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
