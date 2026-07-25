import "./style.css";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";

import {
  categories,
  edgeBands,
  grainLabels,
  materials,
  sides,
  statusLabels,
} from "./data.js";
import {
  clp,
  cutDimensions,
  drawCutPlan,
  formatRut,
  optimize,
  validateRut,
} from "./logic.js";

const app = document.querySelector("#app");
const STORAGE_KEY = "casa-diseno-cotizador-v1";
const steps = [
  ["Proyecto", "Datos obligatorios"],
  ["Material", "Categoría y producto"],
  ["Piezas", "Manual o Excel"],
  ["Tapacantos", "Configuración por lado"],
  ["Optimización", "Plano y subtotales"],
];

function emptyState() {
  return {
    view: "quote",
    step: 0,
    projectId: crypto.randomUUID(),
    project: {
      projectName: "",
      clientName: "",
      rut: "",
      status: "cotizacion",
    },
    categoryId: "",
    materialId: "",
    defaultGrain: "longitudinal",
    pieces: [],
    settings: { kerf: 2, cutRate: 900, bandingRate: 650 },
    importPreview: null,
    message: null,
  };
}

let state = emptyState();
let latestResult = null;

const safe = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const selectedMaterial = () =>
  materials.find((item) => item.id === state.materialId);

function getSavedProjects() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function setSavedProjects(projects) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

function notify(text, type = "success") {
  state.message = { text, type };
  render();
  window.setTimeout(() => {
    if (state.message?.text === text) {
      state.message = null;
      render();
    }
  }, 3200);
}

function validateCurrentStep() {
  if (state.step === 0) {
    if (!state.project.projectName.trim() || !state.project.clientName.trim()) {
      notify("Completa el nombre del proyecto y del cliente.", "error");
      return false;
    }
    if (!validateRut(state.project.rut)) {
      notify("Ingresa un RUT chileno válido.", "error");
      return false;
    }
  }
  if (state.step === 1 && !selectedMaterial()) {
    notify("Selecciona primero una categoría y después un producto.", "error");
    return false;
  }
  if (state.step === 2 && state.pieces.length === 0) {
    notify("Agrega al menos una pieza o importa una planilla Excel.", "error");
    return false;
  }
  return true;
}

function moveStep(delta) {
  if (delta > 0 && !validateCurrentStep()) return;
  state.step = Math.max(0, Math.min(4, state.step + delta));
  render();
}

function saveProject(showMessage = true) {
  if (
    !state.project.projectName.trim() ||
    !state.project.clientName.trim() ||
    !validateRut(state.project.rut) ||
    !selectedMaterial() ||
    state.pieces.length === 0
  ) {
    notify("Faltan datos obligatorios para guardar el proyecto.", "error");
    return false;
  }
  const result = optimize(
    selectedMaterial(),
    state.pieces,
    edgeBands,
    state.settings,
  );
  const saved = getSavedProjects();
  const record = {
    id: state.projectId,
    project: state.project,
    categoryId: state.categoryId,
    materialId: state.materialId,
    defaultGrain: state.defaultGrain,
    pieces: state.pieces,
    settings: state.settings,
    summary: result.summary,
    updatedAt: new Date().toISOString(),
  };
  const index = saved.findIndex((item) => item.id === record.id);
  if (index >= 0) saved[index] = record;
  else saved.unshift(record);
  setSavedProjects(saved);
  if (showMessage) notify("Proyecto guardado correctamente.");
  return true;
}

function edgeOptions(selected = "") {
  const groups = [...new Set(edgeBands.map((item) => item.group))];
  return [
    `<option value="">Sin tapacanto</option>`,
    ...groups.map(
      (group) =>
        `<optgroup label="${group}">${edgeBands
          .filter((item) => item.group === group)
          .map(
            (edge) =>
              `<option value="${edge.id}" ${edge.id === selected ? "selected" : ""}>${edge.sku} · ${edge.name}</option>`,
          )
          .join("")}</optgroup>`,
    ),
  ].join("");
}

function grainIcon(grain) {
  if (grain === "longitudinal") return "⟶";
  if (grain === "transversal") return "⟰";
  return "✣";
}

function shell(content) {
  return `
    <div class="shell">
      <aside class="sidebar">
        <img src="./logo-casa-diseno.png" class="brand-logo" alt="Casa Diseño Multiespacio" />
        <button class="primary sidebar-new" data-action="new">＋ Nueva cotización</button>
        <nav aria-label="Etapas del cotizador">
          ${steps
            .map(
              ([title, subtitle], index) => `
                <button class="step-link ${state.view === "quote" && state.step === index ? "active" : ""}"
                  data-action="step" data-step="${index}" ${index > state.step ? "disabled" : ""}>
                  <span>${index + 1}</span>
                  <b>${title}<small>${subtitle}</small></b>
                </button>`,
            )
            .join("")}
        </nav>
        <button class="step-link ${state.view === "projects" ? "active" : ""}" data-action="projects">
          <span>⌂</span><b>Proyectos<small>Control y estados</small></b>
        </button>
        <p class="sidebar-note">V1 · Cotización, venta y producción</p>
      </aside>
      <main>
        <header class="topbar">
          <div>
            <p class="eyebrow">${state.view === "projects" ? "ADMINISTRACIÓN" : `PASO ${state.step + 1} DE 5`}</p>
            <h1>${state.view === "projects" ? "Proyectos guardados" : steps[state.step][0]}</h1>
          </div>
          ${
            state.view === "quote"
              ? `<div class="status-pill"><i></i>${statusLabels[state.project.status]}</div>`
              : ""
          }
        </header>
        <div class="workspace">${content}</div>
      </main>
      ${
        state.message
          ? `<div class="toast ${state.message.type}">${safe(state.message.text)}</div>`
          : ""
      }
    </div>`;
}

function projectStep() {
  return `
    <section class="hero-card">
      <div>
        <p class="eyebrow">NUEVA SOLICITUD</p>
        <h2>Identifica el trabajo antes de cotizar</h2>
        <p>Estos datos son obligatorios y acompañarán la cotización, el plano y el control posterior.</p>
      </div>
      <div class="hero-mark">01</div>
    </section>
    <section class="card form-card">
      <div class="section-title"><span>1</span><div><h3>Datos del proyecto</h3><p>La cotización comienza en estado Cotización.</p></div></div>
      <div class="form-grid">
        <label>Nombre del proyecto <em>*</em>
          <input data-project="projectName" value="${safe(state.project.projectName)}" placeholder="Ej. Cocina departamento Ñuñoa" />
        </label>
        <label>Nombre del cliente <em>*</em>
          <input data-project="clientName" value="${safe(state.project.clientName)}" placeholder="Nombre o razón social" />
        </label>
        <label>RUT <em>*</em>
          <input data-project="rut" value="${safe(state.project.rut)}" placeholder="12.345.678-5" />
          <small>Se valida módulo 11.</small>
        </label>
        <label>Estado
          <div class="locked-field">● Cotización <span>Estado inicial</span></div>
        </label>
      </div>
    </section>
    ${stepFooter(false, "Continuar a materiales")}
  `;
}

function materialStep() {
  const products = materials.filter((item) => item.categoryId === state.categoryId);
  return `
    <section class="intro-row">
      <div><p class="eyebrow">SELECCIÓN PROGRESIVA</p><h2>Primero categoría, después producto</h2></div>
      <div class="selection-flow"><b class="${state.categoryId ? "done" : ""}">1 Categoría</b><span>→</span><b class="${state.materialId ? "done" : ""}">2 Producto</b></div>
    </section>
    <section class="card">
      <div class="section-title"><span>1</span><div><h3>Categoría del tablero</h3><p>Los listados se muestran de forma progresiva.</p></div></div>
      <div class="category-grid">
        ${categories
          .map(
            (category) => `
              <button class="category ${category.id === state.categoryId ? "selected" : ""}" data-category="${category.id}">
                <strong>${category.icon}</strong><span>${category.name}</span><i>→</i>
              </button>`,
          )
          .join("")}
      </div>
    </section>
    ${
      state.categoryId
        ? `<section class="card reveal">
            <div class="section-title"><span>2</span><div><h3>Producto específico</h3><p>${products.length} alternativas en esta categoría.</p></div></div>
            <div class="product-grid">
              ${products
                .map(
                  (material) => `
                  <button class="product ${material.id === state.materialId ? "selected" : ""}" data-material="${material.id}">
                    <span class="sample" style="background:${material.texture}"></span>
                    <span class="product-copy"><small>${material.brand} · ${material.sku}</small><b>${material.name}</b><em>${material.plateLength} × ${material.plateWidth} × ${material.thickness} mm</em><strong>${clp(material.netPrice)} neto</strong></span>
                    <i>${material.id === state.materialId ? "✓" : "＋"}</i>
                  </button>`,
                )
                .join("")}
            </div>
          </section>`
        : `<div class="empty-hint">Selecciona una categoría para cargar sus productos.</div>`
    }
    ${stepFooter(true, "Continuar a piezas")}
  `;
}

function piecesStep() {
  return `
    <section class="intro-row">
      <div><p class="eyebrow">INGRESO DE PIEZAS</p><h2>Manual o mediante una planilla Excel</h2><p>Las medidas ingresadas son medidas terminadas.</p></div>
      <div class="piece-counter"><strong>${state.pieces.reduce((sum, piece) => sum + piece.quantity, 0)}</strong><span>piezas totales</span></div>
    </section>
    <div class="two-columns">
      <section class="card">
        <div class="section-title"><span>＋</span><div><h3>Agregar pieza</h3><p>Todos los campos marcados son obligatorios.</p></div></div>
        <form id="piece-form" class="piece-form">
          <label>Código <em>*</em><input name="code" required placeholder="P-001" /></label>
          <label>Nombre <em>*</em><input name="name" required placeholder="Costado izquierdo" /></label>
          <label>Largo terminado (mm) <em>*</em><input name="length" type="number" min="1" required placeholder="720" /></label>
          <label>Ancho terminado (mm) <em>*</em><input name="width" type="number" min="1" required placeholder="560" /></label>
          <label>Cantidad <em>*</em><input name="quantity" type="number" min="1" value="1" required /></label>
          <label>Notas<input name="notes" placeholder="Opcional" /></label>
          <div class="grain-field">
            <span>Veta de la pieza</span>
            <div class="grain-options">
              ${["longitudinal", "transversal", "sin-veta"]
                .map(
                  (grain) => `<label class="${grain === state.defaultGrain ? "selected" : ""}"><input type="radio" name="grain" value="${grain}" ${grain === state.defaultGrain ? "checked" : ""}/><b>${grainIcon(grain)}</b><span>${grainLabels[grain]}</span></label>`,
                )
                .join("")}
            </div>
          </div>
          <button class="primary" type="submit">Agregar pieza</button>
        </form>
      </section>
      <section class="card import-card">
        <div class="section-title"><span>⇧</span><div><h3>Importar Excel</h3><p>Se revisan las filas antes de incorporarlas.</p></div></div>
        <label class="dropzone">
          <input type="file" id="excel-file" accept=".xlsx,.xls,.csv" />
          <strong>Seleccionar archivo</strong>
          <span>Excel o CSV · máximo recomendado 1.000 filas</span>
        </label>
        <button class="text-button" data-action="template">↓ Descargar plantilla Excel</button>
        ${
          state.importPreview
            ? `<div class="import-result ${state.importPreview.errors.length ? "warning" : ""}">
                <b>${state.importPreview.rows.length} filas válidas</b>
                <span>${state.importPreview.errors.length} observaciones</span>
                ${
                  state.importPreview.errors.length
                    ? `<ul>${state.importPreview.errors.slice(0, 4).map((error) => `<li>${safe(error)}</li>`).join("")}</ul>`
                    : ""
                }
                <button class="primary small" data-action="confirm-import" ${state.importPreview.rows.length ? "" : "disabled"}>Incorporar filas válidas</button>
              </div>`
            : ""
        }
      </section>
    </div>
    ${piecesTable()}
    ${stepFooter(true, "Configurar tapacantos")}
  `;
}

function piecesTable() {
  if (!state.pieces.length) {
    return `<section class="card empty-state"><span>▦</span><h3>Aún no hay piezas</h3><p>Agrégalas manualmente o importa la plantilla.</p></section>`;
  }
  return `<section class="card table-card">
    <div class="section-title"><span>▦</span><div><h3>Listado de piezas</h3><p>${state.pieces.length} líneas ingresadas.</p></div></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Código / pieza</th><th>Terminada</th><th>Cant.</th><th>Veta</th><th></th></tr></thead>
      <tbody>${state.pieces
        .map(
          (piece) => `<tr><td><b>${safe(piece.code)}</b><span>${safe(piece.name)}</span></td><td>${piece.length} × ${piece.width} mm</td><td>${piece.quantity}</td><td><i class="mini-grain">${grainIcon(piece.grain)}</i>${grainLabels[piece.grain]}</td><td><button class="icon danger" data-action="remove-piece" data-id="${piece.id}" aria-label="Eliminar">×</button></td></tr>`,
        )
        .join("")}</tbody>
    </table></div>
  </section>`;
}

function edgeStep() {
  const material = selectedMaterial();
  const suggested = edgeBands.find((item) => item.id === material?.suggestedEdgeId);
  return `
    <section class="intro-row">
      <div><p class="eyebrow">TERMINACIÓN</p><h2>Tapacantos agrupados por tipo y espesor</h2><p>El espesor seleccionado se descuenta automáticamente de la medida de corte.</p></div>
    </section>
    <section class="card edge-toolbar">
      <div><small>SUGERIDO PARA ${safe(material?.name)}</small><b><i style="background:${suggested?.color}"></i>${suggested?.group} · ${suggested?.name}</b></div>
      <label>Tapacanto masivo<select id="global-edge">${edgeOptions(suggested?.id)}</select></label>
      <button class="secondary" data-action="apply-all">Aplicar a los 4 lados</button>
      <button class="ghost" data-action="clear-edges">Limpiar tapacantos</button>
    </section>
    <div class="edge-list">
      ${state.pieces
        .map((piece) => {
          const cut = cutDimensions(piece, edgeBands);
          return `<article class="card edge-piece">
            <div class="edge-piece-head">
              <div><small>${safe(piece.code)}</small><h3>${safe(piece.name)}</h3><p>Terminada: ${piece.length} × ${piece.width} mm · Cantidad: ${piece.quantity}</p></div>
              <div class="cut-size"><span>MEDIDA DE CORTE</span><b>${cut.cutLength} × ${cut.cutWidth} mm</b></div>
            </div>
            <div class="edge-sides">
              ${sides
                .map(
                  ([side, label]) => `<label><span>${label}</span><select data-piece-edge="${piece.id}" data-side="${side}">${edgeOptions(piece.edges[side])}</select></label>`,
                )
                .join("")}
            </div>
          </article>`;
        })
        .join("")}
    </div>
    ${stepFooter(true, "Optimizar y cotizar")}
  `;
}

function summaryRows(summary) {
  return `
    <div class="summary-row"><span>Tableros <small>${summary.boardCount} placa(s)</small></span><b>${clp(summary.boardSubtotal)}</b></div>
    <div class="summary-row"><span>Tapacantos <small>${summary.edgeMeters.toFixed(2)} m</small></span><b>${clp(summary.edgeSubtotal)}</b></div>
    <div class="summary-row"><span>Servicios de corte <small>${summary.cutCount} cortes</small></span><b>${clp(summary.cuttingSubtotal)}</b></div>
    <div class="summary-row"><span>Servicios de tapacanto</span><b>${clp(summary.bandingSubtotal)}</b></div>
    <div class="summary-row net"><span>Neto</span><b>${clp(summary.net)}</b></div>
    <div class="summary-row"><span>IVA 19 %</span><b>${clp(summary.vat)}</b></div>
    <div class="summary-row total"><span>Total</span><b>${clp(summary.total)}</b></div>
  `;
}

function optimizeStep() {
  const material = selectedMaterial();
  latestResult = optimize(material, state.pieces, edgeBands, state.settings);
  const summary = latestResult.summary;
  return `
    <section class="intro-row">
      <div><p class="eyebrow">RESULTADO</p><h2>Plano de corte longitudinal</h2><p>Los cortes dorados recorren el ancho completo de la placa y se ejecutan primero.</p></div>
      <div class="actions">
        <button class="secondary" data-action="pdf">↓ Descargar PDF</button>
        <button class="primary" data-action="save">Guardar proyecto</button>
      </div>
    </section>
    <div class="metrics">
      <div><span>PLACAS</span><b>${summary.boardCount}</b></div>
      <div><span>APROVECHAMIENTO</span><b>${(100 - summary.waste).toFixed(1)} %</b></div>
      <div><span>DESPERDICIO</span><b>${summary.waste.toFixed(1)} %</b></div>
      <div><span>SIERRA</span><b>${state.settings.kerf} mm</b></div>
    </div>
    ${
      latestResult.warnings.length
        ? `<div class="alert"><b>Revisar piezas:</b> ${latestResult.warnings.map(safe).join(" · ")}</div>`
        : ""
    }
    <div class="result-layout">
      <section class="plans">
        ${latestResult.plates
          .map(
            (plate) => `<article class="card plan-card">
              <header><div><small>HOJA DE CORTE</small><h3>Placa ${plate.index}</h3></div><b>${plate.utilization.toFixed(1)} % utilizado</b></header>
              <div class="canvas-wrap"><canvas id="plan-${plate.index}"></canvas></div>
            </article>`,
          )
          .join("")}
      </section>
      <aside class="quote-side">
        <section class="card summary-card"><p class="eyebrow">RESUMEN ECONÓMICO</p><h3>Subtotales</h3>${summaryRows(summary)}</section>
        <section class="card settings-card">
          <p class="eyebrow">PARÁMETROS</p>
          <label>Sierra (mm)<input type="number" min="0" step="0.1" data-setting="kerf" value="${state.settings.kerf}" /></label>
          <label>Valor por corte<input type="number" min="0" data-setting="cutRate" value="${state.settings.cutRate}" /></label>
          <label>Servicio tapacanto / m<input type="number" min="0" data-setting="bandingRate" value="${state.settings.bandingRate}" /></label>
          <small>Los valores son netos y editables.</small>
        </section>
      </aside>
    </div>
    ${stepFooter(true, null)}
  `;
}

function projectsView() {
  const projects = getSavedProjects().sort(
    (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
  );
  if (!projects.length) {
    return shell(`<section class="card empty-state large"><span>⌂</span><h2>No hay proyectos guardados</h2><p>Completa una cotización y presiona “Guardar proyecto”.</p><button class="primary" data-action="new">Crear cotización</button></section>`);
  }
  return shell(`
    <section class="intro-row"><div><p class="eyebrow">SEGUIMIENTO</p><h2>Cotización → Venta → Producción</h2><p>Cada proyecto conserva piezas, material, tapacantos y último cálculo.</p></div><button class="primary" data-action="new">＋ Nueva cotización</button></section>
    <section class="project-grid">
      ${projects
        .map(
          (item) => `<article class="card project-card">
            <header><span class="status-dot ${item.project.status}"></span><small>${statusLabels[item.project.status]}</small><time>${new Date(item.updatedAt).toLocaleDateString("es-CL")}</time></header>
            <h3>${safe(item.project.projectName)}</h3>
            <p>${safe(item.project.clientName)} · ${safe(item.project.rut)}</p>
            <div><span>Total</span><b>${clp(item.summary?.total)}</b></div>
            <label>Estado<select data-project-status="${item.id}">
              ${Object.entries(statusLabels).map(([value, label]) => `<option value="${value}" ${value === item.project.status ? "selected" : ""}>${label}</option>`).join("")}
            </select></label>
            <button class="secondary" data-action="open-project" data-id="${item.id}">Abrir proyecto</button>
          </article>`,
        )
        .join("")}
    </section>`);
}

function stepFooter(back, nextLabel) {
  return `<footer class="step-footer">
    ${back ? `<button class="ghost" data-action="back">← Volver</button>` : `<span></span>`}
    ${nextLabel ? `<button class="primary" data-action="next">${nextLabel} →</button>` : `<span></span>`}
  </footer>`;
}

function render() {
  if (state.view === "projects") {
    app.innerHTML = projectsView();
    return;
  }
  const views = [projectStep, materialStep, piecesStep, edgeStep, optimizeStep];
  app.innerHTML = shell(views[state.step]());
  if (state.step === 4 && latestResult) {
    requestAnimationFrame(() => {
      const logo = document.querySelector(".brand-logo");
      const drawPlans = () =>
        latestResult.plates.forEach((plate) => {
          const canvas = document.querySelector(`#plan-${plate.index}`);
          if (canvas) {
            drawCutPlan(canvas, plate, selectedMaterial(), edgeBands, logo);
          }
        });
      drawPlans();
      if (logo && !logo.complete) {
        logo.addEventListener("load", drawPlans, { once: true });
      }
    });
  }
}

function addPiece(form) {
  const data = new FormData(form);
  const length = Number(data.get("length"));
  const width = Number(data.get("width"));
  const quantity = Number(data.get("quantity"));
  if (
    !String(data.get("code")).trim() ||
    !String(data.get("name")).trim() ||
    length <= 0 ||
    width <= 0 ||
    quantity <= 0
  ) {
    notify("Revisa los datos obligatorios de la pieza.", "error");
    return;
  }
  state.defaultGrain = String(data.get("grain") || "sin-veta");
  state.pieces.push({
    id: crypto.randomUUID(),
    code: String(data.get("code")).trim(),
    name: String(data.get("name")).trim(),
    length,
    width,
    quantity,
    grain: state.defaultGrain,
    notes: String(data.get("notes") || "").trim(),
    edges: { top: null, right: null, bottom: null, left: null },
  });
  notify("Pieza agregada.");
}

function normalizeHeader(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function pick(row, names) {
  const normalized = Object.fromEntries(
    Object.entries(row).map(([key, value]) => [normalizeHeader(key), value]),
  );
  return names.map(normalizeHeader).map((name) => normalized[name]).find((value) => value !== undefined);
}

async function importExcel(file) {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer);
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
      defval: "",
    });
    const valid = [];
    const errors = [];
    rows.forEach((row, index) => {
      const code = String(pick(row, ["codigo", "código", "code"]) || "").trim();
      const name = String(pick(row, ["nombre", "pieza", "name"]) || "").trim();
      const length = Number(pick(row, ["largo", "length"]));
      const width = Number(pick(row, ["ancho", "width"]));
      const quantity = Number(pick(row, ["cantidad", "qty"]));
      const rawGrain = normalizeHeader(pick(row, ["veta", "grain"]) || "sin-veta");
      const grain = rawGrain.startsWith("long")
        ? "longitudinal"
        : rawGrain.startsWith("trans")
          ? "transversal"
          : "sin-veta";
      if (!code || !name || length <= 0 || width <= 0 || quantity <= 0) {
        errors.push(`Fila ${index + 2}: faltan código, nombre, medidas o cantidad.`);
        return;
      }
      valid.push({
        id: crypto.randomUUID(),
        code,
        name,
        length,
        width,
        quantity,
        grain,
        notes: String(pick(row, ["notas", "nota", "notes"]) || ""),
        edges: { top: null, right: null, bottom: null, left: null },
      });
    });
    state.importPreview = { rows: valid, errors };
    render();
  } catch {
    notify("No fue posible leer el archivo. Revisa el formato.", "error");
  }
}

function downloadTemplate() {
  const sheet = XLSX.utils.json_to_sheet([
    {
      codigo: "P-001",
      nombre: "Costado izquierdo",
      largo: 720,
      ancho: 560,
      cantidad: 2,
      veta: "longitudinal",
      notas: "Ejemplo",
    },
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Piezas");
  XLSX.writeFile(workbook, "Plantilla_Piezas_Casa_Diseno.xlsx");
}

function exportPdf() {
  if (!latestResult?.plates.length) {
    notify("No hay placas para exportar.", "error");
    return;
  }
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  latestResult.plates.forEach((plate, index) => {
    if (index > 0) pdf.addPage("a4", "landscape");
    const canvas = document.querySelector(`#plan-${plate.index}`);
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 7, 7, 283, 193);
  });
  pdf.save(
    `Plano_Corte_${state.project.projectName.replace(/[^a-z0-9]+/gi, "_") || "Proyecto"}.pdf`,
  );
}

app.addEventListener("submit", (event) => {
  if (event.target.id !== "piece-form") return;
  event.preventDefault();
  addPiece(event.target);
});

app.addEventListener("input", (event) => {
  const target = event.target;
  if (target.dataset.project) {
    state.project[target.dataset.project] = target.value;
  }
});

app.addEventListener("change", (event) => {
  const target = event.target;
  if (target.dataset.project === "rut") {
    state.project.rut = formatRut(target.value);
    target.value = state.project.rut;
  }
  if (target.id === "excel-file" && target.files?.[0]) {
    importExcel(target.files[0]);
  }
  if (target.dataset.pieceEdge) {
    const piece = state.pieces.find((item) => item.id === target.dataset.pieceEdge);
    if (piece) piece.edges[target.dataset.side] = target.value || null;
    render();
  }
  if (target.dataset.setting) {
    state.settings[target.dataset.setting] = Math.max(0, Number(target.value) || 0);
    render();
  }
  if (target.dataset.projectStatus) {
    const saved = getSavedProjects();
    const project = saved.find((item) => item.id === target.dataset.projectStatus);
    if (project) {
      project.project.status = target.value;
      project.updatedAt = new Date().toISOString();
      setSavedProjects(saved);
      render();
    }
  }
});

app.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const action = button.dataset.action;
  if (button.dataset.category) {
    state.categoryId = button.dataset.category;
    if (selectedMaterial()?.categoryId !== state.categoryId) state.materialId = "";
    render();
    return;
  }
  if (button.dataset.material) {
    state.materialId = button.dataset.material;
    render();
    return;
  }
  if (action === "next") moveStep(1);
  if (action === "back") moveStep(-1);
  if (action === "new") {
    state = emptyState();
    render();
  }
  if (action === "projects") {
    state.view = "projects";
    render();
  }
  if (action === "step") {
    state.view = "quote";
    state.step = Number(button.dataset.step);
    render();
  }
  if (action === "remove-piece") {
    state.pieces = state.pieces.filter((piece) => piece.id !== button.dataset.id);
    render();
  }
  if (action === "template") downloadTemplate();
  if (action === "confirm-import" && state.importPreview) {
    state.pieces.push(...state.importPreview.rows);
    state.importPreview = null;
    notify("Filas válidas incorporadas.");
  }
  if (action === "apply-all") {
    const edgeId = document.querySelector("#global-edge")?.value || null;
    state.pieces.forEach((piece) => {
      piece.edges = { top: edgeId, right: edgeId, bottom: edgeId, left: edgeId };
    });
    render();
  }
  if (action === "clear-edges") {
    state.pieces.forEach((piece) => {
      piece.edges = { top: null, right: null, bottom: null, left: null };
    });
    render();
  }
  if (action === "save") saveProject();
  if (action === "pdf") exportPdf();
  if (action === "open-project") {
    const item = getSavedProjects().find((project) => project.id === button.dataset.id);
    if (item) {
      state = {
        ...emptyState(),
        ...item,
        project: { ...item.project },
        pieces: item.pieces.map((piece) => ({
          ...piece,
          edges: { ...piece.edges },
        })),
        view: "quote",
        step: 4,
      };
      render();
    }
  }
});

render();
