// Member page: chat and voice call for clan members of the same game

// Voice relay (TURN) for phones and strict networks: paste the servers from your TURN provider between the brackets
const RELAY = [];

(async () => {
  const me = await getProfile(); if (!me) return;
  // Reload if membership or game changes
  setInterval(async () => {
    const p = await getProfile();
    if (p && (p.approved !== me.approved || p.main_game !== me.main_game)) location.reload();
  }, 15000);
  if (!me.approved) return;

  document.querySelector('body > div').insertAdjacentHTML('beforeend', `<section class="glass-card rounded-2xl p-5 text-sm">
    <h2 class="font-display font-bold text-xl text-white mb-3">${esc(me.main_game)} chat</h2>
    <div class="flex flex-wrap items-center gap-2 mb-3">
      <button type="button" id="call-join" class="px-4 py-2 rounded bg-purple-600">Join voice call</button>
      <button type="button" id="call-mute" hidden class="px-4 py-2 rounded border border-purple-400">Mute</button>
      <button type="button" id="call-hear" hidden class="px-4 py-2 rounded bg-emerald-700">Tap to hear</button>
      <button type="button" id="call-leave" hidden class="px-4 py-2 rounded bg-rose-700">Leave call</button>
    </div>
    <p id="call-info" role="status" class="text-purple-300 mb-3"></p>
    <div id="chat-log" class="h-72 overflow-y-auto space-y-2 rounded bg-black/30 p-3"></div>
    <form id="chat-form" class="flex gap-2 mt-3"><input id="chat-text" required maxlength="1000" autocomplete="off" aria-label="Message" placeholder="Message your teammates" class="flex-1 min-w-0 px-3 py-2 rounded bg-[#120521]"><button class="px-4 rounded bg-purple-600">Send</button></form>
    <p id="chat-msg" role="status" class="text-rose-300 mt-2"></p><div id="call-audio"></div></section>`);
  const $ = id => document.getElementById(id);
  const log = $('chat-log'), seen = new Set();

  const show = m => {
    if (seen.has(m.id) || m.game !== me.main_game) return;
    seen.add(m.id);
    const row = document.createElement('div'), who = document.createElement('strong'), text = document.createElement('p');
    who.className = m.user_id === me.id ? 'text-fuchsia-300' : 'text-purple-300';
    who.textContent = `${m.name} · ${new Date(m.created_at).toLocaleString()}`;
    text.className = 'break-words text-white';
    text.textContent = m.body;
    row.append(who, text);
    row.dataset.id = m.id;
    if (m.user_id === me.id) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'text-xs text-rose-300';
      del.textContent = 'Delete';
      del.onclick = async () => {
        if (!confirm('Delete this message for everyone?')) return;
        const { data, error } = await sb.from('chat').delete().eq('id', m.id).select();
        if (error || !data.length) return $('chat-msg').textContent = error?.message || 'Could not delete.';
        $('chat-msg').textContent = '';
        row.remove();
      };
      row.append(del);
    }
    const after = [...log.children].find(el => Number(el.dataset.id) > m.id);
    log.insertBefore(row, after || null);
    log.scrollTop = log.scrollHeight;
  };
  const history = async () => {
    const { data, error } = await sb.from('chat').select('*').order('id', { ascending: false }).limit(50);
    if (error) return $('chat-msg').textContent = 'Could not load chat. Check that chat.sql was run.';
    data.reverse().forEach(show);
  };
  sb.channel('chat-db').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat' }, e => show(e.new))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat' }, e => log.querySelector(`[data-id="${Number(e.old.id)}"]`)?.remove())
    .subscribe(status => { if (status === 'SUBSCRIBED') history(); });
  history();

  $('chat-form').onsubmit = async e => {
    e.preventDefault();
    const body = $('chat-text').value.trim(); if (!body) return;
    const { data, error } = await sb.from('chat').insert({ body }).select().single();
    $('chat-msg').textContent = error ? error.message : '';
    if (!error) { $('chat-text').value = ''; show(data); }
  };

  // Voice call: audio goes directly between browsers, Supabase only introduces them
  const myId = crypto.randomUUID(), peers = new Map();
  let channel, mic;
  const send = (to, data) => channel.send({ type: 'broadcast', event: 'signal', payload: { from: myId, to, ...data } });
  const count = () => {
    if (!channel) return;
    const others = Object.keys(channel.presenceState()).filter(id => id !== myId).length;
    const linked = [...peers.values()].filter(p => p.pc.connectionState === 'connected').length;
    $('call-info').textContent = others ? `Connected to ${linked} of ${others} teammate(s)` : 'Waiting for teammates to join...';
  };
  // Some phones block sound until you tap
  const hear = () => peers.forEach(p => p.audio.play().then(() => $('call-hear').hidden = true).catch(() => {}));
  $('call-hear').onclick = hear;
  const offer = async (id, iceRestart) => {
    const { pc } = connect(id);
    await pc.setLocalDescription(await pc.createOffer({ iceRestart }));
    send(id, { sdp: pc.localDescription });
  };
  const drop = id => {
    const peer = peers.get(id); if (!peer) return;
    peer.pc.close(); peer.audio.remove(); peers.delete(id);
  };
  const connect = id => {
    if (peers.has(id)) return peers.get(id);
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...RELAY] });
    const audio = document.createElement('audio');
    audio.autoplay = true;
    $('call-audio').append(audio);
    const peer = { pc, audio, waiting: [], queue: Promise.resolve() };
    peers.set(id, peer);
    mic.getTracks().forEach(t => pc.addTrack(t, mic));
    pc.ontrack = e => {
      if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 0; // shortest audio buffer
      audio.srcObject = e.streams[0];
      audio.play().catch(() => $('call-hear').hidden = false);
    };
    pc.onicecandidate = e => e.candidate && send(id, { ice: e.candidate });
    pc.onconnectionstatechange = () => {
      count();
      if (pc.connectionState !== 'failed') return;
      $('chat-msg').textContent = 'Could not connect to a teammate. This network may need the voice relay.';
      if (id > myId && !peer.retried) { peer.retried = true; offer(id, true); }
    };
    return peer;
  };
  const handle = async ({ from, to, sdp, ice }) => {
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
    // One side of each pair makes the offer
    ids.filter(id => id > myId && !peers.has(id)).forEach(id => offer(id));
    count();
  };
  const buttons = inCall => {
    $('call-join').hidden = inCall; $('call-join').disabled = false;
    $('call-mute').hidden = $('call-leave').hidden = !inCall;
    if (!inCall) $('call-hear').hidden = true;
    $('call-mute').textContent = 'Mute';
  };
  const leave = async note => {
    [...peers.keys()].forEach(drop);
    mic?.getTracks().forEach(t => t.stop()); mic = null;
    if (channel) { const old = channel; channel = null; await sb.removeChannel(old); }
    buttons(false); $('call-info').textContent = note || '';
  };
  $('call-join').onclick = async () => {
    $('call-join').disabled = true; $('call-info').textContent = 'Connecting...';
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { return leave('Allow microphone access to join the call.'); }
    await sb.realtime.setAuth();
    channel = sb.channel(`voice:${me.main_game}`, { config: { private: true, presence: { key: myId } } });
    channel.on('broadcast', { event: 'signal' }, e => handle(e.payload))
      .on('presence', { event: 'sync' }, () => channel && sync())
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') { buttons(true); await channel.track({ name: me.gamer_tag }); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') leave('Could not join the call. Check that chat.sql was run.');
      });
  };
  $('call-mute').onclick = () => {
    const track = mic.getAudioTracks()[0];
    track.enabled = !track.enabled;
    $('call-mute').textContent = track.enabled ? 'Mute' : 'Unmute';
  };
  $('call-leave').onclick = () => leave();
})();
