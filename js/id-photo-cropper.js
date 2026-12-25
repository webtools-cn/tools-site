(() => {
  const el = id => document.getElementById(id);
  const canvas = el('photoCanvas');
  const ctx = canvas.getContext('2d');
  const picker = el('fileInput');
  const drop = el('dropZone');
  const sizes = document.querySelectorAll('.size-option');
  const colors = document.querySelectorAll('.bg-option');
  const width = el('customW'), height = el('customH');
  const jpeg = el('downloadBtn'), png = el('downloadPngBtn');
  const error = el('photoError');
  let photo = null, loading = false, version = 0, toastTimer;
  let rotation = 0, zoom = 1, x = 0, y = 0, drag = null;
  let fill = '#ffffff';

  function toast(message) {
    el('toast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el('toast').textContent = ''; }, 2500);
  }
  function availability() {
    const valid = el('customSize').hidden || (width.validity.valid && height.validity.valid);
    jpeg.disabled = png.disabled = !photo || !valid || loading;
    canvas.hidden = !photo || !valid;
    el('canvasToolbar').hidden = !photo;
    el('uploadPlaceholder').hidden = !!photo || loading;
    el('busy').hidden = !loading;
    el('sizePrompt').hidden = !photo || valid;
    el('dpiInfo').textContent = valid ? `${photo ? `原图 ${photo.naturalWidth} × ${photo.naturalHeight} px · ` : ''}输出 ${canvas.width} × ${canvas.height} px` : '';
    return valid && photo;
  }
  const clamp = (value, limit) => Math.min(limit, Math.max(-limit, value));
  function draw() {
    if (!photo || canvas.hidden) return;
    const {width: w, height: h} = canvas;
    const iw = photo.naturalWidth, ih = photo.naturalHeight;
    const rotated = rotation % 180 !== 0;
    const rw = rotated ? ih : iw, rh = rotated ? iw : ih;
    const scale = Math.max(w / rw, h / rh) * zoom;
    // Coordinates are always in output pixels, even when CSS scales the preview.
    x = clamp(x, Math.max(0, (rw * scale - w) / 2));
    y = clamp(y, Math.max(0, (rh * scale - h) / 2));
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2 + x, h / 2 + y);
    ctx.rotate(rotation * Math.PI / 180);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, -iw * scale / 2, -ih * scale / 2, iw * scale, ih * scale);
    ctx.restore();
    el('zoomOutBtn').disabled = zoom <= 1;
    el('zoomInBtn').disabled = zoom >= 5;
    el('resizeNote').textContent = scale > 1 ? '当前裁剪区域会被放大，建议使用像素更高的原图。' : '';
  }
  function reset() {
    rotation = x = y = 0;
    zoom = 1;
    drag = null;
    draw();
  }

  function clear() {
    version++;
    photo = drag = null;
    loading = false;
    picker.value = '';
    error.textContent = el('resizeNote').textContent = '';
    picker.removeAttribute('aria-invalid');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    availability();
  }
  async function load(file) {
    if (!file) return;
    clear();
    const request = version;
    loading = true;
    availability();
    let url;
    try {
      if (!file.size || file.size > 20 * 1024 * 1024) throw new Error('请选择非空且不超过 20 MB 的图片。');
      const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      if (request !== version) return;
      const bytes = String.fromCharCode(...header);
      const isJpg = bytes.startsWith('\xff\xd8\xff');
      const isPng = bytes.startsWith('\x89PNG\r\n\x1a\n');
      const isWebp = bytes.startsWith('RIFF') && bytes.slice(8) === 'WEBP';
      if (!isJpg && !isPng && !isWebp) throw new Error('格式不支持，请选择 JPG、PNG 或 WebP 图片。');
      const image = new Image();
      url = URL.createObjectURL(file);
      image.src = url;
      await image.decode();
      if (request !== version) return;
      if (image.naturalWidth * image.naturalHeight > 40000000) throw new Error('图片超过 4,000 万像素，请先缩小尺寸。');
      photo = image;
    } catch (reason) {
      if (request !== version) return;
      error.textContent = reason.name === 'Error' ? reason.message : '图片无法解码，请检查文件是否损坏，或重选一张照片。';
      picker.setAttribute('aria-invalid', 'true');
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (request === version) {
        loading = false;
        availability();
        reset();
      }
    }
  }
  picker.addEventListener('change', () => load(picker.files[0]));
  el('uploadPlaceholder').addEventListener('click', () => picker.click());
  el('replaceBtn').addEventListener('click', () => picker.click());
  el('clearBtn').addEventListener('click', clear);
  drop.addEventListener('dragover', event => {
    event.preventDefault();
    drop.classList.add('drag-active');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag-active'));
  drop.addEventListener('drop', event => {
    event.preventDefault();
    drop.classList.remove('drag-active');
    load(event.dataTransfer.files[0]);
  });

  function select(nodes, button) {
    nodes.forEach(node => node.setAttribute('aria-pressed', String(node === button)));
  }
  function setSize() {
    const option = document.querySelector('.size-option[aria-pressed="true"]');
    const custom = option.dataset.w === 'custom';
    el('customSize').hidden = !custom;
    for (const field of [width, height]) {
      if (custom && !field.validity.valid) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    }
    const invalid = custom && (!width.validity.valid || !height.validity.valid);
    el('sizeError').textContent = invalid ? '请填写 100–800 的整数宽度、100–1,000 的整数高度。' : '';
    if (!invalid) {
      canvas.width = custom ? width.valueAsNumber : Number(option.dataset.w);
      canvas.height = custom ? height.valueAsNumber : Number(option.dataset.h);
    }
    x = y = 0;
    availability();
    draw();
  }
  sizes.forEach(button => button.addEventListener('click', () => {
    select(sizes, button);
    setSize();
  }));
  for (const [number, range] of [[width, el('widthRange')], [height, el('heightRange')]]) {
    number.addEventListener('input', () => {
      if (number.validity.valid) range.value = number.value;
      setSize();
    });
    range.addEventListener('input', () => { number.value = range.value; setSize(); });
  }
  colors.forEach(button => button.addEventListener('click', () => {
    select(colors, button);
    fill = button.dataset.color;
    draw();
  }));
  function rotate(angle) {
    rotation = (rotation + angle + 360) % 360;
    x = y = 0;
    draw();
  }
  function zoomBy(factor) {
    const next = Math.min(5, Math.max(1, zoom * factor));
    x *= next / zoom;
    y *= next / zoom;
    zoom = next;
    draw();
  }
  el('rotateLeftBtn').addEventListener('click', () => rotate(-90));
  el('rotateRightBtn').addEventListener('click', () => rotate(90));
  el('zoomInBtn').addEventListener('click', () => zoomBy(1.15));
  el('zoomOutBtn').addEventListener('click', () => zoomBy(1 / 1.15));
  el('resetBtn').addEventListener('click', reset);
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, left: event.clientX, top: event.clientY, x, y};
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const rect = canvas.getBoundingClientRect();
    x = drag.x + (event.clientX - drag.left) * canvas.width / rect.width;
    y = drag.y + (event.clientY - drag.top) * canvas.height / rect.height;
    draw();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', event => {
    const step = event.shiftKey ? 10 : 1;
    if (event.key === 'ArrowLeft') x -= step;
    else if (event.key === 'ArrowRight') x += step;
    else if (event.key === 'ArrowUp') y -= step;
    else if (event.key === 'ArrowDown') y += step;
    else return;
    event.preventDefault();
    draw();
  });

  function download(type) {
    if (!photo || canvas.hidden) return;
    const request = version;
    const filename = `id-photo-${canvas.width}x${canvas.height}.${type === 'jpeg' ? 'jpg' : 'png'}`;
    canvas.toBlob(blob => {
      if (request !== version) return;
      if (!blob || blob.type !== 'image/' + type) {
        error.textContent = '导出失败，请尝试另一种格式。';
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      toast(`已生成 ${type.toUpperCase()} · ${(blob.size / 1024).toFixed(1)} KB`);
    }, 'image/' + type, 0.95);
  }
  jpeg.addEventListener('click', () => download('jpeg'));
  png.addEventListener('click', () => download('png'));
  setSize();
})();
