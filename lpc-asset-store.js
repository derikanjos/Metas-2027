(() => {
  "use strict";
  const DB_NAME = "master-prime-lpc-assets";
  const STORE = "spritesheets";
  let draftBlob = null;
  let dbPromise;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Falha ao abrir o armazenamento de personagens."));
    });
    return dbPromise;
  }

  async function put(key, blob) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(blob, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error("Não foi possível salvar a spritesheet."));
    });
  }

  async function get(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error("Não foi possível recuperar a spritesheet."));
    });
  }

  async function remove(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error("Não foi possível remover a spritesheet."));
    });
  }

  function setDraft(blob) { draftBlob = blob || null; }
  function clearDraft() { draftBlob = null; }

  async function render(canvas, appearance) {
    const version = Number(canvas.dataset.lpcRenderVersion || 0) + 1;
    canvas.dataset.lpcRenderVersion = String(version);
    try {
      const blob = appearance.lpcKey === "draft" ? draftBlob : await get(appearance.lpcKey);
      if (!blob) throw new Error("A spritesheet LPC deste personagem não foi encontrada. Importe o PNG novamente.");
      const url = URL.createObjectURL(blob);
      try {
        const image = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error("A imagem LPC não pôde ser aberta."));
          img.src = url;
        });
        if (canvas.dataset.lpcRenderVersion !== String(version)) return;
        const size = 64;
        const col = Math.max(0, Number(appearance.lpcFrameCol) || 0);
        const row = Math.max(0, Number(appearance.lpcFrameRow) || 0);
        const sx = col * size, sy = row * size;
        if (sx + size > image.naturalWidth || sy + size > image.naturalHeight) {
          throw new Error(`Quadro ${col + 1}, ${row + 1} fora da imagem (${image.naturalWidth}×${image.naturalHeight}).`);
        }
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        const scale = Math.min(canvas.width / size, canvas.height / size);
        const w = size * scale, h = size * scale;
        ctx.drawImage(image, sx, sy, size, size, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        canvas.removeAttribute("data-render-error");
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      canvas.dataset.renderError = error.message;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#dbeafe";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Spritesheet LPC", canvas.width / 2, canvas.height / 2 - 8);
      ctx.fillText("verifique o PNG e o quadro", canvas.width / 2, canvas.height / 2 + 12);
      console.error(error);
    }
  }

  window.LPCAssetStore = { put, get, remove, setDraft, clearDraft, render };
})();
