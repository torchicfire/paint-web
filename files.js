// The ONLY file that opens or saves. A Capacitor version can replace it.
export const files = {
  pick: () => new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.onchange = () => resolve(input.files[0] || null);
    input.oncancel = () => resolve(null);
    input.click();
  }),
  async decode(blob) {
    const url = URL.createObjectURL(blob), img = new Image();
    try { img.src = url; await img.decode(); return img; }
    finally { URL.revokeObjectURL(url); }
  },
  // Stays synchronous up to share(), which iPad only allows straight after a tap.
  async save(canvas, name) {
    const bytes = Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
    const file = new File([bytes], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; throw e; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return true;
  },
  // Recovery copy, kept on this device only.
  remember: data => store('readwrite', s => s.put(data, 'last')),
  recall: () => store('readonly', s => s.get('last'))
};
function store(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('paint', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('doc');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('doc', mode), req = action(tx.objectStore('doc'));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

// The iPad clipboard. Kept here with the other ways in and out of the app.
export const clipboard = {
  write: canvas => navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(done => canvas.toBlob(done)) })]),
  async read() {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find(t => t.startsWith('image/'));
      if (type) return item.getType(type);
    }
    return null;
  }
};
