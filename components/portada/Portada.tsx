import Link from "next/link";
import { FeedbackSection } from "@/components/site/FeedbackSection";
import { mona } from "@/components/site/fonts";
import { APP_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Entrar } from "./Entrar";
import { Giro } from "./Giro";
import { Herramientas } from "./Herramientas";
import { Hilo } from "./Hilo";
import { Marca } from "./Marca";
import "./portada.css";

/** Lo que hace un equipo con la app, dicho para quien llega de afuera (y para la verificación de marca de Google). */
const USOS = [
  "Sigue sus tareas y las del resto, sincronizadas con Basecamp.",
  "Arma las presentaciones de cada cliente y guarda el material en el Google Drive del equipo.",
  "Tiene a mano lo de cada marca: logo, colores y tipografías.",
  "Escribe textos para redes con formato, emojis y hashtags, y prepara tarjetas, banners animados y anuncios.",
  "Convierte y comprime archivos, baja referencias y busca emojis, GIFs e íconos.",
];

/**
 * Inicio sin sesión: la presentación de la app. data-portada esconde la barra de la app (globals.css): acá no va
 * ninguna. tema-flip pone la paleta y la letra de la marca. Siempre de día (tema-dia).
 */
export function Portada() {
  return (
    <div data-portada className={cn(mona.variable, "portada tema-dia tema-flip bg-background text-foreground")}>
      <Giro />
      <Hilo />

      <section className="adentro">
        <h2>Todo esto hay adentro.</h2>
        <Herramientas />
      </section>

      {/* Qué es y cómo usa Google: sin animación y siempre a la vista, porque Google lo lee al verificar la marca. */}
      <section id="que-es" className="letra-chica">
        <div>
          <h2>Qué es {APP_NAME}</h2>
          <p>
            {APP_NAME} es una plataforma web para agencias y equipos de diseño. Reúne las herramientas con las que el equipo
            organiza el trabajo, prepara lo que le presenta a cada cliente y crea las piezas para redes. Se entra con una
            cuenta habilitada por un administrador.
          </p>
          <p>Con {APP_NAME}, un equipo:</p>
          <ul>
            {USOS.map((uso) => (
              <li key={uso}>{uso}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Cómo usa Google</h2>
          <p>
            El inicio de sesión con Google sirve para saber quién entra: nombre, mail y foto. Google Drive se usa solo para
            guardar los archivos que cada persona elige y el material de las presentaciones. No vendemos esos datos ni los
            usamos para publicidad o para entrenar modelos de inteligencia artificial. Todo el detalle está en la{" "}
            <Link href="/privacidad">política de privacidad</Link>.
          </p>
        </div>
        <div lang="en">
          <h2>In English</h2>
          <p>
            {APP_NAME} is a web app for creative agencies and design teams. Teams use it to track tasks (synced with
            Basecamp), prepare client presentations and store their files in the team&apos;s Google Drive, keep each
            client&apos;s brand assets at hand, and write and design social media content. Access is limited to accounts
            enabled by an administrator. Google Sign-In identifies each user (name, email address and profile picture), and
            Google Drive is used only to save the files a user chooses and the presentation material. Google user data is
            never sold, used for advertising or used to train AI models. See the{" "}
            <Link href="/privacidad#google">privacy policy</Link>.
          </p>
        </div>
      </section>

      <div className="border-t">
        <FeedbackSection />
      </div>

      <footer className="cierre">
        <h2>¿Le damos una vuelta?</h2>
        <div className="cierre-entrar">
          <Entrar />
        </div>
        <div className="cierre-pie">
          <Marca />
          <p>
            <Link href="/privacidad" className="underline-offset-4 hover:underline">
              Privacidad
            </Link>
            <span>© {new Date().getFullYear()}</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
