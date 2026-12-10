import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AccountCta } from "@/components/site/AccountCta";
import { FeedbackSection } from "@/components/site/FeedbackSection";
import { InicioMotion } from "@/components/site/InicioMotion";
import { PanelInicio } from "@/components/site/PanelInicio";
import { SiteFooter } from "@/components/site/SiteFooter";
import { studioSession } from "@/lib/access";
import { TOOLS } from "@/lib/modules";
import { APP_NAME, STUDIO } from "@/lib/site";
import { createSupabaseServer, hasSupabaseEnv } from "@/lib/supabase-server";

export const metadata: Metadata = {
  title: { absolute: `${APP_NAME} · Herramientas de ${STUDIO}` },
  description: `${APP_NAME} es la plataforma interna de ${STUDIO}: tareas, presentaciones para clientes, textos para redes, piezas y archivos, en un solo lugar.`,
};

/** Lo que hace el equipo con la app, dicho para quien llega de afuera (y para la verificación de marca de Google). */
const USOS = [
  "Sigue sus tareas y las del equipo, sincronizadas con Basecamp.",
  "Arma las presentaciones de cada cliente y guarda el material en el Google Drive del estudio.",
  "Tiene a mano lo de cada cliente: logo, colores y tipografías.",
  "Escribe textos para redes con formato, emojis y hashtags, y prepara tarjetas, banners animados y anuncios.",
  "Convierte y comprime archivos, baja referencias y busca emojis, GIFs e íconos.",
];

const SYNCED = [
  "Favoritos y recientes de emojis",
  "Los ajustes de cada herramienta",
  "Tus redacciones, con los emojis y hashtags de cada cliente",
  "Las tarjetas que creás, a tu nombre",
];

const two = (n: number) => String(n).padStart(2, "0");

export default async function InicioPage() {
  // Con sesión del estudio, Inicio es el panel con las herramientas: la presentación es para quien llega por primera vez.
  const session = hasSupabaseEnv ? await studioSession(createSupabaseServer()) : null;
  if (session?.allowed) return <PanelInicio name={session.name} />;

  return (
    <InicioMotion>
    {/* tema-dia: la presentación es editorial (negro y crema) y se ve igual con el modo noche. */}
    <div className="tema-dia bg-ink">
      {/* Portada */}
      <section className="grain flex min-h-[100svh] flex-col overflow-hidden bg-ink text-cream">
        <div data-intro="light" aria-hidden className="site-light pointer-events-none absolute -left-[22%] -top-[35%] h-[85vmax] w-[85vmax] rounded-full" />
        <div data-intro="light" aria-hidden className="site-glow pointer-events-none absolute -bottom-[45%] -right-[25%] h-[65vmax] w-[65vmax] rounded-full" />

        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-5 pb-12 pt-32 sm:px-8 md:pb-16">
          <p data-intro="label" className="site-label text-cream/60">
            {APP_NAME} <span className="text-primary">\</span> Herramientas internas de {STUDIO}
          </p>
          <h1 data-intro="title" className="mt-6 max-w-5xl font-display text-[clamp(3.25rem,10.5vw,9.5rem)] leading-[0.9] tracking-[-0.025em]">
            Las herramientas del estudio, <em className="text-cream/50">en un solo lugar.</em>
          </h1>
          <div className="relative mt-10 grid gap-8 pt-8 md:grid-cols-[1fr_auto] md:items-end">
            <span data-intro="rule" aria-hidden className="absolute inset-x-0 top-0 h-px origin-left bg-cream/15" />
            <p data-intro="fade" className="max-w-md text-[15px] leading-relaxed text-cream/65">
              {APP_NAME} reúne las herramientas del equipo de {STUDIO}: tareas, presentaciones para clientes, textos con su
              tipografía, emojis, banners animados y archivos convertidos. Hechas acá, para el trabajo de todos los días.
            </p>
            <div data-intro="fade">
              <AccountCta greet />
            </div>
          </div>
        </div>

        {/* La barra invertida amarilla: tapa la portada al entrar y GSAP la barre hacia la derecha. */}
        <div data-intro="cut" aria-hidden className="site-cut pointer-events-none absolute inset-y-0 -left-[60%] z-20 w-[220%]">
          <div className="h-full w-full -skew-x-[18deg] bg-primary" />
        </div>
      </section>

      {/* Por qué */}
      <section className="bg-cream text-ink">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-24 sm:px-8 md:grid-cols-[12rem_1fr] md:gap-10 md:py-36">
          <p className="site-label pt-3 text-ink/50">Por qué</p>
          <p data-read className="font-display text-[clamp(2rem,4.8vw,4rem)] leading-[1.04] tracking-[-0.015em]">
            Copiar un texto y perder la tipografía, buscar el mismo emoji por quinta vez o armar diez banners a mano no es
            trabajo creativo. <span className="text-ink/40">Es tiempo que no vuelve. Lo resolvimos una vez, para todo el equipo.</span>
          </p>
        </div>
      </section>

      {/* Qué es: sin animación, para que se lea entero desde la primera carga. */}
      <section id="que-es" className="scroll-mt-16 bg-cream text-ink">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-24 sm:px-8 md:grid-cols-[12rem_1fr] md:gap-10 md:pb-36">
          <p className="site-label pt-3 text-ink/50">Qué es {APP_NAME}</p>
          <div>
            <h2 className="max-w-3xl font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.02] tracking-[-0.015em]">
              {APP_NAME} es la plataforma interna de {STUDIO}, la agencia de publicidad.
            </h2>
            <div className="site-prose mt-6 max-w-2xl">
              <p>
                Reúne en un solo lugar las herramientas que usa el equipo para organizar el trabajo, preparar lo que se le
                presenta a cada cliente y crear las piezas para redes. No es un servicio abierto al público: se entra con la
                cuenta de Google del estudio o con una cuenta que habilita un administrador.
              </p>
              <p>Con {APP_NAME}, el equipo:</p>
              <ul>
                {USOS.map((uso) => (
                  <li key={uso}>{uso}</li>
                ))}
              </ul>
              <p>
                <strong>Cómo usa Google.</strong> El inicio de sesión con Google sirve para saber quién entra (nombre, mail
                y foto). Google Drive se usa solo para guardar los archivos que cada persona elige y el material de las
                presentaciones. No vendemos esos datos ni los usamos para publicidad o para entrenar modelos de inteligencia
                artificial. Todo el detalle está en la{" "}
                <Link href="/privacidad" className="underline underline-offset-4 hover:text-ink">
                  política de privacidad
                </Link>
                .
              </p>
            </div>
            <div lang="en" className="mt-10 max-w-2xl border-t border-ink/20 pt-6">
              <p className="site-label text-ink/50">In English</p>
              <p className="mt-3 text-[15px] leading-relaxed text-ink/70">
                {APP_NAME} is the internal web app of {STUDIO}, an advertising agency. Its staff uses it to track tasks
                (synced with Basecamp), prepare client presentations and store their files in the agency&apos;s Google
                Drive, keep each client&apos;s brand assets at hand, and write and design social media content. Access is
                limited to the agency&apos;s team. Google Sign-In identifies each user (name, email address and profile
                picture), and Google Drive is used only to save the files a user chooses and the presentation material.
                Google user data is never sold, used for advertising or used to train AI models. See the{" "}
                <Link href="/privacidad#google" className="underline underline-offset-4 hover:text-ink">
                  privacy policy
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Herramientas */}
      <section id="herramientas" className="scroll-mt-16 bg-cream text-ink">
        <div className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 md:pb-36">
          <div className="flex items-end justify-between pb-5">
            <p className="site-label text-ink/50">Herramientas</p>
            <p className="site-label tabular-nums text-ink/50">{two(TOOLS.length)}</p>
          </div>
          <ul className="border-t border-ink/20">
            {TOOLS.map((tool, i) => (
              <li key={tool.href} className="border-b border-ink/20">
                <Link href={tool.href} className="group relative flex items-center gap-4 overflow-hidden px-2 py-6 sm:gap-8 sm:px-4 sm:py-8">
                  {/* Al pasar el mouse, la fila se llena de negro desde abajo. */}
                  <span
                    aria-hidden
                    className="absolute inset-0 origin-bottom scale-y-0 bg-ink transition-transform duration-500 ease-smooth group-hover:scale-y-100 group-focus-visible:scale-y-100"
                  />
                  <span className="site-label relative w-7 shrink-0 tabular-nums text-ink/45 transition-colors duration-500 group-hover:text-cream/50 group-focus-visible:text-cream/50">
                    {two(i + 1)}
                  </span>
                  <span className="relative font-display text-[clamp(2.5rem,6.5vw,5.5rem)] leading-none tracking-[-0.02em] transition-[color,transform] duration-500 group-hover:translate-x-2 group-hover:text-cream group-focus-visible:text-cream">
                    {tool.label}
                  </span>
                  <span className="site-label relative ml-auto hidden max-w-[20rem] text-right leading-relaxed text-ink/55 transition-colors duration-500 group-hover:text-cream/60 group-focus-visible:text-cream/60 md:block">
                    {tool.description}
                  </span>
                  <ArrowUpRight className="relative ml-auto h-6 w-6 shrink-0 transition-[color,transform] duration-500 group-hover:rotate-45 group-hover:text-primary group-focus-visible:text-primary md:ml-0" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Tu cuenta */}
      <section className="grain bg-ink text-cream">
        <div className="relative z-10 mx-auto grid max-w-6xl gap-6 px-5 py-24 sm:px-8 md:grid-cols-[12rem_1fr] md:gap-10 md:py-32">
          <p className="site-label pt-3 text-cream/50">Tu cuenta</p>
          <div>
            <p className="max-w-4xl font-display text-[clamp(2rem,4.8vw,4rem)] leading-[1.04] tracking-[-0.015em]">
              Entrás una vez y lo tuyo te sigue <em className="text-cream/50">a cualquier computadora.</em>
            </p>
            <ul className="mt-10 grid gap-x-10 gap-y-3 border-t border-cream/15 pt-6 text-[15px] text-cream/70 sm:grid-cols-2">
              {SYNCED.map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden className="text-primary">
                    \
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-12">
              <AccountCta />
            </div>
          </div>
        </div>
      </section>

      <FeedbackSection />

      <SiteFooter />
    </div>
    </InicioMotion>
  );
}
