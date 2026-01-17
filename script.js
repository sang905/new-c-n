// ==========================
// DOM ELEMENTS
// ==========================
const productNameInput = document.getElementById('productName');
const tareWeightInput = document.getElementById('tareWeight');
const lotNumberInput = document.getElementById('lotNumber');
const rememberConfigCheckbox = document.getElementById('rememberConfig');

const btnCaptureScale = document.getElementById('btnCaptureScale');
const btnCaptureLot = document.getElementById('btnCaptureLot');
const fileScaleInput = document.getElementById('fileScale');
const fileLotInput = document.getElementById('fileLot');

const scalePreviewImg = document.getElementById('scalePreview');
const lotPreviewImg = document.getElementById('lotPreview');
const scalePreviewText = document.getElementById('scalePreviewText');
const lotPreviewText = document.getElementById('lotPreviewText');

const grossWeightInput = document.getElementById('grossWeight');
const netWeightInput = document.getElementById('netWeight');
const btnRecalc = document.getElementById('btnRecalc');

// New: dropdown to select meter length (60.000 m or 60.500 m). This value is
// required for logging and exporting images and PDFs. See index.html for
// corresponding <select> element. The select contains values '60000' and
// '60500' representing metres in millimetres to avoid floating point issues.
const meterSelect = document.getElementById('meterSelect');

const btnExport = document.getElementById('btnExport');
const downloadLink = document.getElementById('downloadLink');

const scaleStatus = document.getElementById('scaleStatus');
const lotStatus = document.getElementById('lotStatus');
const exportStatus = document.getElementById('exportStatus');

const historyDateInput = document.getElementById('historyDate');
const btnViewHistory = document.getElementById('btnViewHistory');
const btnExportPDF = document.getElementById('btnExportPDF');
const btnClearDay = document.getElementById('btnClearDay');
const historyContainer = document.getElementById('historyContainer');

const composeCanvas = document.getElementById('composeCanvas');
const ctx = composeCanvas.getContext('2d');

let scaleImage = null;
let lotImage = null;

// Store raw image data (base64) for scale and lot images. These values
// are captured when the user selects an image and are saved into each
// log entry. When editing a log, the image will be recomposed using
// these raw data values so that updated information (e.g. edited meter)
// is reflected in the saved image and PDF. Without storing raw image
// data, edits would not propagate to the exported image.
let scaleRawData = '';
let lotRawData = '';

// Reference to the meter selection modal. This modal appears when
// the user attempts to save an entry without selecting a meter.
const meterModal = document.getElementById('meterModal');

/**
 * Display the meter selection modal. This overlay prompts the user
 * to choose between predefined meter lengths (60.000 m or 60.500 m)
 * or specify that no meter applies. When a choice is made, the
 * selected value is assigned to meterSelect and the save flow is
 * resumed by triggering another click on the export button.
 */
function showMeterModal() {
  meterModal.style.display = 'flex';
}

/** Hide the meter selection modal. */
function hideMeterModal() {
  meterModal.style.display = 'none';
}

// Attach click handlers to each meter option in the modal. When a
// button is clicked, its data-value is applied to the meterSelect
// element, the modal is hidden, and the export process is resumed by
// programmatically triggering the click event on btnExport. To
// prevent recursion, btnExport will not re-open the modal because a
// value will now be present in meterSelect.
// Handle clicks on meter options. For normal preset values we simply
// assign the value to meterSelect and resume saving. For the
// 'custom' option we prompt the user to enter a custom metre value
// (e.g. 60250 for 60.250 m). The entered value is assigned to
// meterSelect. If the user cancels the prompt, no value is set and
// the modal remains hidden; the save flow will not resume until
// the user clicks Save again. Note: we do not validate the custom
// value beyond trimming whitespace.
document.querySelectorAll('.meter-option').forEach(btn => {
  btn.addEventListener('click', () => {
    const value = btn.dataset.value;
    if (value === 'custom') {
      hideMeterModal();
      const customVal = prompt('Nhập số mét (ví dụ: 60250 cho 60.250 m)');
      if (customVal !== null && customVal.trim() !== '') {
        meterSelect.value = customVal.trim();
        // resume saving
        btnExport.click();
      }
    } else {
      // For no meter (empty string or 'none'), assign a sentinel value
      // 'none'. Without using a sentinel, an empty string would cause
      // the save handler to prompt again. For preset values, use the
      // value directly.
      meterSelect.value = (value === '' || value === 'none') ? 'none' : value;
      hideMeterModal();
      // Resume saving by triggering the export button. This ensures
      // that the click handler runs with the newly selected meter.
      btnExport.click();
    }
  });
});

// ==========================
// LOCALSTORAGE: CONFIG & LOG
// ==========================
const CONFIG_KEY = 'weighAppConfig';
const LOG_KEY = 'weighAppLog';

// -------------------------------------------------------------
// Company logo configuration
//
// The base64-encoded VIET HAN logo (120x120 JPEG) is stored in
// COMPANY_LOGO. This allows us to draw the logo on the composed
// image as well as embed it into the PDF. The logo image is
// preloaded into companyLogoImg so that it can be drawn on a
// canvas after decoding. Breaking the base64 string into
// smaller segments improves readability and avoids extremely
// long lines in the source code.
const COMPANY_LOGO =
  'data:image/jpeg;base64,' +
  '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' +
  'pSlKUpSlKUpSlKV//9k=';

// Create an Image instance for the logo. Decoding is asynchronous and
// occurs when the image is drawn for the first time. If decoding fails
// the logo will simply not appear, but the rest of the functionality
// continues.
const companyLogoImg = new Image();
companyLogoImg.src = COMPANY_LOGO;

// Previously a global sequence counter (SEQ_KEY) was used. However, users
// requested that sequence numbers reset for each day, so we now compute
// the sequence dynamically based on existing entries for the selected date.
// The SEQ_KEY constant remains for backward compatibility but is unused.
const SEQ_KEY = 'weighAppSeq';

/**
 * Determine the next sequence number for a given date. Sequence numbers
 * start at 1 each day and increment based on how many entries already
 * exist for that date. This ensures numbering runs from 1..N per day.
 *
 * @param {string} date - The date string (YYYY-MM-DD) for which to
 *   calculate the next sequence.
 * @returns {number} The next available sequence number for the date.
 */
function getNextSeqForDate(date) {
  try {
    const logs = getLogs() || [];
    const todays = logs.filter(l => l.date === date);
    // Extract existing sequence numbers for today, filter out non-numeric
    const seqs = todays.map(l => parseInt(l.seq, 10)).filter(n => !isNaN(n));
    if (seqs.length === 0) return 1;
    return Math.max(...seqs) + 1;
  } catch (e) {
    // In case of any parsing error, fall back to 1
    return 1;
  }
}

// The original getNextSeq function is retained for backwards compatibility but
// no longer increments a global sequence counter. It now delegates to
// getNextSeqForDate using today's date. This ensures that any legacy code
// calling getNextSeq() without a date still respects per-day numbering.
function getNextSeq() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const dateOnly = `${yyyy}-${mm}-${dd}`;
  return getNextSeqForDate(dateOnly);
}

function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return;
    const cfg = JSON.parse(raw);
    if (cfg.productName) productNameInput.value = cfg.productName;
    if (cfg.tareWeight) tareWeightInput.value = cfg.tareWeight;
    // Load previously selected meter value (if present) so the user does
    // not need to reselect each time. If the stored value does not
    // correspond to an existing option, leave the default placeholder.
    if (cfg.meter) {
      meterSelect.value = cfg.meter;
    }
  } catch (e) {
    console.warn('Không đọc được config:', e);
  }
}

function saveConfig() {
  if (!rememberConfigCheckbox.checked) return;
  const cfg = {
    productName: productNameInput.value.trim(),
    tareWeight: tareWeightInput.value.trim(),
    meter: meterSelect.value,
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

function getLogs() {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    return JSON.parse(raw) || [];
  } catch (e) {
    console.warn('Không đọc được log:', e);
    return [];
  }
}

function saveLogs(logs) {
  localStorage.setItem(LOG_KEY, JSON.stringify(logs));
}

function addLogEntry(entry) {
  const logs = getLogs();
  logs.push(entry);
  saveLogs(logs);
}

function deleteLogById(id) {
  // Remove the log with the given ID and then renumber the remaining
  // entries for that date. This ensures that sequence numbers remain
  // contiguous (1..N) after a deletion. Without renumbering, the
  // history table may display gaps (e.g. 1,3,4) which can be confusing.
  const logs = getLogs();
  const entry = logs.find(l => l.id === id);
  const filtered = logs.filter(l => l.id !== id);
  saveLogs(filtered);
  if (entry && entry.date) {
    renumberLogsByDate(entry.date);
  }
}

function clearLogsByDate(dateStr) {
  const logs = getLogs().filter(l => l.date !== dateStr);
  saveLogs(logs);
}

/**
 * Renumber the sequence numbers of all log entries for a specific date.
 * After deletions, sequence numbers should run sequentially from 1
 * without gaps. This function reassigns `seq` values based on sorted
 * order and persists the updated logs back to localStorage.
 *
 * @param {string} dateStr - The date (YYYY-MM-DD) for which to renumber
 *   log entries.
 */
function renumberLogsByDate(dateStr) {
  const logs = getLogs();
  // Separate logs into those matching the date and the rest
  const todays = logs.filter(l => l.date === dateStr);
  const others = logs.filter(l => l.date !== dateStr);
  // Sort today's logs by existing sequence number (numeric) then assign
  // new sequential numbers starting from 1
  todays.sort((a, b) => (parseInt(a.seq, 10) || 0) - (parseInt(b.seq, 10) || 0));
  todays.forEach((log, index) => {
    log.seq = index + 1;
  });
  saveLogs([...others, ...todays]);
}

/**
 * Download the stored composite image for a log entry by its ID. If the
 * entry or its image data cannot be found, an alert is shown. The
 * downloaded file name includes the date (YYYYMMDD) and sequence
 * number with zero padding for easier sorting.
 *
 * @param {string} id - The unique ID of the log entry to export.
 */
function exportImageById(id) {
  const logs = getLogs();
  const entry = logs.find(l => l.id === id);
  if (!entry || !entry.imageData) {
    alert('Không tìm thấy ảnh để tải.');
    return;
  }
  const anchor = document.createElement('a');
  anchor.href = entry.imageData;
  // Compose filename using the entry's date and sequence number
  const datePart = entry.date ? entry.date.replace(/-/g, '') : 'export';
  const seqPart = entry.seq ? String(entry.seq).padStart(3, '0') : '001';
  anchor.download = `${datePart}_${seqPart}.jpg`;
  // Append to body and trigger the download
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Edit an existing log entry. The user is prompted to modify the
 * product name, lot number and weight values. The ID, date, time,
 * sequence and image data remain unchanged. After updating, the
 * entry is saved and the history table for the selected date is
 * refreshed.
 *
 * @param {string} id - The unique ID of the log entry to edit.
 */
function editLogEntry(id) {
  const logs = getLogs();
  const index = logs.findIndex(l => l.id === id);
  if (index === -1) return;
  const entry = logs[index];
  const newProductName = prompt('Sửa Tên sản phẩm', entry.productName);
  if (newProductName === null) return;
  const newLotNumber = prompt('Sửa Số lô', entry.lotNumber);
  if (newLotNumber === null) return;
  const newGross = prompt('Sửa Trọng lượng tổng (kg)', entry.grossWeight);
  if (newGross === null) return;
  const newTare = prompt('Sửa Trọng lượng bì (kg)', entry.tareWeight);
  if (newTare === null) return;
  const newNet = prompt('Sửa Trọng lượng tinh (kg)', entry.netWeight);
  if (newNet === null) return;
  // Prompt for meter value. Use existing entry.meters as default and show
  // human‑readable suggestions. Users should enter either 60000 or 60500.
  const meterPromptDefault = entry.meters || '';
  const newMeter = prompt('Sửa Số mét (60000 cho 60.000 m hoặc 60500 cho 60.500 m)', meterPromptDefault);
  if (newMeter === null) return;
  entry.productName = newProductName.trim();
  entry.lotNumber = newLotNumber.trim();
  entry.grossWeight = newGross.trim();
  entry.tareWeight = newTare.trim();
  entry.netWeight = newNet.trim();
  entry.meters = newMeter.trim();
  logs[index] = entry;
  saveLogs(logs);
  const logsForDate = filterLogsByDate(historyDateInput.value);
  renderHistoryTable(logsForDate);
  // After editing a log entry, recompose its image so that the
  // downloaded image reflects the updated information (e.g. new meter).
  // This ensures that exporting the image after editing shows the
  // correct values. Without recomposing, the existing image would
  // continue to display outdated information.
  recomposeImageForLog(entry);
}

loadConfig();

// Set default ngày lịch sử = hôm nay
(function setDefaultHistoryDate() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  historyDateInput.value = `${yyyy}-${mm}-${dd}`;
})();

// ==========================
// TÍNH NET = GROSS - TARE
// ==========================
function recalcNet() {
  const gross = parseFloat((grossWeightInput.value || '').toString().replace(',', '.')) || 0;
  const tare  = parseFloat((tareWeightInput.value || '').toString().replace(',', '.')) || 0;
  let net = gross - tare;
  if (net < 0) net = 0;
  netWeightInput.value = net.toFixed(3);
}

btnRecalc.addEventListener('click', recalcNet);
tareWeightInput.addEventListener('change', recalcNet);
grossWeightInput.addEventListener('change', recalcNet);

// ==========================
// BUTTON EVENT: CHỌN / CHỤP ẢNH
// ==========================
btnCaptureScale.addEventListener('click', () => fileScaleInput.click());
btnCaptureLot.addEventListener('click', () => fileLotInput.click());

fileScaleInput.addEventListener('change', (e) => handleImageSelect(e, 'scale'));
fileLotInput.addEventListener('change', (e) => handleImageSelect(e, 'lot'));

function handleImageSelect(event, type) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      if (type === 'scale') {
        // Store and preview the scale image. Because users prefer to
        // enter the weight manually, we do not call OCR here. Instead
        // we set a status message instructing manual entry. We also
        // capture the base64 data so that the raw image can be
        // recomposed later when editing logs.
        scaleImage = img;
        scaleRawData = e.target.result;
        scalePreviewImg.src = img.src;
        scalePreviewImg.style.display = 'block';
        scalePreviewText.style.display = 'none';
        scaleStatus.textContent = 'Ảnh đã chọn. Vui lòng nhập trọng lượng tổng thủ công.';
        scaleStatus.className = 'status-bar status-ok';
        // Do not call runOcrOnImage for scale images.
      } else {
        // Store and preview the lot image but do not run OCR on it. Lot
        // numbers will be entered manually. Also capture raw data for
        // recomposition and update status message.
        lotImage = img;
        lotRawData = e.target.result;
        lotPreviewImg.src = img.src;
        lotPreviewImg.style.display = 'block';
        lotPreviewText.style.display = 'none';
        // update status to instruct manual entry of lot number
        lotStatus.textContent = 'Ảnh đã chọn. Vui lòng nhập số lô thủ công.';
        lotStatus.className = 'status-bar status-ok';
        // do not call runOcrOnImage for lot images
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// ==========================
// OCR BẰNG TESSERACT
// ==========================
async function runOcrOnImage(img, type) {
  try {
    // If processing a lot image, skip OCR entirely and return. Lot numbers
    // will be entered manually by the user. Only update status once in
    // handleImageSelect.
    if (type === 'lot') {
      return;
    }

    // For scale images, set a working status while OCR runs
    scaleStatus.textContent = 'Đang nhận diện số kg từ ảnh...';
    scaleStatus.className = 'status-bar';

    const tmpCanvas = document.createElement('canvas');
    const tmpCtx = tmpCanvas.getContext('2d');

    const maxWidth = 640;
    let w = img.width;
    let h = img.height;
    // If the image is wider than the max allowed width, scale it down to
    // reduce the amount of data processed by Tesseract. Maintain aspect ratio.
    if (w > maxWidth) {
      const ratio = maxWidth / w;
      w = maxWidth;
      h = h * ratio;
    }

    tmpCanvas.width = w;
    tmpCanvas.height = h;
    // Apply image processing filters before drawing to the temporary
    // canvas. Grayscale and increased contrast help Tesseract focus on
    // high‑contrast numeric segments (e.g. LED displays). Brightness is
    // slightly increased to help with dark backgrounds. See:
    // https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/filter
    tmpCtx.filter = 'grayscale(1) contrast(2) brightness(1.2)';
    tmpCtx.drawImage(img, 0, 0, w, h);

    // Crop the area most likely to contain the weight display. Many digital
    // scales show numbers in the upper portion of the screen, so we take
    // a central slice of the top half of the image. This reduces noise
    // from surrounding elements (buttons, branding, etc.) and can improve
    // OCR accuracy. If the cropping fails to find text, the original
    // full image is still stored in tmpCanvas for fallback. We use the
    // cropped canvas as the input to Tesseract.
    const cropX = Math.floor(w * 0.1);
    const cropW = Math.floor(w * 0.8);
    const cropY = Math.floor(h * 0.05);
    const cropH = Math.floor(h * 0.5);
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = cropW;
    cropCanvas.height = cropH;
    const cropCtx = cropCanvas.getContext('2d');
    // Transfer the cropped portion from tmpCanvas to cropCanvas
    cropCtx.putImageData(
      tmpCtx.getImageData(cropX, cropY, cropW, cropH),
      0,
      0
    );

    // Configure Tesseract to better handle numeric scale displays. We restrict
    // recognition to digits and decimal separators and set page segmentation
    // mode to treat the input as a single line of text. These settings help
    // reduce mis‑detected characters and improve accuracy on LED displays.
    const ocrOptions = {
      tessedit_char_whitelist: '0123456789.,',
      tessedit_pageseg_mode: 7 // single text line
    };
    const result = await Tesseract.recognize(cropCanvas, 'eng', ocrOptions);
    let text = (result.data.text || '').trim();
    text = text.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();

    // Update scale status and fill the gross weight input. If OCR fails,
    // instruct the user to enter the number manually.
    scaleStatus.textContent = text ? `OCR: "${text}" (có thể sửa tay)` : 'Không đọc được rõ. Nhập tay.';
    if (text) {
      // extract the first numeric substring (digits, dots, commas)
      const match = text.match(/[\d.,]+/);
      const val = match ? match[0] : text;
      grossWeightInput.value = val;
      recalcNet();
    }
    scaleStatus.classList.add(text ? 'status-ok' : 'status-error');
  } catch (err) {
    console.error('OCR error:', err);
    if (type === 'scale') {
      scaleStatus.textContent = 'Lỗi OCR, hãy nhập tay.';
      scaleStatus.classList.add('status-error');
    } else {
      lotStatus.textContent = 'Lỗi OCR, hãy nhập tay.';
      lotStatus.classList.add('status-error');
    }
  }
}

// ==========================
// GHÉP ẢNH & THÊM TEXT + LƯU LOG
// ==========================
// Convert the export handler to an async function so we can await
// decoding of the company logo. This ensures the logo is ready
// before drawing it onto the canvas.
btnExport.addEventListener('click', async () => {
  exportStatus.textContent = '';
  exportStatus.className = 'status-bar';

  const productName = productNameInput.value.trim();
  const tareWeight = tareWeightInput.value.trim();
  const lotNumber = lotNumberInput.value.trim();
  const grossWeight = grossWeightInput.value.trim();
  const netWeight = netWeightInput.value.trim();
  // Retrieve the selected meter value. This should be either '60000' or '60500'.
  const meterValue = meterSelect.value;
  // Convert the raw meter value into a human‑readable display string. If the
  // user has not selected a value, meterValue will be an empty string.
  let meterDisplay = '';
  if (meterValue === '60000') {
    meterDisplay = '60.000 m';
  } else if (meterValue === '60500') {
    meterDisplay = '60.500 m';
  } else if (meterValue && meterValue !== 'none') {
    // Fallback: format as generic metre string (e.g. '60500' -> '60500 m')
    meterDisplay = meterValue + ' m';
  }

  // Validate inputs. If the meter is missing, present the selection
  // modal and abort this save attempt so the user can choose. Other
  // required fields still produce an error message. Once a meter
  // value is chosen, the click handler will run again automatically.
  if (!productName || !lotNumber || !grossWeight) {
    exportStatus.textContent = 'Vui lòng nhập đủ Tên sản phẩm, Số lô và Trọng lượng tổng.';
    exportStatus.classList.add('status-error');
    return;
  }
  // If no metre was previously selected (empty string), show the modal.
  // A sentinel value 'none' indicates the user chose 'Không có số mét',
  // and should not trigger the modal.
  if (meterValue === '') {
    showMeterModal();
    return;
  }

  if (!scaleImage || !lotImage) {
    exportStatus.textContent = 'Bạn chưa chọn/chụp đủ 2 ảnh (màn cân & số lô).';
    exportStatus.classList.add('status-error');
    return;
  }

  saveConfig();

  const now = new Date();
  const dateTimeStr = now.toLocaleString('vi-VN');
  const fileTimeStr = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);

  // Compute the date‑only string (YYYY-MM-DD) once here. This value is used
  // to determine the next sequence number for the current day. Without
  // computing dateOnly here, a ReferenceError could occur if dateOnly is
  // referenced before definition.
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateOnly = `${yyyy}-${mm}-${dd}`;

  const targetWidth = 600;
  const imgHeight = 260;
  // Increase infoHeight to accommodate an extra line for the sequence number.
  // Increase infoHeight further to accommodate the additional meter row.
  const infoHeight = 200;

  composeCanvas.width = targetWidth;
  composeCanvas.height = imgHeight * 2 + infoHeight;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, composeCanvas.width, composeCanvas.height);

  function drawScaled(img, yPos) {
    const ratio = Math.min(targetWidth / img.width, imgHeight / img.height);
    const w = img.width * ratio;
    const h = img.height * ratio;
    const x = (targetWidth - w) / 2;
    ctx.drawImage(img, x, yPos, w, h);
  }

  drawScaled(scaleImage, 0);
  drawScaled(lotImage, imgHeight);

  const xMargin = 14;
  ctx.fillStyle = '#000';

  // Determine the next sequence number for this entry based on today.
  // We reset numbering each day so that sequence runs from 1..N for
  // the selected date. Use the computed dateOnly value below.
  const seq = getNextSeqForDate(dateOnly);

  // Draw a bordered table to display the key information in a structured,
  // easy‑to‑read format. The table has two rows: the first row contains
  // the sequence number and product name; the second row contains four
  // columns for lot number, total weight, tare weight, and net weight.
  const tableX = xMargin;
  const tableY = imgHeight * 2 + 16;
  const tableWidth = composeCanvas.width - 2 * xMargin;
  // Define two row heights: first for seq/product, second for details
  const row1Height = 50;
  const row2Height = 70;
  const tableHeight = row1Height + row2Height;
  // Column widths: row1 has 2 columns; row2 has 5 columns. Allocate
  // a small portion of the table width for the sequence number and
  // distribute the remainder evenly among the five detail columns.
  const seqColWidth = tableWidth * 0.13;
  const detailTableWidth = tableWidth - seqColWidth;
  const detailColCount = 5;
  const detailColWidth = detailTableWidth / detailColCount;

  // Draw outer rectangle
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#000';
  ctx.strokeRect(tableX, tableY, tableWidth, tableHeight);

  // Draw vertical line separating sequence number column from product column in row1
  ctx.beginPath();
  ctx.moveTo(tableX + seqColWidth, tableY);
  ctx.lineTo(tableX + seqColWidth, tableY + row1Height);
  ctx.stroke();

  // Draw vertical lines for the detail row (row2). These lines start
  // below the product row to avoid splitting the product cell. The
  // first detail column aligns with the sequence column boundary.
  for (let i = 0; i < detailColCount; i++) {
    ctx.beginPath();
    ctx.moveTo(tableX + seqColWidth + i * detailColWidth, tableY + row1Height);
    ctx.lineTo(tableX + seqColWidth + i * detailColWidth, tableY + row1Height + row2Height);
    ctx.stroke();
  }

  // Draw horizontal line between row1 and row2
  ctx.beginPath();
  ctx.moveTo(tableX, tableY + row1Height);
  ctx.lineTo(tableX + tableWidth, tableY + row1Height);
  ctx.stroke();

  // Draw sequence number in row1, first column
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(seq, tableX + seqColWidth / 2, tableY + row1Height / 2);

  // Draw product name in row1, spanning the remaining width
  ctx.font = 'bold 22px system-ui';
  ctx.textAlign = 'left';
  // Add a slight margin inside the product cell to avoid touching the border
  const productTextX = tableX + seqColWidth + 8;
  ctx.fillText(productName, productTextX, tableY + row1Height / 2);

  // Define headings and values for the detail columns (row2)
  const headings = ['SỐ LÔ', 'SỐ MÉT', 'TỔNG TRỌNG LƯỢNG', 'TRỌNG LƯỢNG BÌ', 'TRỌNG LƯỢNG TINH'];
  const values = [lotNumber, meterDisplay, `${grossWeight} kg`, `${tareWeight || '0'} kg`, `${netWeight} kg`];
  // Draw headings and values centered in each detail cell
  for (let i = 0; i < detailColCount; i++) {
    const cellX = tableX + seqColWidth + i * detailColWidth;
    // Heading text
    ctx.font = 'bold 14px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(headings[i], cellX + detailColWidth / 2, tableY + row1Height + 18);
    // Value text – larger and bold
    ctx.font = 'bold 20px system-ui';
    ctx.fillText(values[i], cellX + detailColWidth / 2, tableY + row1Height + 46);
  }

  // Draw the capture timestamp below the table for reference
  ctx.font = 'bold 14px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`Ngày giờ: ${dateTimeStr}`, tableX, tableY + tableHeight + 20);

  // Await the logo decoding before drawing it. Draw the logo in the
  // upper‑left corner of the composed image (outside of the info table)
  // so that it doesn’t overlap the table content. This provides a
  // prominent brand placement while leaving the table area clean.
  try {
    await companyLogoImg.decode();
    const logoSizePx = 60;
    const logoPaddingPx = 8;
    const logoX = xMargin + logoPaddingPx;
    const logoY = logoPaddingPx;
    ctx.drawImage(companyLogoImg, logoX, logoY, logoSizePx, logoSizePx);
  } catch (logoErr) {
    console.warn('Logo image could not be drawn:', logoErr);
  }

  const dataUrl = composeCanvas.toDataURL('image/jpeg', 0.9);
  const safeLot = lotNumber.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${fileTimeStr}_${safeLot || 'LO'}.jpg`;

  // Provide download link for the composed image
  downloadLink.href = dataUrl;
  downloadLink.download = filename;
  downloadLink.style.display = 'block';

  exportStatus.textContent = 'Đã ghép ảnh & lưu log. Bấm link bên dưới để tải ảnh về.';
  exportStatus.classList.add('status-ok');

  // Persist the composed image and associated metadata in localStorage. We
  // reuse the dateOnly computed earlier (YYYY-MM-DD) to determine the
  // appropriate per‑day sequence and grouping. Avoid re‑declaring dateOnly
  // to prevent a duplicate constant error.
  addLogEntry({
    id: fileTimeStr,
    date: dateOnly,
    time: now.toLocaleTimeString('vi-VN'),
    dateTime: dateTimeStr,
    productName,
    lotNumber,
    meters: meterValue,
    grossWeight,
    tareWeight: tareWeight || '0',
    netWeight: netWeight || '0',
    filename,
    imageData: dataUrl,
    seq,
    // Save the raw image data so that the composite can be
    // regenerated after edits. Without storing these, edits
    // would not update the saved image.
    scaleImageData: scaleRawData,
    lotImageData: lotRawData
  });

  // Refresh the history table if the selected date matches the current entry.
  if (historyDateInput.value === dateOnly) {
    renderHistoryTable(filterLogsByDate(dateOnly));
  }
});

// ==========================
// LỊCH SỬ: FILTER + HIỂN THỊ
// ==========================
function filterLogsByDate(dateStr) {
  const logs = getLogs();
  if (!dateStr) return logs;
  return logs.filter(l => l.date === dateStr);
}

function renderHistoryTable(logs) {
  if (!logs || logs.length === 0) {
    historyContainer.className = 'history-empty';
    historyContainer.textContent = 'Không có dữ liệu lịch sử cho ngày này.';
    return;
  }

  historyContainer.className = '';
  // Build table header with an extra column for actions
  let html = '<table class="history-table"><thead><tr>' +
    '<th>STT</th><th>Giờ</th><th>Sản phẩm</th><th>Số lô</th><th>Số mét</th><th>Kg tổng</th><th>Kg bì</th><th>Kg tinh</th><th>File ảnh</th><th>Hành động</th>' +
    '</tr></thead><tbody>';

  logs.forEach(log => {
    const shortFile = (log.filename || '').substring(0, 16);
    // Format meter display for the history table. Convert '60000' to '60.000 m' and '60500' to '60.500 m'.
    let meterDisp = '';
    if (log.meters === '60000') {
      meterDisp = '60.000 m';
    } else if (log.meters === '60500') {
      meterDisp = '60.500 m';
    } else if (log.meters && log.meters !== 'none') {
      meterDisp = log.meters + ' m';
    }
    html += `<tr>
      <td>${log.seq || ''}</td>
      <td>${log.time || ''}</td>
      <td>${log.productName || ''}</td>
      <td>${log.lotNumber || ''}</td>
      <td>${meterDisp}</td>
      <td>${log.grossWeight || ''}</td>
      <td>${log.tareWeight || ''}</td>
      <td>${log.netWeight || ''}</td>
      <td>${shortFile}</td>
      <td>
        <!-- New: Print label button prints four labels per A4 page -->
        <button class="btn-primary btn-small" data-id="${log.id}" data-action="printLabel" title="In tem">Tem</button>
        <!-- Export button: downloads the saved composite image -->
        <button class="btn-ghost btn-small" data-id="${log.id}" data-action="exportImage" title="Tải ảnh">⬇️</button>
        <!-- Edit button: allows editing of log metadata -->
        <button class="btn-ghost btn-small" data-id="${log.id}" data-action="editRow" title="Sửa dòng">✏️</button>
        <!-- Delete button: removes the row -->
        <button class="btn-danger btn-small" data-id="${log.id}" data-action="deleteRow" title="Xoá dòng">🗑</button>
      </td>
    </tr>`;
  });

  html += '</tbody></table>';
  historyContainer.innerHTML = html;
}

/**
 * Recompose the composite image for an existing log entry. When the
 * user edits a record (e.g. changes product name, lot number, meter
 * value or weights), the original image should reflect those changes.
 * This function regenerates the image using the stored raw scale and
 * lot photos, draws the updated table and logo, and updates the
 * entry.imageData property. It also saves the updated logs back to
 * localStorage. The function is asynchronous because image decoding
 * operations return promises.
 *
 * @param {Object} entry - The log entry to recompose. Must contain
 *   scaleImageData, lotImageData, dateTime, seq and other fields.
 */
async function recomposeImageForLog(entry) {
  try {
    if (!entry.scaleImageData || !entry.lotImageData) return;
    // Create an offscreen canvas with the same dimensions as the
    // composeCanvas used for new exports. We use 600px width and
    // compute height based on two images plus info section (200px).
    const offCanvas = document.createElement('canvas');
    const offCtx = offCanvas.getContext('2d');
    const targetWidth = 600;
    const imgHeight = 260;
    const infoHeight = 200;
    offCanvas.width = targetWidth;
    offCanvas.height = imgHeight * 2 + infoHeight;
    // Fill background white
    offCtx.fillStyle = '#ffffff';
    offCtx.fillRect(0, 0, offCanvas.width, offCanvas.height);
    // Create Image objects for scale and lot
    const sImg = new Image();
    const lImg = new Image();
    sImg.src = entry.scaleImageData;
    lImg.src = entry.lotImageData;
    await Promise.all([sImg.decode(), lImg.decode()]);
    // Helper to draw scaled images
    function drawScaled2(img, yPos) {
      const ratio = Math.min(targetWidth / img.width, imgHeight / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      const x = (targetWidth - w) / 2;
      offCtx.drawImage(img, x, yPos, w, h);
    }
    drawScaled2(sImg, 0);
    drawScaled2(lImg, imgHeight);
    // Determine meter display
    let meterDisplay = '';
    if (entry.meters === '60000') {
      meterDisplay = '60.000 m';
    } else if (entry.meters === '60500') {
      meterDisplay = '60.500 m';
    } else if (entry.meters && entry.meters !== 'none') {
      meterDisplay = entry.meters + ' m';
    }
    // Table coordinates
    const xMargin2 = 14;
    const tableX = xMargin2;
    const tableY = imgHeight * 2 + 16;
    const tableWidth = offCanvas.width - 2 * xMargin2;
    const row1Height = 50;
    const row2Height = 70;
    const tableHeight = row1Height + row2Height;
    const seqColWidth = tableWidth * 0.13;
    const detailTableWidth = tableWidth - seqColWidth;
    const detailColCount = 5;
    const detailColWidth = detailTableWidth / detailColCount;
    // Draw outer border
    offCtx.lineWidth = 2;
    offCtx.strokeStyle = '#000';
    offCtx.strokeRect(tableX, tableY, tableWidth, tableHeight);
    // Vertical line between seq and product
    offCtx.beginPath();
    offCtx.moveTo(tableX + seqColWidth, tableY);
    offCtx.lineTo(tableX + seqColWidth, tableY + row1Height);
    offCtx.stroke();
    // Vertical lines for detail row
    for (let i = 0; i < detailColCount; i++) {
      offCtx.beginPath();
      offCtx.moveTo(tableX + seqColWidth + i * detailColWidth, tableY + row1Height);
      offCtx.lineTo(tableX + seqColWidth + i * detailColWidth, tableY + row1Height + row2Height);
      offCtx.stroke();
    }
    // Horizontal line
    offCtx.beginPath();
    offCtx.moveTo(tableX, tableY + row1Height);
    offCtx.lineTo(tableX + tableWidth, tableY + row1Height);
    offCtx.stroke();
    // Draw sequence number
    offCtx.textBaseline = 'middle';
    offCtx.font = 'bold 26px system-ui';
    offCtx.textAlign = 'center';
    offCtx.fillStyle = '#000';
    offCtx.fillText(entry.seq || '', tableX + seqColWidth / 2, tableY + row1Height / 2);
    // Draw product name
    offCtx.font = 'bold 22px system-ui';
    offCtx.textAlign = 'left';
    offCtx.fillText(entry.productName || '', tableX + seqColWidth + 8, tableY + row1Height / 2);
    // Headings and values
    const headings2 = ['SỐ LÔ', 'SỐ MÉT', 'TỔNG TRỌNG LƯỢNG', 'TRỌNG LƯỢNG BÌ', 'TRỌNG LƯỢNG TINH'];
    const values2 = [entry.lotNumber || '', meterDisplay, `${entry.grossWeight} kg`, `${entry.tareWeight || '0'} kg`, `${entry.netWeight} kg`];
    for (let i = 0; i < detailColCount; i++) {
      const cellX = tableX + seqColWidth + i * detailColWidth;
      offCtx.font = 'bold 14px system-ui';
      offCtx.textAlign = 'center';
      offCtx.fillText(headings2[i], cellX + detailColWidth / 2, tableY + row1Height + 18);
      offCtx.font = 'bold 20px system-ui';
      offCtx.fillText(values2[i], cellX + detailColWidth / 2, tableY + row1Height + 46);
    }
    // Draw date/time
    offCtx.font = 'bold 14px system-ui';
    offCtx.textAlign = 'left';
    offCtx.fillText(`Ngày giờ: ${entry.dateTime || ''}`, tableX, tableY + tableHeight + 20);
    // Draw logo at top-left
    try {
      await companyLogoImg.decode();
      const logoSize = 60;
      const logoPadding = 8;
      const logoX = xMargin2 + logoPadding;
      const logoY = logoPadding;
      offCtx.drawImage(companyLogoImg, logoX, logoY, logoSize, logoSize);
    } catch (err) {
      console.warn('Logo draw error during recomposition:', err);
    }
    // Update entry.imageData
    const recomposedUrl = offCanvas.toDataURL('image/jpeg', 0.9);
    entry.imageData = recomposedUrl;
    // Save logs back
    const logs = getLogs();
    const idx = logs.findIndex(l => l.id === entry.id);
    if (idx !== -1) {
      logs[idx] = entry;
      saveLogs(logs);
    }
  } catch (err) {
    console.error('Error recomposing image:', err);
  }
}

/**
 * Export a label for a single log entry. The label includes the
 * sequence number, product name, lot number, meter value, gross
 * weight, tare weight and net weight. When invoked, the user can
 * optionally modify these values before generating the label. After
 * editing, the function updates the entry, recomposes the image to
 * reflect changes, saves the updated logs, and then creates a PDF
 * containing four identical labels on an A4 page (2 columns x 2 rows).
 * The PDF is automatically downloaded to the user's device.
 *
 * @param {string} id - The ID of the log entry to export as label.
 */
async function exportLabelById(id) {
  try {
    const logs = getLogs();
    const index = logs.findIndex(l => l.id === id);
    if (index === -1) return;
    const entry = logs[index];
    // Prompt the user to adjust label fields before printing. If the
    // prompt is cancelled, keep the existing value.
    const editedProduct = prompt('Tên sản phẩm trên tem', entry.productName);
    if (editedProduct === null) return;
    const editedLot = prompt('Số lô trên tem', entry.lotNumber);
    if (editedLot === null) return;
    const editedGross = prompt('Trọng lượng tổng (kg) trên tem', entry.grossWeight);
    if (editedGross === null) return;
    const editedTare = prompt('Trọng lượng bì (kg) trên tem', entry.tareWeight);
    if (editedTare === null) return;
    const editedNet = prompt('Trọng lượng tinh (kg) trên tem', entry.netWeight);
    if (editedNet === null) return;
    // Meter prompt: display existing meter in mm (e.g. 60000) or custom.
    const currentMeter = entry.meters || '';
    const editedMeter = prompt('Số mét (nhập 60000 cho 60.000 m, 60500 cho 60.500 m hoặc giá trị khác)', currentMeter);
    if (editedMeter === null) return;
    // Update entry with edited values.
    entry.productName = editedProduct.trim();
    entry.lotNumber = editedLot.trim();
    entry.grossWeight = editedGross.trim();
    entry.tareWeight = editedTare.trim();
    entry.netWeight = editedNet.trim();
    entry.meters = editedMeter.trim();
    // Save updated log and recompose image to reflect edited data.
    logs[index] = entry;
    saveLogs(logs);
    await recomposeImageForLog(entry);
    // After saving, refresh history table if we're on the same date
    const logsForDate = filterLogsByDate(historyDateInput.value);
    renderHistoryTable(logsForDate);
    // Prepare meter display string for label.
    let meterLabel = '';
    if (entry.meters === '60000') {
      meterLabel = '60.000 m';
    } else if (entry.meters === '60500') {
      meterLabel = '60.500 m';
    } else if (entry.meters && entry.meters !== 'none') {
      meterLabel = entry.meters + ' m';
    }
    // Use jsPDF to create a PDF for labels (A4 portrait). Each page
    // contains four identical labels arranged in 2x2 grid. Adjust
    // margins and cell sizes to fit the labels neatly.
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    // A4 dimensions in mm: 210 x 297
    const pageWidth = 210;
    const pageHeight = 297;
    // Define margins and label size
    const margin = 10;
    const gap = 5;
    const labelWidth = (pageWidth - 2 * margin - gap) / 2;
    const labelHeight = (pageHeight - 2 * margin - gap) / 2;
    // Prepare label content drawing function
    const drawLabel = (x, y) => {
      // Draw border
      doc.setLineWidth(0.3);
      doc.rect(x, y, labelWidth, labelHeight);
      // Logo
      const logoSize = 15; // mm
      const logoX = x + 3;
      const logoY = y + 3;
      try {
        doc.addImage(COMPANY_LOGO, 'JPEG', logoX, logoY, logoSize, logoSize);
      } catch (err) {
        console.warn('Label logo draw error:', err);
      }
      // Text positions
      let textY = y + 8; // initial line height after logo
      const lineHeight = 6;
      doc.setFontSize(10);
      doc.setFont('Helvetica', 'bold');
      // Sequence and product name
      doc.text(`STT: ${entry.seq}`, x + logoSize + 6, textY);
      textY += lineHeight;
      doc.text(`Tên: ${entry.productName}`, x + 3, textY);
      textY += lineHeight;
      doc.text(`Lô: ${entry.lotNumber}`, x + 3, textY);
      textY += lineHeight;
      doc.text(`Số mét: ${meterLabel}`, x + 3, textY);
      textY += lineHeight;
      doc.text(`Tổng: ${entry.grossWeight} kg`, x + 3, textY);
      textY += lineHeight;
      doc.text(`Bì: ${entry.tareWeight || '0'} kg`, x + 3, textY);
      textY += lineHeight;
      doc.text(`Tinh: ${entry.netWeight} kg`, x + 3, textY);
    };
    // Draw four labels on the first (and only) page
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const posX = margin + col * (labelWidth + gap);
        const posY = margin + row * (labelHeight + gap);
        drawLabel(posX, posY);
      }
    }
    // Save PDF file with descriptive name
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
    const safeLot = entry.lotNumber.replace(/[^a-zA-Z0-9]/g, '_');
    const pdfName = `tem_${dateStr}_${safeLot}_${entry.seq}.pdf`;
    doc.save(pdfName);
    exportStatus.textContent = 'Đã xuất tem nhãn.';
    exportStatus.classList.add('status-ok');
  } catch (err) {
    console.error('Error exporting label:', err);
    exportStatus.textContent = 'Lỗi khi xuất tem nhãn.';
    exportStatus.classList.add('status-error');
  }
}

btnViewHistory.addEventListener('click', () => {
  const dateStr = historyDateInput.value;
  const logs = filterLogsByDate(dateStr);
  renderHistoryTable(logs);
});

// Xoá 1 dòng lịch sử (event delegation)
historyContainer.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const id = btn.dataset.id;
  const action = btn.dataset.action;
  if (!id || !action) return;
  if (action === 'deleteRow') {
    if (!confirm('Bạn có chắc muốn xoá dòng lịch sử này?')) return;
    deleteLogById(id);
    const logs = filterLogsByDate(historyDateInput.value);
    renderHistoryTable(logs);
  } else if (action === 'exportImage') {
    exportImageById(id);
  } else if (action === 'editRow') {
    editLogEntry(id);
  } else if (action === 'printLabel') {
    exportLabelById(id);
  }
});

// Xoá toàn bộ lịch sử ngày đang chọn
btnClearDay.addEventListener('click', () => {
  const dateStr = historyDateInput.value;
  if (!dateStr) return;
  if (!confirm('Xoá toàn bộ lịch sử của ngày ' + dateStr + ' ?')) return;
  clearLogsByDate(dateStr);
  renderHistoryTable([]);
});

// Lần đầu mở, hiển thị lịch sử hôm nay (nếu có)
(function initHistoryFirstLoad() {
  const logs = filterLogsByDate(historyDateInput.value);
  if (logs.length > 0) {
    renderHistoryTable(logs);
  }
})();

// ==========================
// XUẤT PDF LỊCH SỬ (CÓ CỘT FILE ẢNH)
// ==========================
btnExportPDF.addEventListener('click', () => {
  const dateStr = historyDateInput.value;
  const logs = filterLogsByDate(dateStr);

  exportStatus.textContent = '';
  exportStatus.className = 'status-bar';

  // Only include entries that have image data available (created via 'Lưu & Xuất ảnh').
  // In addition, ensure that a meter value exists. Entries without meter
  // values are ignored because grouping by meter is required for PDF export.
  const logsWithImages = logs.filter(l => l.imageData && l.meters);

  if (!logsWithImages || logsWithImages.length === 0) {
    exportStatus.textContent = 'Không có ảnh nào để xuất PDF.';
    exportStatus.classList.add('status-error');
    return;
  }

  try {
    const { jsPDF } = window.jspdf;
    // Create A4 PDF in portrait orientation with mm units
    const doc = new jsPDF('p', 'mm', 'a4');

    // Define layout: 3 columns x 3 rows per page with margins
    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 10;
    const cols = 3;
    const rows = 3;
    const cellWidth = (pageWidth - 2 * margin) / cols;
    const cellHeight = (pageHeight - 2 * margin) / rows;

    // Group logs by meter value. Convert numeric strings to descriptive keys to
    // control the order (60.000 m then 60.500 m). Each group will be
    // processed separately to cluster images by metre type on pages.
    const groups = {
      '60000': logsWithImages.filter(l => l.meters === '60000'),
      '60500': logsWithImages.filter(l => l.meters === '60500')
    };

    let firstImage = true;
    let imageCount = 0;
    // Iterate over each meter group
    for (const meterKey of Object.keys(groups)) {
      const groupLogs = groups[meterKey];
      if (groupLogs.length === 0) continue;
      // Sort group by sequence number ascending to maintain order
      groupLogs.sort((a,b) => (parseInt(a.seq,10) || 0) - (parseInt(b.seq,10) || 0));
      // Draw images for this meter group
      groupLogs.forEach((log, idx) => {
        const pos = imageCount % (cols * rows);
        const col = pos % cols;
        const row = Math.floor(pos / cols);
        if (pos === 0 && imageCount > 0) {
          doc.addPage();
        }
        const xPos = margin + col * cellWidth;
        const yPos = margin + row * cellHeight;
        try {
          doc.addImage(log.imageData, 'JPEG', xPos, yPos, cellWidth - 2, cellHeight - 2);
          const logoSize = 10;
          // Draw the company logo in the upper‑left corner of the cell instead
          // of the bottom‑right corner. This aligns the branding consistently
          // with the composed image placement.
          doc.addImage(
            COMPANY_LOGO,
            'JPEG',
            xPos + 2,
            yPos + 2,
            logoSize,
            logoSize
          );
        } catch (e) {
          console.warn('Error adding image or logo to PDF:', e);
        }
        imageCount++;
      });
      // After finishing the group, add a summary page. This page lists
      // sequence numbers and sums for gross, tare and net weights.
      doc.addPage();
      const meterLabel = meterKey === '60000' ? '60.000 m' : meterKey === '60500' ? '60.500 m' : meterKey + ' m';
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(`Tổng hợp các lô ${meterLabel}`, 105, 20, { align: 'center' });
      // Compute sequence list and sums
      const seqList = groupLogs.map(l => l.seq).join(', ');
      let totalGross = 0;
      let totalTare = 0;
      let totalNet = 0;
      groupLogs.forEach(l => {
        const g = parseFloat((l.grossWeight || '').toString().replace(',', '.')) || 0;
        const t = parseFloat((l.tareWeight || '').toString().replace(',', '.')) || 0;
        const n = parseFloat((l.netWeight || '').toString().replace(',', '.')) || 0;
        totalGross += g;
        totalTare += t;
        totalNet += n;
      });
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(11);
      let summaryY = 35;
      doc.text(`Các số thứ tự: ${seqList}`, 14, summaryY);
      summaryY += 8;
      doc.text(`Tổng trọng lượng: ${totalGross.toFixed(3)} kg`, 14, summaryY);
      summaryY += 8;
      doc.text(`Tổng trọng lượng bì: ${totalTare.toFixed(3)} kg`, 14, summaryY);
      summaryY += 8;
      doc.text(`Tổng trọng lượng tinh: ${totalNet.toFixed(3)} kg`, 14, summaryY);
    }
    const pdfName = dateStr ? `anh_ghep_${dateStr.replace(/-/g,'')}.pdf` : 'anh_ghep.pdf';
    doc.save(pdfName);
    exportStatus.textContent = `Đã xuất PDF ảnh ghép (${logsWithImages.length} ảnh).`;
    exportStatus.classList.add('status-ok');
  } catch (err) {
    console.error('PDF error:', err);
    exportStatus.textContent = 'Lỗi khi xuất PDF.';
    exportStatus.classList.add('status-error');
  }
});
