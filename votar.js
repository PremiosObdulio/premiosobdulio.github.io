/* ============================================================
   PREMIOS OBDULIO & FRIENDS — votar de una en una
   Una categoría por pantalla y, al final, la papeleta para repasar.
   Guardar los votos es cosa de script.js; aquí solo se pasa de pantalla.
============================================================ */
import { el, separarVotos, enLetras, VOTOS_POR_CATEGORIA } from "./resultados.js?v=52";

// La pregunta y el color de cada categoría (el color es el del fondo de su dibujo)
const ESTILO = {
  // "Gracioso": ["¿Con quién te ríes más?", "#7a1f2e"],
};

const OSCUROS = ["#7a1f2e", "#4a0f1b", "#1c0f12"];
const PAPELETA = "papeleta";

const tira = document.getElementById("tiraPasos");
const atras = document.getElementById("pasoAtras");
const siguiente = document.getElementById("pasoSiguiente");
const enviar = document.getElementById("enviarVotacion");

let datos = null;      // { wrapper, categorias, cerrados, voto, imagen, foto }
let actual = null;     // categoría que se ve ahora, o PAPELETA
let espera = 0;

/* Pantalla de una categoría: dibujo a un lado, pregunta y opciones al otro */
export function crearPaso(categoria, imagen, opciones, votoCerrado) {
  const [pregunta = "", fondo = "#7a1f2e"] = ESTILO[categoria] || [];
  const dibujo = new Image();
  dibujo.className = "paso-dibujo";
  dibujo.src = imagen;
  dibujo.alt = "";
  const titulo = el("h3", "", categoria);
  titulo.tabIndex = -1;

  const paso = el("section", "paso", [
    dibujo,
    el("div", "paso-lado", [
      el("div", "paso-titulo", [titulo, el("p", "", votoCerrado ? `Votos cerrados: ${votoCerrado}` : pregunta),
        ...(votoCerrado ? [] : [el("p", "paso-cuenta")])]),
      opciones
    ])
  ]);
  paso.dataset.paso = categoria;
  paso.style.setProperty("--fondo", fondo);
  paso.classList.toggle("oscuro", OSCUROS.includes(fondo));
  paso.classList.toggle("con-fotos", opciones.matches(".fotos, .largas"));
  return paso;
}

/* Se llama cada vez que script.js pinta la votación */
export function montarPasos(nuevos) {
  clearTimeout(espera);
  datos = nuevos;
  tira.replaceChildren(...datos.categorias.map(categoria => {
    const boton = el("button");
    boton.type = "button";
    boton.dataset.ir = categoria;
    boton.addEventListener("click", () => irAPaso(categoria));
    return boton;
  }));
  const papeleta = el("section", "paso papeleta");
  papeleta.dataset.paso = PAPELETA;
  datos.wrapper.append(papeleta);
  irAPaso(datos.categorias.find(c => !datos.voto(c)) || PAPELETA, false);
}

export function irAPaso(destino, mover = true) {
  clearTimeout(espera);
  actual = destino;
  datos.categorias.forEach(pintarCuenta);
  const enPapeleta = destino === PAPELETA;
  if (enPapeleta) pintarPapeleta();
  datos.wrapper.querySelectorAll(".paso").forEach(p => p.classList.toggle("activo", p.dataset.paso === destino));

  atras.hidden = destino === datos.categorias[0];
  siguiente.hidden = enPapeleta;
  siguiente.textContent = destino === datos.categorias.at(-1) ? "Ver papeleta" : "Siguiente";
  enviar.hidden = !enPapeleta;
  pintarTira();

  if (!mover) return;
  window.scrollTo({ top: 0 });
  datos.wrapper.querySelector(".paso.activo h3")?.focus({ preventScroll: true });
}

/* "Elige a tres" va cambiando según lo que lleves marcado */
function pintarCuenta(categoria) {
  const paso = [...datos.wrapper.querySelectorAll(".paso")].find(p => p.dataset.paso === categoria);
  const completa = Boolean(datos.voto(categoria));
  paso.querySelector(".grid-nominados").classList.toggle("completa", completa);
  const cuenta = paso.querySelector(".paso-cuenta");
  if (!cuenta) return;
  const faltan = VOTOS_POR_CATEGORIA - datos.elegidos(categoria);
  cuenta.textContent = completa
    ? `Tus ${enLetras(VOTOS_POR_CATEGORIA)} votos, listos`
    : `Elige a ${enLetras(faltan)}${faltan < VOTOS_POR_CATEGORIA ? " más" : ""}`;
  cuenta.classList.toggle("lista", completa);
}

/* Al elegirlos todos: se ve la marca un momento y pasa sola a la siguiente sin votar */
export function trasVotar(categoria) {
  clearTimeout(espera);
  pintarCuenta(categoria);
  pintarTira();
  if (!datos.voto(categoria)) return;
  const i = datos.categorias.indexOf(categoria);
  const orden = [...datos.categorias.slice(i + 1), ...datos.categorias.slice(0, i)];
  espera = setTimeout(() => {
    if (actual === categoria) irAPaso(orden.find(c => !datos.voto(c)) || PAPELETA);
  }, 750);
}

function imagen(src, clase = "") {
  const img = new Image();
  img.className = clase;
  img.src = src;
  img.alt = "";
  return img;
}

// Las fotos de lo votado; si son frases sin foto, el dibujo de la categoría
function caras(categoria, voto) {
  const fotos = separarVotos(voto).map(nombre => datos.foto(categoria, nombre)).filter(Boolean);
  return (fotos.length ? fotos : [datos.imagen(categoria)]).map(src => imagen(src));
}

/* La tira de arriba se va llenando con las caras que votas */
function pintarTira() {
  tira.querySelectorAll("button").forEach(boton => {
    const categoria = boton.dataset.ir, voto = datos.voto(categoria), aqui = categoria === actual;
    boton.replaceChildren(...(voto ? caras(categoria, voto) : [imagen(datos.imagen(categoria))]));
    boton.classList.toggle("votada", Boolean(voto));
    boton.setAttribute("aria-label", `${categoria}: ${voto || "sin votar"}`);
    if (aqui) {
      boton.setAttribute("aria-current", "step");
      tira.scrollTo({ left: boton.offsetLeft - tira.clientWidth / 2 + boton.offsetWidth / 2 });
    } else {
      boton.removeAttribute("aria-current");
    }
  });
}

function pintarPapeleta() {
  const cerrada = datos.categorias.every(c => datos.cerrados[c]);
  const titulo = el("h3", "", "Tu papeleta");
  titulo.tabIndex = -1;
  const faltan = datos.categorias.filter(c => !datos.voto(c)).length;
  const texto = cerrada ? "Tus votos están enviados y cerrados. Nos vemos en la gala."
    : faltan ? `Te ${faltan === 1 ? "falta 1 categoría" : `faltan ${faltan} categorías`} por votar.`
    : "Repásala. Si quieres cambiar algo, tócalo antes de enviar.";

  const lista = el("div", "papeleta-lista", datos.categorias.map(categoria => {
    const voto = datos.voto(categoria);
    const dibujo = new Image();
    dibujo.src = datos.imagen(categoria);
    dibujo.alt = "";
    const elegidos = datos.elegidos(categoria);
    const estado = voto || (elegidos ? `Te falta elegir a ${enLetras(VOTOS_POR_CATEGORIA - elegidos)}` : "Sin votar");
    const fila = el("button", "papeleta-fila", [dibujo, el("span", "", [el("small", "", categoria), el("strong", "", estado)])]);
    separarVotos(voto).map(nombre => datos.foto(categoria, nombre)).filter(Boolean)
      .forEach(src => fila.append(imagen(src, "papeleta-cara")));
    fila.type = "button";
    fila.classList.toggle("falta", !voto);
    fila.addEventListener("click", () => irAPaso(categoria));
    return fila;
  }));

  datos.wrapper.querySelector(".papeleta").replaceChildren(el("div", "paso-titulo", [titulo, el("p", "", texto)]), lista);
}

siguiente.addEventListener("click", () => {
  irAPaso(datos.categorias[datos.categorias.indexOf(actual) + 1] || PAPELETA);
});
atras.addEventListener("click", () => {
  const i = actual === PAPELETA ? datos.categorias.length : datos.categorias.indexOf(actual);
  irAPaso(datos.categorias[Math.max(0, i - 1)]);
});
