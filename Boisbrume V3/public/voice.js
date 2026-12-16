// Approximate mouth opening and vowel spread from one short local audio window.
// The first difference measures high-frequency energy without a second FFT.
export function measureSpeech(samples, sampleRate) {
  let energy = 0, change = 0, previous = samples[0];
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    energy += sample * sample;
    change += (sample - previous) ** 2;
    previous = sample;
  }
  const rms = Math.sqrt(energy / samples.length);
  const level = Math.min(1, Math.sqrt(Math.max(0, rms - .012) / .135));
  const brightness = energy ? Math.sqrt(change / energy) * sampleRate / (2 * Math.PI) : 0;
  const spread = Math.max(0, Math.min(1, (brightness - 370) / 1450));
  return { rms, level, spread };
}

// The same circular seating as the village. A public voice follows its seat;
// secret channels deliberately have no spatial identity.
export function spatialParameters(state, id, gaze = 0) {
  if (state?.voiceChannel !== 'day' || id?.startsWith('mask-')) return { pan: 0, gain: 1 };
  const players = state.game?.players ?? state.players ?? [];
  const count = Math.max(4, players.length, ...players.map(p => Number.isInteger(p.seat) ? p.seat + 1 : 0));
  const own = state.game?.me?.seat ?? players.find(p => p.id === state.me)?.seat;
  const other = players.find(p => p.id === id)?.seat;
  if (!count || !Number.isInteger(own) || !Number.isInteger(other)) return { pan: 0, gain: 1 };
  const radius = Math.min(10.1, 7.35 + Math.max(0, count - 6) * .195);
  const point = seat => ({ x: Math.sin((seat + .5) * 2 * Math.PI / count) * radius,
    z: Math.cos((seat + .5) * 2 * Math.PI / count) * radius });
  const a = point(own), b = point(other);
  a.x *= (radius + 1.1) / radius;
  a.z *= (radius + 1.1) / radius;
  const dx = b.x - a.x, dz = b.z - a.z;
  const focus = Math.atan2(-a.x, a.z);
  const bearing = Math.atan2(dx, -dz) - focus - gaze;
  return { pan: Math.max(-.82, Math.min(.82, Math.sin(bearing) * .82)),
    gain: Math.max(.62, Math.min(1, 1 - Math.hypot(dx, dz) / (radius * 4.5))) };
}

// Microphone and playback for direct WebRTC and relayed audio.
export function createVoice({ send, notify = () => {}, status = () => {}, speaking = () => {}, onStream = () => {}, onSpeech = () => {}, orientation = () => 0 }) {
  const peers = new Map();
  const remoteStreams = new Map();
  const peerSettings = new Map();
  let state = null;
  let roomKey = null;
  let stream = null;
  let requesting = false;
  let generation = 0;
  let closed = false;
  let previousStatus = '';
  let warnedInsecureRoom = null;
  let inputId = '';
  let pushToTalk = false;
  let talkPressed = false;
  let issue = null;
  let iceKey = '[]';
  let spokenKey = '';
  let audioContext = null;
  let spatial = false;
  let playbackBus = null;
  let lastSpatialUpdate = 0;
  let microphoneTest = null;
  const meters = new Map();
  const speech = new Map();
  let speakingTimer = null;

  const supported = () => typeof RTCPeerConnection !== 'undefined';
  const secure = () => typeof window !== 'undefined' && window.isSecureContext === true;
  const canUseMicrophone = () => !!state && !state.solo &&
    (state.voiceRelay ? !!state.canRelaySpeak :
      (state.voiceChannel === undefined ? state.game?.me?.alive !== false : !!state.voiceChannel) && supported()) &&
    secure() && !!navigator.mediaDevices?.getUserMedia;
  const microphoneActive = () => !!stream?.getAudioTracks().some(track => track.readyState === 'live');
  const transmitting = () => microphoneActive() && !!stream.getAudioTracks()[0]?.enabled;
  const quality = () => {
    if (!state || state.solo) return 'offline';
    if (state.voiceRelay) return issue ? 'poor' : 'connected';
    if ([...peers.values()].some(peer => ['failed', 'disconnected'].includes(peer.pc.connectionState))) return 'poor';
    if ([...peers.values()].some(peer => peer.pc.connectionState === 'connected')) return 'connected';
    return peers.size ? 'connecting' : 'offline';
  };

  function reportStatus() {
    const current = { active: microphoneActive(), available: canUseMicrophone(), transmitting: transmitting(),
      pushToTalk, inputId, quality: quality(), issue };
    const key = JSON.stringify(current);
    if (key !== previousStatus) {
      previousStatus = key;
      status(current);
    }
  }

  function signal(to, payload) {
    if (closed || !state || !peers.has(to)) return;
    send({ type: 'voice', to, channel:state.voiceChannel, signal: payload });
  }

  function settings(id) { return peerSettings.get(id) ?? { volume: 1, muted: false }; }
  function applySettings(id, audio) {
    if (!audio) return;
    const value = settings(id);
    audio.volume = value.volume;
    audio.muted = meters.get(id)?.playback ? true : value.muted;
    const node = meters.get(id)?.playback;
    if (node) node.volume.gain.value = value.muted ? 0 : value.volume * node.spatialGain;
  }
  function makeAudio(id) {
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.playsInline = true;
    audio.dataset.voicePeer = id;
    applySettings(id, audio);
    document.body.append(audio);
    return audio;
  }
  function meter(id, sourceStream) {
    clearMeter(id);
    if (!sourceStream || typeof AudioContext === 'undefined') return;
    try {
      audioContext ??= new AudioContext();
      const source = audioContext.createMediaStreamSource(sourceStream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      const silent = audioContext.createGain();
      silent.gain.value = 0;
      source.connect(analyser);
      analyser.connect(silent);
      silent.connect(audioContext.destination);
      const entry = { source, analyser, silent, samples: new Float32Array(analyser.fftSize), last: -Infinity, playback: null };
      meters.set(id, entry);
      configurePlayback(id, entry);
      speakingTimer ??= setInterval(updateSpeaking, 32);
      audioContext.resume().catch(() => {});
    } catch { /* Voice remains usable when Web Audio is unavailable. */ }
  }
  function clearMeter(id) {
    const m = meters.get(id);
    if (!m) return;
    disconnectPlayback(m);
    m.source.disconnect(); m.analyser.disconnect(); m.silent.disconnect();
    meters.delete(id);
    speech.delete(id);
    if (!meters.size) {
      clearInterval(speakingTimer);
      speakingTimer = null;
      updateSpeaking();
    }
  }
  function updateSpeaking() {
    const now = performance.now(), active = [];
    if (now - lastSpatialUpdate > 110) {
      lastSpatialUpdate = now;
      for (const [id, m] of meters) if (m.playback) updatePlayback(id, m);
    }
    for (const [id, m] of meters) {
      if (id === state?.me ? transmitting() : !settings(id).muted && settings(id).volume > 0 &&
        !!(peers.get(id)?.audio?.srcObject || remoteStreams.get(id)?.audio?.srcObject)) {
        m.analyser.getFloatTimeDomainData(m.samples);
        const shape = measureSpeech(m.samples, audioContext.sampleRate);
        if (shape.rms > .027) m.last = now;
        // Keep the indicator legible between syllables, but let the lips close.
        if (now - m.last < 360) {
          active.push(id);
          if (!id.startsWith('mask-')) speech.set(id, shape);
          continue;
        }
      } else {
        m.last = -Infinity;
      }
      speech.delete(id);
    }
    onSpeech(speech);
    active.sort();
    const key = active.join('|');
    if (key !== spokenKey) { spokenKey = key; speaking(active); }
  }

  function playbackAudio(id) { return peers.get(id)?.audio ?? remoteStreams.get(id)?.audio; }
  function shouldProcess(id) { return id !== state?.me && (spatial && state?.voiceChannel === 'day' || state?.voiceChannel === 'dead' || state?.voiceChannel === 'lovers') && !id.startsWith('mask-'); }
  function disconnectPlayback(m) {
    if (!m?.playback) return;
    const audio = m.playback.audio;
    for (const node of m.playback.nodes) node.disconnect();
    m.playback = null;
    if (audio) { audio.muted = settings(audio.dataset.voicePeer).muted; audio.volume = settings(audio.dataset.voicePeer).volume; }
  }
  function updatePlayback(id, m) {
    const path = m.playback;
    if (!path) return;
    const position = spatialParameters(state, id, orientation());
    path.pan.pan.value = position.pan;
    path.spatialGain = state?.voiceChannel === 'day' ? position.gain : 1;
    const value = settings(id);
    path.volume.gain.value = value.muted ? 0 : value.volume * path.spatialGain;
  }
  function configurePlayback(id, m) {
    if (!m || !audioContext) return;
    const audio = playbackAudio(id);
    if (!shouldProcess(id) || !audio || !audioContext.createStereoPanner || !audioContext.createDynamicsCompressor) {
      disconnectPlayback(m);
      return;
    }
    if (m.playback) { updatePlayback(id, m); return; }
    try {
      playbackBus ??= audioContext.createDynamicsCompressor();
      playbackBus.threshold.value = -13;
      playbackBus.ratio.value = 9;
      playbackBus.attack.value = .004;
      playbackBus.release.value = .18;
      playbackBus.connect(audioContext.destination);
      const filter = audioContext.createBiquadFilter();
      filter.type = 'highpass'; filter.frequency.value = state.voiceChannel === 'dead' ? 320 : 90;
      const compressor = audioContext.createDynamicsCompressor();
      compressor.threshold.value = -19; compressor.ratio.value = 3.5;
      compressor.attack.value = .003; compressor.release.value = .12;
      const volume = audioContext.createGain();
      const pan = audioContext.createStereoPanner();
      m.source.connect(filter); filter.connect(compressor); compressor.connect(volume); volume.connect(pan); pan.connect(playbackBus);
      const nodes = [filter, compressor, volume, pan];
      if (state.voiceChannel === 'dead' && audioContext.createDelay) {
        const delay = audioContext.createDelay(.2), echo = audioContext.createGain();
        delay.delayTime.value = .085; echo.gain.value = .11;
        pan.connect(delay); delay.connect(echo); echo.connect(playbackBus);
        nodes.push(delay, echo);
      }
      m.playback = { audio, volume, pan, spatialGain: 1, nodes };
      audio.muted = true; // The Web Audio path is the sole audible route.
      updatePlayback(id, m);
    } catch { disconnectPlayback(m); }
  }

  function queue(peer, operation) {
    peer.chain = peer.chain.then(async () => {
      if (peers.get(peer.id) !== peer || closed) return;
      await operation();
    }).catch(() => {
      if (peers.get(peer.id) === peer && !peer.warned) {
        peer.warned = true;
        notify(`L'audio avec ${peer.name} a été interrompu.`);
      }
    });
    return peer.chain;
  }

  function play(peer) {
    if (!peer.audio?.srcObject || closed) return;
    const result = peer.audio.play();
    if (result?.then) result.then(() => { peer.needsPlayback = false; }, () => {
      peer.needsPlayback = true;
      if (!peer.warnedPlayback) {
        peer.warnedPlayback = true;
        notify('Clique dans la page pour activer l’écoute audio.');
      }
    });
    else peer.needsPlayback = false;
  }

  function unlockPlayback() {
    audioContext?.resume?.().catch(() => {});
    for (const peer of [...peers.values(), ...remoteStreams.values()]) if (peer.audio?.srcObject) {
      peer.needsPlayback = false;
      play(peer);
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', unlockPlayback, { passive: true });
    document.addEventListener('keydown', unlockPlayback);
  }

  function offer(peer) {
    if (!peer.initiator) {
      signal(peer.id, { kind: 'renegotiate' });
      return;
    }
    if (peer.offerQueued) { peer.needsOffer = true; return; }
    peer.offerQueued = true;
    queue(peer, async () => {
      peer.offerQueued = false;
      if (peer.pc.signalingState !== 'stable') { peer.needsOffer = true; return; }
      peer.needsOffer = false;
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      signal(peer.id, { kind: 'offer', sdp: peer.pc.localDescription });
    });
  }

  function createPeer(id, name) {
    const pc = new RTCPeerConnection({ iceServers: state?.iceServers ?? [] });
    const initiator = state.me < id;
    // The answering browser creates the matching transceiver from the offer.
    // Creating one here can leave a second, unnegotiated audio sender.
    const transceiver = initiator ? pc.addTransceiver('audio', { direction: stream ? 'sendrecv' : 'recvonly' }) : null;
    const peer = {
      id, name, pc, transceiver, initiator,
      chain: Promise.resolve(), candidates: [], audio: null,
      needsOffer: false, offerQueued: false, needsPlayback: false,
      warned: false, warnedPlayback: false, retryTimer: null, rebuildTimer: null,
    };
    peers.set(id, peer);
    if (stream && transceiver) queue(peer, () => transceiver.sender.replaceTrack(stream.getAudioTracks()[0]));
    pc.onicecandidate = event => {
      if (event.candidate) signal(id, { kind: 'ice', candidate: event.candidate.toJSON?.() ?? event.candidate });
    };
    pc.ontrack = event => {
      if (peers.get(id) !== peer) return;
      if (!peer.audio) {
        peer.audio = makeAudio(id);
      }
      peer.audio.srcObject = event.streams?.[0] ?? new MediaStream([event.track]);
      meter(id, peer.audio.srcObject);
      event.track.addEventListener?.('unmute', () => play(peer));
      play(peer);
    };
    // The answering peer asks for a new offer only when its local track changes.
    // Some browsers fire negotiationneeded again after every remote answer.
    pc.onnegotiationneeded = () => { if (peer.initiator) offer(peer); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        peer.warned = false;
        issue = null;
        if (peer.retryTimer) clearTimeout(peer.retryTimer);
        if (peer.rebuildTimer) clearTimeout(peer.rebuildTimer);
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        issue = 'Connexion audio instable. Nouvelle tentative en cours.';
        if (peer.retryTimer) clearTimeout(peer.retryTimer);
        peer.retryTimer = setTimeout(() => {
          if (peers.get(id) !== peer || pc.connectionState === 'connected') return;
          try {
            if (peer.initiator) { pc.restartIce?.(); offer(peer); }
            else signal(id, { kind: 'renegotiate' });
          } catch { issue = 'Nouvelle tentative audio impossible.'; reportStatus(); }
        }, 3000);
        if (peer.rebuildTimer) clearTimeout(peer.rebuildTimer);
        peer.rebuildTimer = setTimeout(() => {
          if (peers.get(id) !== peer || pc.connectionState === 'connected') return;
          destroyPeer(peer);
          if (state && !state.voiceRelay && state.players?.some(p => p.id === id && p.online) &&
              (!state.voicePeers || state.voicePeers.includes(id))) {
            const replacement = createPeer(id, name);
            if (!replacement.initiator) signal(id, { kind: 'renegotiate' });
          }
        }, 9500);
      }
      reportStatus();
    };
    return peer;
  }

  function destroyPeer(peer) {
    if (peer.retryTimer) clearTimeout(peer.retryTimer);
    if (peer.rebuildTimer) clearTimeout(peer.rebuildTimer);
    peer.pc.onicecandidate = null;
    peer.pc.ontrack = null;
    peer.pc.onnegotiationneeded = null;
    peer.pc.onconnectionstatechange = null;
    peer.pc.close();
    if (peer.audio) {
      peer.audio.pause();
      peer.audio.srcObject = null;
      peer.audio.remove();
    }
    clearMeter(peer.id);
    peers.delete(peer.id);
    reportStatus();
  }

  async function stopMicrophone() {
    generation++;
    const old = stream;
    stream = null;
    for (const track of old?.getTracks() ?? []) track.stop();
    clearMeter(state?.me);
    onStream(null);
    await Promise.all([...peers.values()].map(peer => queue(peer, async () => {
      if (peer.transceiver) {
        await peer.transceiver.sender.replaceTrack(null);
        peer.transceiver.direction = 'recvonly';
        if (!peer.initiator) offer(peer);
      }
    })));
    reportStatus();
  }

  function update(next) {
    if (closed) return;
    const nextKey = next?.code && next?.me ? JSON.stringify([next.code,next.me,
      next.voiceChannel === undefined ? '[legacy]' : next.voiceChannel, !!next.voiceRelay,next.voiceKey??0]) : null;
    if (nextKey !== roomKey) {
      stopMicrophoneTest();
      for (const peer of [...peers.values()]) destroyPeer(peer);
      for (const id of [...remoteStreams.keys()]) setRemoteStream(id, null);
      // A pending permission prompt must not activate a different room.
      generation++;
      talkPressed = false;
      const old = stream;
      stream = null;
      for (const track of old?.getTracks() ?? []) track.stop();
      clearMeter(state?.me);
      if (old) onStream(null);
      roomKey = nextKey;
      issue = null;
      peerSettings.clear();
      updateSpeaking();
    }
    state = next;
    for (const [id, m] of meters) configurePlayback(id, m);
    if (next && !next.voiceRelay) {
      const nextIce = JSON.stringify(next.iceServers ?? []);
      if (nextIce !== iceKey) {
        iceKey = nextIce;
        for (const peer of peers.values()) {
          try { peer.pc.setConfiguration({ iceServers: next.iceServers ?? [] }); peer.pc.restartIce?.(); if (peer.initiator) offer(peer); }
          catch { issue = 'Serveur audio indisponible pour cette connexion.'; }
        }
      }
    }
    if (!next || next.solo || !canUseMicrophone()) {
      if (stream) void stopMicrophone();
    }
    if (next && !next.solo && !secure() && warnedInsecureRoom !== roomKey) {
      warnedInsecureRoom = roomKey;
      notify('Le micro nécessite HTTPS ou localhost sur cet appareil.');
    }
    const desired = new Map((next?.players ?? [])
      .filter(p => p.id !== next.me && p.online && (!next.voicePeers || next.voicePeers.includes(p.id)))
      .map(p => [p.id, p]));
    if (!next || next.solo || next.voiceRelay || !supported()) desired.clear();
    for (const peer of [...peers.values()]) if (!desired.has(peer.id) || desired.get(peer.id).connection !== peer.connection) destroyPeer(peer);
    for (const [id, {name,connection}] of desired) {
      if (!peers.has(id)) createPeer(id, name).connection=connection;
      else peers.get(id).name = name;
    }
    reportStatus();
  }

  async function receive(message) {
    if (closed || !state || message?.type !== 'voice' || typeof message.from !== 'string') return;
    if (state.voiceRelay) return;
    const other = state.players?.find(p => p.id === message.from && p.online && p.id !== state.me);
    if (!other || !supported()) return;
    if (state.voicePeers && !state.voicePeers.includes(other.id)) return;
    if (state.voiceChannel !== undefined && message.channel !== state.voiceChannel) return;
    const incoming = message.signal;
    if (!incoming || !['offer', 'answer', 'ice', 'renegotiate'].includes(incoming.kind)) return;
    const peer = peers.get(other.id) ?? createPeer(other.id, other.name);
    if (incoming.kind === 'renegotiate') {
      if (peer.initiator) offer(peer);
      return;
    }
    await queue(peer, async () => {
      if (incoming.kind === 'ice') {
        if (!incoming.candidate || typeof incoming.candidate.candidate !== 'string') return;
        if (!peer.pc.remoteDescription) peer.candidates.push(incoming.candidate);
        else await peer.pc.addIceCandidate(incoming.candidate);
        return;
      }
      if (!incoming.sdp || typeof incoming.sdp.sdp !== 'string') return;
      if (incoming.kind === 'offer') {
        if (peer.initiator) return;
        await peer.pc.setRemoteDescription(incoming.sdp);
        peer.transceiver ??= peer.pc.getTransceivers().find(t => t.receiver.track?.kind === 'audio') ?? peer.pc.getTransceivers()[0];
        if (peer.transceiver) {
          await peer.transceiver.sender.replaceTrack(stream?.getAudioTracks()[0] ?? null);
          peer.transceiver.direction = stream ? 'sendrecv' : 'recvonly';
        }
        for (const candidate of peer.candidates.splice(0)) await peer.pc.addIceCandidate(candidate);
        await peer.pc.setLocalDescription(await peer.pc.createAnswer());
        signal(peer.id, { kind: 'answer', sdp: peer.pc.localDescription });
      } else {
        if (!peer.initiator || peer.pc.signalingState !== 'have-local-offer') return;
        await peer.pc.setRemoteDescription(incoming.sdp);
        for (const candidate of peer.candidates.splice(0)) await peer.pc.addIceCandidate(candidate);
        if (peer.needsOffer) offer(peer);
      }
    });
  }

  async function toggle() {
    if (closed || requesting) return;
    if (stream) { await stopMicrophone(); return; }
    if (!canUseMicrophone()) {
      notify(!secure() ? 'Le micro nécessite HTTPS ou localhost sur cet appareil.' :
        state?.solo ? 'Le micro est réservé aux parties avec des amis.' :
          state?.voiceChannel==='lovers'&&!state.canRelaySpeak ? 'Ton partenaire doit aussi rejoindre le duo.' :
          state?.voiceChannel===null ? 'Le micro est fermé pendant cette phase.' :
          state?.game?.me?.alive === false ? 'Les joueurs éliminés ne peuvent plus parler.' :
            'Le micro est indisponible dans ce navigateur.');
      reportStatus();
      return;
    }
    requesting = true;
    const requestGeneration = generation;
    try {
      const granted = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: true, noiseSuppression: true, autoGainControl: true,
        ...(inputId ? { deviceId: { exact: inputId } } : {}),
      }, video: false });
      if (closed || requestGeneration !== generation || !canUseMicrophone()) {
        granted.getTracks().forEach(track => track.stop());
        return;
      }
      const track = granted.getAudioTracks()[0];
      if (!track) {
        granted.getTracks().forEach(t => t.stop());
        notify('Aucun microphone audio trouvé.');
        return;
      }
      stream = granted;
      track.enabled = !pushToTalk || talkPressed;
      issue = null;
      meter(state.me, granted);
      onStream(granted);
      track.addEventListener?.('ended', () => { if (stream === granted) void stopMicrophone(); });
      await Promise.all([...peers.values()].map(peer => queue(peer, async () => {
        if (peer.transceiver) {
          await peer.transceiver.sender.replaceTrack(track);
          peer.transceiver.direction = 'sendrecv';
        }
        if (!peer.initiator) offer(peer);
      })));
      unlockPlayback();
      reportStatus();
    } catch (error) {
      issue = error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError' ?
        'Microphone sélectionné introuvable.' : 'Activation du micro impossible.';
      if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') notify('Autorise le micro dans ton navigateur pour parler.');
      else notify('Impossible d’activer le micro. Vérifie les réglages du navigateur.');
      reportStatus();
    } finally {
      requesting = false;
    }
  }

  async function devices() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try { return (await navigator.mediaDevices.enumerateDevices())
      .filter(item => item.kind === 'audioinput')
      .map(item => ({ deviceId: item.deviceId, label: item.label || 'Microphone' })); }
    catch { return []; }
  }

  async function setInput(deviceId = '') {
    const value = String(deviceId ?? '');
    if (value === inputId) return;
    inputId = value;
    const restart = microphoneActive();
    const currentRoom = roomKey;
    if (restart) { await stopMicrophone(); if (currentRoom === roomKey && canUseMicrophone() && !closed) await toggle(); }
    reportStatus();
  }

  function setPeer(id, { volume, muted } = {}) {
    if (typeof id !== 'string' || !id) return;
    const current = settings(id);
    const next = { volume: Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : current.volume,
      muted: typeof muted === 'boolean' ? muted : current.muted };
    peerSettings.set(id, next);
    applySettings(id, peers.get(id)?.audio ?? remoteStreams.get(id)?.audio);
    updateSpeaking();
  }

  function setSpatial(enabled) {
    spatial = !!enabled;
    for (const [id, m] of meters) configurePlayback(id, m);
  }

  function stopMicrophoneTest() {
    if (!microphoneTest) return;
    const test = microphoneTest;
    microphoneTest = null;
    clearInterval(test.timer);
    clearTimeout(test.timeout);
    test.source?.disconnect();
    test.analyser?.disconnect();
    if (test.owned) for (const track of test.stream.getTracks()) track.stop();
    test.context?.close?.().catch(() => {});
    test.onLevel?.(null);
  }
  async function testMicrophone(onLevel = () => {}) {
    stopMicrophoneTest();
    if (closed || !secure() || !navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') return false;
    const testGeneration = generation;
    let local = stream, owned = false;
    try {
      if (!microphoneActive() || !stream.getAudioTracks()[0].enabled) {
        local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true,
          noiseSuppression: true, autoGainControl: true,
          ...(inputId ? { deviceId: { exact: inputId } } : {}) }, video: false });
        owned = true;
      }
      if (closed || testGeneration !== generation || !local?.getAudioTracks().length) {
        if (owned) local?.getTracks().forEach(track => track.stop());
        return false;
      }
      const context = new AudioContext();
      const source = context.createMediaStreamSource(local);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const test = { stream: local, owned, context, source, analyser, onLevel, timer: null, timeout: null };
      microphoneTest = test;
      const sample = () => {
        if (microphoneTest !== test) return;
        analyser.getFloatTimeDomainData(samples);
        const shape = measureSpeech(samples, context.sampleRate);
        let peak = 0;
        for (const value of samples) peak = Math.max(peak, Math.abs(value));
        onLevel({ level: shape.level, clipping: peak > .985 });
      };
      test.timer = setInterval(sample, 60);
      test.timeout = setTimeout(stopMicrophoneTest, 6000);
      await context.resume();
      sample();
      return true;
    } catch {
      if (owned) local?.getTracks().forEach(track => track.stop());
      stopMicrophoneTest();
      return false;
    }
  }

  function setPushToTalk(enabled) {
    pushToTalk = !!enabled;
    if (!pushToTalk) talkPressed = false;
    const track = stream?.getAudioTracks()[0];
    if (track) track.enabled = !pushToTalk || talkPressed;
    reportStatus();
  }
  function talk(pressed) {
    talkPressed = !!pressed;
    const track = stream?.getAudioTracks()[0];
    if (track && pushToTalk) track.enabled = talkPressed;
    reportStatus();
  }

  function setRemoteStream(id, remote) {
    if (typeof id !== 'string' || !id) return;
    const old = remoteStreams.get(id);
    if (old) {
      old.audio.pause(); old.audio.srcObject = null; old.audio.remove();
      remoteStreams.delete(id); clearMeter(id);
    }
    if (!remote || closed || !state?.voiceRelay || state.solo) { updateSpeaking(); return; }
    if (typeof remote.getAudioTracks !== 'function' || !remote.getAudioTracks().length) return;
    const entry = { id, audio: makeAudio(id), needsPlayback: false, warnedPlayback: false };
    entry.audio.srcObject = remote;
    remoteStreams.set(id, entry);
    meter(id, remote);
    play(entry);
  }

  function close() {
    if (closed) return;
    closed = true;
    stopMicrophoneTest();
    generation++;
    for (const track of stream?.getTracks() ?? []) track.stop();
    if (stream) onStream(null);
    stream = null;
    for (const peer of [...peers.values()]) destroyPeer(peer);
    for (const id of [...remoteStreams.keys()]) setRemoteStream(id, null);
    for (const id of [...meters.keys()]) clearMeter(id);
    audioContext?.close?.().catch(() => {});
    playbackBus = null;
    clearInterval(speakingTimer);
    if (spokenKey) { spokenKey = ''; speaking([]); }
    state = null;
    roomKey = null;
    if (typeof document !== 'undefined') {
      document.removeEventListener('pointerdown', unlockPlayback);
      document.removeEventListener('keydown', unlockPlayback);
    }
    reportStatus();
  }

  reportStatus();
  return { update, receive, toggle, close, devices, setInput, setPeer, setPushToTalk, talk, setRemoteStream,
    setSpatial, testMicrophone, stopMicrophoneTest };
}
