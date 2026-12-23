// Networking. The host's browser is the server; players connect to it directly.
// Two transports with the same shape:
//  - PeerJS (WebRTC), for real games across the internet
//  - BroadcastChannel (?local in the URL), for testing with several tabs in one browser


function makeId() {
  return Math.random().toString(36).slice(2, 10);
}

// ---------------- host ----------------

export function hostRoom(code, local, handlers, prefix) {
  return local ? hostLocal(prefix + code, handlers) : hostPeer(prefix + code, handlers);
}

function hostPeer(code, { onOpen, onData, onClose }) {
  return new Promise((resolve, reject) => {
    const peer = new window.Peer(code, { debug: 1 });
    const conns = new Map();
    let opened = false;
    peer.on('open', () => {
      opened = true;
      resolve({
        send(id, msg) { const c = conns.get(id); if (c?.open) c.send(msg); },
        broadcast(msg) { for (const c of conns.values()) if (c.open) c.send(msg); },
        backlog(id) { return conns.get(id)?.dataChannel?.bufferedAmount || 0; },   // bytes still waiting to go out
        drop(id) { conns.get(id)?.close(); conns.delete(id); },
        close() { peer.destroy(); },
      });
    });
    peer.on('connection', (conn) => {
      const id = makeId();
      conn.on('open', () => { conns.set(id, conn); onOpen?.(id); });
      conn.on('data', (d) => onData(id, d));
      conn.on('close', () => { conns.delete(id); onClose?.(id); });
      conn.on('error', () => { conns.delete(id); onClose?.(id); });
    });
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 1500); });
    peer.on('error', (err) => {
      if (!opened) {
        reject(new Error(err.type === 'unavailable-id' ? 'That room code is in use.' : `Couldn't open the room (${err.type}).`));
      } else console.warn('peer error', err);
    });
  });
}

function hostLocal(code, { onOpen, onData, onClose }) {
  const ch = new BroadcastChannel(code);
  const known = new Set();
  ch.onmessage = (e) => {
    const m = e.data;
    if (m.to !== 'host') return;
    if (m.kind === 'hello') { known.add(m.from); onOpen?.(m.from); }
    else if (m.kind === 'data' && known.has(m.from)) onData(m.from, m.data);
    else if (m.kind === 'bye') { known.delete(m.from); onClose?.(m.from); }
  };
  return Promise.resolve({
    send(id, msg) { ch.postMessage({ kind: 'data', from: 'host', to: id, data: msg }); },
    broadcast(msg) { for (const id of known) ch.postMessage({ kind: 'data', from: 'host', to: id, data: msg }); },
    drop(id) { known.delete(id); },
    close() { ch.close(); },
  });
}

// ---------------- client ----------------

export function joinRoom(code, local, handlers, prefix) {
  return local ? joinLocal(prefix + code, handlers) : joinPeer(prefix + code, handlers);
}

function joinPeer(code, { onData, onClose }) {
  return new Promise((resolve, reject) => {
    const peer = new window.Peer({ debug: 1 });
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; peer.destroy(); reject(new Error("Couldn't reach the room. Check the code and that the host is online.")); }
    }, 15000);
    peer.on('open', () => {
      const conn = peer.connect(code, { serialization: 'json', reliable: true });
      conn.on('open', () => {
        if (done) return;
        done = true; clearTimeout(timer);
        resolve({ send(msg) { if (conn.open) conn.send(msg); }, close() { peer.destroy(); } });
      });
      conn.on('data', onData);
      conn.on('close', () => onClose?.());
    });
    peer.on('error', (err) => {
      if (!done) {
        done = true; clearTimeout(timer); peer.destroy();
        reject(new Error(err.type === 'peer-unavailable' ? 'No room with that code. Check it with the host.' : `Connection failed (${err.type}).`));
      } else onClose?.();
    });
  });
}

function joinLocal(code, { onData, onClose }) {
  const ch = new BroadcastChannel(code);
  const me = makeId();
  ch.onmessage = (e) => {
    const m = e.data;
    if (m.to === me && m.kind === 'data') onData(m.data);
  };
  ch.postMessage({ kind: 'hello', from: me, to: 'host' });
  window.addEventListener('beforeunload', () => ch.postMessage({ kind: 'bye', from: me, to: 'host' }));
  return Promise.resolve({
    send(msg) { ch.postMessage({ kind: 'data', from: me, to: 'host', data: msg }); },
    close() { ch.postMessage({ kind: 'bye', from: me, to: 'host' }); ch.close(); onClose?.(); },
  });
}
