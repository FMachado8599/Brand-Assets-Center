import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site/SiteFooter";
import { APP_NAME, APP_URL, CONTACT_EMAIL, STUDIO, STUDIO_DOMAIN } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacidad",
  description: `Qué datos guarda ${APP_NAME}, qué hace con los datos de Google, con quién los comparte y cómo pedir que se borren.`,
};

const UPDATED = "10 de diciembre de 2026";

const POLITICA_GOOGLE = "https://developers.google.com/terms/api-services-user-data-policy";
const PERMISOS_GOOGLE = "https://myaccount.google.com/permissions";

const enlace = "underline underline-offset-4 hover:text-ink";

const mail = CONTACT_EMAIL ? (
  <a href={`mailto:${CONTACT_EMAIL}`} className={enlace}>
    {CONTACT_EMAIL}
  </a>
) : null;

const contact = mail ? <>Escribinos a {mail}.</> : <>Pedíselo al equipo que administra {APP_NAME} en {STUDIO}.</>;

/**
 * La política de privacidad. Google la revisa al verificar la marca de la app: tiene que decir qué datos de
 * Google se usan, para qué, qué no se hace con ellos y cómo quitar el acceso (ver la sección "Datos de Google"
 * y el resumen en inglés). Si se suma un permiso de Google o un servicio que recibe datos, va acá.
 */
const SECTIONS: { id: string; title: string; lang?: string; body: ReactNode }[] = [
  {
    id: "que-es",
    title: `Qué es ${APP_NAME}`,
    body: (
      <>
        <p>
          {APP_NAME} ({APP_URL.replace("https://", "")}) es la aplicación interna de {STUDIO} para su equipo: tareas,
          presentaciones para clientes, la ficha de cada cliente, redacción, tarjetas con tipografía, banners animados,
          anuncios, descargas, conversor de archivos y librerías de emojis, GIFs e íconos.
        </p>
        <p>
          Para usarla hay que iniciar sesión con una cuenta de Google @{STUDIO_DOMAIN}, o con una cuenta (de Google o de
          mail y contraseña) que habilita un administrador. Lo tuyo se guarda en tu cuenta, así lo ves en cualquier
          computadora.
        </p>
        <p>
          Esta política explica qué datos guardamos, para qué los usamos, con quién los compartimos y cómo pedir que se
          borren. Quien administra la app y sus datos es {STUDIO}.
        </p>
      </>
    ),
  },
  {
    id: "datos",
    title: "Qué datos guardamos",
    body: (
      <ul>
        <li>
          <strong>Tu cuenta.</strong> El nombre, el mail y la foto que comparte Google cuando iniciás sesión. Si entrás
          con mail y contraseña, guardamos tu mail y una huella cifrada de la contraseña (Argon2id): la contraseña en sí no
          se guarda en ningún lado. En tu perfil podés elegir la foto (la de Google, la de Basecamp o una que subas), el
          nombre para mostrar y un estado.
        </li>
        <li>
          <strong>Lo que hacés en la app.</strong> Tus favoritos y recientes de emojis, los ajustes de cada herramienta,
          tus redacciones (título, texto y cliente) y los emojis y hashtags que guardás para cada cliente. También las
          tareas y presentaciones en las que trabajás, lo que cargás de cada cliente, las sugerencias que mandás y tus
          partidas en Rest (para el ranking del estudio). En Tarjetas, cada tarjeta que creás queda a tu nombre.
        </li>
        <li>
          <strong>Visitas.</strong> Qué página abrís, de qué sitio venías (solo el dominio), tu navegador, el país
          aproximado y, si iniciaste sesión, tu cuenta. Para contar personas distintas usamos además un identificador
          anónimo. <strong>No guardamos tu dirección IP.</strong>
        </li>
        <li>
          <strong>Descargas.</strong> Cuando bajás algo en Descargas queda anotado con tu cuenta: cuándo, de qué
          plataforma y posteo (el link, el título y la cuenta que lo publicó), qué bajaste (video, foto, portada o
          audio), a dónde lo guardaste y si fue desde la red de la oficina. Para saber eso comparamos tu IP con la de la
          oficina en el momento; tu IP no se guarda. Lo ven quien administra Descargas y los admins de la app, para las
          estadísticas del estudio. En YouTube, tu nombre también se ve en la PC de la oficina que baja los videos,
          mientras lo baja.
        </li>
        <li>
          <strong>Uso de las herramientas.</strong> Con tu cuenta queda anotado cuándo entrás a cada herramienta (las
          recargas no cuentan), cuándo copiás algo al portapapeles y cuándo bajás algo: en qué herramienta, qué tipo de
          cosa (un emoji, un ícono, un texto, un logo…), cuántas y si fue desde la red de la oficina. A veces también el
          nombre de lo que era (el emoji, el ícono, el cliente). <strong>Lo que copiás no se guarda</strong>: ni el texto
          ni la imagen. Lo ven solo los admins de la app, para saber quién usa cada herramienta y cuándo.
        </li>
        <li>
          <strong>Qué días entrás.</strong> Con tu cuenta queda anotado cada día en que entrás a la app: a qué hora fue la
          primera y la última página y cuántas abriste. Sirve para mostrarte las novedades una vez, la primera vez que
          entrás en el día, y para contar en el uso cuántos días entró cada uno. Lo ves vos y los admins de la app; si se
          borra tu cuenta, se borra.
        </li>
        <li>
          <strong>Tu cumpleaños.</strong> Si lo cargás (es opcional), solo el día y el mes: el año no se pide. Lo ve todo
          el estudio, en tu perfil, en Inicio, en el Calendario y en el saludo de Slack del día.
        </li>
        <li>
          <strong>Tu correo.</strong> Si conectás tu casilla @{STUDIO_DOMAIN} en Correo, guardamos tu usuario y la
          contraseña de esa casilla, cifrados. La app no copia tus mails: cada vez que abrís la bandeja se conecta al
          servidor de correo del estudio con esos datos, así que lo que hacés acá se ve en Outlook y al revés. Las fotos y
          los nombres de los contactos que se cargan a mano los ve todo el estudio.
        </li>
        <li>
          <strong>En tu navegador.</strong> Una copia de tus preferencias y redacciones, para que todo cargue al
          instante. Al cerrar sesión se borra de ese navegador lo que ya está guardado en tu cuenta.
        </li>
      </ul>
    ),
  },
  {
    id: "google",
    title: "Datos de Google",
    body: (
      <>
        <p>
          {APP_NAME} usa servicios de Google de estas formas, y en cada una pide solo el permiso que necesita esa función:
        </p>
        <ul>
          <li>
            <strong>Iniciar sesión con Google.</strong> Permisos <code>openid</code>, <code>email</code> y{" "}
            <code>profile</code>. Recibimos tu nombre, tu mail y tu foto de perfil, y los usamos para identificarte, saber
            si tu cuenta tiene acceso y mostrar tu nombre y tu foto dentro de la app.
          </li>
          <li>
            <strong>Guardar en tu Drive (Descargas).</strong> Permiso <code>drive.file</code>: la app solo puede ver y
            crear los archivos que ella sube y las carpetas que vos elegís con el selector de Google. No ve el resto de tu
            Drive. Ese permiso queda en tu navegador mientras dura la sesión de Google (alrededor de una hora) y no lo
            guardamos en nuestros servidores: los archivos van directo de tu navegador a Google.
          </li>
          <li>
            <strong>El Drive del estudio (Presentaciones).</strong> Un administrador conecta una cuenta de Google del
            estudio con permiso de Drive (<code>drive</code>) para que la app pueda recorrer la carpeta de presentaciones
            que él elige, crear subcarpetas y subir ahí el material de cada pieza. La app solo trabaja dentro de esa
            carpeta. El acceso se guarda cifrado en el servidor y se puede desconectar desde la app en cualquier momento.
            Es la cuenta del estudio: con esto no se entra al Drive de nadie más.
          </li>
          <li>
            <strong>El calendario del estudio (Calendario).</strong> Con esa misma cuenta del estudio, permiso de Calendar
            (<code>calendar</code>): la app lee las reuniones y los feriados del calendario que elige un administrador para
            mostrarlos en el Calendario, y crea reuniones con invitados (con link de Meet si se pide). Es el calendario del
            estudio: no se lee el de ninguna persona.
          </li>
        </ul>
        <p>
          <strong>Qué hacemos y qué no.</strong> Usamos los datos de Google solo para dar esas funciones a quien las usa.
          No los vendemos, no los usamos para publicidad, no los usamos para entrenar modelos de inteligencia artificial ni
          de aprendizaje automático, y no los compartimos con nadie, salvo los servicios que hacen funcionar la app (ver
          «Quién más los procesa») o si lo exige la ley. Nadie del equipo los lee, salvo que lo pidas para resolver un
          problema o que haga falta por seguridad o por ley.
        </p>
        <p>
          <strong>Uso limitado.</strong> El uso que hace {APP_NAME} de la información recibida de las API de Google, y su
          transferencia a cualquier otra aplicación, cumple con la{" "}
          <a href={POLITICA_GOOGLE} className={enlace} target="_blank" rel="noreferrer">
            Política de Datos del Usuario de los Servicios de API de Google
          </a>
          , incluidos los requisitos de Uso Limitado.
        </p>
        <p>
          <strong>Cómo quitar el acceso.</strong> Podés quitarle a {APP_NAME} el acceso a tu cuenta de Google cuando
          quieras, desde{" "}
          <a href={PERMISOS_GOOGLE} className={enlace} target="_blank" rel="noreferrer">
            myaccount.google.com/permissions
          </a>
          . Si pedís que borremos tu cuenta, borramos también lo que recibimos de Google.
        </p>
      </>
    ),
  },
  {
    id: "uso",
    title: "Para qué los usamos",
    body: (
      <p>
        Solo para que la app funcione —mostrarte lo tuyo, sincronizarlo entre computadoras y mandarte los mails que pedís,
        como el link para crear o cambiar la contraseña— y para saber cuánto se usa cada herramienta. No los vendemos, no
        los usamos para publicidad y no los compartimos con nadie fuera de los servicios que hacen funcionar la app.
      </p>
    ),
  },
  {
    id: "terceros",
    title: "Quién más los procesa",
    body: (
      <ul>
        <li>
          <strong>Supabase:</strong> la base de datos y el inicio de sesión. Ahí se guardan tu cuenta, tu perfil (con la
          foto que subas), tus preferencias, tus redacciones, las visitas y los registros de uso y de descargas. Las imágenes de
          Retoque pasan por ahí solo mientras se procesan: se borran apenas termina.
        </li>
        <li>
          <strong>Vercel:</strong> donde está alojada la app.
        </li>
        <li>
          <strong>Google:</strong> el inicio de sesión, Google Drive (ver «Datos de Google») y el almacenamiento de las
          imágenes de los emojis (sin datos tuyos).
        </li>
        <li>
          <strong>Basecamp:</strong> las tareas y los proyectos del estudio se sincronizan desde Basecamp, con una
          conexión que hace un administrador. De ahí vienen las tareas, las personas asignadas y, si la elegís, tu foto.
        </li>
        <li>
          <strong>Slack:</strong> el bot del estudio, que conecta un administrador. Cruza a cada persona por su mail para
          mandarle por privado los avisos que elige en su perfil (menciones, asignaciones, el resumen del día) y publica
          en el canal de cada marca. El acceso se guarda cifrado en el servidor.
        </li>
        <li>
          <strong>El servidor de correo del estudio:</strong> si conectás tu casilla, la app lee y manda tus mails
          conectándose ahí (IMAP y SMTP), igual que Outlook.
        </li>
        <li>
          <strong>Influencity:</strong> los datos de las campañas con influencers (publicaciones, métricas y perfiles
          públicos) se traen de Influencity para verlos por cliente. Solo lo usan los admins.
        </li>
        <li>
          <strong>Spotify:</strong> en el Jam del estudio, quien hace de DJ conecta su cuenta de Spotify para mostrar qué
          suena y sumar canciones a la cola. El acceso se guarda cifrado en el servidor.
        </li>
        <li>
          <strong>Resend:</strong> manda los mails de la app (los links para crear o cambiar la contraseña y las
          sugerencias al equipo). Recibe el mail del destinatario y el texto del mensaje.
        </li>
        <li>
          <strong>OpenAI:</strong> cuando buscás en Emojis, el texto que escribís puede enviarse para encontrar emojis por
          significado. En Redacción, el texto que pedís completar o mejorar. En Inicio, para redactar el resumen del día
          se mandan los títulos de tus tareas, las menciones, quién está fuera y los cumpleaños: solo eso, y no se guarda.
          Nada de esto incluye datos de Google.
        </li>
        <li>
          <strong>FreeConvert:</strong> los archivos que convertís o comprimís en el Conversor van directo a FreeConvert
          para procesarse.
        </li>
        <li>
          <strong>Magnific:</strong> las imágenes a las que les quitás el fondo en Retoque se mandan a Magnific para
          procesarse. Lo que buscás en Íconos también se le manda, para encontrar los íconos.
        </li>
        <li>
          <strong>GIPHY:</strong> lo que buscás en GIFs se manda a GIPHY para encontrar los GIFs, y los GIFs se ven
          desde GIPHY. Solo viaja la búsqueda.
        </li>
      </ul>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        Usamos las cookies de la sesión, para que sigas conectado, y una cookie anónima (<code>vid</code>, dura un año)
        para contar visitas. No usamos cookies de publicidad ni de seguimiento de terceros.
      </p>
    ),
  },
  {
    id: "plazos",
    title: "Cuánto tiempo",
    body: (
      <>
        <p>
          Lo de tu cuenta, mientras la cuenta exista. Las conexiones con Google, Basecamp, Slack, Spotify y tu correo,
          hasta que se desconectan. Las visitas y los registros de uso y de descargas, para las estadísticas internas del
          estudio.
        </p>
        <p>
          Si pedís que borremos tu cuenta, se borran también tu perfil, tus preferencias, tus redacciones, los datos de tu
          casilla y lo que recibimos de Google. Las tarjetas que creaste siguen en el tablero compartido, y tus visitas,
          descargas y lo que usaste quedan en las estadísticas, pero sin tu nombre.
        </p>
      </>
    ),
  },
  {
    id: "seguridad",
    title: "Seguridad",
    body: (
      <p>
        La app funciona solo con HTTPS. Qué datos puede ver cada cuenta lo controla la base de datos. Los accesos a otros
        servicios (Google Drive y Calendar, Basecamp, Slack, Spotify y tu correo) se guardan cifrados y solo se usan desde el servidor, y las
        contraseñas se guardan como huella cifrada.
      </p>
    ),
  },
  {
    id: "derechos",
    title: "Tus derechos",
    body: <p>Podés pedir ver qué datos tenemos tuyos, corregirlos o borrarlos. {contact}</p>,
  },
  {
    id: "cambios",
    title: "Cambios",
    body: <p>Si cambia algo de esto, lo actualizamos en esta página y cambia la fecha de arriba.</p>,
  },
  {
    id: "en",
    title: "In English",
    lang: "en",
    body: (
      <>
        <p>
          {APP_NAME} is the internal web app of {STUDIO}, an advertising agency. Access is limited to the agency&apos;s
          team.
        </p>
        <ul>
          <li>
            <strong>Google Sign-In</strong> (scopes <code>openid</code>, <code>email</code>, <code>profile</code>): we
            receive your name, email address and profile picture, and use them to identify you, check your access and
            show who you are inside the app.
          </li>
          <li>
            <strong>Save to your Drive</strong> (scope <code>drive.file</code>): with your consent, the app saves the files
            you choose to your own Google Drive. It can only see the files it creates and the folders you pick with
            Google&apos;s picker. The access token stays in your browser and is not stored on our servers.
          </li>
          <li>
            <strong>Agency Drive</strong> (scope <code>drive</code>): an administrator connects one agency Google account
            so the app can organize and upload presentation files inside the folder they choose. Its tokens are stored
            encrypted on the server and can be disconnected at any time.
          </li>
          <li>
            <strong>Agency calendar</strong> (scope <code>calendar</code>): with that same agency account, the app reads the
            meetings and holidays of the calendar an administrator chooses and creates meetings with guests. No
            individual user&apos;s calendar is read.
          </li>
        </ul>
        <p>
          We do not sell Google user data, use it for advertising, use it to train AI or machine-learning models, or
          share it with third parties, except the service providers listed above or when required by law.{" "}
          {APP_NAME}&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
          <a href={POLITICA_GOOGLE} className={enlace} target="_blank" rel="noreferrer">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
        <p>
          You can revoke access at any time at{" "}
          <a href={PERMISOS_GOOGLE} className={enlace} target="_blank" rel="noreferrer">
            myaccount.google.com/permissions
          </a>
          , and ask us to see, correct or delete your data{mail ? <> at {mail}</> : null}.
        </p>
      </>
    ),
  },
];

export default function PrivacidadPage() {
  return (
    // tema-dia: como Inicio, Privacidad es editorial y se ve igual con el modo noche.
    <div className="tema-dia bg-cream text-ink">
      <header className="grain overflow-hidden bg-ink text-cream">
        <div className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-32 sm:px-8 md:pb-24">
          <p className="site-label text-cream/60">
            {APP_NAME} <span className="text-primary">\</span> Política de privacidad
          </p>
          <h1 className="mt-6 max-w-4xl font-display text-[clamp(3rem,8.5vw,7.5rem)] leading-[0.92] tracking-[-0.025em] duration-1000 animate-in fade-in-0 slide-in-from-bottom-6">
            Qué guardamos, <em className="text-cream/50">y por qué.</em>
          </h1>
          <p className="site-label mt-10 text-cream/45">Última actualización · {UPDATED}</p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-16 sm:px-8 md:py-24">
        <ol className="border-t border-ink/20">
          {SECTIONS.map((section, i) => (
            <li
              key={section.id}
              id={section.id}
              lang={section.lang}
              className="grid scroll-mt-16 gap-4 border-b border-ink/20 py-10 md:grid-cols-[12rem_1fr] md:gap-10 md:py-14"
            >
              <p className="site-label pt-2 tabular-nums text-ink/45">{String(i + 1).padStart(2, "0")}</p>
              <div>
                <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.02] tracking-[-0.015em]">{section.title}</h2>
                <div className="site-prose mt-6 max-w-2xl">{section.body}</div>
              </div>
            </li>
          ))}
        </ol>
      </main>

      <SiteFooter />
    </div>
  );
}
