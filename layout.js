async function getLeafer() {
  try { return await import('leafer-editor'); }
  catch (e) {
    const bundled = await import('https://esm.sh/leafer-editor@2.3.5?bundle');
    return bundled;
  }
}

export async function createLayoutEditor(container, opts) {
  const L = await getLeafer();
  const { App, Rect, Image, Text } = L;
  const app = new App({
    view: container,
    width: opts.width,
    height: opts.height,
    editor: {}
  });
  const bg = new Rect({
    x: 0, y: 0, width: opts.width, height: opts.height,
    fill: '#ffffff', locked: true, editable: false
  });
  app.tree.add(bg);

  let selectCallback = () => {};
  app.editor.on('editor.select', e => selectCallback(e.editor.list || []));

  function setSize(w, h) {
    bg.width = w;
    bg.height = h;
    try { app.resize({ width: w, height: h }); }
    catch (e) { try { app.resize(w, h); } catch (e2) { /* keep content bounds */ } }
  }

  function setBackground(mode, color, gradA, gradB, angle) {
    if (mode === 'transparent') bg.fill = null;
    else if (mode === 'gradient') {
      bg.fill = {
        type: 'linear',
        stops: [{ offset: 0, color: gradA }, { offset: 1, color: gradB }],
        rotation: angle || 135
      };
    } else bg.fill = color || '#ffffff';
  }

  function addImage(url, name, fitRatio = 0.62) {
    const W = bg.width, H = bg.height;
    const scale = Math.min((W * fitRatio), (H * fitRatio));
    const img = new Image({
      url,
      x: (W - scale) / 2,
      y: (H - scale) / 2,
      width: scale,
      height: scale,
      editable: true,
      draggable: true
    });
    img.__label = name || '图片';
    img.__kind = 'image';
    app.tree.add(img);
    app.editor.select(img);
    return img;
  }

  function addText(text) {
    const t = new Text({
      text: text || '输入卖点文案',
      x: bg.width * 0.1,
      y: bg.height * 0.82,
      fontSize: Math.round(Math.min(bg.width, bg.height) * 0.06),
      fontWeight: 'bold',
      fill: '#1f2329',
      editable: true,
      draggable: true
    });
    t.__label = '文案';
    t.__kind = 'text';
    app.tree.add(t);
    app.editor.select(t);
    return t;
  }

  function clearLayers() {
    const list = app.tree.children.filter(c => c !== bg);
    for (const el of list) el.remove();
    app.editor.cancel();
  }

  function getSelected() {
    return (app.editor.list || [])[0] || null;
  }

  function updateSelected(props) {
    for (const el of (app.editor.list || [])) {
      for (const [k, v] of Object.entries(props)) {
        try { el[k] = v; } catch (e) { /* ignore unsupported prop */ }
      }
    }
  }

  function deleteSelected() {
    const list = [...(app.editor.list || [])];
    for (const el of list) el.remove();
    app.editor.cancel();
  }

  function onSelectChange(fn) { selectCallback = fn; }

  async function exportBlob(format, quality = 0.92) {
    const type = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
    let res;
    try { res = await app.tree.export(type, { blob: true, quality, pixelRatio: 1 }); }
    catch (e) { res = await app.tree.export(type, { blob: true }); }
    const blob = res?.data instanceof Blob ? res.data : (res instanceof Blob ? res : null);
    if (blob) return blob;
    const base64 = typeof res?.data === 'string' ? res.data : (typeof res === 'string' ? res : null);
    if (base64) {
      const r = await fetch(base64.startsWith('data:') ? base64 : 'data:image/png;base64,' + base64);
      return r.blob();
    }
    throw new Error('Leafer 导出未返回图片数据');
  }

  return {
    app, L, bg,
    setSize, setBackground, addImage, addText, clearLayers,
    getSelected, updateSelected, deleteSelected, onSelectChange, exportBlob
  };
}
