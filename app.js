const fileInput = document.getElementById("fileInput");
const addImagesButton = document.getElementById("addImagesButton");
const addMoreButton = document.getElementById("addMoreButton");
const emptyState = document.getElementById("emptyState");
const editor = document.getElementById("editor");
const imageGrid = document.getElementById("imageGrid");
const imageCount = document.getElementById("imageCount");
const dropZone = document.getElementById("dropZone");
const downloadButton = document.getElementById("downloadButton");
const finishButton = document.getElementById("finishButton");
const editButton = document.getElementById("editButton");
const finalStep = document.getElementById("finalStep");
const finalOrder = document.getElementById("finalOrder");
const status = document.getElementById("status");
const finalStatus = document.getElementById("finalStatus");
const pageSize = document.getElementById("pageSize");
const orientation = document.getElementById("orientation");
const margin = document.getElementById("margin");
const suggestionText = document.getElementById("suggestionText");
const applySuggestionButton = document.getElementById("applySuggestionButton");

let images = [];
let draggedId = null;
let finalDraggedId = null;
let suggestion = null;

addImagesButton.addEventListener("click", () => fileInput.click());
addMoreButton.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", (event) => {
  addFiles(event.target.files);
  event.target.value = "";
});

["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("drag-over");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("drag-over");
  });
});

dropZone.addEventListener("drop", (event) => {
  addFiles(event.dataTransfer.files);
});

async function addFiles(fileList) {
  const files = Array.from(fileList).filter((file) => file.type.startsWith("image/"));

  if (!files.length) {
    setStatus("يرجى اختيار صور بصيغة JPG أو PNG أو WEBP.");
    return;
  }

  setStatus("جارٍ تحميل الصور...");

  for (const file of files) {
    try {
      const dataUrl = await readFile(file);
      const dimensions = await getDimensions(dataUrl);
      images.push({
        id: createId(),
        name: file.name,
        dataUrl,
        width: dimensions.width,
        height: dimensions.height,
        rotation: 0,
      });
    } catch {
      setStatus(`تعذّر فتح الصورة: ${file.name}`);
    }

  }

  render();
  setStatus(images.length ? "" : "تعذّر فتح الصور المختارة.");
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `image-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function getDimensions(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = reject;
    image.src = dataUrl;
  });
}

function render() {
  emptyState.hidden = images.length > 0;
  if (finalStep.hidden) {
    editor.hidden = images.length === 0;
  }
  imageCount.textContent = `${images.length} ${images.length === 1 ? "صورة" : "صور"}`;
  updateSuggestion();
  imageGrid.replaceChildren();

  images.forEach((image, index) => {
    const card = document.createElement("article");
    card.className = "image-card";
    card.draggable = true;
    card.dataset.id = image.id;

    const preview = document.createElement("img");
    preview.src = image.dataUrl;
    preview.alt = image.name;
    preview.style.transform = `rotate(${image.rotation}deg)`;

    const number = document.createElement("span");
    number.className = "card-number";
    number.textContent = index + 1;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const rotateButton = makeActionButton("تدوير", () => {
      image.rotation = (image.rotation + 90) % 360;
      render();
    });

    const removeButton = makeActionButton("حذف", () => {
      images = images.filter((item) => item.id !== image.id);
      render();
      setStatus("");
    });
    removeButton.classList.add("remove");

    actions.append(rotateButton, removeButton);
    card.append(preview, number, actions);
    imageGrid.append(card);

    card.addEventListener("dragstart", () => {
      draggedId = image.id;
      card.classList.add("dragging");
    });

    card.addEventListener("dragend", () => {
      draggedId = null;
      card.classList.remove("dragging");
    });

    card.addEventListener("dragover", (event) => event.preventDefault());
    card.addEventListener("drop", (event) => {
      event.preventDefault();
      reorderImages(draggedId, image.id);
    });
  });
}

function updateSuggestion() {
  const portraitImages = images.filter((image) => image.height > image.width);
  const landscapeImages = images.filter((image) => image.width > image.height);

  if (portraitImages.length > landscapeImages.length) {
    suggestion = { orientation: "portrait", margin: "20" };
    suggestionText.textContent =
      "معظم صورك عمودية. الاتجاه العمودي والهامش المتوسط يعطيان نتيجة أنظف.";
  } else if (landscapeImages.length > portraitImages.length) {
    suggestion = { orientation: "landscape", margin: "10" };
    suggestionText.textContent =
      "معظم صورك أفقية. الاتجاه الأفقي والهامش الصغير يحافظان على تفاصيلها.";
  } else {
    suggestion = { orientation: "portrait", margin: "20" };
    suggestionText.textContent =
      "صورك متنوعة. الاتجاه العمودي مناسب للتجميع والتشارك.";
  }

  applySuggestionButton.hidden = false;
}

function makeActionButton(label, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}

function reorderImages(fromId, toId) {
  if (!fromId || fromId === toId) return;

  const fromIndex = images.findIndex((image) => image.id === fromId);
  const toIndex = images.findIndex((image) => image.id === toId);
  const [moved] = images.splice(fromIndex, 1);
  images.splice(toIndex, 0, moved);
  render();
}

finishButton.addEventListener("click", showFinalStep);
editButton.addEventListener("click", showEditor);
downloadButton.addEventListener("click", createPdf);

applySuggestionButton.addEventListener("click", () => {
  if (!suggestion) return;
  orientation.value = suggestion.orientation;
  margin.value = suggestion.margin;
  setStatus("تم تطبيق الاقتراح الذكي.");
});

function showFinalStep() {
  editor.hidden = true;
  finalStep.hidden = false;
  finalStatus.textContent = "";
  renderFinalOrder();
  finalStep.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showEditor() {
  finalStep.hidden = true;
  editor.hidden = false;
  finalStatus.textContent = "";
  editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderFinalOrder() {
  finalOrder.replaceChildren();

  images.forEach((image, index) => {
    const item = document.createElement("article");
    item.className = "final-order-item";
    item.draggable = true;
    item.dataset.id = image.id;

    const preview = document.createElement("img");
    preview.src = image.dataUrl;
    preview.alt = image.name;
    preview.style.transform = `rotate(${image.rotation}deg)`;

    const details = document.createElement("div");
    details.className = "final-order-details";
    const title = document.createElement("strong");
    title.textContent = `صفحة ${index + 1}`;
    const name = document.createElement("span");
    name.textContent = image.name;
    details.append(title, name);

    const controls = document.createElement("div");
    controls.className = "order-controls";
    const earlier = makeActionButton("↑", () => moveImage(index, -1));
    const later = makeActionButton("↓", () => moveImage(index, 1));
    earlier.disabled = index === 0;
    later.disabled = index === images.length - 1;
    earlier.setAttribute("aria-label", `نقل ${image.name} إلى صفحة سابقة`);
    later.setAttribute("aria-label", `نقل ${image.name} إلى صفحة لاحقة`);
    controls.append(earlier, later);

    item.append(preview, details, controls);
    finalOrder.append(item);

    item.addEventListener("dragstart", () => {
      finalDraggedId = image.id;
      item.classList.add("dragging");
    });

    item.addEventListener("dragend", () => {
      finalDraggedId = null;
      item.classList.remove("dragging");
    });

    item.addEventListener("dragover", (event) => event.preventDefault());
    item.addEventListener("drop", (event) => {
      event.preventDefault();
      reorderImages(finalDraggedId, image.id);
      renderFinalOrder();
    });
  });
}

function moveImage(index, direction) {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= images.length) return;
  [images[index], images[targetIndex]] = [images[targetIndex], images[index]];
  render();
  renderFinalOrder();
}

async function createPdf() {
  if (!window.jspdf?.jsPDF) {
    finalStatus.textContent =
      "تعذّر تحميل مكتبة PDF. تحقق من الاتصال بالإنترنت وحاول مجدداً.";
    return;
  }

  downloadButton.disabled = true;
  finalStatus.textContent = "جارٍ إنشاء ملف PDF...";

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: orientation.value,
      unit: "mm",
      format: pageSize.value,
      compress: true,
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const pageMargin = Number(margin.value);

    for (let index = 0; index < images.length; index += 1) {
      if (index > 0) doc.addPage();

      const image = images[index];
      const normalized = await normalizeImage(image);
      const rotated = image.rotation % 180 !== 0;
      const imageWidth = rotated ? image.height : image.width;
      const imageHeight = rotated ? image.width : image.height;
      const availableWidth = pageWidth - pageMargin * 2;
      const availableHeight = pageHeight - pageMargin * 2;
      const scale = Math.min(availableWidth / imageWidth, availableHeight / imageHeight);
      const drawWidth = imageWidth * scale;
      const drawHeight = imageHeight * scale;
      const x = (pageWidth - drawWidth) / 2;
      const y = (pageHeight - drawHeight) / 2;

      doc.addImage(normalized, "JPEG", x, y, drawWidth, drawHeight);
    }

    doc.save("صور-الى-pdf.pdf");
    finalStatus.textContent = "تم إنشاء ملف PDF وتنزيله.";
  } catch (error) {
    console.error(error);
    finalStatus.textContent = "حدث خطأ أثناء إنشاء PDF. حاول مرة أخرى.";
  } finally {
    downloadButton.disabled = false;
  }
}

function normalizeImage(image) {
  return new Promise((resolve, reject) => {
    const source = new Image();
    source.onload = () => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("لا يدعم المتصفح معالجة الصور."));
        return;
      }
      const rotation = image.rotation;
      const swap = rotation % 180 !== 0;

      canvas.width = swap ? source.naturalHeight : source.naturalWidth;
      canvas.height = swap ? source.naturalWidth : source.naturalHeight;
      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate((rotation * Math.PI) / 180);
      context.drawImage(source, -source.naturalWidth / 2, -source.naturalHeight / 2);

      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };
    source.onerror = reject;
    source.src = image.dataUrl;
  });
}

function setStatus(message) {
  status.textContent = message;
}
