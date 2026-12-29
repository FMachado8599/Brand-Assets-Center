import Link from "next/link";
import { FeedbackSection } from "@/components/site/FeedbackSection";
import { NAV } from "@/lib/modules";
import { APP_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Efe } from "./Efe";
import { Entrar } from "./Entrar";
import { Mapa } from "./Mapa";
import { Marca } from "./Marca";
import { PortadaMotion } from "./PortadaMotion";
import "./portada.css";

/** Lo que hace un equipo con la app, dicho para quien llega de afuera (y para la verificación de marca de Google). */
const USOS = [
  "Sigue sus tareas y las del resto, sincronizadas con Basecamp.",
  "Arma las presentaciones de cada cliente y guarda el material en el Google Drive del equipo.",
  "Tiene a mano lo de cada marca: logo, colores y tipografías.",
  "Escribe textos para redes con formato, emojis y hashtags, y prepara tarjetas, banners animados y anuncios.",
  "Convierte y comprime archivos, baja referencias y busca emojis, GIFs e íconos.",
];

/** Lo que se muestra: sin lo que todavía ven solo los admins. */
const SECCIONES = NAV.map((s) => ({ ...s, modulos: s.modulos.filter((m) => !m.soloAdmins) }));
const CUANTAS = SECCIONES.reduce((n, s) => n + s.modulos.length, 0);

/** Cuánto ocupa cada sección en la grilla de herramientas (12 columnas). */
const LUGAR: Record<string, string> = {
  trabajo: "lg:col-span-7",
  crear: "lg:col-span-5",
  archivos: "lg:col-span-4",
  librerias: "lg:col-span-4",
  recreo: "lg:col-span-4",
};

/**
 * Inicio sin sesión: la presentación de la app. data-portada esconde la barra de la app (globals.css), que acá no
 * tiene nada que hacer, y tema-flip pone la paleta de la marca. Siempre de día (tema-dia).
 */
export function Portada() {
  return (
    <PortadaMotion>
      <div data-portada className="tema-dia tema-flip bg-background text-foreground">
        <header className="cabecera">
          <Link href="/" aria-label={`${APP_NAME}, inicio`}>
            <Marca />
          </Link>
          <nav aria-label="Secciones" className="hidden items-center gap-7 text-[15px] md:flex">
            <a href="#mapa">El mapa</a>
            <a href="#herramientas">Herramientas</a>
            <a href="#que-es">Qué es</a>
          </nav>
          <Link href="/ingresar" className="cabecera-entrar">
            Entrar
          </Link>
        </header>

        <section className="tapa">
          <div className="mx-auto grid w-full max-w-[77.5rem] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.25fr_1fr]">
            <div>
              <h1 className="font-display text-[clamp(3.6rem,9.2vw,8.75rem)] leading-[0.92] tracking-[-0.03em]">
                <span className="tapa-linea">
                  <span data-intro="linea">Menos vueltas.</span>
                </span>{" "}
                <span className="tapa-linea">
                  <span data-intro="linea" className="tapa-verde">
                    Más diseño.
                  </span>
                </span>
              </h1>
              <p data-intro="resto" className="mt-7 max-w-[44ch] text-[clamp(1.05rem,1.35vw,1.2rem)] leading-relaxed text-muted-foreground">
                {APP_NAME} junta en un solo lugar las herramientas que un equipo de diseño usa todos los días, desde que
                llega el pedido hasta que el cliente lo aprueba.
              </p>
              <div data-intro="resto" className="mt-9">
                <Entrar />
              </div>
            </div>
            <div className="flex justify-center lg:justify-end">
              <Efe />
            </div>
          </div>
        </section>

        <section id="mapa" className="noche">
          <div className="mx-auto max-w-[77.5rem] px-5 py-24 sm:px-8 md:py-32">
            <h2 className="max-w-[17ch] font-display text-[clamp(2.6rem,5.6vw,5rem)] leading-[0.98] tracking-[-0.02em]">
              El camino de una pieza, sin los nudos.
            </h2>
            <div className="mt-6">
              <Mapa />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[77.5rem] px-5 py-28 sm:px-8 md:py-40">
          <p data-read className="max-w-[24ch] font-display text-[clamp(2.2rem,5vw,4.5rem)] leading-[1.04] tracking-[-0.018em] md:max-w-[26ch]">
            Un gestor de tareas te dice qué vence hoy. {APP_NAME} además te da el logo, los colores y la tipografía para
            hacerlo, y el link para que el cliente lo apruebe.
          </p>
        </section>

        <section id="herramientas" className="scroll-mt-32">
          <div className="mx-auto max-w-[77.5rem] px-5 pb-28 sm:px-8 md:pb-40">
            <h2 className="font-display text-[clamp(2.4rem,4.6vw,4rem)] leading-none tracking-[-0.02em]">
              {CUANTAS} herramientas, un solo lugar
            </h2>
            <div className="mt-12 grid gap-x-6 gap-y-9 md:grid-cols-2 lg:grid-cols-12">
              {SECCIONES.map((s) => (
                <div key={s.id} className={cn("panel", `panel-${s.id}`, LUGAR[s.id], s.id === "trabajo" && "md:col-span-2")}>
                  <div className="panel-vidrio">
                    <h3 className="font-display text-[1.75rem] leading-none">{s.label}</h3>
                    <ul className={cn("mt-5 grid gap-x-6", s.id === "trabajo" && "sm:grid-cols-2")}>
                      {s.modulos.map((m) => (
                        <li key={m.id}>
                          <Link href={m.href} className="herramienta">
                            <span className="herramienta-icono">
                              <m.icon className="h-[18px] w-[18px]" />
                            </span>
                            <span>
                              <span className="block text-[15px] font-semibold leading-tight">{m.label}</span>
                              <span className="mt-1 block text-[14px] leading-snug text-muted-foreground">{m.description}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Qué es y cómo usa Google: sin animación y siempre a la vista, porque Google lo lee al verificar la marca. */}
        <section id="que-es" className="scroll-mt-20 border-t">
          <div className="mx-auto grid max-w-[77.5rem] gap-14 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-2 lg:gap-20">
            <div>
              <h2 className="font-display text-[clamp(2rem,3.4vw,3rem)] leading-[1.02] tracking-[-0.015em]">Qué es {APP_NAME}</h2>
              <div className="texto mt-6">
                <p>
                  {APP_NAME} es una plataforma web para agencias y equipos de diseño. Reúne las herramientas con las que el
                  equipo organiza el trabajo, prepara lo que le presenta a cada cliente y crea las piezas para redes. Se
                  entra con una cuenta habilitada por un administrador.
                </p>
                <p>Con {APP_NAME}, un equipo:</p>
                <ul>
                  {USOS.map((uso) => (
                    <li key={uso}>{uso}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="space-y-12">
              <div>
                <h2 className="font-display text-[clamp(2rem,3.4vw,3rem)] leading-[1.02] tracking-[-0.015em]">Cómo usa Google</h2>
                <div className="texto mt-6">
                  <p>
                    El inicio de sesión con Google sirve para saber quién entra: nombre, mail y foto. Google Drive se usa
                    solo para guardar los archivos que cada persona elige y el material de las presentaciones. No vendemos
                    esos datos ni los usamos para publicidad o para entrenar modelos de inteligencia artificial. Todo el
                    detalle está en la <Link href="/privacidad">política de privacidad</Link>.
                  </p>
                </div>
              </div>
              <div lang="en">
                <h2 className="text-[17px] font-semibold">In English</h2>
                <div className="texto mt-3">
                  <p>
                    {APP_NAME} is a web app for creative agencies and design teams. Teams use it to track tasks (synced with
                    Basecamp), prepare client presentations and store their files in the team&apos;s Google Drive, keep each
                    client&apos;s brand assets at hand, and write and design social media content. Access is limited to
                    accounts enabled by an administrator. Google Sign-In identifies each user (name, email address and
                    profile picture), and Google Drive is used only to save the files a user chooses and the presentation
                    material. Google user data is never sold, used for advertising or used to train AI models. See the{" "}
                    <Link href="/privacidad#google">privacy policy</Link>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="border-t">
          <FeedbackSection />
        </div>

        <footer className="noche">
          <div className="mx-auto max-w-[77.5rem] px-5 pb-10 pt-24 sm:px-8 md:pt-32">
            <h2 className="font-display text-[clamp(3rem,8vw,7rem)] leading-[0.95] tracking-[-0.025em]">¿Le damos una vuelta?</h2>
            <div className="mt-9">
              <Entrar />
            </div>
            <div className="mt-24 flex flex-col gap-5 border-t border-white/10 pt-7 text-[14px] text-flip-bruma sm:flex-row sm:items-center sm:justify-between">
              <Marca className="text-flip-niebla" />
              <div className="flex items-center gap-6">
                <Link href="/privacidad" className="underline-offset-4 hover:underline">
                  Privacidad
                </Link>
                <span>© {new Date().getFullYear()}</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </PortadaMotion>
  );
}
