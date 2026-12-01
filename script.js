document.addEventListener("DOMContentLoaded", () => {
    const header = document.getElementById("header");
    window.addEventListener("scroll", () => {
        // El padding lo maneja el CSS (con sus media queries); aqui solo la clase.
        header.classList.toggle("scrolled", window.scrollY > 50);
    });

    const navToggle = document.getElementById("navToggle");
    const mainnav = document.getElementById("mainnav");
    if (navToggle && mainnav) {
        navToggle.addEventListener("click", () => {
            const open = mainnav.classList.toggle("open");
            navToggle.classList.toggle("open", open);
            navToggle.setAttribute("aria-expanded", open ? "true" : "false");
        });
        mainnav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
            mainnav.classList.remove("open"); navToggle.classList.remove("open");
            navToggle.setAttribute("aria-expanded", "false");
        }));
    }

    document.querySelectorAll("a[href^=\"#\"]").forEach(anchor => {
        anchor.addEventListener("click", function(e) {
            const href = this.getAttribute("href");
            // #calcWA nace con href="#" y el estimador se lo cambia por el enlace
            // de WhatsApp: sin este filtro querySelector truena con esa URL.
            if (href.length < 2 || href.charAt(0) !== "#") return;
            const target = document.querySelector(href);
            if (target) { e.preventDefault(); target.scrollIntoView({ behavior: "smooth", block: "start" }); }
        });
    });

    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add("visible"); revealObserver.unobserve(entry.target); } });
    }, { threshold: 0.15, rootMargin: "0px 0px -50px 0px" });
    document.querySelectorAll(".product-card, .section-title, .why-item, .guarantee-card").forEach(el => {
        el.classList.add("reveal-init");
        revealObserver.observe(el);
    });

    // Fichas tecnicas (modal)
    const specData = {
        vigueta: {
            tag: "Ficha Técnica",
            title: "Semivigueta de Alma Abierta",
            pdf: "assets/docs/ficha-tecnica-vigueta.pdf",
            wa: "https://wa.me/524428201102?text=Hola,%20cotizacion%20semivigueta%20de%20alma%20abierta",
            html: `
                <div class="modal-kpis">
                    <div class="modal-kpi"><span class="kpi-val">310</span><span class="kpi-unit">kg/m²</span><span class="kpi-label">Carga útil</span></div>
                    <div class="modal-kpi"><span class="kpi-val">4.80</span><span class="kpi-unit">m</span><span class="kpi-label">Claro P-15</span></div>
                    <div class="modal-kpi"><span class="kpi-val">5.40</span><span class="kpi-unit">m</span><span class="kpi-label">Claro P-20</span></div>
                </div>
                <div class="modal-section-label">Acero de refuerzo</div>
                <div class="modal-compare">
                    <div class="modal-compare-col">
                        <div class="modal-col-head p15">P-15 · 15 cm</div>
                        <div class="modal-col-row"><span>Armadura</span>14/64</div>
                        <div class="modal-col-row"><span>Varilla sup.</span>1/4" Gr. 60</div>
                        <div class="modal-col-row"><span>Diagonal</span>Cal. #8 Gr. 50</div>
                        <div class="modal-col-row"><span>Peso del sistema</span>220 kg/m²</div>
                    </div>
                    <div class="modal-compare-col">
                        <div class="modal-col-head p20">P-20 · 20 cm</div>
                        <div class="modal-col-row"><span>Armadura</span>19/64</div>
                        <div class="modal-col-row"><span>Varilla sup.</span>1/4" Gr. 60</div>
                        <div class="modal-col-row"><span>Diagonal</span>Cal. #8 Gr. 50</div>
                        <div class="modal-col-row"><span>Peso del sistema</span>240 kg/m²</div>
                    </div>
                </div>
                <div class="modal-spec-row"><span>Varillín Gr. 60</span><strong>5/16" y 1/4" · fy = 6000 kg/cm²</strong></div>
                <div class="modal-spec-row"><span>Peso de la semivigueta</span><strong>15 kg por metro lineal</strong></div>
                <div class="modal-note-row">El peso del sistema (220-240 kg/m²) es el de la losa terminada: vigueta, bovedilla y capa de compresión.</div>
                <div class="modal-section-label">Concreto</div>
                <div class="modal-spec-row"><span>Patín precolado</span><strong>f'c ≥ 250 kg/cm²</strong></div>
                <div class="modal-spec-row"><span>Tamaño máx. de agregado (T.M.A.)</span><strong>10 mm</strong></div>
                <div class="modal-spec-row"><span>Capa de compresión</span><strong>f'c = 200 kg/cm² (por constructor)</strong></div>
                <div class="modal-section-label">Instalación</div>
                <div class="modal-spec-row"><span>Separación entre puntales</span><strong>máx. 1.50 m</strong></div>
                <div class="modal-spec-row"><span>Largeros transversales P-15</span><strong>cada 1.30 m</strong></div>
                <div class="modal-spec-row"><span>Largeros transversales P-20</span><strong>cada 1.20 m</strong></div>
            `
        },
        bovedilla: {
            tag: "Ficha Técnica",
            title: "Bovedilla",
            pdf: "assets/docs/ficha-tecnica-bovedilla.pdf",
            wa: "https://wa.me/524428201102?text=Hola,%20cotizacion%20bovedilla",
            html: `
                <div class="modal-section-label">Bovedilla de Concreto</div>
                <div class="modal-spec-row"><span>Medidas (L × A × H)</span><strong>75 × 25 × 15 cm</strong></div>
                <div class="modal-spec-row"><span>Medidas alternativa</span><strong>70 × 20 × 20 cm</strong></div>
                <div class="modal-spec-row"><span>Peraltes</span><strong>15 y 20 cm, según la medida</strong></div>
                <div class="modal-section-label">Bovedilla de Poliestireno (EPS)</div>
                <div class="modal-spec-row"><span>En existencia</span><strong>1.22 × 0.63 × 15 cm y 1.22 × 0.63 × 20 cm</strong></div>
                <div class="modal-spec-row"><span>Sobre pedido</span><strong>Peralte de 25 cm</strong></div>
                <div class="modal-spec-row"><span>Peraltes disponibles</span><strong>15, 20 y 25 cm</strong></div>
                <div class="modal-spec-row"><span>Ventaja</span><strong>Mayor aislamiento térmico y acústico</strong></div>
                <div class="modal-spec-row"><span>Peso</span><strong>Más ligera que concreto</strong></div>
            `
        },
        caseton: {
            tag: "Ficha Técnica",
            title: "Casetón de Poliestireno",
            pdf: "assets/docs/ficha-tecnica-caseton.pdf",
            wa: "https://wa.me/524428201102?text=Hola,%20cotizacion%20caseton",
            html: `
                <div class="modal-kpis" style="grid-template-columns:1fr 1fr;">
                    <div class="modal-kpi"><span class="kpi-val">40×40</span><span class="kpi-unit">cm</span><span class="kpi-label">Medida estándar</span></div>
                    <div class="modal-kpi"><span class="kpi-val">1–2</span><span class="kpi-unit">dir.</span><span class="kpi-label">Losas nervadas</span></div>
                </div>
                <div class="modal-section-label">Especificaciones</div>
                <div class="modal-spec-row"><span>Material</span><strong>Poliestireno expandido (EPS)</strong></div>
                <div class="modal-spec-row"><span>Medida estándar</span><strong>40 × 40 cm</strong></div>
                <div class="modal-spec-row"><span>Altura</span><strong>Variable, se fabrica a proyecto</strong></div>
                <div class="modal-spec-row"><span>Aplicación</span><strong>Losas nervadas 1 y 2 direcciones</strong></div>
                <div class="modal-spec-row"><span>Fabricación</span><strong>Piezas a la medida del proyecto</strong></div>
            `
        },
        // Sin PDF a proposito (el modal esconde el boton de descarga) y sin
        // medida fija: el proveedor las fabrica a requerimientos del proyecto,
        // asi que la medida la escribe el cliente al cotizar.
        placas: {
            tag: "Ficha Técnica",
            title: "Placas de Poliestireno",
            wa: "https://wa.me/524428201102?text=Hola,%20cotizacion%20placas%20de%20poliestireno",
            html: `
                <div class="modal-section-label">Especificaciones</div>
                <div class="modal-spec-row"><span>Material</span><strong>Poliestireno expandido (EPS)</strong></div>
                <div class="modal-spec-row"><span>Aplicación</span><strong>Losas nervadas</strong></div>
                <div class="modal-spec-row"><span>Fabricación</span><strong>A requerimientos del proyecto</strong></div>
                <div class="modal-spec-row"><span>Altura</span><strong>Variable</strong></div>
                <div class="modal-note-row">No manejamos una medida estándar: al cotizar escribe la medida que necesitas y la fabricamos para tu proyecto.</div>
            `
        }
    };
    const modal = document.getElementById("specModal");
    if (modal) {
        const mTag = document.getElementById("modalTag");
        const mTitle = document.getElementById("modalTitle");
        const mBody = document.getElementById("modalBody");
        const mCta = document.getElementById("modalCta");
        const mPdf = document.getElementById("modalPdf");
        const openModal = key => {
            const d = specData[key]; if (!d) return;
            mTag.textContent = d.tag; mTitle.textContent = d.title; mCta.href = d.wa;
            // El boton de la ficha abre el selector de ESTE producto en el
            // cotizador (lo lee al momento del click).
            mCta.setAttribute("data-producto", key);
            if (mPdf) { if (d.pdf) { mPdf.href = d.pdf; mPdf.style.display = ""; } else { mPdf.style.display = "none"; } }
            mBody.innerHTML = d.html;
            modal.classList.add("open"); document.body.classList.add("modal-open");
            modal.setAttribute("aria-hidden", "false");
        };
        const closeModal = () => {
            modal.classList.remove("open"); document.body.classList.remove("modal-open");
            modal.setAttribute("aria-hidden", "true");
        };
        document.querySelectorAll(".spec-btn").forEach(b => b.addEventListener("click", () => openModal(b.dataset.spec)));
        document.getElementById("modalClose").addEventListener("click", closeModal);
        modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
        document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
    }

    // Calculadora de materiales (calibrada con datos reales de Prefabricados MP)
    // Ancho = dimension de la pieza en la direccion del claro (a lo largo de la vigueta)
    const BOVEDILLAS = {
        c75: { nombre: "concreto 75×25×15 cm", ancho: 0.25 },
        c70: { nombre: "concreto 70×20×20 cm", ancho: 0.20 },
        eps: { nombre: "poliestireno 1.22×0.63 m", ancho: 1.22 }
    };
    window.calcularLosa = function() {
        const claro = parseFloat(document.getElementById("calc-claro").value);
        const ancho = parseFloat(document.getElementById("calc-largo").value);
        const peralte = document.getElementById("calc-peralte").value;
        const tipoBov = document.getElementById("calc-bovedilla").value;
        const errEl = document.getElementById("calcError");
        const resEl = document.getElementById("calcResultado");
        const fallo = function(html) {
            errEl.innerHTML = html;
            errEl.style.display = "block";
            resEl.classList.remove("active");
        };
        if (!claro || claro <= 0 || !ancho || ancho <= 0) {
            return fallo("⚠ Ingresa el claro y el ancho de tu losa para calcular.");
        }
        if (claro > 12 || ancho > 60) {
            return fallo("⚠ Revisa las medidas: parece que van en centímetros. Ingrésalas en metros.");
        }
        const claroMax = peralte === "15" ? 4.80 : 5.40;
        if (claro > claroMax) {
            const aviso = "Hola, tengo una losa con claro de " + claro + " m y ancho de " + ancho + " m. Rebasa el claro de P-" + peralte + " y necesito asesoría.";
            return fallo("⚠ Un claro de " + claro + " m rebasa el máximo de P-" + peralte + " (" + claroMax + " m). Esa losa necesita revisión estructural, por eso no estimamos piezas. " +
                "<a href=\"https://wa.me/524428201102?text=" + encodeURIComponent(aviso) + "\" target=\"_blank\" rel=\"noopener\">Escríbele a Isaac por WhatsApp</a>");
        }
        errEl.style.display = "none";
        document.getElementById("calcWarning").style.display = "none";

        const ESPACIADO = 0.80;
        const OVERHANG = 0.20;
        // La vigueta se apoya en los dos extremos: n tramos necesitan n+1 piezas
        const numViguetas = Math.ceil(ancho / ESPACIADO) + 1;
        const longVigueta = +(claro + OVERHANG).toFixed(2);
        const m2 = claro * ancho;
        // Bovedillas por hilera segun la medida elegida, no por area
        const bov = BOVEDILLAS[tipoBov] || BOVEDILLAS.c75;
        const hileras = numViguetas - 1;
        const bovedillas = hileras * Math.ceil(claro / bov.ancho);

        document.getElementById("calcViguetaNum").textContent = numViguetas;
        document.getElementById("calcViguetaLen").textContent = "piezas de " + longVigueta + " m";
        document.getElementById("calcBovedillas").textContent = bovedillas;
        document.getElementById("calcBovedillaTipo").textContent = "piezas de " + bov.nombre;
        resEl.classList.add("active");
        // La aclaracion va dentro del mensaje a proposito: asi el cliente y Isaac
        // ven lo mismo, y nadie llega diciendo "es que la calculadora dijo".
        const msg = "Hola, quiero cotizar mi losa con los datos del Estimador:\n" +
            "• Claro entre apoyos: " + claro + " m\n" +
            "• Ancho de la losa: " + ancho + " m\n" +
            "• Superficie: " + m2.toFixed(1) + " m²\n" +
            "• Peralte de vigueta: P-" + peralte + "\n" +
            "• Tipo de bovedilla: " + bov.nombre + "\n" +
            "• Viguetas: " + numViguetas + " piezas de " + longVigueta + " m\n" +
            "• Bovedillas: " + bovedillas + " piezas\n\n" +
            "Entiendo que las cantidades son aproximadas y que el precio se confirma con el despiece real de la losa.";
        document.getElementById("calcWA").href = "https://wa.me/524428201102?text=" + encodeURIComponent(msg);
    };

    // Una vez que calcularon, cualquier cambio en las medidas vuelve a correr el
    // mismo calculo: lo que se ve en pantalla y el mensaje que viaja a WhatsApp
    // nunca se quedan con los valores de antes. Si la medida nueva no es valida,
    // calcularLosa esconde el resultado (y con el, el boton) y avisa por que.
    const CAMPOS_CALC = ["calc-claro", "calc-largo", "calc-peralte", "calc-bovedilla"];
    const firmaCalc = () => CAMPOS_CALC.map(id => document.getElementById(id).value).join("|");
    let estimadorUsado = false;
    let ultimaFirma = "";
    const btnCalcular = document.querySelector(".calc-btn");
    if (btnCalcular) btnCalcular.addEventListener("click", () => { estimadorUsado = true; ultimaFirma = firmaCalc(); });
    CAMPOS_CALC.forEach(id => {
        const campo = document.getElementById(id);
        if (!campo) return;
        const recalcular = e => {
            if (!estimadorUsado) return;
            // A medio teclear un decimal ("3.") el campo vale "" un instante: ahi
            // no se recalcula, se espera al siguiente digito o a que suelten el campo.
            if (e.type === "input" && campo.value === "") return;
            // El change que llega al soltar el campo trae los mismos valores que el
            // ultimo input. Recalcular otra vez reescribiria el aviso de claro
            // excedido justo cuando le dan clic a su enlace, y ese clic se perderia.
            const firma = firmaCalc();
            if (firma === ultimaFirma) return;
            ultimaFirma = firma;
            window.calcularLosa();
        };
        campo.addEventListener("input", recalcular);
        campo.addEventListener("change", recalcular);
    });

});

// Medicion de contactos. Va fuera del DOMContentLoaded principal a proposito:
// si algo falla alla adentro, el seguimiento de leads sigue funcionando.
// No hace nada hasta que se configure GA_ID en el head de index.html.
document.addEventListener("DOMContentLoaded", () => {
    // Los [data-form] los mide el cotizador, que es el unico que sabe si el
    // click abrio el formulario o paso derecho a WhatsApp. Contarlos aqui
    // tambien inflaba "contacto" con gente que solo vio un formulario y nunca
    // le escribio a nadie. #calcWA y #modalCta ya traen data-form.
    const SELECTOR = 'a[href^="https://wa.me/"]:not([data-form]), a[href^="tel:"]';
    document.querySelectorAll(SELECTOR).forEach(a => {
        a.addEventListener("click", () => {
            if (typeof window.gtag !== "function") return;
            const esWhats = a.href.indexOf("wa.me") > -1;
            const origen = a.getAttribute("data-origen")
                || a.getAttribute("aria-label")
                || a.textContent.trim().slice(0, 40)
                || "sin-etiqueta";
            window.gtag("event", "contacto", {
                canal: esWhats ? "whatsapp" : "telefono",
                origen: origen
            });
            // Se manda siempre: Google solo la cuenta si la visita traia un
            // clic de anuncio, asi que no hay que filtrar aqui.
            const etiqueta = window.ADS_CONVERSION_CONTACTO || "";
            if (etiqueta && etiqueta.indexOf("PENDIENTE") === -1) {
                window.gtag("event", "conversion", { send_to: etiqueta });
            }
        });
    });
});

// Eventos para Google Tag Manager (GTM-PFDQFTNV). En GTM cada uno dispara su
// conversion de Ads:
//   clic_whatsapp   -> "Clic en WhatsApp"             (origen = data-origen)
//   clic_estimador  -> "Clic en Calcular (Estimador)" (boton = calcular | pedir_cotizacion)
// Un clic nunca cuenta en las dos: "Pedir cotizacion con estas medidas" tambien
// abre WhatsApp, pero se reporta solo como estimador.
//
// Va en document y en fase de burbuja a proposito: alcanza los enlaces que se
// arman despues de cargar (el aviso de claro excedido) y, para cuando llega
// aqui, el cotizador ya decidio si intercepto el clic para abrir su formulario
// (defaultPrevented). Ese clic todavia no abre WhatsApp, asi que no se cuenta.
document.addEventListener("click", e => {
    const el = e.target.closest ? e.target.closest("a, button") : null;
    if (!el) return;
    const dl = window.dataLayer = window.dataLayer || [];
    const abreWhatsApp = el.tagName === "A" && el.href.indexOf("https://wa.me/") === 0;
    if (el.id === "calcWA") {
        if (abreWhatsApp) dl.push({ event: "clic_estimador", boton: "pedir_cotizacion" });
    } else if (el.classList.contains("calc-btn")) {
        dl.push({ event: "clic_estimador", boton: "calcular" });
    } else if (abreWhatsApp && !e.defaultPrevented) {
        dl.push({
            event: "clic_whatsapp",
            origen: el.getAttribute("data-origen")
                || el.getAttribute("aria-label")
                || el.textContent.trim().slice(0, 40)
                || "sin-etiqueta"
        });
    }
});

// El boton flotante de WhatsApp se retira cuando la seccion visible ya ofrece
// la misma accion en grande: encimado al boton "Llamar ahora" o al banner final
// provocaba taps errados justo en el flujo de contacto.
document.addEventListener("DOMContentLoaded", () => {
    const flotante = document.querySelector(".whatsapp-float");
    const zonas = document.querySelectorAll(".contact-ctas, .cta-banner, .garantias-cta");
    if (!flotante || !zonas.length || !("IntersectionObserver" in window)) return;
    const visibles = new Set();
    const obs = new IntersectionObserver(entries => {
        entries.forEach(en => {
            if (en.isIntersecting) visibles.add(en.target);
            else visibles.delete(en.target);
        });
        flotante.classList.toggle("oculto", visibles.size > 0);
    }, { threshold: 0 });
    zonas.forEach(z => obs.observe(z));
});
