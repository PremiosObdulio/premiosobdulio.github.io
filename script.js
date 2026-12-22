/* ============================================
   PREMIOS OBDULIO & FRIENDS — login, votos y resultados
============================================ */
import {
  el, prepararResultados, pintarResultados, votosDeEjemplo, VOTOS_POR_CATEGORIA, unirVotos, separarVotos, enLetras
} from "./resultados.js?v=73";
import { crearPaso, montarPasos, irAPaso, trasVotar } from "./votar.js?v=73";

// Enlace de la hoja de Google donde se guardan los votos (termina en /exec).
// Si está vacío, la web va en modo prueba: los votos se quedan en este navegador.
const URL_HOJA = "https://script.google.com/macros/s/AKfycbzwFMSQouSl8DARNrJRa8WY3tbSbpXuE0qmugHxj5F7PkrSMXoxUnaXPDHtRLVXv5nF/exec";

async function pedirALaHoja(accion, datos = {}) {
  const respuesta = await fetch(URL_HOJA, {
    method: "POST",
    // Tildes y eñes como \u00ed: Google lee mal el texto con acentos
    body: JSON.stringify({
      accion,
      usuario: localStorage.getItem("usuarioLogueado"),
      clave: localStorage.getItem("claveObdulio"),
      ...datos
    }).replace(/[\u0080-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))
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
  "Ana": { mote: "José Antonia", foto: "fotos/participantes/ana.jpg", avatar: "fotos/participantes/caras/ana.jpg?v=2" },
  "La Luci": { mote: "Roberta", foto: "fotos/participantes/la-luci.jpg", avatar: "fotos/participantes/caras/la-luci.jpg?v=2" },
  "Marta": { mote: "Isidora", foto: "fotos/participantes/marta.jpg", avatar: "fotos/participantes/caras/marta.jpg?v=2" },
  "Lucía": { mote: "Asier", foto: "fotos/participantes/lucia.jpg", avatar: "fotos/participantes/caras/lucia.jpg?v=2" },
  "Laura Dueñas": { mote: "Gon", foto: "fotos/participantes/laura-duenas.jpg?v=2", avatar: "fotos/participantes/caras/laura-duenas.jpg?v=2" },
  "Nuria": { mote: "Juanilla", foto: "fotos/participantes/nuria.jpg", avatar: "fotos/participantes/caras/nuria.jpg?v=2" },
  "Laura Moreno": { mote: "Calamara", foto: "fotos/participantes/laura-moreno.jpg", avatar: "fotos/participantes/caras/laura-moreno.jpg?v=2" },
  "Claudia": { mote: "María Porras", foto: "fotos/participantes/claudia.jpg", avatar: "fotos/participantes/caras/claudia.jpg?v=2" },
  "Irene": { mote: "Miguelita", foto: "fotos/participantes/irene.jpg", avatar: "fotos/participantes/caras/irene.jpg?v=2" }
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
const ADMINS = ["Claudia", "Lucía"];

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
   HERO LATERAL — CASCADA INFINITA DE IMÁGENES
============================================ */
(function () {
  const SEGUNDOS_POR_FOTO = 6;       // velocidad (menos = mas rapido)
  const FOTOS_POR_LADO = 60;         // fotos por columna

  const TOTAL_FOTOS = 73;            // fotos/tiras/1.jpg ... 73.jpg
  const QUITADAS = [];               // numeros que no deben salir, ej: [12, 57]

  const TODAS = Array.from({ length: TOTAL_FOTOS }, (_, i) => i + 1)
    .filter(n => !QUITADAS.includes(n))
    .map(n => `fotos/tiras/${n}.jpg`);

  // Videos sin sonido: videos/1.mp4 ... con su portada videos/1.jpg. Cada numero es ancho / alto.
  // Para quitar uno, borra su linea.
  const VIDEOS = [
    [1, 306/540], [2, 306/540], [3, 302/540], [4, 304/540],
    [5, 304/540], [6, 304/540], [7, 302/540], [8, 302/540],
    [9, 306/540], [10, 306/540], [11, 304/540], [12, 304/540],
    [13, 304/540], [14, 406/540], [15, 306/540], [16, 960/540],
  ];

  // Solo se cargan y se reproducen los videos que estan a la vista
  const vigilante = new IntersectionObserver(entradas => entradas.forEach(({ target: video, isIntersecting }) => {
    if (!isIntersecting) { video.pause(); return; }
    if (!video.getAttribute("src")) video.src = video.dataset.src;
    video.play().catch(() => {});   // si el movil no deja, se queda la portada
  }), { rootMargin: "0px 150px" });

  function crearVideo([numero, proporcion]) {
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.preload = "none";
    video.poster = `videos/${numero}.jpg`;
    video.dataset.src = `videos/${numero}.mp4`;
    video.style.aspectRatio = proporcion;
    vigilante.observe(video);
    return video;
  }

  // Reparte los videos entre las fotos, a la misma distancia unos de otros
  function intercalar(fotos, videos) {
    const tira = fotos.slice();
    const hueco = (fotos.length + videos.length) / (videos.length || 1);
    videos.forEach((v, i) => tira.splice(Math.floor(i * hueco) + 1, 0, v));
    return tira;
  }

  function mezclar(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function crearHeroMarquee(selector, imagenes, direccion = "up") {
    const cont = document.querySelector(selector + " .hero-stage");
    if (!cont) return;

    cont.innerHTML = "";
    // duplicado para scroll infinito
    const total = imagenes;
    [...total, ...total].forEach(src => {
      const div = document.createElement("div");
      div.className = "hero-polaroid";
      if (Array.isArray(src)) {
        div.appendChild(crearVideo(src));
      } else {
        const img = new Image();
        img.src = src;
        div.appendChild(img);
      }
      cont.appendChild(div);
    });

    cont.style.animation = `${direccion === "up" ? "scrollCascadaUp" : "scrollCascadaDown"} ${total.length * SEGUNDOS_POR_FOTO}s linear infinite`;
  }

  function initLaterales() {
    // se barajan todas juntas y cada tira coge las suyas, sin repetir entre ellas
    vigilante.disconnect();
    const mezcladas = mezclar(TODAS);
    const videos = mezclar(VIDEOS);
    const mitad = Math.ceil(videos.length / 2);
    const lado = Math.min(FOTOS_POR_LADO - mitad, Math.floor(mezcladas.length / 2));
    crearHeroMarquee(".hero-marquee.izquierda", intercalar(mezcladas.slice(0, lado), videos.slice(0, mitad)), "up");
    crearHeroMarquee(".hero-marquee.derecha", intercalar(mezcladas.slice(lado, lado * 2), videos.slice(mitad)), "down");
  }

  // Cambiar aleatorio al cambiar de pestaña
  document.querySelectorAll("nav button, nav .btn").forEach(btn => {
    btn.addEventListener("click", initLaterales);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLaterales);
  } else {
    initLaterales();
  }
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
  "Borracha del año": "fotos/categorias/borracha.webp",
  "Fail del año": "fotos/categorias/fail.webp",
  "Fiesta del año": "fotos/categorias/fiesta.webp",
  "Fiestera del año": "fotos/categorias/fiestera.webp",
  "Foto del año": "fotos/categorias/foto.webp",
  "Vídeo del año": "fotos/categorias/video.webp",
  "Frase del año": "fotos/categorias/frase.webp",
  "Outfit del año": "fotos/categorias/outfit.webp",
  "Lío del año": "fotos/categorias/lio.webp",
  "Sticker del año": "fotos/categorias/sticker.webp",
  "Pareja del año": "fotos/categorias/pareja.webp",
  "Huella digital": "fotos/categorias/huella.webp",
  "Viajera del año": "fotos/categorias/viajera.webp",
  "MVP del año": "fotos/categorias/mvp.webp",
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
  // Premios a personas: se vota entre las participantes
  "Borracha del año": PERSONAS,
  "MVP del año": PERSONAS,
  "Fiestera del año": PERSONAS,
  "Viajera del año": PERSONAS,
  // Premios a cosas: faltan las opciones (con foto o solo texto)
  "Sticker del año": [
    { nombre: "El enfermo", foto: "fotos/opciones/sticker-1.jpg", forma: 1.912 },
    { nombre: "Maluma baby", foto: "fotos/opciones/sticker-2.jpg", forma: 1.050 },
    { nombre: "Chefa y sus uñas", foto: "fotos/opciones/sticker-3.jpg", forma: 1.125 },
    { nombre: "Pollito pío", foto: "fotos/opciones/sticker-4.jpg", forma: 0.786 },
    { nombre: "Brindo por tu chocho lindo", foto: "fotos/opciones/sticker-5.jpg", forma: 0.755 },
    { nombre: "Gordos", foto: "fotos/opciones/sticker-6.jpg", forma: 0.823 },
    { nombre: "Mirada desgarradora", foto: "fotos/opciones/sticker-7.jpg", forma: 1.022 },
    { nombre: "La familia Aliaga Montaña Perruna", foto: "fotos/opciones/sticker-8.jpg", forma: 0.860 },
    { nombre: "Gerardo calamerdo", foto: "fotos/opciones/sticker-9.jpg", forma: 0.582 },
    { nombre: "Seduction", foto: "fotos/opciones/sticker-10.jpg", forma: 1.023 },
  ],
  "Fail del año": [
    { nombre: "Mierda gorda de Nuria", foto: "fotos/opciones/fail-1.jpg", forma: 0.740 },
    { nombre: "Foto invisible", video: "videos/votar/fail-1.mp4", poster: "videos/votar/fail-1.jpg", forma: 0.750 },
    { nombre: "Meada Laura", foto: "fotos/opciones/fail-2.jpg", forma: 0.754 },
    { nombre: "Drácula", foto: "fotos/opciones/fail-3.jpg", forma: 0.757 },
    { nombre: "Coche rajela", video: "videos/votar/fail-2.mp4", poster: "videos/votar/fail-2.jpg", forma: 0.750 },
    { nombre: "Parejas del año", foto: "fotos/opciones/fail-4.jpg", forma: 0.744 },
    { nombre: "Lomo carreteado", foto: "fotos/opciones/fail-5.jpg", forma: 0.761 },
    { nombre: "Zapatillas BodaJuli", video: "videos/votar/fail-3.mp4", poster: "videos/votar/fail-3.jpg", forma: 0.567 },
    { nombre: "Marta y la comba", foto: "fotos/opciones/fail-6.jpg", forma: 0.828 },
    { nombre: "Tetas mentirosas", foto: "fotos/opciones/fail-7.jpg", forma: 0.512 },
  ],
  "Outfit del año": [
    { nombre: "La careta", foto: "fotos/opciones/outfit-1.jpg", forma: 0.759 },
    { nombre: "El pijama con culo", foto: "fotos/opciones/outfit-2.jpg", forma: 0.754 },
    { nombre: "El escote", foto: "fotos/opciones/outfit-3.jpg", forma: 1.256 },
    { nombre: "Shrek", foto: "fotos/opciones/outfit-4.jpg", forma: 0.755 },
    { nombre: "Oktoberfest", foto: "fotos/opciones/outfit-5.jpg", forma: 0.745 },
    { nombre: "Pitbull", foto: "fotos/opciones/outfit-6.jpg", forma: 1.248 },
    { nombre: "Gorro de Papá Noel", foto: "fotos/opciones/outfit-7.jpg", forma: 0.750 },
    { nombre: "Traje del patriarca", foto: "fotos/opciones/outfit-8.jpg", forma: 0.720 },
    { nombre: "Gorro de satén", foto: "fotos/opciones/outfit-9.jpg", forma: 0.691 },
    { nombre: "Sorpresa en la falda", foto: "fotos/opciones/outfit-10.jpg", forma: 0.631 },
    { nombre: "Metrikpull", foto: "fotos/opciones/outfit-11.jpg", forma: 0.596 },
  ],
  "Huella digital": [
    { nombre: "Marta", video: "videos/votar/huella-7.mp4", poster: "videos/votar/huella-7.jpg", forma: 0.550 },
    { nombre: "Laura Moreno", video: "videos/votar/huella-5.mp4", poster: "videos/votar/huella-5.jpg", forma: 0.550 },
    { nombre: "Ana", video: "videos/votar/huella-4.mp4", poster: "videos/votar/huella-4.jpg", forma: 0.450 },
    { nombre: "Luci", video: "videos/votar/huella-2.mp4", poster: "videos/votar/huella-2.jpg", forma: 0.547 },
    { nombre: "Irene", foto: "fotos/opciones/huella-3.jpg", forma: 0.913 },
    { nombre: "Laura Dueñas", foto: "fotos/opciones/huella-4.jpg", forma: 0.763 },
    { nombre: "Lucía", video: "videos/votar/huella-6.mp4", poster: "videos/votar/huella-6.jpg", forma: 0.550 },
    { nombre: "Nuria", video: "videos/votar/huella-8.mp4", poster: "videos/votar/huella-8.jpg", forma: 0.567 },
    { nombre: "Claudia", video: "videos/votar/huella-3.mp4", poster: "videos/votar/huella-3.jpg", forma: 0.550 },
  ],
  "Frase del año": [
    { nombre: "«Cagar una piña o mear una uva»" },
    { nombre: "«Nunca digas que de este agua nunca beberás, porque el camino puede ser largo y te puede dar sed» (Ana)" },
    { nombre: "«Van a ir unas de Brasil con culotes y nosotras hechas unas feas de moro» (Lucía)" },
    { nombre: "«Dúchate, que hueles» (Todas)" },
    { nombre: "«Tenemos complejo de gordos» (Laura Dueñas)" },
    { nombre: "«DEPILAROS EL HIGO, QUE NOS VAMOS» (Laura Moreno)" },
    { nombre: "«¿Vosotras chupáis los huevos?» (Irene)" },
    { nombre: "«No hay que ser tan ratonas JAJAJAJAJAJAJAJJAA» (Todas)" },
  ],
  "Lío del año": [
    { nombre: "Calamardo y Laura More", foto: "fotos/opciones/lio-1.jpg", forma: 0.843 },
    { nombre: "Mario Porras y Claudia", foto: "fotos/opciones/lio-2.jpg", forma: 0.927 },
    { nombre: "Huevos Becerra y Ana", foto: "fotos/opciones/lio-8.jpg", forma: 0.827 },
    { nombre: "José Antonio hijo Inma y Ana", foto: "fotos/opciones/lio-3.jpg", forma: 0.927 },
    { nombre: "Jaime y Laura Dueñas en secreto", foto: "fotos/opciones/lio-4.jpg", forma: 1.002 },
    { nombre: "Chinchilla y Laura Moreno", foto: "fotos/opciones/lio-5.jpg", forma: 1.004 },
    { nombre: "Isi y Marta", foto: "fotos/opciones/lio-6.jpg", forma: 1.038 },
    { nombre: "Gon y Laura Dueñas", foto: "fotos/opciones/lio-7.jpg", forma: 1.004 },
    { nombre: "Claudia y Chefa", foto: "fotos/opciones/lio-9.jpg", forma: 1.021 },
  ],
  "Pareja del año": [
    { nombre: "Roberto y Luci", foto: "fotos/opciones/pareja-1.jpg", forma: 0.689 },
    { nombre: "Asier y Lucía", foto: "fotos/opciones/pareja-2.jpg", forma: 1.023 },
    { nombre: "Hugo y Laura", foto: "fotos/opciones/pareja-3.jpg", forma: 0.998 },
    { nombre: "Miguel y Irene", foto: "fotos/opciones/pareja-4.jpg", forma: 0.875 },
    { nombre: "Enrique y Ana", foto: "fotos/opciones/pareja-6.jpg", forma: 1.022 },
    { nombre: "Juan y Nuria", foto: "fotos/opciones/pareja-7.jpg", forma: 0.963 },
  ],
  "Vídeo del año": [
    { nombre: "Ana sin poder mear en otro sitio", video: "videos/votar/video-1.mp4", poster: "videos/votar/video-1.jpg", forma: 0.564 },
    { nombre: "El ano abierto de Laura", video: "videos/votar/video-2.mp4", poster: "videos/votar/video-2.jpg", forma: 0.564 },
    { nombre: "Dúchate Marta", video: "videos/votar/video-3.mp4", poster: "videos/votar/video-3.jpg", forma: 0.750 },
    { nombre: "Mis tapaticos, mis tapaticos", video: "videos/votar/video-4.mp4", poster: "videos/votar/video-4.jpg", forma: 0.564 },
    { nombre: "Cabreo de Ana", video: "videos/votar/video-5.mp4", poster: "videos/votar/video-5.jpg", forma: 0.558 },
    { nombre: "¿Quién va más pedo?", video: "videos/votar/video-6.mp4", poster: "videos/votar/video-6.jpg", forma: 0.558 },
    { nombre: "Culo de negra ya", video: "videos/votar/video-7.mp4", poster: "videos/votar/video-7.jpg", forma: 0.564 },
    { nombre: "Sin poder mear a gusto", video: "videos/votar/video-8.mp4", poster: "videos/votar/video-8.jpg", forma: 0.564 },
    { nombre: "Goooooolll", video: "videos/votar/video-9.mp4", poster: "videos/votar/video-9.jpg", forma: 0.564 },
    { nombre: "Superestrellas", video: "videos/votar/video-10.mp4", poster: "videos/votar/video-10.jpg", forma: 0.558 },
    { nombre: "Shrek en la oscuridad", video: "videos/votar/video-11.mp4", poster: "videos/votar/video-11.jpg", forma: 0.561 },
  ],
  "Fiesta del año": [
    { nombre: "Mundial", foto: "fotos/opciones/fiesta-1.jpg", forma: 1.193 },
    { nombre: "Romería", video: "videos/votar/fiesta-1.mp4", poster: "videos/votar/fiesta-1.jpg", forma: 0.564 },
    { nombre: "Navidades", foto: "fotos/opciones/fiesta-2.jpg", forma: 0.761 },
    { nombre: "Domingo de Ramos", video: "videos/votar/fiesta-2.mp4", poster: "videos/votar/fiesta-2.jpg", forma: 0.564 },
    { nombre: "Semana Santa", foto: "fotos/opciones/fiesta-3.jpg", forma: 0.557 },
    { nombre: "ProyectoY", video: "videos/votar/fiesta-3.mp4", poster: "videos/votar/fiesta-3.jpg", forma: 0.750 },
    { nombre: "Carnavales", foto: "fotos/opciones/fiesta-4.jpg", forma: 0.847 },
    { nombre: "Zodiak", video: "videos/votar/fiesta-4.mp4", poster: "videos/votar/fiesta-4.jpg", forma: 0.564 },
    { nombre: "Carnaval de Miguelturra", foto: "fotos/opciones/fiesta-5.jpg", forma: 1.209 },
    { nombre: "Ferias", video: "videos/votar/fiesta-5.mp4", poster: "videos/votar/fiesta-5.jpg", forma: 0.567 },
    { nombre: "Feria de Albacete", foto: "fotos/opciones/fiesta-6.jpg", forma: 0.737 },
  ],
  "Foto del año": [
    { nombre: "Claudia y su flequillo", foto: "fotos/opciones/foto-1.jpg", forma: 0.740 },
    { nombre: "Fiesta dura en el coche de Simba", foto: "fotos/opciones/foto-2.jpg", forma: 0.747 },
    { nombre: "Marta y su culo", foto: "fotos/opciones/foto-3.jpg", forma: 0.743 },
    { nombre: "Más culos", foto: "fotos/opciones/foto-4.jpg", forma: 1.193 },
    { nombre: "Lo que le gusta a la Luci", foto: "fotos/opciones/foto-5.jpg", forma: 0.561 },
    { nombre: "¿Quiénes son estos?", foto: "fotos/opciones/foto-6.jpg", forma: 0.738 },
    { nombre: "Ana y su amante", foto: "fotos/opciones/foto-7.jpg", forma: 0.747 },
    { nombre: "Otro culo", foto: "fotos/opciones/foto-8.jpg", forma: 0.753 },
    { nombre: "Pidiendo limosna", foto: "fotos/opciones/foto-12.jpg", forma: 1.228 },
    { nombre: "Escultura Davinchi", foto: "fotos/opciones/foto-10.jpg", forma: 0.737 },
    { nombre: "Reparto Dominos a domicilio", foto: "fotos/opciones/foto-11.jpg", forma: 0.757 },
    { nombre: "LuciRunner3000", foto: "fotos/opciones/foto-13.jpg", forma: 0.815 },
  ],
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
  "José Antonia": "La más bajita del grupo y también la que menos pisa el pueblo, porque está a un paso de convertirse en alicantina de adopción. Este año ha decidido soltarse la melena y descubrir de verdad lo que es la fiesta, ¡que ya era hora! Eso sí, podrá salir todo lo que quiera, pero sigue siendo una chica puntual y responsable, de las que se pegan una buena ducha bien temprano para llegar a su hora como un reloj.",
  "Roberta": "La madre del grupo, siempre preparada para cualquier imprevisto porque en su bolso puedes encontrar absolutamente de todo. Tiene tanta prisa por casarse y formar su propia familia que, como nos descuidemos, aparece un día con la vida entera resuelta. Futura profesora de las que no van a regañar demasiado a sus alumnos, porque paciencia no le falta. Es de las que menos disfruta de la fiesta, pero siempre está ahí para poner un poquito de cordura entre tanto desastre.",
  "Isidora": "La más dramática del grupo, capaz de convertir cualquier anécdota en una historia digna de una serie, y lo mejor es que cada vez que la cuenta va subiendo de nivel. Tiene un humor increíble, poquísima vergüenza y ningún filtro a la hora de decir lo que piensa. Sincera, directa y sin pelos en la lengua. Y, por supuesto, la más tetona del grupo, porque hay títulos que no se pueden discutir.",
  "Asier": "La indecisa oficial del grupo, capaz de darle mil vueltas a cualquier decisión, pero siempre con un comentario que termina haciendo reír a todas. Una auténtica patriota, de las que llevan desde el principio y forman parte de la historia del grupo. Eso sí, hay una cosa que tiene clarísima: no puede faltar en ninguna foto grupal. Si no sale ella, la foto directamente no cuenta.",
  "Gon": "La más fiestera del grupo, siempre dispuesta a alargar la noche y con un aguante que parece no tener límites, tanto de fiesta como para seguir resistiéndose a Alberto. Tiene muchísimo carácter, las cosas claras y, aunque pueda hacerse la difícil, con Gon parece que siempre hay ganas de repetir.",
  "Juanilla": "La hipocondríaca oficial del grupo, siempre pendiente de cualquier síntoma, pero con una energía que no se le acaba nunca. Vaya donde vaya, lleva el ambiente consigo y es imposible aburrirse a su lado. No tiene novio, pero está prácticamente casada con su amigo. Fiestera por naturaleza y fiel al ron, porque para ella no hay fiesta que se precie sin una buena copa.",
  "Calamara": "La más noviera y cariñosa del grupo, incapaz de irse sin repartir besos y muestras de cariño a todo el mundo. Es una chica de gustos sencillos, de las que no necesitan grandes lujos: donde esté un buen bocadillo de lomo que se quite todo lo demás. Su mejor amigo es Gonxu, una amistad que ya es patrimonio del grupo.",
  "María Porras": "La anfitriona oficial del grupo, porque su casa es la casa de todas y siempre tiene las puertas abiertas. Experta en decir que nunca más volverá a hacerse flequillo y aparecer al día siguiente con uno nuevo y un cambio de look que nadie veía venir. De las que se lían con un chico y, sin darse cuenta, ya se han pillado. Detrás de sus cambios de look y sus idas y venidas amorosas, tiene un corazón enorme y una sensibilidad que la hace especialmente especial. Aunque a veces se haga la dura, es de las más vulnerables del grupo.",
  "Miguelita": "La nueva incorporación del grupo, pero que ha conseguido conquistar nuestros corazones en tiempo récord. Fan de Metrika, pedorra oficial y enamorada hasta las trancas de su novio Miguel. Ha llegado la última, pero parece que lleva aquí toda la vida."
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
