/* ============================================
   PREMIOS OBDULIO & FRIENDS — login, votos y resultados
============================================ */
import {
  el, prepararResultados, pintarResultados, votosDeEjemplo, VOTOS_POR_CATEGORIA, unirVotos, separarVotos, enLetras
} from "./resultados.js?v=12";
import { crearPaso, montarPasos, irAPaso, trasVotar } from "./votar.js?v=12";

// Enlace de la hoja de Google donde se guardan los votos (termina en /exec).
// Si está vacío, la web va en modo prueba: los votos se quedan en este navegador.
const URL_HOJA = "";

async function pedirALaHoja(accion, datos = {}) {
  const respuesta = await fetch(URL_HOJA, {
    method: "POST",
    body: JSON.stringify({
      accion,
      usuario: localStorage.getItem("usuarioLogueado"),
      clave: localStorage.getItem("claveObdulio"),
      ...datos
    })
  });
  const json = await respuesta.json();
  if (json.error) throw new Error(json.error);
  return json.votos;
}

/* ============================
   COLLAGE LOGIN
============================ */
(function () {
  const IMAGES = Array.from({ length: 73 }, (_, i) => `fotos/tiras/${i + 1}.jpg`);   // fotos del mural del login (se eligen 35 al azar)

  const cont = document.getElementById('loginCollage');
  if (!cont) return;

  // Barajar las fotos
  for (let i = IMAGES.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [IMAGES[i], IMAGES[j]] = [IMAGES[j], IMAGES[i]];
  }

  // Crear figuras
  IMAGES.slice(0, 35).forEach(src => {
    const fig = document.createElement('figure');
    fig.className = 'tile';
    const rot = (Math.random() * 6 - 3).toFixed(1);
    fig.style.setProperty('--r', rot + 'deg');

    const crop = document.createElement('div');
    crop.className = 'crop';

    const img = new Image();
    img.src = src;
    img.alt = '';

    crop.appendChild(img);
    fig.appendChild(crop);
    cont.appendChild(fig);
  });
})();

/* ============================
   LOGIN + USUARIOS PERMITIDOS
============================ */
// Participantes. Con la hoja conectada (URL_HOJA) las contraseñas van en la hoja, no aquí.
const loginMap = {
  // Se entra con el nombre de verdad; en el reparto y al votar sale el mote.
  // PROVISIONAL: fotos con emoji y contraseñas aquí mientras no haya hoja de Google.
  "Ana": { mote: "José Antonia", clave: "poli7", foto: "fotos/participantes/ana.jpg", avatar: "fotos/participantes/caras/ana.jpg" },
  "La Luci": { mote: "Roberta", clave: "basket3", foto: "fotos/participantes/la-luci.jpg", avatar: "fotos/participantes/caras/la-luci.jpg" },
  "Marta": { mote: "Isidora", clave: "barba5", foto: "fotos/participantes/marta.jpg", avatar: "fotos/participantes/caras/marta.jpg" },
  "Lucía": { mote: "Asier", clave: "anillo8", foto: "fotos/participantes/lucia.jpg", avatar: "fotos/participantes/caras/lucia.jpg" },
  "Laura Dueñas": { mote: "Gon", clave: "morros4", foto: "fotos/participantes/laura-duenas.jpg", avatar: "fotos/participantes/caras/laura-duenas.jpg" },
  "Nuria": { mote: "Juanilla", clave: "flamenca6", foto: "fotos/participantes/nuria.jpg", avatar: "fotos/participantes/caras/nuria.jpg" },
  "Laura Moreno": { mote: "Calamara", clave: "calamar2", foto: "fotos/participantes/laura-moreno.jpg", avatar: "fotos/participantes/caras/laura-moreno.jpg" },
  "Claudia": { mote: "María Porras", clave: "cigarro9", foto: "fotos/participantes/claudia.jpg", avatar: "fotos/participantes/caras/claudia.jpg" },
  "Irene": { mote: "Miguelita", clave: "lengua1", foto: "fotos/participantes/irene.jpg", avatar: "fotos/participantes/caras/irene.jpg" }
};

/* ============================
   PINTAR PERFIL EN CABECERA
============================ */
function mostrarPerfil(nombre) {
  const info = loginMap[nombre] || {};
  document.getElementById("nombreUsuario").textContent = nombre;
  document.getElementById("avatarUsuario").src = info.avatar || "fotos/logo-obdulio.svg";
  document.getElementById("perfilUsuario").style.display = "flex";
}

/* ============================
   LOGIN: primero eliges tu cara, luego pones tu clave
============================ */
function elegirCara(nombre) {
  const info = loginMap[nombre];
  document.getElementById("loginUser").value = info ? nombre : "";
  document.getElementById("loginPass").value = "";
  document.getElementById("loginError").style.display = "none";
  document.getElementById("loginElegir").hidden = Boolean(info);
  document.getElementById("loginClave").hidden = !info;
  if (!info) return;
  document.getElementById("elegidoFoto").src = info.avatar;
  document.getElementById("elegidoNombre").textContent = nombre;
  document.getElementById("loginPass").focus();
}

Object.entries(loginMap).forEach(([nombre, info]) => {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "cara";
  const foto = new Image();
  foto.src = info.avatar;
  foto.alt = "";
  const texto = document.createElement("span");
  texto.textContent = nombre;
  boton.append(foto, texto);
  boton.addEventListener("click", () => elegirCara(nombre));
  document.getElementById("loginCaras").append(boton);
});

document.getElementById("loginCambiar").addEventListener("click", () => {
  const antes = Object.keys(loginMap).indexOf(document.getElementById("loginUser").value);
  elegirCara(null);
  document.querySelectorAll(".cara")[antes]?.focus();
});

document.getElementById("loginVer").addEventListener("click", (e) => {
  const campo = document.getElementById("loginPass");
  const ver = campo.type === "password";
  campo.type = ver ? "text" : "password";
  e.currentTarget.textContent = ver ? "Ocultar" : "Ver";
});

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nombre = document.getElementById("loginUser").value;
  const campo = document.getElementById("loginPass");
  const error = document.getElementById("loginError");
  const boton = document.getElementById("btnLogin");
  const clave = campo.value.trim().toLowerCase();
  if (!loginMap[nombre] || boton.disabled) return;

  error.style.display = "none";
  boton.disabled = true;
  boton.textContent = "Entrando…";
  let fallo = "";
  try {
    if (URL_HOJA) await pedirALaHoja("misVotos", { usuario: nombre, clave });
    else if (clave !== String(loginMap[nombre].clave || "").toLowerCase()) throw new Error("CLAVE");
  } catch (err) {
    fallo = err.message === "CLAVE"
      ? "Esa no es tu contraseña. Prueba otra vez."
      : "No se ha podido conectar. Mira tu internet y prueba otra vez.";
  }
  boton.disabled = false;
  boton.textContent = "Entrar a la gala";

  if (fallo) {
    error.textContent = fallo;
    error.style.display = "block";
    campo.select();
    return;
  }

  localStorage.setItem("usuarioLogueado", nombre);
  localStorage.setItem("claveObdulio", clave);
  mostrarPerfil(nombre);
  controlarAccesoResultados();
  document.getElementById("login").style.display = "none";
  document.getElementById("appContent").style.display = "block";
  mostrarSeccion("inicio");
  window.actualizarEstadoBotonVotacion?.()?.catch?.(console.error);
});

/* ============================
   CONTROL DE ACCESO 
============================ */
// Administradores: los únicos que ven los resultados
const ADMINS = [];   // PENDIENTE: nombres de quienes pueden ver los resultados

function esAdmin() {
  return ADMINS.includes(localStorage.getItem("usuarioLogueado"));
}

function controlarAccesoResultados() {
  document.getElementById("btnResultados").hidden = !esAdmin();
}

/* ============================
   UTILIDADES LOGOUT
============================ */
function closeAllModalsAndMedia() {
  const modals = [
    document.getElementById("modalParticipante"),
    document.getElementById("modalCategoria"),
    document.getElementById("videoLightbox")
  ];
  modals.forEach(m => { if (m) m.style.display = "none"; });

  const v = document.getElementById("lightboxVideo");
  if (v) {
    try { v.pause(); } catch {}
    v.removeAttribute("src");
    v.removeAttribute("poster");
    v.load?.();
  }

  document.body.style.overflow = "";
}

function stopAllInlineVideos(scope = document) {
  scope.querySelectorAll("video").forEach(vid => {
    try { vid.pause(); } catch {}
    const src = vid.getAttribute("src");
    if (src) {
      vid.removeAttribute("src");
      vid.load?.();
    }
  });
}

function hideAllSectionsExceptLogin() {
  document.querySelectorAll(".seccion").forEach(s => s.style.display = "none");

  const login = document.getElementById("login");
  login.style.display = "block";

  elegirCara(null);
}

function resetUrlAndScroll() {
  if (history.pushState) {
    const clean = location.pathname;
    history.pushState(null, "", clean);
  }
  window.scrollTo({ top: 0, behavior: "auto" });
  document.activeElement?.blur?.();
}

/* ============================
   LOGOUT
============================ */
function logout() {
  localStorage.removeItem("usuarioLogueado");
  localStorage.removeItem("claveObdulio");
  _votacionPintada = "";
  pintarVotacion();

  document.getElementById("perfilUsuario").style.display = "none";

  closeAllModalsAndMedia();
  stopAllInlineVideos();

  document.getElementById("appContent").style.display = "none";

  hideAllSectionsExceptLogin();

  resetUrlAndScroll();
}

document.getElementById("perfilUsuario")?.addEventListener("click", () => {
  if (confirm("¿Cerrar sesión?")) logout();
});

/* ============================
   NAVEGACIÓN ENTRE SECCIONES
============================ */
function mostrarSeccion(seccion) {
  const necesitaLogin = !["login","inicio","participantes","categorias"].includes(seccion);
  const user = localStorage.getItem("usuarioLogueado");

  if (necesitaLogin && !user) seccion = "login";

  // mostrar/ocultar cascada imágenes laterales
  const leftHero  = document.querySelector(".hero-marquee.izquierda");
  const rightHero = document.querySelector(".hero-marquee.derecha");

  if (leftHero && rightHero) {
    if (seccion === "inicio") {
      leftHero.style.display = "block";
      rightHero.style.display = "block";
    } else {
      leftHero.style.display = "none";
      rightHero.style.display = "none";
    }
  }

  document.querySelectorAll(".seccion").forEach(s => s.style.display = "none");
  document.getElementById(seccion).style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (seccion === "login") {
    elegirCara(null);
  }

  if (seccion === "resultados") cargarResultados?.();
}

/* ============================
   SESIÓN RECORDADA
============================ */
window.addEventListener("DOMContentLoaded", async () => {
  const user = localStorage.getItem("usuarioLogueado");

  if (user && loginMap[user] && (!URL_HOJA || localStorage.getItem("claveObdulio"))) {
    mostrarPerfil(user);
    controlarAccesoResultados();

    document.getElementById("login").style.display = "none";
    document.getElementById("appContent").style.display = "block";

    mostrarSeccion("inicio");

    if (window.actualizarEstadoBotonVotacion) {
      await window.actualizarEstadoBotonVotacion();
    }
  } else {
    document.getElementById("login").style.display = "block";
    document.getElementById("appContent").style.display = "none";
  }
});


/* ============================
   VIDEO LIGHTBOX — CIERRE HARD
============================ */
window.closeVideoLightboxHard = function () {
  const modal = document.getElementById("videoLightbox");
  const video = document.getElementById("lightboxVideo");
  if (!modal || !video) return;

  try { video.pause(); } catch {}

  video.removeAttribute("src");
  video.removeAttribute("poster");
  video.load?.();

  modal.hidden = true;
  document.body.style.overflow = "";
};

/* ============================
   VIDEO LIGHTBOX — LISTENERS
============================ */
(() => {
  const modal = document.getElementById("videoLightbox");
  if (!modal || modal.dataset.bound) return; 
  modal.dataset.bound = "1";

  const video = document.getElementById("lightboxVideo");

  function closeVideoLightbox() {
    try { video.pause(); } catch {}
    video.removeAttribute("src");
    video.removeAttribute("poster");
    video.load?.();
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  // Cerrar al hacer clic fuera
  modal.addEventListener("click", (e) => {
    if (e.target.id === "videoLightbox") closeVideoLightbox();
  });

  // Evitar cierre al clicar dentro del modal
  modal.querySelector(".video-modal__inner")?.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  // Botón X
  modal.querySelector(".video-modal__close")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeVideoLightbox();
  });

  // Tecla ESC
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeVideoLightbox();
  });
})();
/* ============================================
   EL MONTÓN DE FOTOS SOBRE LA MESA
   Cada pocos segundos cae otra foto encima. Se pueden
   arrastrar y, tocándolas, se ven en grande.
============================================ */
(function () {
  const TOTAL_FOTOS = 73;            // fotos/tiras/1.jpg ... 73.jpg
  const QUITADAS = [];               // numeros que no deben salir, ej: [12, 57]
  const SEGUNDOS_ENTRE_FOTOS = 3.5;  // cada cuanto cae una foto nueva
  const AL_EMPEZAR = 14;             // fotos que hay ya en la mesa
  const MAXIMO = 24;                 // con mas, la de mas abajo se retira despacio

  const TODAS = Array.from({ length: TOTAL_FOTOS }, (_, i) => i + 1)
    .filter(n => !QUITADAS.includes(n))
    .map(n => `fotos/tiras/${n}.jpg`);

  const mesa = document.getElementById("mesaFotos");
  if (!mesa || !TODAS.length) return;

  const cola = TODAS.slice();
  for (let i = cola.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cola[i], cola[j]] = [cola[j], cola[i]];
  }

  let capa = 1;
  const azar = (a, b) => a + Math.random() * (b - a);

  function soltar(src, cayendo) {
    const foto = document.createElement("figure");
    foto.className = "foto-mesa" + (cayendo ? " cayendo" : "");
    foto.style.setProperty("--r", azar(-22, 22).toFixed(1) + "deg");
    foto.style.zIndex = ++capa;
    const img = new Image();
    img.alt = "";
    img.draggable = false;
    img.src = src;
    foto.appendChild(img);
    mesa.appendChild(foto);
    // sitio al azar dentro de la mesa, segun lo que mide la foto
    const oculta = !mesa.clientWidth;   // si aun no se ve, medidas aproximadas
    const anchoF = oculta ? 18 : foto.offsetWidth / mesa.clientWidth * 100;
    const altoF = oculta ? 38 : foto.offsetHeight / mesa.clientHeight * 100;
    // de varios sitios al azar se queda con el mas alejado de las demas, para que se repartan
    const otras = [...mesa.querySelectorAll(".foto-mesa:not(.retirada)")].filter(f => f !== foto)
      .map(f => [parseFloat(f.style.left), parseFloat(f.style.top)]);
    let mejor = null, lejos = -1;
    for (let k = 0; k < 10; k++) {
      const x = azar(1, Math.max(2, 99 - anchoF)), y = azar(1, Math.max(2, 97 - altoF));
      const d = otras.length ? Math.min(...otras.map(([a, b]) => Math.hypot(a - x, (b - y) * 0.7))) : 1;
      if (d > lejos) { lejos = d; mejor = [x, y]; }
    }
    foto.style.left = mejor[0].toFixed(1) + "%";
    foto.style.top = mejor[1].toFixed(1) + "%";
    if (cayendo) foto.addEventListener("animationend", () => foto.classList.remove("cayendo"), { once: true });
    arrastrable(foto, src);

    // si hay demasiadas, la de mas abajo se va despacio y vuelve a la cola
    const todas = [...mesa.querySelectorAll(".foto-mesa:not(.retirada)")];
    if (todas.length > MAXIMO) {
      const abajo = todas.reduce((a, b) => (+a.style.zIndex < +b.style.zIndex ? a : b));
      abajo.classList.add("retirada");
      cola.push(abajo.querySelector("img").getAttribute("src"));
      setTimeout(() => abajo.remove(), 1600);
    }
  }

  function caeOtra() {
    if (document.hidden || !cola.length) return;
    const src = cola.shift();
    const pre = new Image();
    pre.onload = pre.onerror = () => soltar(src, true);
    pre.src = src;
  }

  // Arrastrar con el dedo o el raton; un toque sin mover la abre en grande
  function arrastrable(foto, src) {
    let x0, y0, l0, t0, movida = false;
    foto.addEventListener("pointerdown", e => {
      foto.setPointerCapture(e.pointerId);
      foto.style.zIndex = ++capa;
      foto.classList.add("cogida");
      x0 = e.clientX; y0 = e.clientY; movida = false;
      l0 = foto.offsetLeft; t0 = foto.offsetTop;
    });
    foto.addEventListener("pointermove", e => {
      if (!foto.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.abs(dx) + Math.abs(dy) > 6) movida = true;
      if (!movida) return;
      const maxX = mesa.clientWidth - foto.offsetWidth * 0.5;
      const maxY = mesa.clientHeight - foto.offsetHeight * 0.5;
      foto.style.left = Math.min(Math.max(l0 + dx, -foto.offsetWidth * 0.3), maxX) / mesa.clientWidth * 100 + "%";
      foto.style.top = Math.min(Math.max(t0 + dy, -foto.offsetHeight * 0.3), maxY) / mesa.clientHeight * 100 + "%";
    });
    const soltarla = () => {
      foto.classList.remove("cogida");
      if (!movida) verEnGrande(src);
      movida = true;
    };
    foto.addEventListener("pointerup", soltarla);
    foto.addEventListener("pointercancel", () => foto.classList.remove("cogida"));
  }

  // Foto en grande
  const grande = document.createElement("div");
  grande.className = "foto-grande";
  grande.hidden = true;
  grande.innerHTML = '<img alt=""><button type="button" aria-label="Cerrar">&times;</button>';
  document.body.appendChild(grande);
  function verEnGrande(src) {
    grande.querySelector("img").src = src;
    grande.hidden = false;
  }
  grande.addEventListener("click", () => { grande.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") grande.hidden = true; });

  function iniciar() {
    for (let i = 0; i < AL_EMPEZAR && cola.length; i++) soltar(cola.shift(), false);
    setInterval(caeOtra, SEGUNDOS_ENTRE_FOTOS * 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();


/* ============================================
   CAMBIO DE SECCIÓN
============================================ */
window.mostrarSeccion = async function (seccion) {

  // Bloqueo por login
  const necesitaLogin = !["login","inicio","participantes","categorias"]
    .includes(seccion);
  const user = localStorage.getItem("usuarioLogueado");

  if (necesitaLogin && !user) seccion = "login";
  if (seccion === "resultados" && !esAdmin()) seccion = "inicio";

  // Ocultar todas y mostrar la seleccionada
  document.querySelectorAll(".seccion").forEach(sec => sec.style.display = "none");
  const destino = document.getElementById(seccion);
  if (destino) destino.style.display = "block";

  // Scroll top
  window.scrollTo({ top: 0, behavior: "smooth" });

  // RESULTADOS
  if (seccion === "resultados" && typeof cargarResultados === "function") {
    cargarResultados();
  }

  // TU VOTACIÓN
  if (seccion === "tu-votacion" && typeof cargarTuVotacion === "function") {
    cargarTuVotacion();
  }

  // Estilos especiales para la pestaña "votacion"
  if (seccion === "votacion") {
    document.body.classList.add("tab-votacion");
  } else {
    document.body.classList.remove("tab-votacion");
  }

  // Botón de votar
  if (seccion === "votacion" && window.actualizarEstadoBotonVotacion) {
    await window.actualizarEstadoBotonVotacion();
  }
};
/* ============================================
   TU VOTACIÓN — CARGA DE VOTOS Y NOMINACIONES
============================================ */

async function cargarTuVotacion() {
  const user = localStorage.getItem("usuarioLogueado");
  const sec       = document.getElementById("tu-votacion");
  const boxSimple = document.getElementById("tuVotacion-simple");
  const emptyBox  = document.getElementById("tuVotacion-empty");
  const subtitle  = document.getElementById("tuVotacion-subtitle");

  if (!sec || !boxSimple || !emptyBox) return;

  // Si no hay login → manda a login
  if (!user) {
    subtitle.textContent  = "";
    boxSimple.innerHTML   = "";
    emptyBox.style.display = "block";
    emptyBox.textContent   = "Debes iniciar sesión para ver tu votación.";
    mostrarSeccion("login");
    return;
  }

  // Estado inicial
  boxSimple.innerHTML  = "<p>Cargando…</p>";
  emptyBox.style.display = "none";
  subtitle.textContent = `Usuario: ${user}`;

  try {
    /* ============================================
       1) VOTACIÓN SIMPLE — ÚLTIMO VOTO POR CATEGORÍA
    ============================================= */
    const ultimosPorCat = {};
    (await leerVotos(user)).forEach(data => {
      const cat = data.categoria;
      const ts  = data.ts;

      if (!ultimosPorCat[cat] || ts > ultimosPorCat[cat].ts) {
        ultimosPorCat[cat] = { voto: data.voto, ts };
      }
    });

    if (Object.keys(ultimosPorCat).length === 0) {
      boxSimple.innerHTML = "<p>No hay votos registrados aún.</p>";
    } else {
      const ul = document.createElement("ul");

      Object.entries(ultimosPorCat)
        .sort(([a],[b]) => a.localeCompare(b))
        .forEach(([categoria, { voto }]) => {
          const li = document.createElement("li");
          li.textContent = `${categoria}: ${voto}`;
          ul.appendChild(li);
        });

      boxSimple.innerHTML = "";
      boxSimple.appendChild(ul);
    }


    /* ============================================
       3) ¿Está todo vacío?
    ============================================= */
    const vacioSimple = boxSimple.textContent.includes("No hay votos");

    emptyBox.style.display = vacioSimple ? "block" : "none";

  } catch (e) {
    console.error("Error cargando 'Tu votación':", e);
    boxSimple.innerHTML = "<p>Error cargando tus votos.</p>";
  }
}
/* ============================================
   REFRESCAR "TU VOTACIÓN"
============================================ */

const btnRefresh = document.getElementById("tuVotacion-refresh");
if (btnRefresh && !btnRefresh.dataset.bound) {
  btnRefresh.dataset.bound = "1";
  btnRefresh.addEventListener("click", cargarTuVotacion);
}

// Exponer función al window
window.cargarTuVotacion = cargarTuVotacion;


/* ============================================
   CABECERAS CON IMAGEN PARA CADA CATEGORÍA
============================================ */

const DEFAULT_PLACA = "fotos/logo-obdulio.svg";

const categoryImages = {
  // "Gracioso": "fotos/categorias/gracioso.svg",
};


/* ============================================
   VOTACIÓN FINAL — 3 LOTES x 10 CATEGORÍAS
   (igual que las nominaciones)
============================================ */

/**
 * Aquí defines los FINALISTAS de cada categoría.
 * Por ahora las dejo vacías para que tú pongas los 4 nominados finales
 * de cada una (nombre + foto).
 *
 * Ejemplo de una categoría:
 *
 * "Viajero/a del año": [
 *   { nombre: "Finalista 1", foto: "fotos/finalistas/viajero1.jpeg" },
 *   { nombre: "Finalista 2", foto: "fotos/finalistas/viajero2.jpeg" },
 *   { nombre: "Finalista 3", foto: "fotos/finalistas/viajero3.jpeg" },
 *   { nombre: "Finalista 4", foto: "fotos/finalistas/viajero4.jpeg" }
 * ],
 */

// Las 10 personas, como opciones para votar
const PERSONAS = Object.entries(loginMap).map(([nombre, info]) => ({
  nombre: info.mote || nombre,
  real: nombre,
  foto: info.foto || info.avatar,
  cara: info.avatar
}));

const CATEGORIAS_VOTACION = {
  // Para votar a cualquiera de los participantes:
  // "Gracioso": PERSONAS,
  // Para votar entre opciones con foto (o sin foto, solo texto):
  // "Foto": [ { nombre: "...", foto: "fotos/opciones/foto-1.jpg", forma: 1.33 } ],
};


/* ============================
   LOTES PARA LA VOTACIÓN FINAL
   (mismas 3x10 categorías que las nominaciones)
============================ */

const LOTE_VOTACION_1 = [];

const LOTE_VOTACION_2 = [];

// Todas a la vez, en el mismo orden que en la sección Categorías
const LOTE_VOTACION_3 = Object.keys(categoryImages).filter(cat => CATEGORIAS_VOTACION[cat]);


const LOTES_VOTACION = [LOTE_VOTACION_1, LOTE_VOTACION_2, LOTE_VOTACION_3];

// 👇 Lote activo de la VOTACIÓN FINAL (1, 2 o 3)
// Cambias este número cuando quieras pasar de lote.
const LOTE_VOTACION_ACTIVO = 3;

// Devuelve el lote actual de la votación final
function getLoteVotacionActual() {
  return LOTE_VOTACION_ACTIVO;
}

/* ============================================
   GENERADOR DE TARJETAS DE VOTACIÓN (POR LOTE)
============================================ */

const votacionWrapper = document.getElementById("votacionWrapper");
const votosSeleccionados = {}; // {categoria: [nombre, nombre, nombre]}

// El voto de una categoría, solo si ya están elegidos todos: "Pol · Isa · Manu"
function votoCompleto(categoria) {
  const elegidos = votosSeleccionados[categoria] || [];
  return elegidos.length === VOTOS_POR_CATEGORIA ? unirVotos(elegidos) : "";
}

// cerrados = { categoria: voto } ya enviados: se ven, pero no se pueden cambiar
function pintarVotacion(cerrados = {}) {
  if (!votacionWrapper) return;

  // Limpiar selección anterior
  for (const cat in votosSeleccionados) {
    delete votosSeleccionados[cat];
  }

  votacionWrapper.innerHTML = "";

  const loteActual = getLoteVotacionActual();
  const indice = loteActual - 1;
  const categoriasDelLote = LOTES_VOTACION[indice] || [];

  categoriasDelLote.forEach((categoria) => {
    const nominados = CATEGORIAS_VOTACION[categoria];

    // Si esta categoría aún no tiene finalistas definidos, la saltamos
    if (!Array.isArray(nominados) || nominados.length === 0) return;

    const votoCerrado = cerrados[categoria];

    // ===== OPCIONES =====
    const grid = document.createElement("div");
    grid.className = "grid-nominados";
    grid.classList.toggle("personas", nominados === PERSONAS);
    grid.classList.toggle("fotos", nominados !== PERSONAS && nominados.some(n => n.foto || n.video));
    const suma = nominados.reduce((t, n) => t + (n.forma || 1), 0);
    grid.style.setProperty("--suma", suma);
    grid.classList.toggle("muchas", nominados.length > 8 || suma > 9);
    grid.classList.toggle("frases", nominados.every(n => !n.foto && !n.video));
    grid.classList.toggle("largas", nominados.length > 12 && nominados.every(n => !n.foto && !n.video));
    grid.classList.toggle("cerrada", Boolean(votoCerrado));

    nominados.forEach((nom) => {
      const card = document.createElement("div");
      card.className = "nominado";
      card.dataset.nombre = nom.nombre;
      card.dataset.categoria = categoria;
      card.style.setProperty("--forma", nom.forma || 1);

      // --- Media (foto o vídeo) ---
      let mediaHTML = "";

      if (nom.video) {
        mediaHTML = `<picture><img src="${nom.poster}" alt=""></picture>`;
      } else if (nom.cara || nom.foto) {
        mediaHTML = `<picture><img src="${nom.cara || nom.foto}" alt=""></picture>`;
      }

      card.innerHTML = `
        ${mediaHTML}
        <span>${nom.nombre}${nom.real ? `<small class="nombre-real">${nom.real}</small>` : ""}</span>
      `;

      card.setAttribute("role", "button");
      if (votoCerrado) {
        card.setAttribute("aria-disabled", "true");
        card.classList.toggle("selected", separarVotos(votoCerrado).includes(nom.nombre));
      } else {
        card.tabIndex = 0;
      }

      // Botón de play: abre el vídeo en grande, no cuenta como voto
      if (nom.video) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-play";
        btn.setAttribute("aria-label", `Ver el vídeo: ${nom.nombre}`);
        btn.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>Ver`;
        btn.addEventListener("click", e => {
          e.stopPropagation();
          openVideoLightbox({ src: nom.video, poster: nom.poster, autoPlay: true, title: nom.nombre });
        });
        btn.addEventListener("keydown", e => e.stopPropagation());
        card.querySelector("picture").after(btn);
      }
      // Lupa para ver la foto a pantalla completa
      if (!nom.video && !nom.cara && nom.foto) {
        const btnZoom = document.createElement("div");
        btnZoom.className = "btn-zoom";
        btnZoom.setAttribute("role", "button");
        btnZoom.setAttribute("aria-label", "Ver imagen en grande");
        btnZoom.title = "Ver imagen en grande";

        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("width", "18");
        svg.setAttribute("height", "18");
        svg.setAttribute("fill", "currentColor");
        svg.setAttribute("viewBox", "0 0 16 16");

        const path = document.createElementNS(svgNS, "path");
        path.setAttribute(
          "d",
          "M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85zm-5.242 1.656a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"
        );

        svg.appendChild(path);
        btnZoom.appendChild(svg);

        btnZoom.addEventListener("click", (e) => {
          e.stopPropagation();
          openImageLightbox(nom.foto, nom.nombre);
        });

        card.querySelector("picture").appendChild(btnZoom);
      }

      // Activar controles de vídeo
      wireLightboxForVideos(card);

      // Tocar uno elegido lo quita; si ya están todos, uno nuevo entra por el primero.
      // Si el voto ya está enviado no se toca.
      card.addEventListener("click", () => {
        if (votoCerrado) return;
        const antes = votosSeleccionados[categoria] || [];
        const ahora = antes.includes(nom.nombre)
          ? antes.filter(n => n !== nom.nombre)
          : [...antes, nom.nombre].slice(-VOTOS_POR_CATEGORIA);
        votosSeleccionados[categoria] = ahora;
        grid.querySelectorAll(".nominado")
          .forEach(c => c.classList.toggle("selected", ahora.includes(c.dataset.nombre)));
        trasVotar(categoria);
      });

      grid.appendChild(card);
    });

    votacionWrapper.append(crearPaso(categoria, categoryImages[categoria] || DEFAULT_PLACA, grid, votoCerrado));
  });

  // Las pantallas y la papeleta se llevan en votar.js
  montarPasos({
    wrapper: votacionWrapper,
    categorias: categoriasActivas(),
    cerrados,
    voto: categoria => cerrados[categoria] || votoCompleto(categoria),
    elegidos: categoria => (votosSeleccionados[categoria] || []).length,
    imagen: categoria => categoryImages[categoria] || DEFAULT_PLACA,
    foto: (categoria, nombre) => {
      const opcion = CATEGORIAS_VOTACION[categoria].find(o => o.nombre === nombre);
      return opcion?.cara || opcion?.foto || opcion?.poster || "";
    }
  });
}
// Pintamos al cargar
pintarVotacion();


/* ============================================
   ENVIAR LOS VOTOS
============================================ */

document.getElementById("enviarVotacion").addEventListener("click", async () => {
  const usuario = localStorage.getItem("usuarioLogueado");
  if (!usuario) {
    alert("Debes iniciar sesión para votar.");
    mostrarSeccion("login");
    return;
  }

  const btn = document.getElementById("enviarVotacion");
  if (btn.disabled) return;
  btn.disabled = true;   // evita enviar dos veces
  btn.textContent = "Enviando…";

  try {
    // Se mira otra vez qué tiene ya cerrado, por si ha votado desde otro móvil
    const cerrados = await votosCerrados(usuario);
    const abiertas = categoriasActivas().filter(cat => !cerrados[cat]);
    const pendientes = abiertas.filter(cat => !votoCompleto(cat));

    if (pendientes.length) {
      alert(`En cada categoría se vota a ${enLetras(VOTOS_POR_CATEGORIA)}. Te falta en: ${pendientes.join(", ")}`);
      irAPaso(pendientes[0]);
      return;
    }
    if (!abiertas.length) return;
    if (!confirm("¿Enviar tus votos? Después ya no se pueden cambiar.")) return;

    await guardarVotos(usuario, abiertas.map(categoria => ({ categoria, voto: votoCompleto(categoria) })));
    alert("Tus votos están enviados y cerrados.");
  } catch (err) {
    console.error(err);
    alert("No se han podido guardar los votos. Prueba otra vez.");
  } finally {
    btn.disabled = false;
    await actualizarEstadoBotonVotacion();
  }
});


/* ============================================
   GUARDAR Y LEER VOTOS
   Con URL_HOJA van a la hoja de Google. Sin ella, se quedan en este navegador (modo prueba).
============================================ */
const CLAVE_PRUEBA = "votosDePrueba";

function categoriasActivas() {
  return (LOTES_VOTACION[getLoteVotacionActual() - 1] || [])
    .filter(cat => Array.isArray(CATEGORIAS_VOTACION[cat]) && CATEGORIAS_VOTACION[cat].length > 0);
}

// Todos los votos (solo administradores), o solo los de una persona
async function leerVotos(usuario) {
  if (URL_HOJA) return pedirALaHoja(usuario ? "misVotos" : "resultados");
  const guardados = JSON.parse(localStorage.getItem(CLAVE_PRUEBA) || "[]");
  return guardados.filter(v => !usuario || v.usuario === usuario);
}

// La hoja no deja cambiar una categoría que esa persona ya haya votado
async function guardarVotos(usuario, votos) {
  if (URL_HOJA) return pedirALaHoja("votar", { votos });
  const nuevos = votos.map(v => ({ usuario, ...v, ts: Date.now() }));
  localStorage.setItem(CLAVE_PRUEBA, JSON.stringify([...await leerVotos(), ...nuevos]));
}

async function votosCerrados(usuario) {
  return Object.fromEntries((await leerVotos(usuario)).map(v => [v.categoria, v.voto]));
}

/* ============================================
   LIGHTBOX DE VÍDEO (ABRIR)
============================================ */

function openVideoLightbox(arg1, title = "") {
  const modal = document.getElementById("videoLightbox");
  const video = document.getElementById("lightboxVideo");
  if (!modal || !video) return;

  let src, poster, startAt = 0, autoPlay = false;

  if (typeof arg1 === "object" && arg1) {
    src      = arg1.src;
    poster   = arg1.poster || null;
    startAt  = Number(arg1.startAt || 0);
    autoPlay = !!arg1.autoPlay;
    title    = arg1.title || title || "";
  } else {
    src = arg1;
  }

  if (!src) return;

  try { video.pause(); } catch {}

  video.removeAttribute("src");
  if (poster) video.setAttribute("poster", poster);
  else video.removeAttribute("poster");

  video.src = src;
  video.load();

  modal.hidden = false;
  document.body.style.overflow = "hidden";
  if (title) video.setAttribute("aria-label", title);

  if (startAt > 0) {
    const onMeta = () => {
      video.currentTime = Math.min(startAt, video.duration || startAt);
      if (autoPlay) video.play().catch(() => {});
      video.removeEventListener("loadedmetadata", onMeta);
    };
    video.addEventListener("loadedmetadata", onMeta);
  } else if (autoPlay) {
    video.play().catch(() => {});
  }
}



/* ============================================
   LIGHTBOX DE VÍDEO (CERRAR)
============================================ */

function closeVideoLightbox() {
  const modal = document.getElementById("videoLightbox");
  const video = document.getElementById("lightboxVideo");
  if (!modal || !video) return;

  try { video.pause(); } catch {}

  video.removeAttribute("src");
  video.removeAttribute("poster");
  video.load();

  modal.hidden = true;
  document.body.style.overflow = "";
}



/* ============================================
   LISTENERS DEL LIGHTBOX (X / ESC / CLIC FUERA)
============================================ */

(() => {
  const modal = document.getElementById("videoLightbox");
  if (!modal || modal.dataset.bound) return;
  modal.dataset.bound = "1";

  modal.addEventListener("click", e => {
    if (e.target.id === "videoLightbox") closeVideoLightbox();
  });

  modal.querySelector(".video-modal__inner")
    ?.addEventListener("click", e => e.stopPropagation());

  modal.querySelector(".video-modal__close")
    ?.addEventListener("click", closeVideoLightbox);

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !modal.hidden) closeVideoLightbox();
  });
})();
/* =======================================================
   LIGHTBOX GLOBAL — DELEGACIÓN PARA data-video-src
======================================================= */

document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-video-src]");
  if (!trigger) return;

  e.preventDefault();

  const src   = trigger.getAttribute("data-video-src");
  const title = trigger.getAttribute("aria-label") || trigger.getAttribute("title") || "";

  if (src) openVideoLightbox(src, title);
});


/* =======================================================
   ACTIVADOR DE LIGHTBOX PARA VIDEOS EN TARJETAS
======================================================= */

function wireLightboxForVideos(scope = document) {
  // 1) Configuración de vídeos pequeños
  scope.querySelectorAll(".grid-nominados .nominado video").forEach((v) => {
    v.controls = true;
    v.muted = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.setAttribute("webkit-playsinline", "");
    v.setAttribute("preload", "metadata");

    v.addEventListener("play", () => {
      v.muted = false;
    });
  });

  // 2) Añadir botón “Expandir vídeo”
  scope.querySelectorAll(".grid-nominados .nominado").forEach((card) => {
    const v = card.querySelector("video");
    if (!v) return;
    if (card.querySelector(".btn-expand")) return;

    const btn = document.createElement("div");
    btn.className = "btn-expand";
    btn.setAttribute("role", "button");
    btn.setAttribute("tabindex", "0");
    btn.title = "Ver en grande";
    btn.setAttribute("aria-label", "Ver en grande");

    // ICONO lupa
    const svgNS = "http://www.w3.org/2000/svg";
    const svg   = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("viewBox", "0 0 16 16");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute(
      "d",
      "M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85zm-5.242 1.656a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"
    );

    svg.appendChild(path);
    btn.appendChild(svg);

    // Abrir lightbox de vídeo
    btn.addEventListener("click", (e) => {
      e.stopPropagation();

      const wasPlaying = !v.paused && !v.ended;
      const t       = v.currentTime || 0;
      const src     = v.currentSrc || v.src;
      const poster  = v.getAttribute("poster");

      try { v.pause(); } catch {}

      openVideoLightbox({
        src,
        poster,
        startAt: t,
        autoPlay: true,
        sourceEl: v,
        wasPlaying
      });
    });

    card.appendChild(btn);
  });
}


/* =======================================================
   LIGHTBOX DE IMAGEN (Abrir + Cerrar)
======================================================= */

function openImageLightbox(src, alt = "") {
  const modal = document.getElementById("imageLightbox");
  const img   = document.getElementById("lightboxImage");
  if (!modal || !img) return;

  img.src = src;
  img.alt = alt;

  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeImageLightbox() {
  const modal = document.getElementById("imageLightbox");
  const img   = document.getElementById("lightboxImage");
  if (!modal || !img) return;

  img.removeAttribute("src");
  modal.hidden = true;
  document.body.style.overflow = "";
}


/* =======================================================
   LISTENERS: cerrar por fondo, X, ESC
======================================================= */

(() => {
  const modal = document.getElementById("imageLightbox");
  if (!modal) return;

  modal.addEventListener("click", (e) => {
    if (e.target.id === "imageLightbox") closeImageLightbox();
  });

  const btn = modal.querySelector(".image-modal__close");
  if (btn) btn.addEventListener("click", closeImageLightbox);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeImageLightbox();
  });
})();
/* ============================================================
   ESTADO DE LA VOTACIÓN: cierra lo que ya está enviado
============================================================ */
let _votacionPintada = "";

async function actualizarEstadoBotonVotacion() {
  const btn = document.getElementById('enviarVotacion');
  if (!btn) return;

  const usuario = localStorage.getItem('usuarioLogueado');
  if (!usuario) {
    btn.disabled = true;
    btn.textContent = "Inicia sesión para votar";
    return;
  }

  if (URL_HOJA) {
    btn.disabled = true;
    btn.textContent = "Comprobando tus votos…";
  }
  let cerrados;
  try {
    cerrados = await votosCerrados(usuario);
  } catch (err) {
    console.error(err);
    btn.disabled = true;
    btn.textContent = "Sin conexión. Recarga la página";
    return;
  }
  if (localStorage.getItem("usuarioLogueado") !== usuario) return;   // ha salido mientras tanto

  // Solo se repinta si cambia la persona o sus votos, para no perder lo que esté marcando
  const estado = JSON.stringify([usuario, cerrados]);
  const reciente = _votacionPintada === "" && Object.keys(cerrados).length === 0;
  if (estado !== _votacionPintada) {
    if (!reciente) pintarVotacion(cerrados);
    _votacionPintada = estado;
  }

  const todo = categoriasActivas().every(cat => cerrados[cat]);
  btn.disabled = todo;
  btn.textContent = todo ? "Votación cerrada" : "Enviar votación";
}
window.actualizarEstadoBotonVotacion = actualizarEstadoBotonVotacion;



/* ============================================================
   RESULTADOS – ADMIN
============================================================ */
let _cargandoResultados = false;

async function cargarResultados() {
  const contenedor = document.getElementById("tabla-resultados");
  if (_cargandoResultados || !esAdmin()) return;

  // El recuento y el dibujo están en resultados.js
  prepararResultados({ loginMap, categoryImages, CATEGORIAS_VOTACION, DEFAULT_PLACA });
  document.getElementById("resultados-acciones").hidden = !URL_HOJA;

  if (!URL_HOJA) {
    const ejemplo = el("button", "btn gold", "Ver un ejemplo con votos inventados");
    ejemplo.type = "button";
    ejemplo.addEventListener("click", () => {
      pintarResultados(votosDeEjemplo(), contenedor);
      contenedor.prepend(el("p", "res-aviso", "Esto es un ejemplo: los votos son inventados."));
    });
    const vaciar = el("button", "btn", "Borrar los votos de prueba");
    vaciar.type = "button";
    vaciar.addEventListener("click", async () => {
      if (!confirm("¿Borrar los votos de prueba de este navegador?")) return;
      localStorage.removeItem(CLAVE_PRUEBA);
      await actualizarEstadoBotonVotacion();
      cargarResultados();
    });
    pintarResultados(await leerVotos(), contenedor);
    contenedor.prepend(el("div", "res-pendiente", [
      el("p", "", "Modo prueba: falta conectar la hoja de Google, así que aquí solo salen los votos hechos en este navegador."),
      el("div", "res-botones", [ejemplo, vaciar])
    ]));
    return;
  }

  _cargandoResultados = true;
  contenedor.replaceChildren(el("p", "", "Cargando resultados…"));
  try {
    pintarResultados(await leerVotos(), contenedor);
  } catch (error) {
    console.error("Error cargando resultados:", error);
    contenedor.replaceChildren(el("p", "vacio", "No se han podido cargar los votos. Mira la conexión y pulsa Actualizar."));
  } finally {
    _cargandoResultados = false;
  }
}

window.cargarResultados = cargarResultados;
document.getElementById("actualizarResultados").addEventListener("click", cargarResultados);



// ===============================
// Modal de categorías
// ===============================
const modalCategoria = document.getElementById("modalCategoria");
const modalImgCat = document.getElementById("modalImagenCategoria");
const modalDescCat = document.getElementById("modalDescripcionCategoria");
const cerrarCat = modalCategoria.querySelector(".cerrar");

document.querySelectorAll(".categoria").forEach(cat => {
  cat.addEventListener("click", () => {
    modalImgCat.src = cat.querySelector("img").src;
    modalDescCat.textContent = cat.dataset.descripcion;
    modalCategoria.style.display = "block";
  });
});

cerrarCat.addEventListener("click", () => {
  modalCategoria.style.display = "none";
});

window.addEventListener("click", (e) => {
  if (e.target === modalCategoria) {
    modalCategoria.style.display = "none";
  }
});
// ===============================
// DESCRIPCIONES DE PARTICIPANTES
// ===============================
// Van por mote, que es lo que sale en cada ficha
const descripciones = {
  "José Antonia": "",
  "Roberta": "",
  "Isidora": "",
  "Asier": "",
  "Gon": "",
  "Juanilla": "",
  "Calamara": "",
  "María Porras": "",
  "Miguelita": ""
};


// ===============================
// MODAL DE PARTICIPANTES
// ===============================
const modal = document.getElementById("modalParticipante");
const modalImg = document.getElementById("modalImagen");
const modalDescripcion = document.getElementById("modalDescripcion");
const spanCerrar = document.querySelector(".cerrar");

// Abrir modal al pulsar un participante
document.querySelectorAll(".participante").forEach(part => {
  part.addEventListener("click", () => {
    const img = part.querySelector("img");
    const nombre = part.querySelector("h3").innerText.trim();

    modalImg.src = img.src;
    modalDescripcion.innerText = descripciones[nombre] || "Sin descripción disponible.";
    modal.style.display = "block";
  });
});

// Cerrar modal con la X
spanCerrar.onclick = () => modal.style.display = "none";

// Cerrar haciendo clic fuera del modal
window.onclick = e => {
  if (e.target === modal) modal.style.display = "none";
};      
