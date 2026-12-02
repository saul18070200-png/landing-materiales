/* Cotizador de losa - Prefabricados MP
   Filtra obra vs. menudeo antes de mandar el lead a WhatsApp, lo guarda en
   Firestore y reporta la conversion a Google Ads.

   Regla que manda sobre todo lo demas: el lead NUNCA se pierde. Si Firestore
   falla, si tarda, o si todavia no hay configuracion, WhatsApp se abre igual.
*/

/* ---------- Configuracion ---------- */

// El mismo numero que el resto del sitio. El brief traia 524424253643, que
// resulto ser errata: si algun dia se abre una linea aparte para los leads del
// formulario, se cambia aqui y en ningun otro lado.
const WHATSAPP = "524428201102";

// La etiqueta de conversion se define en el <head> de index.html, junto al resto
// de la configuracion de Google, para no tener el ID repartido en dos archivos.
// Mientras diga PENDIENTE no se dispara ninguna conversion.
const ADS_LABEL = window.ADS_CONVERSION || "AW-XXXXXXXXX/PENDIENTE";

// Firebase del proyecto `prefabricados-mp`: consola > Configuracion del proyecto
// > Tus apps > SDK y configuracion. Mientras apiKey diga PENDIENTE no se intenta
// escribir nada y el formulario sigue funcionando completo.
const FIREBASE = {
    apiKey: "AIzaSyBJqJ521HfEvDfsxf5i9qe1gfvLNTNmclM",
    authDomain: "prefabricados-mp.firebaseapp.com",
    projectId: "prefabricados-mp",
    storageBucket: "prefabricados-mp.firebasestorage.app",
    messagingSenderId: "220481346995",
    appId: "1:220481346995:web:5b7ba995133f18c6d2ffc6"
};

// Topes de espera. Mas vale un lead sin registrar que un cliente viendo una
// pantalla muerta con el pulgar en el boton.
const ESPERA_FIRESTORE = 3000;
const ESPERA_CONVERSION = 1200;
const DIAS_VIDA_GCLID = 90;

// Debe coincidir con la ventana de conversion configurada en Google Ads (paso 2
// de la guia). Si alla la cambias, cambiala aqui.
const DIAS_VENTANA_CONVERSION = 30;


const MUNICIPIOS = ["Querétaro", "El Marqués", "Corregidora", "San Juan del Río",
    "Tequisquiapan", "Pedro Escobedo", "Colón", "Huimilpan", "Amealco",
    "Ezequiel Montes", "Cadereyta", "Otro"];

const URGENCIAS = [
    { value: "esta_semana",    label: "Esta semana" },
    { value: "proxima_semana", label: "Próxima semana" },
    { value: "proximo_mes",    label: "Próximo mes" },
    { value: "solo_cotizando", label: "Solo estoy cotizando" }
];

// Urgencias que NO reportan conversion a Google. Al que solo anda cotizando se
// le atiende igual y se guarda igual, pero no debe entrenar al algoritmo: si
// cuenta como conversion, Google sale a buscar mas gente que solo pregunta.
const URGENCIAS_SIN_CONVERSION = ["solo_cotizando"];

const PERFILES = ["Constructora", "Arquitecto", "Contratista", "Particular"];

/* ---------- Cotizar por producto ---------- */

// Todo se cotiza por piezas: el cliente pone las opciones del producto y el
// numero de piezas, y Isaac recibe el pedido listo sin repreguntar. Los botones
// de cada tarjeta y de su ficha tecnica traen data-producto y abren directo ese
// producto; los generales ("Cotiza tu losa") primero piden elegir el producto.
// Lo demas (municipio, urgencia, perfil, folio, Firestore, conversion) no cambia;
// la urgencia en particular se queda porque de ella depende que "solo estoy
// cotizando" no cuente como conversion.
//
// Las medidas son las del proveedor. No agregar ninguna que no se fabrique.
const PRODUCTOS = {
    vigueta:   { nombre: "Semivigueta",            titulo: "Cotiza Semivigueta",            campos: ["peralte", "largo"] },
    bovedilla: { nombre: "Bovedilla",              titulo: "Cotiza Bovedilla",              campos: ["tipo_bovedilla", "medida_bovedilla"] },
    caseton:   { nombre: "Casetón",                titulo: "Cotiza Casetón",                campos: ["altura_caseton"] },
    placas:    { nombre: "Placas de poliestireno", titulo: "Cotiza Placas de Poliestireno", campos: ["medida_placas"] }
};

// Selector del cuadro general ("Cotiza tu losa"): primero el producto y luego
// sus medidas y piezas, con los mismos campos de los selectores por tarjeta.
const LISTA_PRODUCTOS = [
    { value: "vigueta",   label: "Semivigueta" },
    { value: "bovedilla", label: "Bovedilla" },
    { value: "caseton",   label: "Casetón" },
    { value: "placas",    label: "Placas de poliestireno" }
];

const PERALTES = [
    { value: "P-15", label: "P-15 (15 cm)" },
    { value: "P-20", label: "P-20 (20 cm)" }
];

// De 1.00 a 7.00 m en pasos de 10 cm, igual que el cotizador interno. Se arma
// en centimetros enteros para no arrastrar errores de punto flotante.
const LARGOS = (function () {
    const lista = [];
    for (let cm = 100; cm <= 700; cm += 10) {
        const m = (cm / 100).toFixed(2);
        lista.push({ value: m, label: m + " m" });
    }
    return lista;
})();

// Largo de pieza arriba del cual la vigueta pasa su claro maximo garantizado,
// contando los 20 cm de apoyo que suma el Estimador. Se avisa, no se bloquea:
// el pedido entra igual y Isaac lo revisa con el cliente.
const LARGO_AVISO = {
    "P-15": { largo: 5.00, claro: "4.80" },
    "P-20": { largo: 5.60, claro: "5.40" }
};

const BOVEDILLAS_POR_TIPO = {
    concreto: [
        { value: "concreto 75x25x15 cm", label: "75 × 25 × 15 cm" },
        { value: "concreto 70x20x20 cm", label: "70 × 20 × 20 cm" }
    ],
    poliestireno: [
        { value: "poliestireno 1.22x0.63x15 cm", label: "1.22 × 0.63 × 15 cm" },
        { value: "poliestireno 1.22x0.63x20 cm", label: "1.22 × 0.63 × 20 cm" },
        { value: "poliestireno de 25 cm (sobre pedido)", label: "25 cm (sobre pedido)" }
    ]
};

const ALTURAS_CASETON = [
    { value: "40x40x15 cm", label: "40 × 40 × 15 cm" },
    { value: "40x40x20 cm", label: "40 × 40 × 20 cm" },
    { value: "40x40x25 cm", label: "40 × 40 × 25 cm" }
];

// El mismo tope que aceptan las reglas de Firestore.
const PIEZAS_MAX = 100000;

// Productos por envio: el cliente arma su lista con "Agregar otro producto".
// Es el tope de las reglas de Firestore (Firestore no deja revisar mas
// renglones en una sola escritura); si se cambia aqui, se cambia alla.
const MAX_PARTIDAS = 8;

// "Semivigueta P-15, largo 3.80 m" / "Bovedilla de concreto 75x25x15 cm" /
// "Casetón 40x40x20 cm" / "Placas de poliestireno, medida <la que escribio>"
function describirProducto(producto, medida) {
    if (producto === "bovedilla") return "Bovedilla de " + medida;
    if (producto === "placas") return "Placas de poliestireno, medida " + medida;
    return PRODUCTOS[producto].nombre + " " + medida;
}

/* ---------- GCLID ---------- */

// Se captura desde el primer render aunque todavia no haya campana corriendo:
// Google solo conserva el gclid 90 dias y no hay forma de recuperarlo despues.
function capturarGclid() {
    const gclid = new URLSearchParams(location.search).get("gclid");
    if (!gclid) return;
    try {
        localStorage.setItem("gclid", gclid);
        localStorage.setItem("gclid_fecha", new Date().toISOString());
    } catch (e) {
        console.warn("[cotizador] No se pudo guardar el gclid:", e);
    }
}

// Dias desde que se guardo el gclid, o null si no hay ninguno.
function edadGclidDias() {
    try {
        if (!localStorage.getItem("gclid")) return null;
        const fecha = Date.parse(localStorage.getItem("gclid_fecha") || "");
        // Sin fecha legible lo tratamos como recien llegado, no como caducado.
        if (!fecha) return 0;
        return (Date.now() - fecha) / 86400000;
    } catch (e) {
        return null;
    }
}

function leerGclid() {
    // Un gclid mas viejo que la ventana de Google ya no sirve para importar
    // la conversion y solo ensuciaria el reporte.
    const edad = edadGclidDias();
    if (edad === null || edad > DIAS_VIDA_GCLID) return null;
    try {
        return localStorage.getItem("gclid");
    } catch (e) {
        return null;
    }
}

// Si el visitante llego por un anuncio y la ventana de conversion sigue abierta,
// vale la pena pedirle el formulario: ese clic ya se pago y sin formulario Google
// nunca se entera de que produjo un lead. Pasada la ventana la conversion ya no
// contaria, asi que cobrarle friccion no compraria nada.
function vieneDeAnuncio() {
    const edad = edadGclidDias();
    return edad !== null && edad <= DIAS_VENTANA_CONVERSION;
}

/* ---------- Folio ---------- */

function generarFolio() {
    // Sin I, O, 0 ni 1: este codigo se dicta por telefono y se teclea a mano.
    const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    let folio = "";
    for (const b of bytes) folio += ABC[b % ABC.length];
    return folio;
}

/* ---------- Firestore ---------- */

async function guardarLead(datos) {
    if (FIREBASE.apiKey === "PENDIENTE") {
        console.warn("[cotizador] Firebase sin configurar. Lead no guardado:", datos);
        return false;
    }
    // Import dinamico: si el CDN de Firebase no carga, el fallo queda encerrado
    // aqui adentro y no se lleva al formulario por delante.
    const cdn = "https://www.gstatic.com/firebasejs/10.12.5/";
    const [app, fs] = await Promise.all([
        import(cdn + "firebase-app.js"),
        import(cdn + "firebase-firestore.js")
    ]);
    const db = fs.getFirestore(app.initializeApp(FIREBASE));
    await fs.addDoc(fs.collection(db, "leads"), Object.assign({}, datos, {
        fecha: fs.serverTimestamp()
    }));
    return true;
}

/* ---------- Google Ads ---------- */

function reportarConversion(folio, urgencia) {
    return new Promise(resolve => {
        const cuenta = URGENCIAS_SIN_CONVERSION.indexOf(urgencia) === -1;
        if (!cuenta || typeof gtag !== "function" || ADS_LABEL.indexOf("PENDIENTE") > -1) {
            return resolve();
        }
        // event_callback + timeout: sin esto, la redireccion a WhatsApp cancela
        // el ping a medio camino y la conversion nunca llega a registrarse.
        let resuelto = false;
        const seguir = () => { if (!resuelto) { resuelto = true; resolve(); } };
        gtag("event", "conversion", {
            send_to: ADS_LABEL,
            transaction_id: folio,
            event_callback: seguir
        });
        setTimeout(seguir, ESPERA_CONVERSION);
    });
}

/* ---------- Utilidades ---------- */

function conTope(promesa, ms) {
    return Promise.race([
        promesa,
        new Promise(resolve => setTimeout(() => resolve("tope"), ms))
    ]);
}

function textoPiezas(n) {
    return n + (n === 1 ? " pieza" : " piezas");
}

function armarMensaje(datos, folio) {
    const urgencia = URGENCIAS.find(u => u.value === datos.urgencia);
    // El pedido va en la primera linea, tal cual lo va a leer Isaac. El folio es
    // lo que une el chat con el lead guardado. Con varios productos, uno por
    // renglon.
    const pedido = datos.partidas
        ? "Hola, quiero cotizar:\n" + datos.partidas.map(function (p) {
            return "• " + describirProducto(p.producto, p.medida) + ": " + textoPiezas(p.piezas);
        }).join("\n") + "\n"
        : "Hola, quiero cotizar " + describirProducto(datos.producto, datos.medida) + ", " +
            textoPiezas(datos.piezas) + ".\n";
    const encabezado = pedido + "Folio: " + folio + "\n";
    return encabezado +
        "Municipio: " + datos.municipio + "\n" +
        "Para: " + (urgencia ? urgencia.label : datos.urgencia) + "\n" +
        "Soy: " + datos.perfil +
        (datos.nombre ? "\nNombre: " + datos.nombre : "") +
        // El telefono viaja tambien en el mensaje: si Firestore falla, el dato
        // que el cliente se molesto en escribir no se pierde.
        (datos.telefono ? "\nMi WhatsApp: " + datos.telefono : "");
}

function opciones(lista) {
    return lista.map(function (o) {
        return typeof o === "string"
            ? '<option value="' + o + '">' + o + '</option>'
            : '<option value="' + o.value + '">' + o.label + '</option>';
    }).join("");
}

/* ---------- Modal ---------- */

function construirModal() {
    const el = document.createElement("div");
    el.className = "modal-overlay";
    el.id = "leadModal";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
    '<div class="modal-box lead-box" role="dialog" aria-modal="true" aria-labelledby="leadTitle">' +
      '<div class="modal-header">' +
        '<div class="modal-header-top">' +
          '<span class="modal-tag">Cotizaci&oacute;n</span>' +
          '<button class="modal-close" id="leadClose" type="button" aria-label="Cerrar">&times;</button>' +
        '</div>' +
        '<h3 id="leadTitle">Cotiza tu losa</h3>' +
        '<span class="modal-company">Te contestamos por WhatsApp</span>' +
      '</div>' +
      '<div class="modal-body">' +
        '<form id="leadForm" novalidate>' +
          '<div class="lead-grid">' +
            // data-prod decide que campo se ve: "general" solo en el cuadro
            // general (el selector de producto), "fijo" solo cuando el boton ya
            // trae el producto, el nombre de un producto solo con ese producto y
            // "producto" siempre. Lo que no trae data-prod se ve siempre.
            //
            // La lista de lo que ya agrego va arriba del selector; el JS la
            // muestra en cuanto hay algo.
            '<div class="lead-full lead-lista" id="leadLista" hidden>' +
              '<p class="lead-lista-titulo" id="leadListaTitulo">Tu lista</p>' +
              '<ul id="leadPartidas"></ul>' +
            '</div>' +
            '<div class="calc-field lead-full" data-prod="general">' +
              '<label for="lead-producto" id="leadProductoLabel">&iquest;Qu&eacute; producto necesitas?</label>' +
              '<select id="lead-producto" name="producto_elegido">' +
                '<option value="">Selecciona...</option>' + opciones(LISTA_PRODUCTOS) +
              '</select>' +
              '<p class="lead-error" data-error="producto_elegido"></p>' +
            '</div>' +
            '<div class="calc-field" data-prod="vigueta" hidden>' +
              '<label for="lead-peralte">Peralte</label>' +
              '<select id="lead-peralte" name="peralte">' +
                '<option value="">Selecciona...</option>' + opciones(PERALTES) +
              '</select>' +
              '<p class="lead-error" data-error="peralte"></p>' +
            '</div>' +
            '<div class="calc-field" data-prod="vigueta" hidden>' +
              '<label for="lead-largo">Largo de cada pieza</label>' +
              '<select id="lead-largo" name="largo">' +
                '<option value="">Selecciona...</option>' + opciones(LARGOS) +
              '</select>' +
              '<p class="lead-error" data-error="largo"></p>' +
            '</div>' +
            '<div class="calc-field" data-prod="bovedilla" hidden>' +
              '<label for="lead-tipo-bovedilla">Tipo</label>' +
              '<select id="lead-tipo-bovedilla" name="tipo_bovedilla">' +
                '<option value="">Selecciona...</option>' +
                '<option value="concreto">Concreto</option>' +
                '<option value="poliestireno">Poliestireno</option>' +
              '</select>' +
              '<p class="lead-error" data-error="tipo_bovedilla"></p>' +
            '</div>' +
            '<div class="calc-field" data-prod="bovedilla" hidden>' +
              '<label for="lead-medida-bovedilla">Medida</label>' +
              '<select id="lead-medida-bovedilla" name="medida_bovedilla" disabled>' +
                '<option value="">Elige primero el tipo</option>' +
              '</select>' +
              '<p class="lead-error" data-error="medida_bovedilla"></p>' +
            '</div>' +
            '<div class="calc-field" data-prod="caseton" hidden>' +
              '<label for="lead-altura-caseton">Medida y altura</label>' +
              '<select id="lead-altura-caseton" name="altura_caseton">' +
                '<option value="">Selecciona...</option>' + opciones(ALTURAS_CASETON) +
              '</select>' +
              '<p class="lead-error" data-error="altura_caseton"></p>' +
            '</div>' +
            '<div class="calc-field lead-full" data-prod="placas" hidden>' +
              '<label for="lead-medida-placas">Medida que necesitas</label>' +
              '<input type="text" id="lead-medida-placas" name="medida_placas" maxlength="60" autocomplete="off" placeholder="Escr&iacute;bela como viene en tu proyecto">' +
              '<p class="lead-hint">Las fabricamos a los requerimientos de tu proyecto, altura variable.</p>' +
              '<p class="lead-error" data-error="medida_placas"></p>' +
            '</div>' +
            // type=text y no number: el number deja pasar "e", "-" y "." y en
            // varios navegadores entrega "" en vez del texto. Aqui se limpia a
            // puros digitos al teclear, como el telefono.
            '<div class="calc-field lead-full" data-prod="producto" hidden>' +
              '<label for="lead-piezas">N&uacute;mero de piezas</label>' +
              '<input type="text" id="lead-piezas" name="piezas" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" placeholder="Ej: 70">' +
              '<p class="lead-error" data-error="piezas"></p>' +
            '</div>' +
            // Pasa lo de arriba a la lista y deja el selector libre para otro
            // producto. Al llegar al tope se esconde y queda el aviso.
            '<div class="lead-full" data-prod="producto" hidden>' +
              '<button type="button" class="lead-agregar" id="leadAgregar">+ Agregar otro producto</button>' +
              '<p class="lead-hint" id="leadTope" hidden>Hasta ' + MAX_PARTIDAS + ' productos por env&iacute;o. Si necesitas m&aacute;s, m&aacute;ndanos el resto por WhatsApp.</p>' +
            '</div>' +
            '<div class="calc-field">' +
              '<label for="lead-municipio">Municipio de la obra</label>' +
              '<select id="lead-municipio" name="municipio" required>' +
                '<option value="">Selecciona...</option>' + opciones(MUNICIPIOS) +
              '</select>' +
              '<p class="lead-error" data-error="municipio"></p>' +
            '</div>' +
            '<div class="calc-field">' +
              '<label for="lead-urgencia">&iquest;Para cu&aacute;ndo la ocupas?</label>' +
              '<select id="lead-urgencia" name="urgencia" required>' +
                '<option value="">Selecciona...</option>' + opciones(URGENCIAS) +
              '</select>' +
              '<p class="lead-error" data-error="urgencia"></p>' +
            '</div>' +
            '<div class="calc-field">' +
              '<label for="lead-perfil">&iquest;Eres?</label>' +
              '<select id="lead-perfil" name="perfil" required>' +
                '<option value="">Selecciona...</option>' + opciones(PERFILES) +
              '</select>' +
              '<p class="lead-error" data-error="perfil"></p>' +
            '</div>' +
            '<div class="calc-field">' +
              '<label for="lead-nombre">Nombre <span class="lead-opcional">(opcional)</span></label>' +
              '<input type="text" id="lead-nombre" name="nombre" autocomplete="name" placeholder="&iquest;Con qui&eacute;n tenemos el gusto?">' +
              '<p class="lead-error" data-error="nombre"></p>' +
            '</div>' +
            '<div class="calc-field lead-full">' +
              '<label for="lead-telefono">WhatsApp <span class="lead-opcional">(opcional)</span></label>' +
              '<input type="tel" id="lead-telefono" name="telefono" inputmode="tel" autocomplete="tel-national" placeholder="10 d&iacute;gitos, por si se corta el chat">' +
              '<p class="lead-error" data-error="telefono"></p>' +
            '</div>' +
          '</div>' +
          '<p class="lead-aviso" id="leadAviso" hidden></p>' +
          '<button type="submit" class="btn-primary lead-submit" id="leadSubmit">' +
            '<span class="lead-submit-txt">Enviar y abrir WhatsApp</span>' +
          '</button>' +
          '<button type="button" class="lead-cancelar" id="leadCancelar" data-prod="fijo" hidden>Cancelar</button>' +
          '<p class="lead-pie">Te contesta Isaac Mojica. Sin costo y sin compromiso.<br>Al enviar aceptas nuestro <a href="/privacidad.html" target="_blank" rel="noopener">Aviso de Privacidad</a>.</p>' +
        '</form>' +
        '<div class="lead-ok" id="leadOk" hidden>' +
          '<div class="lead-ok-icon">' +
            '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
          '</div>' +
          '<h4>Listo, abrimos WhatsApp</h4>' +
          '<p>Tu folio es <strong id="leadFolio"></strong>. Gu&aacute;rdalo por si necesitas darle seguimiento.</p>' +
          '<a class="btn-primary" id="leadManual" href="#" target="_blank" rel="noopener">&iquest;No se abri&oacute;? Toca aqu&iacute;</a>' +
        '</div>' +
      '</div>' +
    '</div>';
    document.body.appendChild(el);
    return el;
}

/* ---------- Arranque ---------- */

capturarGclid();

document.addEventListener("DOMContentLoaded", function () {
    const modal = construirModal();
    const form = modal.querySelector("#leadForm");
    const okBox = modal.querySelector("#leadOk");
    const boton = modal.querySelector("#leadSubmit");
    const textoBoton = modal.querySelector(".lead-submit-txt");
    const aviso = modal.querySelector("#leadAviso");
    let enviando = false;
    let ultimoFoco = null;

    /* ---------- Embudo ---------- */

    // Sin esto no hay forma de distinguir "nadie quiere cotizar" de "todos abren
    // el formulario y se rajan". Cada paso se manda a GA4 por separado para poder
    // leer el embudo completo: abierto -> empezado -> enviado, y donde se cae.
    const CAMPOS = ["producto_elegido",
        "peralte", "largo", "tipo_bovedilla", "medida_bovedilla", "altura_caseton", "medida_placas", "piezas",
        "municipio", "urgencia", "perfil", "nombre", "telefono"];
    // Solo los obligatorios cuentan para `primer_faltante`: con nombre y
    // telefono opcionales, "falta nombre" ya no significa que algo espantara.
    const COMUNES_OBLIGATORIOS = ["municipio", "urgencia", "perfil"];
    let embudo = null;

    // Obligatorios: el producto (si el boton no lo trae), sus opciones, las
    // piezas y los comunes. Con productos ya en la lista, el selector puede
    // quedarse en blanco.
    function obligatorios() {
        if (partidas.length && editorVacio()) return COMUNES_OBLIGATORIOS.slice();
        const p = PRODUCTOS[form.dataset.producto];
        return (form.dataset.fijo ? [] : ["producto_elegido"])
            .concat(p ? p.campos : [], ["piezas"], COMUNES_OBLIGATORIOS);
    }

    function productoActual() {
        return form.dataset.producto || "general";
    }

    function medir(evento, params) {
        if (typeof gtag !== "function") return;
        gtag("event", evento, params || {});
    }

    // Un campo escondido por el modo no cuenta, aunque guarde un valor de la
    // vez anterior que se abrio el formulario.
    function seVe(el) {
        const caja = el.closest("[data-prod]");
        return !caja || !caja.hidden;
    }

    function camposLlenos() {
        return CAMPOS.filter(function (n) {
            const el = form.querySelector('[name="' + n + '"]');
            return el && seVe(el) && el.value.trim() !== "";
        });
    }

    // Cerrar la pantalla de exito no es un abandono: por eso el flag `enviado`.
    function abandonar(motivo) {
        if (!embudo || embudo.enviado) return;
        const llenos = camposLlenos();
        medir("cotizador_abandonado", {
            origen: embudo.origen,
            producto: embudo.producto,
            motivo: motivo,
            campos_llenos: llenos.length,
            ultimo_campo: embudo.ultimoCampo || "ninguno",
            // El primero que falta es, casi siempre, el campo que los espanto.
            // "ninguno" = lleno todos los obligatorios y aun asi no envio.
            primer_faltante: obligatorios().filter(function (c) { return llenos.indexOf(c) === -1; })[0] || "ninguno",
            partidas: partidas.length,
            segundos: Math.round((Date.now() - embudo.inicio) / 1000),
            // pagehide corre mientras la pagina ya se esta muriendo: sin beacon
            // el navegador cancela el request y el abandono mas comun de todos
            // seria justo el que nunca se alcanza a medir.
            transport_type: "beacon"
        });
        embudo = null;
    }

    // Marca avance en cuanto tocan un campo. El primer toque separa al que abrio
    // por curiosidad del que de verdad intento cotizar.
    function registrarAvance(e) {
        if (!embudo) return;
        const nombre = e.target && e.target.name;
        if (!nombre || CAMPOS.indexOf(nombre) === -1) return;
        embudo.ultimoCampo = nombre;
        if (!embudo.empezado) {
            embudo.empezado = true;
            medir("cotizador_empezado", { origen: embudo.origen, producto: embudo.producto, primer_campo: nombre });
        }
    }

    /* ---------- Modo producto ---------- */

    const titulo = modal.querySelector("#leadTitle");
    const campoPiezas = modal.querySelector("#lead-piezas").closest(".calc-field");
    const selTipoBov = modal.querySelector("#lead-tipo-bovedilla");
    const selMedidaBov = modal.querySelector("#lead-medida-bovedilla");
    let ultimoModo = "";

    function llenarMedidasBovedilla() {
        const lista = BOVEDILLAS_POR_TIPO[selTipoBov.value];
        selMedidaBov.innerHTML = '<option value="">' +
            (lista ? "Selecciona..." : "Elige primero el tipo") + "</option>" +
            (lista ? opciones(lista) : "");
        selMedidaBov.disabled = !lista;
    }
    selTipoBov.addEventListener("change", llenarMedidasBovedilla);

    // Muestra los campos del producto que aplica: el que trae el boton o, en el
    // cuadro general, el que el cliente eligio. dataset.producto es ese
    // producto (vacio mientras no elija).
    function mostrarCampos() {
        const fijo = form.dataset.fijo || "";
        const elegido = fijo || form.producto_elegido.value;
        const prod = PRODUCTOS[elegido] ? elegido : "";
        form.dataset.producto = prod;
        modal.querySelectorAll("[data-prod]").forEach(function (el) {
            const p = el.getAttribute("data-prod");
            el.hidden = p === "general" ? Boolean(fijo)
                : p === "fijo" ? !fijo
                : p === "producto" ? false
                : p !== prod;
        });
        // Piezas a lo ancho salvo con el caseton (una sola opcion), que cierra
        // la fila a su lado.
        campoPiezas.classList.toggle("lead-full", prod !== "caseton");
        if (prod === "vigueta") avisoVigueta(); else aviso.hidden = true;
    }

    /* ---------- Varios productos ---------- */

    // Cada vez que toca "Agregar otro producto", lo que lleva en el selector
    // pasa a esta lista y el selector queda libre para el siguiente. Al enviar,
    // lo que quede en el selector tambien entra si lo lleno; si lo dejo en
    // blanco, se manda solo la lista.
    let partidas = [];
    const cajaLista = modal.querySelector("#leadLista");
    const tituloLista = modal.querySelector("#leadListaTitulo");
    const ulPartidas = modal.querySelector("#leadPartidas");
    const btnAgregar = modal.querySelector("#leadAgregar");
    const avisoTope = modal.querySelector("#leadTope");
    const etiquetaProducto = modal.querySelector("#leadProductoLabel");
    const CAMPOS_EDITOR = ["producto_elegido", "peralte", "largo", "tipo_bovedilla", "medida_bovedilla",
        "altura_caseton", "medida_placas", "piezas"];

    function pintarLista() {
        ulPartidas.textContent = "";
        partidas.forEach(function (p, i) {
            const li = document.createElement("li");
            li.className = "lead-partida";
            const texto = document.createElement("span");
            texto.className = "lead-partida-txt";
            const nombre = document.createElement("strong");
            nombre.textContent = describirProducto(p.producto, p.medida);
            const cuantas = document.createElement("span");
            cuantas.className = "lead-partida-pz";
            cuantas.textContent = p.piezas.toLocaleString("es-MX") + (p.piezas === 1 ? " pieza" : " piezas");
            texto.append(nombre, cuantas);
            const quitar = document.createElement("button");
            quitar.type = "button";
            quitar.className = "lead-quitar";
            quitar.setAttribute("aria-label", "Quitar " + nombre.textContent);
            quitar.textContent = "×";
            quitar.addEventListener("click", function () {
                partidas.splice(i, 1);
                pintarLista();
                medir("cotizador_quitar", { origen: form.dataset.origen || "cta", partidas: partidas.length });
            });
            li.append(texto, quitar);
            ulPartidas.appendChild(li);
        });
        cajaLista.hidden = partidas.length === 0;
        tituloLista.textContent = "Tu lista (" + partidas.length + ")";
        etiquetaProducto.innerHTML = partidas.length
            ? 'Agrega otro producto <span class="lead-opcional">(opcional)</span>'
            : "&iquest;Qu&eacute; producto necesitas?";
        // El que esta en el selector cuenta: con 7 en la lista, el octavo es el
        // del selector y ya no se puede agregar otro.
        const lleno = partidas.length >= MAX_PARTIDAS - 1;
        btnAgregar.hidden = lleno;
        avisoTope.hidden = !lleno;
    }

    // En blanco = sin producto elegido y sin piezas (con lista, se puede enviar asi).
    function editorVacio() {
        return !form.dataset.fijo && !form.producto_elegido.value && !form.piezas.value.trim();
    }

    function limpiarEditor() {
        ["producto_elegido", "peralte", "largo", "tipo_bovedilla", "altura_caseton", "medida_placas", "piezas"]
            .forEach(function (n) { form.querySelector('[name="' + n + '"]').value = ""; });
        llenarMedidasBovedilla();
        CAMPOS_EDITOR.forEach(function (c) { marcarError(c, ""); });
    }

    // producto vacio o desconocido = cuadro general: primero elige el producto.
    function ponerModo(producto) {
        const fijo = PRODUCTOS[producto] ? producto : "";
        form.dataset.fijo = fijo;
        titulo.textContent = fijo ? PRODUCTOS[fijo].titulo : "Cotiza tu losa";

        // Otro producto u otro modo que la vez pasada: todo empieza en blanco
        // para que no viaje la medida de un producto con el nombre de otro, y
        // la lista tambien.
        const modo = fijo || "general";
        if (modo !== ultimoModo) {
            limpiarEditor();
            partidas = [];
        }
        ultimoModo = modo;
        pintarLista();
        CAMPOS.forEach(function (c) { marcarError(c, ""); });
        aviso.hidden = true;
        mostrarCampos();
    }
    form.producto_elegido.addEventListener("change", function () {
        marcarError("producto_elegido", "");
        mostrarCampos();
    });

    // Vigueta mas larga que su claro garantizado: aviso, no bloqueo.
    function avisoVigueta() {
        const tope = LARGO_AVISO[form.peralte.value];
        const largo = parseFloat(form.largo.value);
        if (tope && largo > tope.largo) {
            aviso.textContent = "Una vigueta " + form.peralte.value + " de " + largo.toFixed(2) +
                " m pasa de su claro máximo garantizado (" + tope.claro + " m entre apoyos). " +
                "Lo revisamos contigo, mándalo sin problema.";
            aviso.hidden = false;
        } else {
            aviso.hidden = true;
        }
    }
    form.peralte.addEventListener("change", avisoVigueta);
    form.largo.addEventListener("change", avisoVigueta);

    // Solo digitos: sin ceros a la izquierda de mas, sin signos ni decimales.
    form.piezas.addEventListener("input", function () {
        form.piezas.value = form.piezas.value.replace(/\D/g, "").slice(0, 6);
    });

    // Se valida solo lo del producto (los comunes se piden hasta enviar). Si
    // falta algo, se marca igual que al enviar y el foco cae en lo que falta.
    btnAgregar.addEventListener("click", function () {
        const prod = PRODUCTOS[form.dataset.producto] ? form.dataset.producto : "";
        const errores = {};
        const d = {};
        if (!prod) errores.producto_elegido = "Elige el producto que necesitas.";
        validarProducto(prod, d, errores);
        CAMPOS_EDITOR.forEach(function (c) { marcarError(c, errores[c]); });
        const primerError = Object.keys(errores)[0];
        if (primerError) {
            modal.querySelector('[name="' + primerError + '"]').focus();
            medir("cotizador_error", {
                origen: form.dataset.origen || "cta",
                producto: productoActual(),
                campos: Object.keys(errores).join(","),
                accion: "agregar"
            });
            return;
        }
        partidas.push({ producto: d.producto, medida: d.medida, piezas: d.piezas });
        medir("cotizador_agregar", { origen: form.dataset.origen || "cta", producto: d.producto, partidas: partidas.length });
        // Abierto desde una tarjeta: a partir del segundo producto el selector
        // es el general, porque el siguiente puede ser cualquiera.
        if (form.dataset.fijo) {
            form.dataset.fijo = "";
            titulo.textContent = "Cotiza tu losa";
            ultimoModo = "general";
        }
        limpiarEditor();
        mostrarCampos();
        pintarLista();
        // En celular el selector se queda sin foco a proposito: enfocarlo abre
        // el teclado o la rueda y tapa la lista que acaba de crecer.
        if (window.innerWidth > 720) form.producto_elegido.focus();
    });

    function abrir(origen, producto) {
        ultimoFoco = document.activeElement;
        ponerModo(producto);
        form.dataset.origen = origen || "cta";
        embudo = {
            origen: form.dataset.origen,
            producto: productoActual(),
            inicio: Date.now(),
            empezado: false,
            enviado: false,
            ultimoCampo: null
        };
        medir("cotizador_abierto", {
            origen: form.dataset.origen,
            producto: embudo.producto,
            // La pregunta que importa no es cuantos abren, sino si el que
            // llego pagado abandona mas que el organico. Sin este campo los
            // dos publicos quedan revueltos en el mismo numero.
            desde_anuncio: vieneDeAnuncio() ? "si" : "no"
        });
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");
        // El foco automatico en movil levanta el teclado y tapa el formulario.
        if (window.innerWidth > 720) {
            const primero = form.querySelector(".calc-field:not([hidden]) input, .calc-field:not([hidden]) select");
            setTimeout(function () { if (primero) primero.focus(); }, 320);
        }
    }

    function cerrar(motivo) {
        abandonar(motivo || "cerro_modal");
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
        // Desde la ficha tecnica el formulario se abre encima de ella: al
        // cancelar se vuelve a la ficha, y la pagina de atras no debe poder
        // moverse mientras la ficha siga abierta.
        if (!document.querySelector(".modal-overlay.open")) document.body.classList.remove("modal-open");
        if (ultimoFoco) ultimoFoco.focus();
    }

    // Los CTA conservan su href a WhatsApp: si este modulo no carga, el boton
    // sigue sirviendo. Solo interceptamos cuando el modal ya existe.
    //
    //   data-form="cotizar"     abre el formulario
    //   data-form="si-anuncio"  paso libre SIEMPRE: son los enlaces que prometen
    //                           WhatsApp directo, y meterle el formulario justo al
    //                           trafico pagado resulto ser la peor friccion del
    //                           sitio (GA4: abrian y se iban sin tocar un campo).
    //                           El click se mide como contacto y, cuando la
    //                           etiqueta este dada de alta, como conversion.
    document.querySelectorAll("[data-form]").forEach(function (cta) {
        const modo = cta.getAttribute("data-form");
        cta.addEventListener("click", function (e) {
            if (modo !== "cotizar") {
                // Esto si es un contacto real por WhatsApp, no una apertura de
                // formulario. Se mide aqui porque script.js ya no toca los
                // [data-form], para no contar el mismo click dos veces.
                medir("contacto", {
                    canal: "whatsapp",
                    origen: cta.getAttribute("data-origen") || "sin-etiqueta"
                });
                // Se manda siempre: Google solo la cuenta si la visita traia
                // un clic de anuncio que atribuir.
                const etiqueta = window.ADS_CONVERSION_CONTACTO || "";
                if (etiqueta && etiqueta.indexOf("PENDIENTE") === -1) {
                    medir("conversion", { send_to: etiqueta });
                }
                return;
            }
            e.preventDefault();
            // data-producto se lee al momento del click y no al cargar: el
            // boton de la ficha tecnica cambia de producto segun la ficha.
            abrir(cta.getAttribute("data-origen"), cta.getAttribute("data-producto"));
        });
    });

    // Captura en fase de captura: los select disparan change, los input disparan input.
    form.addEventListener("input", registrarAvance, true);
    form.addEventListener("change", registrarAvance, true);

    // Irse con el formulario abierto es el abandono mas comun y el que ningun
    // click reporta. pagehide es el unico evento confiable en Safari movil.
    window.addEventListener("pagehide", function () { abandonar("salio_del_sitio"); });

    modal.querySelector("#leadClose").addEventListener("click", function () { cerrar(); });
    // Cancelar (solo en modo producto) cierra sin enviar nada y regresa el foco
    // al boton de la tarjeta o de la ficha que lo abrio.
    modal.querySelector("#leadCancelar").addEventListener("click", function () { cerrar("cancelo"); });
    modal.addEventListener("click", function (e) { if (e.target === modal) cerrar(); });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && modal.classList.contains("open")) cerrar();
    });

    // Solo digitos, y solo los 10 de un movil mexicano.
    const tel = modal.querySelector("#lead-telefono");
    tel.addEventListener("input", function () {
        tel.value = tel.value.replace(/\D/g, "").slice(0, 10);
    });

    function marcarError(campo, mensaje) {
        const p = modal.querySelector('[data-error="' + campo + '"]');
        const input = modal.querySelector('[name="' + campo + '"]');
        if (p) p.textContent = mensaje || "";
        if (input) input.classList.toggle("invalido", Boolean(mensaje));
    }

    // Opciones del producto y piezas. Las llaves de `errores` van en el orden en
    // que se ven los campos: el foco cae en el primero que falta.
    function validarProducto(prod, d, errores) {
        let medida = "";
        if (prod === "vigueta") {
            if (!form.peralte.value) errores.peralte = "Elige el peralte.";
            if (!form.largo.value) errores.largo = "Elige el largo de cada pieza.";
            medida = form.peralte.value + ", largo " + form.largo.value + " m";
        } else if (prod === "bovedilla") {
            if (!form.tipo_bovedilla.value) errores.tipo_bovedilla = "Elige concreto o poliestireno.";
            else if (!form.medida_bovedilla.value) errores.medida_bovedilla = "Elige la medida.";
            medida = form.medida_bovedilla.value;
        } else if (prod === "caseton") {
            if (!form.altura_caseton.value) errores.altura_caseton = "Elige la altura.";
            medida = form.altura_caseton.value;
        } else if (prod === "placas") {
            medida = form.medida_placas.value.trim().replace(/\s+/g, " ");
            if (medida.length < 2) errores.medida_placas = "Escribe la medida que necesitas.";
        }
        const textoPiezas = form.piezas.value.trim();
        const piezas = /^\d+$/.test(textoPiezas) ? parseInt(textoPiezas, 10) : NaN;
        if (!(piezas >= 1)) errores.piezas = "Pon cuántas piezas necesitas, mínimo 1.";
        else if (piezas > PIEZAS_MAX) errores.piezas = "Para más de 100,000 piezas escríbenos directo por WhatsApp.";

        d.producto = prod;
        d.medida = medida;
        d.piezas = piezas;
        // Vacios a proposito: las reglas de Firestore solo los aceptan vacios
        // cuando el lead trae producto.
        d.metros = null;
        d.claro = null;
    }

    function validar() {
        const prod = PRODUCTOS[form.dataset.producto] ? form.dataset.producto : "";
        const errores = {};
        const d = {};
        // Con productos en la lista y el selector en blanco, se manda la lista
        // tal cual; si el selector trae algo, se valida y entra al final.
        const soloLista = partidas.length > 0 && editorVacio();
        if (soloLista) {
            d.metros = null;
            d.claro = null;
        } else {
            if (!prod) errores.producto_elegido = "Elige el producto que necesitas.";
            validarProducto(prod, d, errores);
        }
        d.municipio = form.municipio.value;
        d.urgencia = form.urgencia.value;
        d.perfil = form.perfil.value;
        d.nombre = form.nombre.value.trim();
        d.telefono = form.telefono.value.replace(/\D/g, "");
        if (!d.municipio) errores.municipio = "Elige el municipio de la obra.";
        if (!d.urgencia) errores.urgencia = "Elige para cuándo la ocupas.";
        if (!d.perfil) errores.perfil = "Elige una opción.";
        // Nombre y telefono son opcionales: llegan solos al escribir por
        // WhatsApp. Solo se valida el formato del telefono si lo escribieron.
        if (d.telefono && d.telefono.length !== 10) errores.telefono = "Si nos dejas tu WhatsApp, va a 10 dígitos.";

        CAMPOS.forEach(function (c) { marcarError(c, errores[c]); });

        const primerError = Object.keys(errores)[0];
        if (primerError) {
            modal.querySelector('[name="' + primerError + '"]').focus();
            return null;
        }
        // Un producto: el lead de siempre. Varios: `partidas` trae la lista
        // completa y producto/medida/piezas repiten el primero (asi lo piden
        // las reglas de Firestore).
        const todas = soloLista ? partidas.slice()
            : partidas.concat([{ producto: d.producto, medida: d.medida, piezas: d.piezas }]);
        d.producto = todas[0].producto;
        d.medida = todas[0].medida;
        d.piezas = todas[0].piezas;
        if (todas.length > 1) d.partidas = todas;
        return d;
    }

    // Para GA4 y Ads: el producto, o "varios", y el total de piezas.
    function resumenEnvio(datos) {
        if (!datos.partidas) return { producto: datos.producto, piezas: datos.piezas, partidas: 1 };
        return {
            producto: "varios",
            piezas: datos.partidas.reduce(function (a, p) { return a + p.piezas; }, 0),
            partidas: datos.partidas.length
        };
    }

    form.addEventListener("submit", async function (e) {
        e.preventDefault();
        if (enviando) return;

        const datos = validar();
        if (!datos) {
            // Que campo trabo el envio. Si todos se atoran en el mismo, el problema
            // es ese campo, no el formulario entero.
            const fallos = CAMPOS.filter(function (n) {
                const p = modal.querySelector('[data-error="' + n + '"]');
                return p && p.textContent.trim() !== "";
            });
            medir("cotizador_error", {
                origen: form.dataset.origen || "cta",
                producto: productoActual(),
                campos: fallos.join(",") || "desconocido"
            });
            return;
        }

        if (embudo) embudo.enviado = true;
        const resumen = resumenEnvio(datos);
        medir("cotizador_enviado", {
            origen: form.dataset.origen || "cta",
            producto: resumen.producto,
            partidas: resumen.partidas,
            urgencia: datos.urgencia,
            segundos: embudo ? Math.round((Date.now() - embudo.inicio) / 1000) : 0
        });

        enviando = true;
        boton.disabled = true;
        boton.classList.add("cargando");
        textoBoton.textContent = "Enviando...";

        const folio = generarFolio();
        const url = "https://wa.me/" + WHATSAPP + "?text=" +
            encodeURIComponent(armarMensaje(datos, folio));

        // La confirmacion se pinta ANTES de esperar a la red. Si Firestore tarda,
        // el cliente ve su folio y el boton manual, no un boton girando en vano.
        form.hidden = true;
        okBox.hidden = false;
        modal.querySelector("#leadFolio").textContent = folio;
        modal.querySelector("#leadManual").href = url;

        const registro = Object.assign({}, datos, {
            folio: folio,
            gclid: leerGclid(),
            origen: form.dataset.origen || "cta",
            estatus: "nuevo"
        });

        // El catch va sobre la promesa de guardado, NO sobre el Promise.race: si
        // Firestore rechaza despues del tope, el error igual se reporta en vez
        // de perderse como unhandled rejection.
        const guardado = guardarLead(registro)
            .then(function (ok) {
                console.log(ok
                    ? "[cotizador] Lead " + folio + " guardado en Firestore."
                    : "[cotizador] Lead " + folio + " NO guardado (falta configuracion).");
                return ok;
            })
            .catch(function (err) {
                console.error("[cotizador] Firestore rechazo el lead " + folio + ":", err);
                return false;
            });

        // Ambos con tope. Pase lo que pase, abajo se abre WhatsApp.
        try {
            await Promise.all([
                conTope(guardado, ESPERA_FIRESTORE),
                reportarConversion(folio, datos.urgencia)
            ]);
        } catch (err) {
            console.error("[cotizador] Error inesperado:", err);
        }

        if (typeof gtag === "function") {
            gtag("event", "generate_lead", {
                folio: folio,
                perfil: datos.perfil,
                urgencia: datos.urgencia,
                municipio: datos.municipio,
                producto: resumen.producto,
                piezas: resumen.piezas,
                partidas: resumen.partidas
            });
        }

        window.location.href = url;
    });
});
