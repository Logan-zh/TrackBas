(function () {
  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 540;
  const DRAWING_LABEL_PREFIX = '筆劃';

  const canvas = new fabric.Canvas('editor-canvas', {
    backgroundColor: '#ffffff',
    preserveObjectStacking: true,
    selection: true
  });

  canvas.setWidth(CANVAS_WIDTH);
  canvas.setHeight(CANVAS_HEIGHT);
  canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
  canvas.freeDrawingBrush.width = 6;
  canvas.freeDrawingBrush.color = '#0f172a';
  canvas.calcOffset();

  const elements = {
    imageUpload: document.getElementById('image-upload'),
    removeWhiteToggle: document.getElementById('remove-white-toggle'),
    whiteThreshold: document.getElementById('white-threshold'),
    whiteThresholdValue: document.getElementById('white-threshold-value'),
    templateGrid: document.getElementById('template-grid'),
    textInput: document.getElementById('text-input'),
    fontSize: document.getElementById('font-size'),
    textColor: document.getElementById('text-color'),
    addTextButton: document.getElementById('add-text-button'),
    drawToggle: document.getElementById('draw-toggle'),
    brushColor: document.getElementById('brush-color'),
    brushSize: document.getElementById('brush-size'),
    bringForwardButton: document.getElementById('bring-forward-button'),
    sendBackwardButton: document.getElementById('send-backward-button'),
    deleteButton: document.getElementById('delete-button'),
    exportButton: document.getElementById('export-button'),
    clearButton: document.getElementById('clear-button'),
    layerList: document.getElementById('layer-list'),
    layersPanel: document.querySelector('.layers-panel'),
    toggleLayersButton: document.getElementById('toggle-layers-button')
  };

  let drawingCount = 1;
  let isLayersPanelCollapsed = false;

  function escapeHtml(value) {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function setObjectLabel(object, label, kind) {
    object.set('data', {
      label,
      kind
    });
  }

  function getObjectLabel(object, fallback) {
    return object.data && object.data.label ? object.data.label : fallback;
  }

  function getObjectKind(object) {
    return object.data && object.data.kind ? object.data.kind : '圖層';
  }

  function fitObject(object, maxWidth, maxHeight) {
    const currentWidth = object.getScaledWidth();
    const currentHeight = object.getScaledHeight();
    const ratio = Math.min(maxWidth / currentWidth, maxHeight / currentHeight, 1);
    object.scaleX *= ratio;
    object.scaleY *= ratio;
  }

  function centerObject(object) {
    object.set({
      left: CANVAS_WIDTH / 2,
      top: CANVAS_HEIGHT / 2,
      originX: 'center',
      originY: 'center'
    });
  }

  function applyDefaultControls(object) {
    object.set({
      cornerStyle: 'circle',
      transparentCorners: false,
      cornerColor: '#c2410c',
      borderColor: '#c2410c',
      padding: 8
    });
  }

  function renderLayers() {
    const objects = canvas.getObjects().slice().reverse();
    const activeObject = canvas.getActiveObject();

    if (!objects.length) {
      elements.layerList.innerHTML = '<div class="empty-state">目前沒有圖層，先上傳圖片或加入模板。</div>';
      return;
    }

    elements.layerList.innerHTML = objects
      .map((object) => {
        const canvasIndex = canvas.getObjects().indexOf(object);
        const isActive = object === activeObject;
        return `
          <button class="layer-item ${isActive ? 'active' : ''}" data-layer-index="${canvasIndex}" type="button">
            <strong>${escapeHtml(getObjectLabel(object, `圖層 ${canvasIndex + 1}`))}</strong>
            <span>${escapeHtml(getObjectKind(object))}</span>
          </button>
        `;
      })
      .join('');
  }

  function syncLayersPanelState() {
    elements.layersPanel.classList.toggle('is-collapsed', isLayersPanelCollapsed);
    elements.toggleLayersButton.setAttribute('aria-expanded', String(!isLayersPanelCollapsed));
    elements.toggleLayersButton.textContent = isLayersPanelCollapsed ? '展開' : '收合';
  }

  function toggleLayersPanel() {
    isLayersPanelCollapsed = !isLayersPanelCollapsed;
    syncLayersPanelState();
  }

  function selectLayerFromPanel(event) {
    const button = event.target.closest('[data-layer-index]');
    if (!button) {
      return;
    }

    const index = Number(button.dataset.layerIndex);
    const object = canvas.getObjects()[index];
    if (!object) {
      return;
    }

    canvas.setActiveObject(object);
    canvas.requestRenderAll();
    renderLayers();
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      fabric.Image.fromURL(
        url,
        (image) => {
          if (!image) {
            reject(new Error('Image could not be created.'));
            return;
          }
          resolve(image);
        },
        { crossOrigin: 'anonymous' }
      );
    });
  }

  function loadHtmlImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to load image.'));
      image.src = url;
    });
  }

  async function removeWhiteBackground(url, threshold) {
    const image = await loadHtmlImage(url);
    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = image.width;
    offscreenCanvas.height = image.height;

    const context = offscreenCanvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);

    const imageData = context.getImageData(0, 0, offscreenCanvas.width, offscreenCanvas.height);
    const pixels = imageData.data;

    for (let index = 0; index < pixels.length; index += 4) {
      const red = pixels[index];
      const green = pixels[index + 1];
      const blue = pixels[index + 2];

      if (red >= threshold && green >= threshold && blue >= threshold) {
        const distance = (255 - red) + (255 - green) + (255 - blue);
        pixels[index + 3] = distance < 18 ? 0 : Math.max(0, 255 - distance * 10);
      }
    }

    context.putImageData(imageData, 0, 0);
    return offscreenCanvas.toDataURL('image/png');
  }

  async function addImageLayer(url, label, options) {
    const image = await loadImage(url);
    fitObject(image, CANVAS_WIDTH * 0.7, CANVAS_HEIGHT * 0.7);
    centerObject(image);
    applyDefaultControls(image);
    setObjectLabel(image, label, options.kind || '圖片圖層');
    canvas.add(image);
    canvas.setActiveObject(image);
    canvas.requestRenderAll();
    renderLayers();
  }

  async function handleUpload(event) {
    const files = Array.from(event.target.files || []);
    const shouldRemoveWhite = elements.removeWhiteToggle.checked;
    const threshold = Number(elements.whiteThreshold.value);

    for (const file of files) {
      const dataUrl = await fileToDataUrl(file);
      const sourceUrl = shouldRemoveWhite ? await removeWhiteBackground(dataUrl, threshold) : dataUrl;
      await addImageLayer(sourceUrl, file.name, { kind: shouldRemoveWhite ? '去背圖層' : '圖片圖層' });
    }

    elements.imageUpload.value = '';
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });
  }

  function addTextLayer() {
    const text = elements.textInput.value.trim() || 'TracBas';
    const fontSize = Number(elements.fontSize.value) || 48;

    const textbox = new fabric.Textbox(text, {
      fontFamily: 'Noto Sans TC',
      fill: elements.textColor.value,
      fontWeight: 700,
      fontSize,
      editable: true,
      width: Math.min(CANVAS_WIDTH * 0.7, Math.max(220, text.length * fontSize))
    });

    centerObject(textbox);
    applyDefaultControls(textbox);
    setObjectLabel(textbox, `文字：${text}`, '文字圖層');
    canvas.add(textbox);
    canvas.setActiveObject(textbox);
    canvas.requestRenderAll();
    renderLayers();
  }

  function updateBrush() {
    canvas.freeDrawingBrush.color = elements.brushColor.value;
    canvas.freeDrawingBrush.width = Number(elements.brushSize.value);
  }

  function toggleDrawingMode() {
    canvas.isDrawingMode = elements.drawToggle.checked;
    canvas.calcOffset();
  }

  function removeSelectedObject() {
    const activeObject = canvas.getActiveObject();
    if (!activeObject) {
      return;
    }

    canvas.remove(activeObject);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    renderLayers();
  }

  function clearCanvas() {
    canvas.getObjects().slice().forEach((object) => canvas.remove(object));
    canvas.backgroundColor = '#ffffff';
    canvas.requestRenderAll();
    renderLayers();
  }

  function bringForward() {
    const activeObject = canvas.getActiveObject();
    if (!activeObject) {
      return;
    }

    canvas.bringForward(activeObject);
    canvas.requestRenderAll();
    renderLayers();
  }

  function sendBackward() {
    const activeObject = canvas.getActiveObject();
    if (!activeObject) {
      return;
    }

    canvas.sendBackwards(activeObject);
    canvas.requestRenderAll();
    renderLayers();
  }

  function exportCanvas() {
    canvas.discardActiveObject();
    canvas.requestRenderAll();

    const dataUrl = canvas.toDataURL({
      format: 'png',
      multiplier: 2
    });

    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = `tracbas-${Date.now()}.png`;
    anchor.click();
  }

  function bindCanvasEvents() {
    canvas.on('selection:created', renderLayers);
    canvas.on('selection:updated', renderLayers);
    canvas.on('selection:cleared', renderLayers);
    canvas.on('object:added', renderLayers);
    canvas.on('object:removed', renderLayers);
    canvas.on('object:modified', renderLayers);
    canvas.on('path:created', (event) => {
      setObjectLabel(event.path, `${DRAWING_LABEL_PREFIX} ${drawingCount}`, '手繪圖層');
      applyDefaultControls(event.path);
      drawingCount += 1;
      renderLayers();
    });
  }

  async function loadTemplates() {
    try {
      const response = await fetch('/api/templates');
      const data = await response.json();

      elements.templateGrid.innerHTML = data.templates
        .map(
          (template) => `
            <button class="template-card" type="button" data-template-url="${template.url}" data-template-name="${escapeHtml(template.name)}">
              <img src="${template.url}" alt="${escapeHtml(template.name)}" />
              <strong>${escapeHtml(template.name)}</strong>
            </button>
          `
        )
        .join('');
    } catch (error) {
      elements.templateGrid.innerHTML = '<div class="empty-state">模板讀取失敗，請重新整理頁面。</div>';
    }
  }

  async function handleTemplateClick(event) {
    const button = event.target.closest('[data-template-url]');
    if (!button) {
      return;
    }

    const templateUrl = button.dataset.templateUrl;
    const templateName = button.dataset.templateName || 'template';
    await addImageLayer(templateUrl, templateName, { kind: '節慶模板' });
  }

  function handleKeyboard(event) {
    if ((event.key === 'Delete' || event.key === 'Backspace') && document.activeElement?.tagName !== 'INPUT') {
      event.preventDefault();
      removeSelectedObject();
    }
  }

  function bindUiEvents() {
    elements.imageUpload.addEventListener('change', (event) => {
      handleUpload(event).catch(() => {
        window.alert('圖片載入失敗，請確認檔案格式後重試。');
      });
    });
    elements.whiteThreshold.addEventListener('input', () => {
      elements.whiteThresholdValue.textContent = elements.whiteThreshold.value;
    });
    elements.addTextButton.addEventListener('click', addTextLayer);
    elements.drawToggle.addEventListener('change', toggleDrawingMode);
    elements.brushColor.addEventListener('input', updateBrush);
    elements.brushSize.addEventListener('input', updateBrush);
    elements.bringForwardButton.addEventListener('click', bringForward);
    elements.sendBackwardButton.addEventListener('click', sendBackward);
    elements.deleteButton.addEventListener('click', removeSelectedObject);
    elements.exportButton.addEventListener('click', exportCanvas);
    elements.clearButton.addEventListener('click', clearCanvas);
    elements.layerList.addEventListener('click', selectLayerFromPanel);
    elements.toggleLayersButton.addEventListener('click', toggleLayersPanel);
    elements.templateGrid.addEventListener('click', (event) => {
      handleTemplateClick(event).catch(() => {
        window.alert('模板載入失敗，請稍後重試。');
      });
    });
    window.addEventListener('keydown', handleKeyboard);
    window.addEventListener('resize', () => canvas.calcOffset());
    window.addEventListener('load', () => canvas.calcOffset());
  }

  bindCanvasEvents();
  bindUiEvents();
  syncLayersPanelState();
  loadTemplates();
  renderLayers();
})();
