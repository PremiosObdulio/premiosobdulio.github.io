/* ============================================
   PREMIOS OBDULIO & FRIENDS — detalles visuales
   Aquí no hay nada de votos ni de Firebase (eso está en script.js).
============================================ */

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

/* ---------- Menú: marcar la sección visible ---------- */
const secciones = $$(".seccion");

function marcarSeccion() {
  const visible = secciones.find(s => s.id !== "login" && getComputedStyle(s).display !== "none");
  $$("[data-ir]").forEach(b => {
    if (visible && b.dataset.ir === visible.id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
}

const vigia = new MutationObserver(marcarSeccion);
secciones.forEach(s => vigia.observe(s, { attributes: true, attributeFilter: ["style"] }));
marcarSeccion();

/* ---------- Menú a pantalla completa en móvil ---------- */
const menuBtn = $("#menuBtn");

function abrirMenu(abierto) {
  document.body.classList.toggle("menu-abierto", abierto);
  menuBtn.setAttribute("aria-expanded", String(abierto));
  menuBtn.textContent = abierto ? "Cerrar" : "Menú";
}

menuBtn.addEventListener("click", () => abrirMenu(!document.body.classList.contains("menu-abierto")));
$$("#menu button, .logo").forEach(b => b.addEventListener("click", () => abrirMenu(false)));

/* ---------- Contadores de la portada ---------- */
$$("[data-contar]").forEach(el => {
  el.textContent = $$("." + el.dataset.contar).length;
});

/* ---------- Título dentro de las ventanas ---------- */
$$(".participante").forEach(p => p.addEventListener("click", () => {
  $("#modalNombre").textContent = $("h3", p).textContent.trim();
}));
$$(".categoria").forEach(c => c.addEventListener("click", () => {
  $("#modalNombreCategoria").textContent = $("h3", c).textContent.trim();
}));

/* ---------- Teclado: Escape cierra, Enter/espacio abre o vota ---------- */
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    $$(".modal").forEach(m => { m.style.display = "none"; });
    abrirMenu(false);
  }
  const esTarjeta = e.target.matches?.(".participante, .categoria, .nominado");
  if (esTarjeta && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    e.target.click();
  }
});

$$(".participante, .categoria").forEach(t => {
  t.tabIndex = 0;
  t.setAttribute("role", "button");
});

/* ---------- Buscador de categorías ---------- */
const limpiar = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

$("#buscarCategoria").addEventListener("input", e => {
  const texto = limpiar(e.target.value);
  let hay = 0;
  $$(".categoria").forEach(c => {
    const coincide = limpiar($("h3", c).textContent).includes(texto);
    c.hidden = !coincide;
    if (coincide) hay++;
  });
  $("#gridCategorias").classList.toggle("filtrando", texto !== "");
  $("#sinCategorias").hidden = hay > 0;
});

/* ---------- Progreso de la votación ---------- */
const votos = $("#votacionWrapper");

function pintarProgreso() {
  const grupos = $$(".grid-nominados", votos);
  $("#votacionVacia").hidden = grupos.length > 0;
  $(".barra-voto").hidden = grupos.length === 0;
  const hechos = grupos.filter(g => g.classList.contains("completa")).length;
  $("#progresoTexto").textContent = `${hechos} de ${grupos.length}`;
  $("#progresoBarra").style.transform = `scaleX(${grupos.length ? hechos / grupos.length : 0})`;
  $$(".nominado", votos).forEach(n => n.setAttribute("aria-pressed", String(n.classList.contains("selected"))));
}

new MutationObserver(pintarProgreso)
  .observe(votos, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
pintarProgreso();

/* ---------- Foco de luz que sigue al ratón en la portada ---------- */
const hero = $("#inicio");
if (matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) {
  hero.addEventListener("pointermove", e => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--x", `${e.clientX - r.left}px`);
    hero.style.setProperty("--y", `${e.clientY - r.top}px`);
  });
}

/* ---------- Textos que dependen del contenido ---------- */
const hayCategorias = $$(".categoria").length > 0;
$("#categoriasVacias").hidden = hayCategorias;
$(".buscador").hidden = !hayCategorias;
