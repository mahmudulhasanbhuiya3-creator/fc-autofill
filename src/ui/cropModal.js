/**
 * Lightweight zero-dependency touch-friendly Crop + Rotate modal for NID/BRN photos.
 * Uses Pointer Events so it works identically on Android tablets (touch) and PC (mouse).
 */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid image format.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function renderRotatedCanvas(img, quarterTurns) {
  const turns = ((quarterTurns % 4) + 4) % 4;
  const swap = turns % 2 === 1;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? img.naturalHeight || img.height : img.naturalWidth || img.width;
  canvas.height = swap ? img.naturalWidth || img.width : img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((turns * Math.PI) / 2);
  ctx.drawImage(img, -(img.naturalWidth || img.width) / 2, -(img.naturalHeight || img.height) / 2);
  ctx.restore();
  return canvas;
}

function exportCropped(sourceCanvas, rectNorm, { maxDim = 1024, quality = 0.72 } = {}) {
  const sx = Math.max(0, Math.round(rectNorm.x * sourceCanvas.width));
  const sy = Math.max(0, Math.round(rectNorm.y * sourceCanvas.height));
  const sw = Math.max(10, Math.min(sourceCanvas.width - sx, Math.round(rectNorm.w * sourceCanvas.width)));
  const sh = Math.max(10, Math.min(sourceCanvas.height - sy, Math.round(rectNorm.h * sourceCanvas.height)));

  let tw = sw;
  let th = sh;
  if (tw > maxDim || th > maxDim) {
    const ratio = Math.min(maxDim / tw, maxDim / th);
    tw = Math.round(tw * ratio);
    th = Math.round(th * ratio);
  }

  const out = document.createElement('canvas');
  out.width = tw;
  out.height = th;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, tw, th);
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, tw, th);

  const dataUrl = out.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.split(',')[1] || '';
  const kb = Math.round((base64.length * 3) / 4 / 1024);

  return { mimeType: 'image/jpeg', base64, dataUrl, width: tw, height: th, kb };
}

/**
 * Open the crop modal inside the given Shadow DOM root.
 * Resolves with compressed image object, or `null` if cancelled.
 */
export async function openCropModal(shadowRoot, file) {
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  return new Promise((resolve) => {
    let rotation = 0;
    let workingCanvas = renderRotatedCanvas(img, rotation);
    // Initial crop box with gentle 6% margin so user sees the handles immediately
    let rect = { x: 0.06, y: 0.08, w: 0.88, h: 0.84 };

    const backdrop = document.createElement('div');
    backdrop.className = 'fc-crop-backdrop';
    backdrop.innerHTML = `
      <div class="fc-crop-modal" role="dialog" aria-label="Crop and rotate document photo">
        <div class="fc-crop-head">
          <span>Crop / Rotate Document</span>
          <button type="button" class="fc-btn fc-btn-outline" data-crop="rotate">↻ Rotate 90°</button>
        </div>
        <div class="fc-crop-stage">
          <div class="fc-crop-wrap">
            <canvas class="fc-crop-canvas"></canvas>
            <div class="fc-crop-box">
              <div class="fc-crop-handle nw" data-handle="nw"></div>
              <div class="fc-crop-handle ne" data-handle="ne"></div>
              <div class="fc-crop-handle sw" data-handle="sw"></div>
              <div class="fc-crop-handle se" data-handle="se"></div>
            </div>
          </div>
        </div>
        <div class="fc-crop-foot">
          <button type="button" class="fc-btn fc-btn-outline" data-crop="cancel">Cancel</button>
          <button type="button" class="fc-btn fc-btn-outline" data-crop="skip">Skip (Full Photo)</button>
          <button type="button" class="fc-btn fc-btn-emerald" data-crop="apply">✓ Use Crop</button>
        </div>
      </div>
    `;
    shadowRoot.appendChild(backdrop);

    const wrap = backdrop.querySelector('.fc-crop-wrap');
    const previewCanvas = backdrop.querySelector('.fc-crop-canvas');
    const box = backdrop.querySelector('.fc-crop-box');

    function drawPreview() {
      const maxPreviewW = Math.min(window.innerWidth - 52, 640);
      const maxPreviewH = Math.min(window.innerHeight - 210, 460);
      const ratio = Math.min(
        maxPreviewW / workingCanvas.width,
        maxPreviewH / workingCanvas.height,
        1
      );
      const dw = Math.max(120, Math.round(workingCanvas.width * ratio));
      const dh = Math.max(100, Math.round(workingCanvas.height * ratio));
      previewCanvas.width = dw;
      previewCanvas.height = dh;
      previewCanvas.style.width = `${dw}px`;
      previewCanvas.style.height = `${dh}px`;
      const ctx = previewCanvas.getContext('2d');
      ctx.drawImage(workingCanvas, 0, 0, dw, dh);
      updateBoxStyle();
    }

    function updateBoxStyle() {
      box.style.left = `${rect.x * 100}%`;
      box.style.top = `${rect.y * 100}%`;
      box.style.width = `${rect.w * 100}%`;
      box.style.height = `${rect.h * 100}%`;
    }

    function clampRect(r) {
      const minSize = 0.14;
      let { x, y, w, h } = r;
      w = Math.max(minSize, Math.min(1, w));
      h = Math.max(minSize, Math.min(1, h));
      x = Math.max(0, Math.min(1 - w, x));
      y = Math.max(0, Math.min(1 - h, y));
      return { x, y, w, h };
    }

    let dragState = null;
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const bounds = wrap.getBoundingClientRect();
      const handle = e.target.dataset.handle || 'move';
      dragState = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        boundsW: bounds.width || 1,
        boundsH: bounds.height || 1,
        startRect: { ...rect },
      };
      box.setPointerCapture(e.pointerId);
    });

    box.addEventListener('pointermove', (e) => {
      if (!dragState) return;
      const dx = (e.clientX - dragState.startX) / dragState.boundsW;
      const dy = (e.clientY - dragState.startY) / dragState.boundsH;
      const sr = dragState.startRect;
      const minS = 0.14;

      if (dragState.handle === 'move') {
        rect = clampRect({ x: sr.x + dx, y: sr.y + dy, w: sr.w, h: sr.h });
      } else if (dragState.handle === 'nw') {
        const nx = Math.max(0, Math.min(sr.x + sr.w - minS, sr.x + dx));
        const ny = Math.max(0, Math.min(sr.y + sr.h - minS, sr.y + dy));
        rect = { x: nx, y: ny, w: sr.x + sr.w - nx, h: sr.y + sr.h - ny };
      } else if (dragState.handle === 'ne') {
        const ny = Math.max(0, Math.min(sr.y + sr.h - minS, sr.y + dy));
        const nw = Math.max(minS, Math.min(1 - sr.x, sr.w + dx));
        rect = { x: sr.x, y: ny, w: nw, h: sr.y + sr.h - ny };
      } else if (dragState.handle === 'sw') {
        const nx = Math.max(0, Math.min(sr.x + sr.w - minS, sr.x + dx));
        const nh = Math.max(minS, Math.min(1 - sr.y, sr.h + dy));
        rect = { x: nx, y: sr.y, w: sr.x + sr.w - nx, h: nh };
      } else if (dragState.handle === 'se') {
        const nw = Math.max(minS, Math.min(1 - sr.x, sr.w + dx));
        const nh = Math.max(minS, Math.min(1 - sr.y, sr.h + dy));
        rect = { x: sr.x, y: sr.y, w: nw, h: nh };
      }
      updateBoxStyle();
    });

    const endDrag = () => {
      dragState = null;
    };
    box.addEventListener('pointerup', endDrag);
    box.addEventListener('pointercancel', endDrag);

    function cleanup(result) {
      backdrop.remove();
      resolve(result);
    }

    backdrop.querySelector('[data-crop="rotate"]').addEventListener('click', () => {
      rotation = (rotation + 1) % 4;
      workingCanvas = renderRotatedCanvas(img, rotation);
      rect = { x: 0.06, y: 0.08, w: 0.88, h: 0.84 };
      drawPreview();
    });

    backdrop.querySelector('[data-crop="cancel"]').addEventListener('click', () => cleanup(null));
    backdrop.querySelector('[data-crop="skip"]').addEventListener('click', () => {
      cleanup(exportCropped(workingCanvas, { x: 0, y: 0, w: 1, h: 1 }));
    });
    backdrop.querySelector('[data-crop="apply"]').addEventListener('click', () => {
      cleanup(exportCropped(workingCanvas, rect));
    });

    drawPreview();
  });
}
