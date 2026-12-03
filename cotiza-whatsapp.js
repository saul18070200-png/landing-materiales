/* Cotiza por WhatsApp - seccion #cotiza-whatsapp de la pagina de inicio.
   Arma el mensaje con lo que escribio el cliente y abre WhatsApp con el ya
   escrito. No guarda nada (ni Firestore ni el navegador): los datos viajan
   solo dentro del mensaje.

   Se mide igual que cualquier boton directo a WhatsApp: "contacto" y la
   conversion de contacto directo de Ads aqui, y "clic_whatsapp" para GTM lo
   pone script.js al abrir el enlace. */
(function () {
    // El mismo numero que el resto del sitio.
    const WHATSAPP = "524428201102";
    const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
        "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

    function hoyISO() {
        const d = new Date();
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
            String(d.getDate()).padStart(2, "0");
    }

    // "2027-01-15" -> "15 de enero de 2027". Sin pasar por Date: new Date("2027-01-15")
    // es medianoche UTC y en Mexico se leeria como el dia 14.
    function fechaLarga(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
        if (!m) return "";
        return parseInt(m[3], 10) + " de " + MESES[parseInt(m[2], 10) - 1] + " de " + m[1];
    }

    // Los 10 digitos de un numero mexicano. Si lo pegan con +52 o +521 se quita
    // el prefijo en vez de cortar el numero.
    function soloTelefono(texto) {
        let d = String(texto || "").replace(/\D/g, "");
        if (d.length > 10 && d.indexOf("52") === 0) d = d.slice(2);
        if (d.length > 10 && d.charAt(0) === "1") d = d.slice(1);
        return d.slice(0, 10);
    }

    function telefonoLegible(d) {
        return d.length === 10 ? d.slice(0, 3) + " " + d.slice(3, 6) + " " + d.slice(6) : d;
    }

    function limpio(texto, max) {
        return String(texto || "").trim().replace(/\s+/g, " ").slice(0, max);
    }

    // Un dato por renglon, en el orden del formulario. Lo opcional que quedo en
    // blanco no se manda.
    function armarMensaje(d) {
        const lineas = ["Hola, quiero cotizar:", "Material: " + d.materiales.join(", ")];
        if (d.medidas) lineas.push("Medidas de la losa: " + d.medidas);
        if (d.ubicacion) lineas.push("Ubicación: " + d.ubicacion);
        if (d.fecha) lineas.push("Fecha aproximada: " + fechaLarga(d.fecha));
        lineas.push("Nombre: " + d.nombre);
        lineas.push("Teléfono: " + telefonoLegible(d.telefono));
        return lineas.join("\n");
    }

    function medir(evento, params) {
        if (typeof window.gtag === "function") window.gtag("event", evento, params || {});
    }

    document.addEventListener("DOMContentLoaded", function () {
        const form = document.getElementById("waForm");
        if (!form) return;
        const campos = form.elements;
        const caja = document.getElementById("waMateriales");
        const ok = document.getElementById("waOk");
        const manual = document.getElementById("waManual");

        campos.fecha.min = hoyISO();

        // Solo digitos al teclear, como en el cotizador.
        campos.telefono.addEventListener("input", function () {
            const v = soloTelefono(campos.telefono.value);
            if (v !== campos.telefono.value) campos.telefono.value = v;
        });

        function marcar(campo, mensaje) {
            const p = form.querySelector('[data-error="' + campo + '"]');
            if (p) p.textContent = mensaje || "";
            if (campo === "material") caja.classList.toggle("invalido", Boolean(mensaje));
            else if (campos[campo]) campos[campo].classList.toggle("invalido", Boolean(mensaje));
        }

        // El error se quita en cuanto lo corrigen, sin esperar al siguiente envio.
        form.addEventListener("change", function (e) {
            if (e.target.name === "material") marcar("material", "");
        });
        form.addEventListener("input", function (e) {
            if (e.target.name && e.target.name !== "material") marcar(e.target.name, "");
        });

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            const d = {
                materiales: Array.prototype.map.call(
                    form.querySelectorAll('[name="material"]:checked'), function (x) { return x.value; }),
                medidas: limpio(campos.medidas.value, 120),
                ubicacion: limpio(campos.ubicacion.value, 80),
                fecha: campos.fecha.value,
                nombre: limpio(campos.nombre.value, 80),
                telefono: soloTelefono(campos.telefono.value)
            };

            // En el orden en que se ven: el foco cae en el primero que falta.
            const errores = {};
            if (!d.materiales.length) errores.material = "Elige al menos un material.";
            if (d.fecha && d.fecha < hoyISO()) errores.fecha = "Elige una fecha de hoy en adelante.";
            if (d.nombre.length < 2) errores.nombre = "Escribe tu nombre.";
            if (d.telefono.length !== 10) errores.telefono = "Escribe tu teléfono a 10 dígitos.";
            ["material", "fecha", "nombre", "telefono"].forEach(function (c) { marcar(c, errores[c]); });
            const primero = Object.keys(errores)[0];
            if (primero) {
                const el = primero === "material" ? form.querySelector('[name="material"]') : campos[primero];
                if (el) el.focus();
                ok.hidden = true;
                medir("formulario_whatsapp_error", { campos: Object.keys(errores).join(",") });
                return;
            }

            const url = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(armarMensaje(d));

            medir("formulario_whatsapp_enviado", {
                materiales: d.materiales.join(","),
                con_medidas: d.medidas ? "si" : "no",
                con_ubicacion: d.ubicacion ? "si" : "no",
                con_fecha: d.fecha ? "si" : "no"
            });
            medir("contacto", { canal: "whatsapp", origen: "formulario-whatsapp" });
            // Se manda siempre: Google solo la cuenta si la visita traia un clic
            // de anuncio que atribuir.
            const etiqueta = window.ADS_CONVERSION_CONTACTO || "";
            if (etiqueta && etiqueta.indexOf("PENDIENTE") === -1) medir("conversion", { send_to: etiqueta });

            // El boton manual queda listo por si el celular no abre WhatsApp solo.
            manual.href = url;
            ok.hidden = false;

            // Se abre con un enlace de verdad, como los demas botones de WhatsApp:
            // en celular abre la app y script.js cuenta el clic (clic_whatsapp).
            const a = document.createElement("a");
            a.href = url;
            a.target = "_blank";
            a.rel = "noopener";
            a.hidden = true;
            a.setAttribute("data-origen", "formulario-whatsapp");
            document.body.appendChild(a);
            a.click();
            a.remove();
        });
    });
})();
