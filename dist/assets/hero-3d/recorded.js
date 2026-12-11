const columns = 4;
const framesPerSheet = 8;
const frameCount = 96;
const sheetCount = Math.ceil(frameCount / framesPerSheet);

export async function loadRecordedHero(canvas, repaint) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The canvas is unavailable.');

  const compact = matchMedia('(max-width: 620px)').matches;
  const frameHeight = compact ? 750 : 900;
  const detail = {columns, width: compact ? 480 : 576, height: compact ? 715 : 858};
  const preview = {columns: 7, width: 312, height: 465, image: new Image(), ready: false};
  const previewStep = 2;
  const lastPreview = Math.ceil((frameCount - 1) / previewStep);
  const sheets = new Map();
  let targetSheet = -1;
  let paintedFrame = -1;
  let paintedAtFullDetail = false;
  let previousWidth = 0;
  let previousHeight = 0;
  let disposed = false;

  function load(index, priority) {
    const existing = sheets.get(index);
    if (existing && (!existing.failedAt || Date.now() - existing.failedAt < 1500)) {
      if (priority === 'high') existing.image.fetchPriority = priority;
      return existing;
    }

    const image = new Image();
    image.fetchPriority = priority;
    image.src = new URL(`./studio-flow-${compact ? 'compact-' : ''}${index}.webp`, import.meta.url).href;
    const entry = {image, ready: false, failedAt: 0};
    sheets.set(index, entry);
    entry.promise = image.decode().then(() => {
      if (disposed || sheets.get(index) !== entry) return;
      entry.ready = true;
      repaint();
    }).catch(error => {
      entry.failedAt = Date.now();
      if (index === 0 && targetSheet === -1) throw error;
    });
    return entry;
  }

  const first = load(0, 'high');
  load(1, 'low');
  preview.image.fetchPriority = 'high';
  preview.image.src = new URL('./studio-flow-preview.webp', import.meta.url).href;
  const previewDecoded = preview.image.decode().then(() => {
    if (disposed) return;
    preview.ready = true;
    repaint();
  }).catch(() => {});
  try {
    await Promise.all([first.promise, previewDecoded]);
  } catch (error) {
    preview.image.removeAttribute('src');
    throw error;
  }

  function draw(progress, width, height) {
    if (!width || !height) return;
    const frame = Math.round(progress * (frameCount - 1));
    const index = Math.floor(frame / framesPerSheet);

    if (targetSheet !== index) {
      targetSheet = index;
      for (const [sheet, entry] of sheets) {
        if (Math.abs(sheet - index) <= 2) continue;
        sheets.delete(sheet);
        if (!entry.ready) entry.image.removeAttribute('src');
      }
      load(index, 'high');
      for (const neighbor of [index + 1, index - 1, index + 2]) {
        if (neighbor >= 0 && neighbor < sheetCount) load(neighbor, 'low');
      }
    }

    const entry = load(index, 'high');
    const fullDetail = entry.ready;
    const sameSize = width === previousWidth && height === previousHeight;
    if (!fullDetail && (!preview.ready || (sameSize && paintedAtFullDetail && Math.abs(frame - paintedFrame) <= 2))) return;

    const slot = fullDetail
      ? frame % framesPerSheet
      : frame === frameCount - 1 ? lastPreview : Math.round(frame / previewStep);
    const displayedFrame = fullDetail ? frame : Math.min(frameCount - 1, slot * previewStep);
    if (displayedFrame === paintedFrame && fullDetail === paintedAtFullDetail && sameSize) return;
    paintedFrame = displayedFrame;
    paintedAtFullDetail = fullDetail;
    previousWidth = width;
    previousHeight = height;

    const atlas = fullDetail ? detail : preview;
    const image = fullDetail ? entry.image : preview.image;
    const scale = Math.min(width / 720, height / 900);

    if (!sameSize) context.imageSmoothingQuality = 'medium';
    context.drawImage(
      image,
      (slot % atlas.columns) * atlas.width, Math.floor(slot / atlas.columns) * atlas.height,
      atlas.width, atlas.height, (width - 720 * scale) / 2 + 72 * scale,
      (height - 900 * scale) / 2 + 24 * scale, 576 * scale, 858 * scale,
    );
  }

  return {
    frameHeight,
    draw,
    dispose() {
      disposed = true;
      if (!preview.ready) preview.image.removeAttribute('src');
      for (const {image, ready} of sheets.values()) {
        if (!ready) image.removeAttribute('src');
      }
      sheets.clear();
    },
  };
}
