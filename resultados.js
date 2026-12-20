/* ============================================================
   PREMIOS OBDULIO & FRIENDS — panel de resultados (solo administradores)
   Aquí solo se cuenta y se dibuja. Los votos los trae script.js.
============================================================ */
let loginMap, categoryImages, CATEGORIAS_VOTACION, DEFAULT_PLACA;

export function prepararResultados(datos) {
  ({ loginMap, categoryImages, CATEGORIAS_VOTACION, DEFAULT_PLACA } = datos);
}

// Crea un elemento: el("p", "clase", "texto" o [hijos])
export function el(tag,clase = "", contenido = "") {
  const nodo = document.createElement(tag);
  if (clase) nodo.className = clase;
  if (Array.isArray(contenido)) nodo.append(...contenido);
  else nodo.textContent = contenido;
  return nodo;
}

// A cuántos vota cada persona por categoría. Se guardan juntos, en una fila: "Pol · Isa · Manu"
// Ningún nominado puede llevar " · " en el nombre, porque es lo que los separa.
export const VOTOS_POR_CATEGORIA = 3;
export const unirVotos = nombres => nombres.join(" · ");
export const separarVotos = voto => voto ? [...new Set(voto.split(" · "))] : [];
export const enLetras = n => ["cero", "uno", "dos", "tres", "cuatro", "cinco"][n] || String(n);

const contarVotos = n => n === 1 ? "1 voto" : `${n} votos`;

// Cuenta una sola vez a cada persona por categoria (vale su ultimo voto)
function ultimosVotos(votos) {
  const unicos = new Map();
  [...votos]
    .sort((a, b) => (a.ts || 0) - (b.ts || 0))
    .forEach(v => unicos.set(JSON.stringify([v.usuario, v.categoria]), v));
  return [...unicos.values()];
}

// [{ puesto, nombre, votantes }] ordenado. Si hay empate comparten puesto: 1, 1, 2, 3...
function clasificar(votos) {
  const porOpcion = new Map();
  votos.forEach(v => separarVotos(v.voto).forEach(nombre =>
    porOpcion.set(nombre, [...(porOpcion.get(nombre) || []), v.usuario])));
  const lista = [...porOpcion]
    .map(([nombre, votantes]) => ({ nombre, votantes: votantes.sort() }))
    .sort((a, b) => b.votantes.length - a.votantes.length || a.nombre.localeCompare(b.nombre));
  let puesto = 0, anterior = null;
  lista.forEach(o => {
    if (o.votantes.length !== anterior) { puesto++; anterior = o.votantes.length; }
    o.puesto = puesto;
  });
  return lista;
}

function fotoDeOpcion(categoria, nombre) {
  const opcion = (CATEGORIAS_VOTACION[categoria] || []).find(n => n.nombre === nombre);
  return loginMap[nombre]?.avatar || opcion?.foto || opcion?.poster || "";
}

function filaResultado(categoria, opcion, empatados) {
  const foto = fotoDeOpcion(categoria, opcion.nombre);
  let cara;
  if (foto) {
    cara = new Image();
    cara.src = foto;
    cara.alt = "";
  } else {
    cara = el("span", "", opcion.nombre.charAt(0).toUpperCase());
  }
  cara.classList.add("res-foto");

  const fila = el("li", `res-fila puesto-${opcion.puesto}`, [
    el("span", "res-puesto", `${opcion.puesto}º`),
    cara,
    el("div", "res-datos", [
      el("strong", "", opcion.nombre),
      el("span", "", `Votado por ${opcion.votantes.join(", ")}`)
    ]),
    el("span", "res-votos", contarVotos(opcion.votantes.length))
  ]);
  if (empatados > 1) fila.querySelector(".res-datos").prepend(el("em", "", "Empate"));
  return fila;
}

export function pintarResultados(todos, contenedor) {
  const votos = ultimosVotos(todos);
  const personas = Object.keys(loginMap);
  const hanVotado = personas.filter(p => votos.some(v => v.usuario === p));
  const faltan = personas.filter(p => !hanVotado.includes(p));

  const resumen = el("div", "res-resumen", [
    el("strong", "", `${hanVotado.length} de ${personas.length}`),
    el("p", "", faltan.length ? `han votado. Faltan ${faltan.join(", ")}.` : "han votado. Ya están todos.")
  ]);

  // --- Vista 1: podio de cada categoria ---
  const categorias = [...new Set([...Object.keys(categoryImages), ...votos.map(v => v.categoria)])];
  const podios = el("div", "res-categorias");
  const sinVotos = [];
  categorias.forEach(categoria => {
    const lista = clasificar(votos.filter(v => v.categoria === categoria));
    if (!lista.length) { sinVotos.push(categoria); return; }

    const placa = new Image();
    placa.src = categoryImages[categoria] || DEFAULT_PLACA;
    placa.alt = "";
    const fila = o => filaResultado(categoria, o, lista.filter(x => x.puesto === o.puesto).length);

    const tarjeta = el("section", "res-categoria", [
      el("header", "", [placa, el("h3", "", categoria)]),
      el("ol", "", lista.filter(o => o.puesto <= 3).map(fila))
    ]);
    const resto = lista.filter(o => o.puesto > 3);
    if (resto.length) {
      tarjeta.append(el("details", "", [
        el("summary", "", `Ver el resto (${resto.length})`),
        el("ol", "", resto.map(fila))
      ]));
    }
    podios.append(tarjeta);
  });
  if (!votos.length) podios.append(el("p", "vacio", "Todavía no ha votado nadie."));
  else if (sinVotos.length) podios.append(el("p", "vacio", `Sin votos todavía: ${sinVotos.join(", ")}.`));

  // --- Vista 2: que ha votado cada persona ---
  const porPersona = el("div", "res-personas");
  personas.forEach(persona => {
    const suyos = votos.filter(v => v.usuario === persona)
      .sort((a, b) => categorias.indexOf(a.categoria) - categorias.indexOf(b.categoria));
    const cara = new Image();
    cara.src = loginMap[persona].avatar;
    cara.alt = "";
    cara.className = "res-foto";
    const ficha = el("details", "res-persona", [
      el("summary", "", [cara, el("strong", "", persona), el("span", "", suyos.length ? `${suyos.length} categorías` : "Aún no ha votado")])
    ]);
    ficha.append(el("ul", "", suyos.map(v => el("li", "", [el("span", "", v.categoria), el("strong", "", v.voto)]))));
    porPersona.append(ficha);
  });
  porPersona.hidden = true;

  // --- Botones para cambiar de vista ---
  const pestanas = el("div", "res-pestanas");
  [["Ganadores", podios], ["Qué ha votado cada uno", porPersona]].forEach(([texto, vista], i) => {
    const boton = el("button", "", texto);
    boton.type = "button";
    boton.setAttribute("aria-pressed", String(i === 0));
    boton.addEventListener("click", () => {
      podios.hidden = vista !== podios;
      porPersona.hidden = vista !== porPersona;
      pestanas.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === boton)));
    });
    pestanas.append(boton);
  });

  contenedor.replaceChildren(resumen, pestanas, podios, porPersona);
}

// Votos inventados para ver como queda el panel antes de tener base de datos
export function votosDeEjemplo() {
  const personas = Object.keys(loginMap);
  const deCosas = ["Fail del año", "Fiesta del año", "Foto del año", "Vídeo del año",
    "Mote / frase del año", "Outfit del año", "Lío del año", "Sticker del año", "Pareja del año"];
  return Object.keys(categoryImages).flatMap(categoria => {
    const opciones = deCosas.includes(categoria)
      ? ["Opción 1", "Opción 2", "Opción 3", "Opción 4"]
      : mezclarLista(personas).slice(0, 5);
    return personas.slice(0, 8).map(usuario => ({
      usuario, categoria, voto: unirVotos(mezclarLista(opciones).slice(0, VOTOS_POR_CATEGORIA))
    }));
  });
}

function mezclarLista(lista) {
  return lista.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
}
