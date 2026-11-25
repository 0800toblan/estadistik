import { useEffect, useRef } from "react";
import { ArrowUpRight, Check, FileText, ShieldCheck, X } from "lucide-react";
import {
  ELEVATED,
  FAINT,
  FLUOR,
  INK,
  LINE,
  MUTED,
  SURFACE,
  TEXT,
  PRIMARY_TEXT,
  ACCENT_TEXT,
} from "../lib/constants";
import {
  GOOGLE_PRIVACY_URL,
  PRIVACY_AAIP_URL,
  PRIVACY_CONTACT_URL,
  PRIVACY_NOTICE_UPDATED_AT,
  PRIVACY_NOTICE_VERSION,
  SUPABASE_PRIVACY_URL,
  VERCEL_PRIVACY_URL,
} from "../lib/privacy";

const linkStyle = {
  color: ACCENT_TEXT,
  textDecoration: "underline",
  textUnderlineOffset: 3,
  fontWeight: 600,
};

function ExternalLink({ href, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={linkStyle}
      className="inline-flex items-baseline gap-1"
    >
      {children}
      <ArrowUpRight size={12} aria-hidden="true" />
    </a>
  );
}

function Section({ num, title, children }) {
  return (
    <section className="border-t pt-5" style={{ borderColor: LINE }}>
      <h3
        className="font-mono-tech mb-2 text-[11px] font-extrabold tracking-[0.12em] uppercase"
        style={{ color: ACCENT_TEXT }}
      >
        [{num}] {title}
      </h3>
      <div className="space-y-3 text-[13.5px] leading-relaxed sm:text-sm" style={{ color: TEXT }}>
        {children}
      </div>
    </section>
  );
}

export default function PrivacyNotice({ open = true, mode = "gate", onAccept, onClose }) {
  const panelRef = useRef(null);
  const scrollRef = useRef(null);
  const restoreFocusRef = useRef(null);
  const review = mode === "review";

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 0);

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        if (review) onClose?.();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = panelRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables?.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (
        document.activeElement === panelRef.current ||
        !panelRef.current?.contains(document.activeElement)
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      restoreFocusRef.current?.focus?.();
    };
  }, [open, review, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-stretch justify-center bg-black/85 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={review ? onClose : undefined}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-title"
        aria-describedby="privacy-subtitle"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="flex h-[100dvh] w-full max-w-3xl flex-col border-0 outline-none sm:h-auto sm:max-h-[90dvh] sm:border"
        style={{ background: SURFACE, borderColor: LINE, color: TEXT }}
      >
        <header
          className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4 sm:px-8"
          style={{
            borderColor: LINE,
            background: ELEVATED,
            paddingTop: "calc(16px + env(safe-area-inset-top, 0px))",
          }}
        >
          <div className="min-w-0">
            <div
              className="font-mono-tech flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] tracking-[0.14em] uppercase"
              style={{ color: MUTED }}
            >
              <span
                className="inline-flex items-center gap-1.5 font-bold"
                style={{ color: ACCENT_TEXT }}
              >
                <ShieldCheck size={13} aria-hidden="true" />
                SYS.PRIVACY
              </span>
              <span style={{ color: FAINT }}>{"//"}</span>
              <span>{review ? "AVISO COMPLETO" : "CONTROL DE DATOS"}</span>
              <span style={{ color: FAINT }}>{"//"}</span>
              <span>v{PRIVACY_NOTICE_VERSION}</span>
            </div>
            <h2
              id="privacy-title"
              className="font-display mt-1.5 text-xl font-black tracking-[-0.03em] uppercase sm:text-2xl"
            >
              Privacidad y uso de datos
              <span className="cursor-blink" style={{ color: ACCENT_TEXT }}>
                _
              </span>
            </h2>
            <p
              id="privacy-subtitle"
              className="mt-1 max-w-xl text-[12px] leading-relaxed sm:text-[13px]"
              style={{ color: MUTED }}
            >
              Qué se publica, quién lo carga y cómo pedir cambios. Actualizado el{" "}
              {PRIVACY_NOTICE_UPDATED_AT}.
            </p>
          </div>
          {review && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar el aviso de privacidad"
              className="flex h-11 w-11 shrink-0 items-center justify-center border"
              style={{ borderColor: LINE, background: INK, color: MUTED, cursor: "pointer" }}
            >
              <X size={18} />
            </button>
          )}
        </header>

        <div
          className="flex shrink-0 flex-wrap gap-2 border-b px-5 py-2.5 sm:px-8"
          style={{ borderColor: LINE }}
        >
          {["LECTURA PÚBLICA", "SIN PUBLICIDAD", "LEY 25.326"].map((tag) => (
            <span
              key={tag}
              className="font-mono-tech border px-2 py-1 text-[9px] font-bold tracking-[0.1em]"
              style={{ borderColor: LINE, color: MUTED }}
            >
              {tag}
            </span>
          ))}
        </div>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 sm:px-8"
        >
          <div
            className="flex gap-3 border p-3.5"
            style={{
              borderColor: `color-mix(in srgb, ${FLUOR} 25%, transparent)`,
              background: `color-mix(in srgb, ${FLUOR} 5%, transparent)`,
            }}
          >
            <FileText
              size={17}
              className="mt-0.5 shrink-0"
              style={{ color: ACCENT_TEXT }}
              aria-hidden="true"
            />
            <p className="text-[12.5px] leading-relaxed" style={{ color: TEXT }}>
              Estadistik publica la información deportiva de una liga de korfball. Es una web
              abierta: cualquiera puede ver los datos sin cuenta. Leé este aviso antes de continuar.
            </p>
          </div>

          <Section num="01" title="Quién responde por los datos">
            <p>
              Estadistik es una aplicación para publicar la información de una liga de korfball.
              Cada liga la administra su organizador, que decide qué datos carga y responde por
              ellos. Estadistik solo aloja y muestra esa información.
            </p>
            <p>
              Para consultas o pedidos sobre datos personales,{" "}
              <ExternalLink href={PRIVACY_CONTACT_URL}>
                abrí un pedido en el repositorio público
              </ExternalLink>
              . No incluyas en el pedido datos sensibles (documentos, domicilios, teléfonos):
              escribí qué liga, equipo o jugador/a es y te indicamos cómo seguir en privado.
            </p>
            <p style={{ color: MUTED }}>
              En la Argentina, tus datos personales están protegidos por la Ley 25.326 de Protección
              de Datos Personales.
            </p>
          </Section>

          <Section num="02" title="Qué datos se publican">
            <p>
              La web es de lectura pública. Cualquier persona con el enlace puede ver, sin cuenta:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Ligas, equipos y planteles: nombre del equipo, nombre del jugador/a, número de
                camiseta y categoría por sexo.
              </li>
              <li>Partidos: fecha, hora, lugar, estado y resultado.</li>
              <li>
                Estadísticas: puntos, tiros, asistencias, rebotes, robos, pérdidas, faltas y minuto
                a minuto.
              </li>
            </ul>
            <p>
              Estos datos quedan visibles para cualquiera y pueden ser copiados o compartidos por
              terceros. No cargues información que no quieras que sea pública.
            </p>
            <p>
              Si sos jugador/a y querés corregir o dar de baja tu nombre, pedilo por el canal de
              contacto.
            </p>
          </Section>

          <Section num="03" title="Cuentas de organizadores y planilleros">
            <p>
              Organizadores y planilleros tienen usuario y contraseña. De ellos guardamos el email,
              un identificador de usuario y el rol. El email no se publica en las vistas abiertas;
              lo ven la propia persona autenticada y el administrador para gestionar accesos.
            </p>
            <p>
              Las contraseñas las maneja Supabase Auth: esta aplicación no las recibe ni las guarda.
            </p>
          </Section>

          <Section num="04" title="Qué datos no pedimos">
            <p>
              No pedimos DNI, teléfono, domicilio, datos de salud, datos bancarios ni ubicación. No
              hay publicidad, perfiles comerciales ni venta de datos.
            </p>
          </Section>

          <Section num="05" title="Para qué los usamos">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Publicar y mantener la información deportiva de la liga.</li>
              <li>Autenticar y autorizar a quienes cargan o editan datos.</li>
              <li>Prevenir abusos, responder pedidos y cumplir obligaciones legales.</li>
            </ul>
            <p>
              No usamos los datos para publicidad ni los cedemos a terceros con fines comerciales.
            </p>
          </Section>

          <Section num="06" title="Dónde se alojan">
            <p>
              La base de datos y la autenticación están en Supabase; el sitio se publica con Vercel;
              las tipografías se cargan desde Google Fonts. Estos proveedores pueden tratar datos
              técnicos (dirección IP, registros de acceso, tipo de dispositivo) para prestar el
              servicio, según sus propias políticas, y pueden estar fuera de la Argentina:
            </p>
            <ul className="space-y-1.5">
              <li>
                <ExternalLink href={SUPABASE_PRIVACY_URL}>
                  Política de privacidad de Supabase
                </ExternalLink>
              </li>
              <li>
                <ExternalLink href={VERCEL_PRIVACY_URL}>
                  Política de privacidad de Vercel
                </ExternalLink>
              </li>
              <li>
                <ExternalLink href={GOOGLE_PRIVACY_URL}>
                  Política de privacidad de Google
                </ExternalLink>
              </li>
            </ul>
            <p style={{ color: MUTED }}>
              También pueden existir registros de seguridad de los proveedores de infraestructura.
            </p>
          </Section>

          <Section num="07" title="Almacenamiento en tu navegador">
            <p>Usamos almacenamiento local (localStorage), no cookies publicitarias:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>La sesión de Supabase, para que no tengas que iniciar sesión en cada visita.</li>
              <li>La aceptación de este aviso, con su versión y fecha.</li>
            </ul>
            <p>
              No usamos cookies de publicidad ni de seguimiento entre sitios. Podés borrar estos
              datos desde la configuración del navegador; si borrás la aceptación, el aviso vuelve a
              aparecer.
            </p>
          </Section>

          <Section num="08" title="Menores de edad">
            <p>
              Las ligas pueden incluir jugadores menores de 18 años. En ese caso, el organizador
              debe contar con la autorización de la madre, el padre o quien ejerza la tutela antes
              de publicar sus datos. Esa persona puede pedir el acceso, la corrección o la baja en
              cualquier momento.
            </p>
            <p>Si ves datos de un menor sin autorización, avisanos por el canal de contacto.</p>
          </Section>

          <Section num="09" title="Tus derechos (Ley 25.326)">
            <p>
              Podés pedir el acceso, la rectificación, la actualización, la supresión y la
              confidencialidad de tus datos. El pedido es gratuito y lo podés hacer por el canal de
              contacto, indicando la liga, el equipo y el nombre involucrado. Responderemos en los
              plazos que fija la ley.
            </p>
            <p>
              Si no obtenés respuesta o considerás que el tratamiento no es correcto, podés reclamar
              ante la{" "}
              <ExternalLink href={PRIVACY_AAIP_URL}>
                Agencia de Acceso a la Información Pública (AAIP)
              </ExternalLink>
              .
            </p>
          </Section>

          <Section num="10" title="Seguridad y conservación">
            <p>
              La base aplica reglas de seguridad: lectura pública y escritura solo para
              organizadores autorizados. Conservamos los datos mientras la liga esté activa o hasta
              que se pida su supresión; los respaldos del proveedor pueden tardar un tiempo
              adicional en rotar.
            </p>
            <p style={{ color: MUTED }}>
              Ningún sistema es 100 % seguro, pero trabajamos para limitar el acceso y corregir
              incidentes.
            </p>
          </Section>

          <Section num="11" title="Cambios en este aviso">
            <p>
              Este aviso es la versión {PRIVACY_NOTICE_VERSION}, actualizada el{" "}
              {PRIVACY_NOTICE_UPDATED_AT}. Si cambia de forma sustancial, publicamos una versión
              nueva y volvemos a pedirte que la leas antes de seguir.
            </p>
          </Section>
        </div>

        <footer
          className="shrink-0 border-t px-5 py-4 sm:px-8"
          style={{
            borderColor: LINE,
            background: ELEVATED,
            paddingBottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {review ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p
                className="font-mono-tech text-[10px] tracking-[0.08em] uppercase"
                style={{ color: MUTED }}
              >
                v{PRIVACY_NOTICE_VERSION} · {PRIVACY_NOTICE_UPDATED_AT}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 border px-5 py-3 font-mono-tech text-xs font-bold tracking-[0.06em] uppercase"
                style={{ borderColor: LINE, background: INK, color: TEXT, cursor: "pointer" }}
              >
                Cerrar aviso
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[11.5px] leading-relaxed" style={{ color: MUTED }}>
                Al continuar, confirmás que leíste y entendés este aviso. No estás renunciando a
                ningún derecho.
              </p>
              <button
                type="button"
                onClick={onAccept}
                className="flex min-h-12 w-full items-center justify-center gap-2 px-5 py-3 font-mono-tech text-xs font-extrabold tracking-[0.08em] uppercase"
                style={{
                  background: FLUOR,
                  color: PRIMARY_TEXT,
                  border: "none",
                  cursor: "pointer",
                }}
              >
                <Check size={16} strokeWidth={3} />
                Entendido y continuar
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
