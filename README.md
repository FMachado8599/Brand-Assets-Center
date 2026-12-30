# Herramientas

Un solo lugar para las herramientas del día a día del estudio:

| Módulo | Ruta | Qué hace |
| --- | --- | --- |
| Inicio | `/` | Sin sesión, la portada y el ingreso. Con sesión, tu panel: tus marcas, tu día, tus herramientas por uso, el estudio y un respiro (ver "Inicio") |
| **Tarjetas** | `/tarjetas` | Textos con su formato y su tipografía, listos para pegar |
| **Librerías** | `/library` | Emojis, GIFs e íconos para copiar o bajar, cada uno en su sección. `/library` abre la última que usaste |
| ↳ **Emojis** | `/library/emojis` | Emojis de Apple en PNG: buscás en español o inglés y copiás con un click |
| ↳ **GIFs** | `/library/gifs` | GIFs y stickers de GIPHY: copiarlos para pegar en un chat, un mail o una presentación, o bajarlos en GIF, MP4 o WEBP |
| ↳ **Íconos** | `/library/iconos` | Íconos de Magnific: copiar el SVG (Figma e Illustrator lo pegan en vectores) o el PNG, o bajarlos |
| **GIF** | `/gif` | Banners animados a partir de frames (lo que antes era Programática) |
| **Conversor** | `/conversor` | Convertir y comprimir archivos con FreeConvert |
| **Redacción** | `/redaccion` | Escribir textos con formato y con los emojis y hashtags de cada cliente a un click, y copiarlos al toque |
| **Clientes** | `/clientes` | Cada cliente con su logo, sus colores y sus tipografías, y todo lo que tiene a su nombre |
| **Calendario** | `/calendario` | El mes del estudio: entregas, reuniones del Google Calendar del estudio, cumpleaños, feriados y quién está fuera de oficina. Se agenda con invitados y Meet, y se ve en Google Calendar u Outlook |
| **Descargas** | `/descargas` | Bajar videos (o sus portadas) y fotos de YouTube, Instagram y Pinterest con el link, con o sin audio, a la compu o a Drive |
| **Ads** | `/ads` | Ver cada pieza de una pauta (post, carrusel, reel o historia) en los mockups de Instagram: feed, Reels e historias, con todo lo que tapa la app |
| **Retoque** | `/retoque` | Quitarle el fondo a una imagen con Magnific: sale en PNG transparente, del mismo tamaño |
| **Rest** | `/rest` | Un recreo: el dino, el buscaminas, la viborita, Fusión y Paleta, con ranking semanal del estudio |
| **Spotify** | `/spotify` | El Jam del estudio: qué suena, la cola y sumar canciones, también desde la burbuja flotante en toda la app |

La política de privacidad está en `/privacidad`. Inicio sin sesión y Entrar tienen la identidad nueva de FlipHub (ver "La portada"); Privacidad sigue con la editorial de antes (negro, crema y la serif Instrument Serif): `app/privacidad/page.tsx`. El mail de contacto de la política se define en `lib/site.ts`.

---

## Cómo se usa: sidebar + barra contextual

- **La píldora negra de arriba a la izquierda** abre la sidebar flotante con los módulos. Ahí se navega; `Esc` la cierra. Las librerías (Emojis, GIFs, Íconos) van aparte, al final, bajo **Librerías**.
- **Ajustes** (solo admins): abajo de todo en la sidebar, en un bloque amarillo, porque son la configuración del estudio y no una herramienta más: **Organización**, **Basecamp** y **Accesos** (ver "Status y Ajustes").
- **Lo que todavía está en preparación** (hoy **Influencers**) lo ven solo los admins, en su sección de la sidebar con la etiqueta *pronto*. No sale en Inicio ni en el buscador, y al resto la página le dice que viene pronto. Se marca con `soloAdmins: true` en `lib/modules.ts`.
- **La barra flotante del centro** cambia según el módulo: es desde donde se hace todo (buscar, filtrar, agregar, exportar, configurar). Al pasar de un módulo a otro se transforma en lugar de recargarse.
- **La flecha del principio de la barra** vuelve, en cada herramienta: si llegaste navegando por la app, a la pantalla anterior (de la ficha de un cliente a "Nueva tarjeta" y de vuelta a la ficha); si entraste directo (un link, una pestaña nueva), sube un nivel, o a Inicio. Con el mouse encima dice a dónde va ("Volver a Clientes").
- **Las migas** van al lado de la flecha en las pantallas que tienen niveles: la ficha de un cliente (*Clientes › el cliente*), una presentación (*Presentaciones › el cliente · el mes*, y *› Presentar*), las métricas de Descargas y cada juego de Rest. Los niveles de arriba son links; en el celular se ocultan y queda la flecha.
- Los botones son íconos; si dejás el mouse un segundo encima aparece su nombre.
- `/` enfoca el buscador del módulo, en cualquier momento.
- **⌘K** (o Ctrl+K) abre el buscador de toda la app: herramientas, marcas, personas, tareas y emojis, y algunas acciones (modo foco, modo marca).
- **Abajo a la izquierda** flotan el modo foco (si está corriendo) y el modo marca (si está prendido). Ver "Inicio".
- **El avatar de arriba a la derecha** es la cuenta: iniciar sesión con Google o cerrarla (ver "Cuentas y visitas").

### Diseño

La app sigue la estética de Inicio (en la línea de tbwa.com): fondo crema, texto negro tinta, tarjetas en papel y el amarillo de marca solo como acento (acciones principales, foco y la barra invertida `\`). Los títulos van en Instrument Serif (`font-display`, se carga para toda la app en `app/layout.tsx`) y las etiquetas en mayúscula espaciada (`.eyebrow`).

- Los colores son variables en `app/globals.css` (`--background`, `--card`, `--primary`…); en Tailwind también están `ink` y `cream` para usarlos directo.
- Superficies flotantes: `.floating` (clara, para popovers y paneles) y `.floating-ink` (negra, para la píldora de módulos, la barra contextual, la cuenta y la sidebar).

### Modo noche

Se prende y se apaga desde la foto de perfil (arriba a la derecha), debajo de tu perfil. Se guarda en el navegador y, con sesión, en la cuenta (`user_prefs`, clave `app:modo-noche`), así que te sigue a cualquier computadora. Lo maneja `components/shell/ModoNoche.tsx` con `lib/tema.ts`: pone la clase `dark` en `<html>`, y un script en el `<head>` la pone antes del primer pintado para que no haya un destello claro al cargar.

- De noche cambian las variables de `app/globals.css` (bloque `.dark`): el fondo pasa a negro y el texto a crema. Todo lo que usa `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border`… se adapta solo.
- Para texto, filetes y tintes sobre el fondo, usá `foreground` y no `ink` ni `black` (`text-foreground/50`, `border-foreground/[0.06]`): de día es el mismo negro tinta y de noche es crema. `ink` y `cream` quedan para lo que es negro o crema siempre: la barra, la sidebar, las etiquetas sobre fotos y videos.
- Un elemento blanco (`bg-white`) que no sea parte de una imagen necesita su versión de noche (`dark:bg-card` o `dark:bg-secondary`), y si tiene texto, su color propio: si no, hereda la crema y queda blanco sobre blanco. Los colores de estado oscuros (`text-amber-800`, `text-emerald-700`…) van con su versión clara (`dark:text-amber-300`, `dark:text-emerald-400`).
- Los tonos del Board (`TONO` en `lib/board/flujo.ts`) son variables `--tono-*` de `globals.css`, con un valor de día y otro de noche.
- Lo que ve el cliente se ve siempre de día: la plani compartida (`/p/…`) y el modo Presentar. Inicio sin sesión y Privacidad también, con la clase `tema-dia` (vuelve a poner las variables de día).

### Novedades

Lo que se sumó, se mejoró o se arregló se anuncia **una sola vez**: un panel que se abre solo en la **primera entrada del día** de cada persona, en la página que sea y aunque tuviera la sesión abierta desde antes, con lo que todavía no vio ("3 cosas nuevas desde ayer") y un botón para ir a probar cada cosa. Al mostrarse queda visto; lo visto se guarda en la cuenta (`user_prefs`, clave `novedades:vistas`): no vuelve a aparecer en otra computadora. Lo de más de 60 días no se anuncia (quien entra al estudio no ve el historial como nuevo).

Para leerlas con calma está **/novedades**: todo el historial por mes y por día, con filtros, lo que no habías visto marcado y un link a cada una (`/novedades#id`). Se llega desde el panel ("Ver todas las novedades"), la cuenta (la foto, arriba a la derecha) → **Novedades**, que dice cuántas hay sin ver, el pie de la sidebar y el buscador (Ctrl K). Un punto amarillo sobre la foto avisa que hay algo sin ver.

**La entrada del día:** con cada página que se abre, `/api/visits` llama a `anotar_entrada()` (tabla `entradas`, en `supabase/migracion-uso.sql`: una fila por persona y por día, en hora de Uruguay) y contesta si es la primera del día y cuándo había entrado antes. `VisitTracker` se lo pasa a `lib/entrada.ts`, que lo guarda en el navegador hasta que el panel lo usa. Uso (Ajustes) cuenta con esa tabla los días que entró cada persona. Si falta la migración, la primera página de cada pestaña cuenta como entrada.

**Cómo se anuncia algo:** cuando una feature o un arreglo llega a producción, se suma su entrada arriba de todo en `lib/novedades.ts`, en el mismo cambio: un `id` único que no se cambia después, la `fecha` en que llega al estudio, el `tipo` (`nuevo`, `mejora` o `arreglo`), la `herramienta` (el `id` de `lib/modules.ts`: pone el ícono y el botón "Ir a…"), el título, una bajada y los puntos de lo que se puede hacer, en criollo. `destacada` la pone grande arriba; `soloAdmins`, solo para admins. El panel está en `components/shell/Novedades.tsx`, la página en `components/novedades/NovedadesView.tsx` y las piezas que comparten (tarjeta, destacada, filtros) en `components/novedades/piezas.tsx`.

La barra está en `components/shell/ContextBar.tsx`: cada página monta `<ContextBar>` con sus controles y estos se "teletransportan" a la barra del layout. Sus piezas (`BarButton`, `BarSearch`, `BarSegmented`…) ya vienen pensadas para fondo negro.

La flecha de volver la pone la barra sola en toda herramienta (todo lo que `activeModule` no resuelve como Inicio): una página nueva no tiene que hacer nada. Para saber a dónde volver, `lib/volver.ts` guarda en el estado de cada entrada del historial la pantalla anterior (envuelve `history.pushState` y `replaceState`, igual que Next): así nunca saca de la app y sigue andando al recargar. Una pantalla con niveles pone primero en su barra `<BarMigas migas={[{ href: "/clientes", titulo: "Clientes" }]} titulo={cliente.name}>…</BarMigas>`: el último nivel de `migas` es a dónde sube la flecha si se entró directo, y `titulo` es su nombre para el "Volver a …" de la pantalla siguiente.

---

## Puesta en marcha

```bash
npm install
cp .env.local.example .env.local   # y completá los valores
npm run dev
```

Abrí http://localhost:3000

### Variables de entorno

| Variable | Módulo | Obligatoria |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Tarjetas, cuentas y visitas | Sí, para Tarjetas y para iniciar sesión |
| `FREECONVERT_API_KEY` | Conversor | Sí, para convertir |
| `OPENAI_API_KEY` | Emojis · Redacción | No: sin ella los emojis se buscan solo por palabras y en Redacción no andan las palabras sugeridas por la IA (el texto predictivo anda igual). `REDACCION_IA_MODEL` (por defecto `gpt-4o-mini`) y `OPENAI_BASE_URL` son opcionales |
| `EMOJI_STORAGE_BUCKET` | Emojis | No (por defecto `camara-focus.firebasestorage.app`) |
| `INICIO_IA_MODEL` | Inicio → Resumime el día | No: el modelo de OpenAI del resumen (por defecto el de `BOARD_IA_MODEL`, o `gpt-4o-mini`). Usa `OPENAI_API_KEY` |
| `RESEND_API_KEY` | Inicio → Sugerencias | No: sin ella no llega el mail, pero las sugerencias igual quedan en el tablero (`FEEDBACK_TO` y `FEEDBACK_FROM` son opcionales) |
| `YOUTUBE_WORKER_SECRET`, `BLOB_READ_WRITE_TOKEN` | Descargas → YouTube | Sí, para YouTube: la clave del servicio de la PC y el Blob store donde anota su dirección (ver "Descargas"). `YOUTUBE_WORKER_URL` es opcional: una dirección fija (en local, `http://localhost:8787`) |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_PICKER_API_KEY` | Descargas → Drive | Sí, para guardar en Drive (el client id es el mismo de Presentaciones) |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `INTEGRACIONES_SECRET` | Spotify (el Jam) | Sí, para que el DJ conecte su Spotify (ver "Spotify") |
| `MAGNIFIC_API_KEY` | Retoque y Librerías → Íconos | Sí, para quitar fondos (y correr `supabase/migracion-retoque.sql`, ver "Retoque") y para buscar íconos |
| `GIPHY_API_KEY` | Librerías → GIFs | Sí, para buscar GIFs (ver "Librerías") |
| `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET` | Slack | Sí, para conectar el bot del estudio (ver "Slack"). Usa también `INTEGRACIONES_SECRET` |
| `CRON_SECRET` | Slack (el aviso de cada mañana) | Sí, para que corra la tarea diaria de `vercel.json`: Vercel la manda sola al llamarla. Sin ella, lo demás de Slack anda igual |
| `APP_TIMEZONE`, `GOOGLE_FERIADOS_CALENDARIO` | Calendario y Slack | No: por defecto `America/Montevideo` y los feriados de Uruguay de Google |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | App del celu (los avisos) | Sí, para los avisos al celu (ver "App del celu"). Sin ellas la app anda igual, sin avisos |

Las que no empiezan con `NEXT_PUBLIC_` viven solo en el servidor. En Vercel se cargan en **Settings → Environment Variables**.

### Sugerencias y errores

Al final del Inicio hay un formulario para mandar una **idea** o avisar un **error**. Se guarda en la base (`supabase/migracion-sugerencias.sql`) y, con sesión del estudio, se ve debajo en **el tablero**: post-its amarillos (ideas) y rojos (errores), sueltos e inclinados. Cada post-it muestra el principio del texto; al tocarlo se abre entero.

- **Firmar o no:** con sesión se manda firmada con el nombre y la foto de la cuenta, o anónima (el nombre no se muestra en el tablero). Sin sesión también se puede mandar (así se puede avisar "no puedo entrar"), anónima o con el nombre que se escriba, pero el tablero no se ve. Las anónimas sin sesión tienen un tope de 10 por minuto entre todas.
- **Me sumo / Me pasa también:** cada persona del estudio puede apoyar una idea o un error una vez.
- **Estado:** quien administra (`feedback_admins`, hoy `fmachado@camaratbwa.com`) marca *En camino* o *Hecha*; las hechas quedan al final, más claras. Cada uno puede borrar las suyas y quien administra, cualquiera.
- **Mail (opcional):** si está `RESEND_API_KEY`, además llega un mail a `fmachado@camaratbwa.com` (`FEEDBACK_EMAIL` en `lib/site.ts`, o `FEEDBACK_TO`). Para activarlo: crear una cuenta en [Resend](https://resend.com) **con el mismo mail que recibe**, sacar una API key y cargarla como `RESEND_API_KEY` en `.env.local` y en Vercel. Sin dominio verificado, Resend manda desde `onboarding@resend.dev` y solo al mail de su cuenta; para mandar a otro mail o desde una dirección propia, verificar un dominio en Resend y completar `FEEDBACK_FROM`.

---

## Entornos: producción y testing

| | Producción | Testing |
| --- | --- | --- |
| Rama | `main` | `testing` |
| URL | `brand-assets-center.vercel.app` | `brand-assets-center-testing.vercel.app` (dominio vinculado a la rama) |
| Supabase | Brand Assets Center (`eqzcpacqlwvowugmeads`) | FMachado8599's Project (`xsxbrhkorqudwnimkfho`) |

**El flujo:** cada cambio se mergea a `testing`, se prueba en su URL y, recién cuando está todo bien, `testing` se mergea a `main`. Las migraciones de `supabase/` se corren primero en la base de testing y después en producción.

**En Vercel** (plan Hobby, sin entornos personalizados) testing es el Preview de la rama `testing`:

- `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` están cargadas para *Preview* solo en la rama `testing`, apuntando a la base de testing.
- Las demás claves (FreeConvert, OpenAI, Resend) también tienen que estar en *Preview*; si no, el Conversor, la búsqueda por significado y el mail de Sugerencias no andan en testing.
- Los previews piden iniciar sesión en Vercel (Deployment Protection). En Hobby esa sesión solo la tiene el dueño del proyecto.

**Armar una base de testing de cero:**

1. Correr en orden `schema.sql`, `migracion-usuarios.sql`, `migracion-redaccion.sql`, `migracion-clientes.sql`, `migracion-acceso.sql`, `migracion-sugerencias.sql`, `migracion-material.sql`, `migracion-descargas-registro.sql` y `migracion-juegos.sql`.
2. En *Authentication → Sign In / Providers → Google*, activar Google con el mismo cliente OAuth de producción. En Google Cloud, sumar `https://<proyecto>.supabase.co/auth/v1/callback` a los *Authorized redirect URIs* de ese cliente.
3. En *Authentication → URL Configuration*, poner la URL de testing como *Site URL* y sumar `https://brand-assets-center-testing.vercel.app/**` y `http://localhost:3000/**` a las *Redirect URLs*.

**Datos de testing:** una copia del catálogo de producción del 2026-10-12 (clientes, productos, categorías, tarjetas y tipografías; las fuentes siguen apuntando a los archivos de producción). No tiene cuentas, redacciones ni visitas.

**Otra tabla en producción:** `emojis_search` y `match_emojis` (la búsqueda semántica de camara-focus-v2, 1949 emojis con vectores) quedaron guardadas en la base de producción. Herramientas no las usa: su buscador lee `data/emojis/embeddings.json`.

---

## Flujo de trabajo: una rama por feature

- **`main`** es producción: Vercel publica cada push.
- **`new-feature`** junta lo que está listo para ir a producción. Su preview (`brand-assets-center-git-new-feature-…vercel.app`) es donde se revisa antes de pasarlo.
- **Cada feature tiene su rama**, que sale de `new-feature` (hoy: `board`, `redaccion-ia`, `influencers`, `feat/planificacion`, `gif`). Una feature nueva es una rama nueva.

**El recorrido de una feature:**

1. Se trabaja en su rama. Cada push corre la prueba automática (ver abajo) y deja ✓ o ✗ en el commit.
2. Cuando la feature está cerrada, se abre un *pull request* de su rama hacia `new-feature`. Si todavía no está lista, se abre como borrador (*draft*).
3. La prueba corre sobre cómo quedaría el merge. **Si pasa y el pull request no es borrador, se mergea solo**; si falla, queda abierto y muestra qué falló.
4. Vercel actualiza la preview de `new-feature`. Se revisa ahí.
5. Para producción se abre un pull request de `new-feature` hacia `main`. Ese corre la misma prueba pero **se mergea a mano**: pasar a producción es una decisión.

**Las migraciones de la base no son automáticas.** Si una feature trae un `supabase/migracion-*.sql` nuevo, se corre primero en testing y después en producción, *antes* de mergear a `main`.

**La prueba automática** es un GitHub Action (`.github/workflows/ci.yml`). En una máquina de GitHub instala las dependencias (`pnpm install --frozen-lockfile`), chequea los tipos (`tsc --noEmit`), hace el build de producción y corre `scripts/humo.mjs`. Ese script levanta el build, abre todas las páginas y pide todas las APIs, y falla si alguna da error del servidor (5xx). Corre sin variables de entorno, así que no prueba el login ni la base: confirma que todo compila y que nada se rompe. Una API que necesita la base tiene que empezar con `if (!hasSupabaseEnv) return faltaSupabase();` (de `lib/supabase-server.ts`): sin Supabase contesta 503 «falta configurar», que la prueba acepta. Los resultados están en la pestaña *Actions* de GitHub; si algo falla, llega un mail. El repo es público, así que no consume minutos pagos.

Para correr lo mismo en local: `pnpm exec tsc --noEmit`, `NEXT_DIST_DIR=.next-build pnpm build` y `NEXT_DIST_DIR=.next-build node scripts/humo.mjs`. Usá otra carpeta de build para no pisar la de `next dev`.

## Cuentas y visitas

Las herramientas son solo para el estudio: para usarlas hay que iniciar sesión con Google o con mail y contraseña, con una cuenta **@camaratbwa.com** o de un dominio o mail que habilitó un admin (ver "Quién puede entrar" y "Entrar con mail y contraseña"). Inicio y Privacidad son públicas. Lo personal se guarda en Supabase y aparece en cualquier computadora:

- Favoritos y recientes de emojis.
- Ajustes de Emojis, GIFs, Íconos, GIF y Conversor.
- El modo noche.
- Redacciones, y los emojis y hashtags de cada cliente.
- Las tarjetas que creás quedan a tu nombre y en Filtros aparece **Solo mis tarjetas**. El tablero sigue siendo compartido: todos ven y editan todo, como antes.

Al iniciar sesión, lo guardado en la cuenta manda; si la cuenta todavía no tiene algo, se sube lo que había en el navegador. Hasta leer la cuenta no se escribe nada en ella, así nunca se pisa lo guardado desde otra computadora: si no se puede leer, se reintenta y, si sigue fallando, avisa. Al cerrar sesión se borra la copia del navegador de todos los módulos (no solo del que está abierto), así el próximo que use esa computadora no ve tus cosas.

El autor de cada tarjeta lo pone la base al crearla y después no se puede cambiar.

### Activarlo (una sola vez)

1. **Base**: en Supabase → SQL Editor, corré `supabase/migracion-usuarios.sql`. Crea `profiles`, `user_prefs`, `visits`, el autor de las tarjetas y las vistas de visitas. Después corré `supabase/migracion-redaccion.sql` (la tabla `redacciones`).
2. **Google**: en [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → **Create credentials → OAuth client ID** → tipo **Web application**.
   - *Authorized JavaScript origins*: `http://localhost:3000` y la URL de producción.
   - *Authorized redirect URIs*: `https://<tu-proyecto>.supabase.co/auth/v1/callback` (la URL de tu proyecto de Supabase + `/auth/v1/callback`).
   - Si te pide configurar la pantalla de consentimiento (*Google Auth Platform*), alcanza con el tipo **External** y tu mail como contacto.
   - En **Branding** completá nombre, mail de soporte, *Application home page* (`https://<tu-dominio>/`), *Privacy policy* (`https://<tu-dominio>/privacidad`) y tu dominio en *Authorized domains*.
   - En **Audience**, publicala (*In production*): así cualquier cuenta de Google puede intentar entrar y quién entra lo decide la base (ver "Quién puede entrar"). Si queda en *Testing*, Google solo deja entrar a los *Test users*.
3. **Supabase → Authentication → Sign In / Providers → Google**: activalo y pegá el *Client ID* y el *Client Secret* de Google.
4. **Supabase → Authentication → URL Configuration**:
   - *Site URL*: la URL de producción.
   - *Redirect URLs*: `http://localhost:3000/**` y `https://<tu-dominio>/**`. Para los previews de Vercel, también `https://*-<tu-equipo>.vercel.app/**`.
   - Van con `/**` porque la vuelta del login lleva `?next=…` (la página desde la que entraste): con la URL exacta, Supabase puede rechazarla y mandarte a la *Site URL*.

5. **Acceso**: corré `supabase/migracion-acceso.sql` (ver "Quién puede entrar").

Si Google no está activado, el botón "Continuar con Google" avisa qué falta en lugar de mandar a una página de error.

### Quién puede entrar

Solo entran las cuentas **@camaratbwa.com** y las de la lista de excepciones. Hay tres capas:

1. **La base** (`supabase/migracion-acceso.sql`): no crea cuentas de otros dominios, y tarjetas, clientes (y sus logos), productos, categorías y tipografías solo se leen y editan con sesión del estudio. Es la protección real: sin ella, cualquiera con la clave pública podría leer y editar todo.
2. **Las páginas** (`middleware.ts`): sin sesión, las herramientas mandan a Inicio con "Iniciá sesión con tu cuenta @camaratbwa.com" y, después de entrar, vuelven a la herramienta que se quería abrir. A una cuenta de afuera le cierra la sesión y le avisa "Esa cuenta no tiene acceso".
3. **Las APIs**: sin sesión del estudio responden 401, así nadie de afuera usa el Conversor ni la búsqueda de emojis (cuestan plata). Quedan públicas Inicio, Privacidad, la vuelta del login, las visitas y las imágenes de emojis.

- **Excepciones** (ej: un freelance, o todo un dominio): las carga un admin en **Ajustes → Accesos** (mails sueltos y dominios). También se puede por SQL: `insert into public.allowed_emails (email, note) values ('alguien@gmail.com', 'Freelance');` o `insert into public.allowed_domains (domain) values ('agencia.com');`, en minúsculas.
- **Sacarle el acceso a alguien**: borrarlo de `allowed_emails` (y, si querés, su usuario en Supabase → Authentication → Users).
- **Lo de Basecamp, solo @camaratbwa.com**: las cuentas de afuera que habilita un admin usan las herramientas, pero no ven nada de Basecamp: ni las tareas (Status), ni la gente y los proyectos, ni los avisos que vienen de Basecamp, ni *Para arrancar* en Presentaciones (en Status ven un aviso que lo explica). Las cuentas @camaratbwa.com y los admins de la app ven todo. Lo frena la base: `ve_basecamp()` y una política *restrictiva* en cada tabla de Basecamp, que se suma a las de siempre (si se vuelve a correr una migración vieja, la regla sigue). Activarlo: correr `supabase/migracion-acceso-basecamp.sql` (guardada en el SQL Editor como *Logic \| Accesos*; se corre como query, no como migración), después de `migracion-presentaciones-board.sql` y `migracion-basecamp-conexion.sql`. Se puede repetir: no mueve datos. Además deja los webhooks de Basecamp solo para admins (había quedado una política vieja que los abría a todo el estudio).
- **Ojo:** el correo de @camaratbwa.com no es de Google (está en `mail.camaratbwa.com`). Para entrar con Google, cada persona necesita una cuenta de Google creada con su mail de trabajo: al crear la cuenta, la opción "Usar mi dirección de correo electrónico actual".

### Entrar con mail y contraseña

Además de Google, cualquiera con acceso puede entrar con su mail y una contraseña (útil para quien no tiene cuenta de Google con su mail de trabajo, o para gente de afuera).

- **Quién puede**: un admin elige en **Ajustes → Accesos** dominios enteros (todos los @agencia.com) y mails sueltos (un freelance con Gmail). @camaratbwa.com está siempre. Sirve para Google y para contraseña.
- **Crear la cuenta sola**: en **/ingresar → "¿No tenés cuenta? Creala"** cualquiera pone nombre, mail y contraseña. Queda **pendiente** hasta que un admin la aprueba en **Ajustes → Accesos → Pedidos para entrar** (ahí se habilita el mail, si no lo estaba por su dominio, y se crea la cuenta). No hace falta mail: como nada confirma que el mail sea de quien lo escribió, aprobá solo si la persona te avisó por otro lado. Si el mail ya tiene cuenta (por ejemplo con Google), Accesos lo marca. La contraseña del pedido ya se guarda con Argon2id y se borra si se rechaza. Límite: 5 pedidos por IP y 3 por mail por hora.
- **Crear la contraseña**: con un link de un solo uso. Lo genera un admin en Accesos (vale 72 horas: se copia y se manda por WhatsApp o Slack, y si hay mail configurado también llega por mail), o lo pide la persona en **/ingresar → "¿Primera vez o te olvidaste?"** (vale 1 hora, solo por mail). Quien ya entra con Google puede crearla desde su perfil.
- **Cómo se guarda** (OWASP): la contraseña se normaliza (NFKC), se le aplica un **HMAC-SHA-256 con un pepper** que vive en `PASSWORD_PEPPER` (fuera de la base y del código) y eso pasa por **Argon2id** (64 MiB, 3 pasadas, paralelismo 1, salt aleatorio de 16 bytes). En la base queda solo el hash en formato PHC, que incluye el salt y los parámetros. Supabase no sabe nada de estas contraseñas: su propio ingreso con contraseña queda anulado (un trigger le vacía la suya a todos), así no hay puerta lateral.
- **Política**: de 12 a 128 caracteres, cualquier carácter (una frase sirve), sin reglas de mayúsculas o símbolos. Se rechaza si contiene el mail o si aparece en filtraciones conocidas (Have I Been Pwned con k-anonimato: solo viajan 5 caracteres del SHA-1; si el servicio no responde, no frena).
- **Fuerza bruta**: 5 fallos por cuenta o 20 por IP en 15 minutos frenan con "Demasiados intentos". Pedir links: 3 por mail y 10 por IP por hora. Los intentos se guardan como HMAC, sin el mail ni la IP en claro.
- **Lo demás**: mismo mensaje y mismo tiempo de respuesta tenga o no cuenta el mail, los pedidos tienen que venir de la misma app (CSRF), las contraseñas no se loguean ni vuelven en ningún error, la clave de servicio nunca llega al navegador y los links se guardan como SHA-256 (el link en sí no queda en ningún lado).

**Activarlo (por entorno):**

1. Correr `supabase/migracion-acceso-contrasena.sql` (en el historial: `logic_acceso_contrasena`; incluye la tabla de pedidos, `credencial_solicitudes`), después de `migracion-acceso.sql` y `migracion-equipo.sql`. Revisá antes cuántos usuarios tienen contraseña de Supabase (`select count(*) from auth.users where coalesce(encrypted_password, '') <> ''`): la migración se las vacía.
2. En Vercel, como *Sensitive* y solo servidor: `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API keys) y `PASSWORD_PEPPER` (`openssl rand -base64 32`, uno distinto por entorno; guardalo también en un gestor de contraseñas: sin él nadie puede entrar con su contraseña). Opcional: `AUTH_MAIL_FROM` con un remitente de un dominio verificado en Resend, para mandar los links por mail.
3. En Supabase → Authentication → Sign In / Providers, el proveedor **Email** tiene que estar activado (la sesión se inicia con un link mágico interno que no manda ningún mail).

### Visitas

Cada página que se abre queda anotada en la tabla `visits` (desde `/api/visits`): con el usuario si había sesión, o como invitado con un id anónimo (cookie `vid`, un año) para contar personas distintas. No se guarda la IP; sí el país (en Vercel), el navegador y de qué sitio venían. Los bots se ignoran.

Desde la app no se pueden leer: se consultan en el SQL Editor de Supabase.

```sql
select * from visitas_por_dia;      -- visitas, invitados y usuarios distintos por día
select * from visitas_por_usuario;  -- quién entra y cuándo fue la última vez
```

`visits` cuenta todo, también las recargas. Para saber quién usa cada herramienta está el registro de uso (abajo), donde las recargas no cuentan.

### Uso: quién usa qué

Con sesión, queda anotado en `uso_eventos` lo que cada uno hace en cada herramienta: quién, cuándo, en qué herramienta, qué hizo, qué tipo de cosa, cuántas y si fue desde la oficina. Tres acciones:

- **Visita**: abrir una página de una herramienta, llegando desde otra página (de la app o de afuera). **Las recargas no cuentan.** También se anota de qué herramienta venía (o "afuera"). Lo manda `VisitTracker` a `/api/visits`, que ya anotaba las visitas: la primera página de la pestaña dice si fue una entrada, una recarga o atrás/adelante del navegador (Navigation Timing), y las siguientes son navegación dentro de la app.
- **Copia**: algo copiado al portapapeles (un emoji, un GIF, un ícono, una tarjeta, un texto de Redacción, un color o una tipografía de un cliente, el copy de una pieza, el texto de un posteo en Descargas, un link…).
- **Descarga**: algo bajado (emojis, GIFs, íconos, tarjetas en .svg o .rtf, el .txt de Redacción, lo convertido en el Conversor, las imágenes de Retoque, los mockups de Ads, los GIF animados, los logos de Clientes, el material y el script de Illustrator de Presentaciones). Un ZIP es una acción con su cantidad (un ZIP de 10 emojis cuenta 10). Lo de **Descargas** no se anota de nuevo: sale de `descargas_registro`, con su historia.

**Cómo se anota:** cada herramienta llama a `anotarUso()` (`lib/uso/registrar.ts`) cuando la acción salió bien. Junta lo de un par de segundos y lo manda de una a `POST /api/uso` (también al cerrar o cambiar de pestaña); si falla, no avisa. La herramienta la saca el servidor de la página donde pasó (`herramientaDe()` en `lib/modules.ts`: cada módulo tiene un `id` que no hay que cambiar, o el historial queda partido). Quién es lo pone la base con la sesión, y si fue desde la oficina se decide como en Descargas (se compara la IP en el momento, no se guarda). **Lo que se copia no se guarda**: solo que se copió y, a veces, el nombre de lo que era (el emoji, el ícono, el cliente), para "lo más usado". Los tipos posibles están en `lib/uso/catalogo.ts`: una cosa nueva que se copia o se baja se suma ahí.

**No confundir con `uso_herramientas`** (`registrarUso()` de `lib/inicio/uso.ts`, ver Inicio): ese es el de cada uno, para "Tus números del mes", el emoji del estudio y el Wrapped, y cada persona ve solo lo suyo. `uso_eventos` es el del estudio, para Ajustes → Uso, y lo ven los admins. Por ahora conviven y algunas herramientas anotan en los dos.

**La página** **Ajustes → Uso** (`/board/uso`), solo para admins de la app: el período (7, 30 o 90 días, o todo, por semana), los totales, personas, visitas, copias o descargas por día (con vista de tabla), cuántas personas usan cada herramienta, cuándo se usa (día de la semana y hora), lo que se hizo en cada herramienta en frases ("copió 10 emojis · bajó 2 videos de Instagram"), por persona (con lo que más usa, cuánto desde la oficina y la última vez), lo más usado y la actividad reciente (con o sin visitas). Tocar una herramienta o una persona filtra todo. **Exportar CSV** baja lo filtrado, por día, persona, herramienta y tipo.

**En el SQL Editor:**

```sql
select * from uso_por_persona where persona ilike 'naomi%';  -- qué hizo cada uno, en cada herramienta
select * from uso_por_dia;                                  -- personas, visitas, copias y descargas por día
select * from uso where creado > now() - interval '1 day';  -- todo junto (uso_eventos + descargas_registro)
```

**Activarlo:** correr `supabase/migracion-uso.sql` (guardada en el SQL Editor como *Feature \| Uso*; en el historial: `feature_uso`), después de `migracion-usuarios.sql`, `migracion-acceso.sql`, `migracion-equipo.sql` y `migracion-descargas-registro.sql`. Se puede repetir: no mueve datos. Sin la migración no se anota nada (la app no se entera) y la página avisa que falta.

## La portada

Lo que se ve en `/` sin sesión (`components/portada/`), con la identidad nueva de FlipHub: los verdes del logo, vidrio sobre cosas sólidas y una sola letra, Mona Sans. No lleva barra arriba (la de la app aparece recién al entrar) y no nombra a ninguna agencia. Entrar (`/ingresar`) y Crear contraseña (`/contrasena`) usan la misma identidad, con `components/auth/Marco.tsx`.

- **La letra**: Mona Sans (de GitHub, licencia abierta OFL), en `components/site/fuentes/` y cargada en `components/site/fonts.ts`. Es variable en peso y en ancho: "Menos vueltas" va apretada y "Más diseño" va ancha con el mismo archivo.
- **Los colores** están en `app/globals.css`, en `.tema-flip` (de día y de noche), y en Tailwind como `flip-*`. Por ahora los usa solo lo de antes de entrar; para pasar toda la app, esos valores van a `:root` y `.dark`.
- **El logo** está en `public/marca/`: `fliphub.svg` (solo, sirve sobre claro y oscuro), `fliphub-claro.svg` y `fliphub-oscuro.svg` (con fondo).
- **Las pantallas** (`ventanas.tsx`): cada herramienta en chico, dibujada en código (no son capturas), con su frase. Todas muestran el mismo ejemplo, Pomelo, una marca inventada (`Pieza.tsx`). Una herramienta nueva se suma acá y en los renglones de `Herramientas.tsx`.
- **El giro** (`Giro.tsx`): la tapa, con las pantallas en órbita alrededor del título. Se arrastra, se frena, y tocar una la trae al frente.
- **El hilo** (`Hilo.tsx` y `escenas.tsx`): el recorrido de un pedido. Con el scroll el hilo se desenreda y lo que andaba suelto (mensajes, archivos, frames) arma la pantalla de cada parada. Los textos están en `ESCENAS`: solo va lo que la app hace hoy.
- **Con movimiento reducido** la tapa no gira sola y el hilo pasa a ser una lista, con todo ya en orden.
- **"Qué es" y "Cómo usa Google"** están siempre a la vista y sin animación: Google los lee al verificar la marca, y tienen que decir lo mismo que `/privacidad`.
- `data-portada` esconde la barra de la app.

## Inicio

Sin sesión, `/` es la portada (ver "La portada"). Con sesión del estudio es **tu panel**, de arriba hacia abajo (`components/site/Dashboard.tsx` y `components/inicio/`):

- **El saludo**: cambia con la hora y el día ("Lunes. Café primero.", "¿Todavía acá? Andá a casa"); en tu cumple, confeti. Al lado, la fecha y el **clima de Montevideo** (Open-Meteo, sin clave, desde `/api/inicio/clima`, con un aviso tipo "Llevá paraguas"). Debajo, **cuentas regresivas**: al viernes, al próximo feriado de Uruguay (calculados en `lib/inicio/fechas.ts`, Carnaval y Turismo incluidos) y a tus vacaciones, si cargaste la fecha.
- **Modo viernes**: los viernes desde las 17 el encabezado se pone amarillo y cambia el texto. Para verlo cualquier día: `/?probar=viernes`.
- **La marca en foco**: la de tus marcas con más movimiento hoy (tareas vencidas o que vencen, avisos sin leer, una fecha que se viene); si ninguna tiene, una distinta cada día. Su color tiñe el encabezado.
- **La barra rápida**: pegás un link de YouTube, Instagram o Pinterest y te lleva a Descargas con el link cargado (`/descargas?links=`); pegás un HEX y te dice de qué marca es (o a cuál se parece); cualquier otra cosa abre el buscador ⌘K. Ctrl+V en cualquier parte del Inicio hace lo mismo. **Soltar archivos** (o pegar una captura) en el Inicio abre un panel para elegir qué hacer: convertir, comprimir, quitar el fondo, armar un GIF o verlo en Ads; la herramienta los recibe al abrir (`lib/inicio/entrega.ts`, en memoria: si se recarga la página, se pierden).
- **Resumime el día**: la IA cuenta en dos frases lo urgente (tus tareas, las menciones), quién no está y los cumples (`/api/inicio/resumen`, con `OPENAI_API_KEY`). Solo redacta lo que el Inicio ya muestra: no lee nada más ni escribe nada. Se guarda en la pestaña hasta que la cierres.
- **Tus marcas**: las que te designaron en el Board, más las que sumes a mano (**Sumar marca**). Cada una con sus colores (click: copia el HEX), acciones rápidas (copiar el color principal, bajar el logo, escribir en Redacción con la marca elegida, ver sus tareas en el Board con `/board?marca=`), sus redes, la gente designada (con quién está fuera de oficina) y su próxima fecha.
- **Modo marca**: desde una marca (o con Tab en ⌘K) se prende y Redacción, Tarjetas, Ads y Presentaciones arrancan con ella. Se guarda en la cuenta (`app:modo-marca`) y una píldora abajo a la izquierda lo recuerda y lo apaga (`components/inicio/MarcaActiva.tsx`).
- **Tu día**: tus tareas abiertas (las que tenés o te toca validar), lo urgente primero, con los colores del Board; las menciones sin leer; **tu semana** (tareas que cerraste contra las abiertas) y un **calendario de dos semanas** con tus entregas, las fechas de tus marcas, los feriados y los cumples.
- **Tus herramientas**: ordenadas por cuánto las usás (tus visitas de los últimos dos meses); si todavía no hay, las de tu puesto primero. Las cuatro primeras van grandes. Las teclas 1 a 9 abren cada una.
- **Seguí donde dejaste**: tu última redacción, tu última tarjeta (`/tarjetas?abrir=`), tu última presentación y tus últimos banners exportados.
- **El estudio**: cumples (los del equipo, los mismos del Calendario), aniversarios en el estudio y gente que se sumó (del ingreso de cada perfil), con un botón para **saludar** que le llega a la campanita de esa persona (uno por ocasión por día); quién no está hoy; qué suena en el Jam (y sumar una canción); quién va primero en cada juego de Rest esta semana, con un poco de picante; y **lo último que pasó**: logos subidos, presentaciones y tarjetas nuevas, clientes nuevos y gente que entró por primera vez.
- **Un respiro**: un día como hoy en la publicidad y el diseño (`lib/inicio/efemerides.ts`), el tip del día (`lib/inicio/tips.ts`), el emoji del estudio (el más copiado ayer) con un buscador para copiar emojis sin salir del Inicio, una pregunta de **Paleta**, **tus números del mes**, el **modo foco** y, de fin de noviembre a mediados de enero, el **Wrapped**.
- **Acomodar**: esconde secciones y herramientas, y se arrastran las herramientas y las marcas para cambiarlas de lugar. Se guarda en la cuenta (`inicio:ajustes`).

**El Inicio de un equipo de cliente**: quien está en un equipo de tipo *cliente* en Organización (BBVA, Nuevo Centro…) ve otro Inicio, alrededor de ese cliente (`components/inicio/Cliente.tsx`). El encabezado toma el color del cliente y arriba se elige el equipo: el tuyo, los otros equipos de cliente (para la gente de un equipo de cliente y los admins) o el Inicio de siempre (`inicio:equipo`). Si a alguien lo cambian de equipo, el Inicio cambia solo. Si el equipo lleva varias marcas, hay pestañas (**Todo** o una sola), y elegir una la fija. Abajo: **la marca, a mano** (logo, colores, tipografías, voz y accesos), **lo próximo** (las fechas de la ficha y las entregas del equipo de las próximas 3 semanas), **el tablero del equipo** (lo de todos por etapa, con "Solo las mías") y **el equipo y el cliente** (su gente con su estado; los mails de tu casilla, del cliente o toda la bandeja; las presentaciones con lo que comentó o aprobó el cliente; y su canal de Slack). Las marcas del equipo son las que le pone un admin en Organización; si no tiene, las que se llaman como el equipo y, si tampoco hay, las designadas a su gente (`lib/inicio/cliente.ts`). La primera vez que alguien entra a su equipo sin marca fijada, se fija la del equipo.

**Modo foco**: un pomodoro (25, 50 o 15 minutos) que sigue corriendo al cambiar de herramienta y al recargar (en este navegador). Se ve abajo a la izquierda, con lo que suena en el Jam y la cuenta en la pestaña; al terminar suena una campanita y ofrece la pausa. Puede poner tu estado en "🎧 En modo foco" hasta que termine.

**Wrapped** (`/wrapped`): tu año en Herramientas, en historias, como el de Spotify: los días que entraste, tu herramienta y tu horario, los emojis, los archivos, los textos, las tareas cerradas y tu marca del año, los juegos y cómo te fue al lado del estudio; al final, el estudio entero. Se avanza tocando o con las flechas; Esc vuelve al Inicio.

**Fechas de las marcas**: en la ficha de cada cliente, la sección **Fechas** (lanzamientos, campañas, eventos y aniversarios, que se repiten cada año). Las ve el estudio en el Inicio de quienes trabajan la marca.

**El uso de las herramientas**: copiar un emoji, un GIF, un ícono, una tarjeta o una redacción, convertir o comprimir un archivo, quitar un fondo y exportar banners queda anotado en `uso_herramientas` (`lib/inicio/uso.ts`, sin esperar y sin frenar nada si falla). Cada uno ve solo lo suyo; lo del estudio sale contado (el emoji del estudio, el Wrapped). Las descargas ya se anotaban en `descargas_registro` y las partidas en `juego_partidas`.

### Activarlo (una sola vez)

En Supabase → SQL Editor, correr `supabase/migracion-inicio.sql` (en el historial de migraciones: `feature_inicio`), después de `migracion-perfil.sql`, `migracion-equipo.sql` y `migracion-notificaciones.sql`. Suma el ingreso al perfil (el cumple no: es el del equipo, ver "Cumpleaños"), crea `marca_fechas` y `uso_herramientas` y las funciones del Inicio (`inicio_herramientas`, `inicio_actividad`, `inicio_numeros`, `inicio_emoji_del_estudio`, `inicio_wrapped`, `inicio_saludar`…). Se puede repetir: no mueve datos. Sin ella el Inicio igual anda: lo que falta se ve vacío. Para Paleta, volver a correr también `migracion-juegos.sql`.

## Tu perfil

En **/perfil** (desde la cuenta, arriba a la derecha: tocá tu nombre) cada uno arma su perfil, pensado para que el estudio se conozca y se encuentre. Todo se guarda solo, al momento:

- **Foto**: la de Google, la de Basecamp o una subida (se recorta en cuadrado y se achica antes de subirla). La elegida se ve igual en toda la app: la cuenta, tu perfil y Status. Mientras no elijas, la cuenta muestra la de Google y Status la de Basecamp, como siempre.
- **Nombre para mostrar** ("Facu" en vez de "Facundo Machado"): se ve en la cuenta y en los perfiles. En las filas de Status sigue el nombre del equipo.
- **Estado**: emoji + texto, o uno de los rápidos (En foco, En reunión, Almorzando, Desde casa, En rodaje, De licencia, De vacaciones). Se puede borrar solo: en 1 hora, en 4, a la noche, el viernes o nunca.
- **Fuera de oficina hasta…** (inclusive): se ve en Status al lado de tu nombre, en el organigrama y, si tenés una tarea, en su detalle ("si no puede esperar, pasásela a otra persona").
- **Color de acento**: el aro de tu foto y la píldora de tu puesto.
- **Portada**: la del estudio (por defecto), un degradé con tu color o una imagen tuya: se sube (o se suelta arriba, sobre la portada) y se encuadra ahí mismo, arrastrándola.
- **Fechas para festejar**: tu cumpleaños (día y mes, sin el año) y el día que entraste al estudio. El cumpleaños es uno solo para toda la app: lo ve el estudio en tu perfil y en el Calendario, ese día el Inicio te festeja y Slack les avisa a tus compañeros. Un admin también lo puede cargar desde Ajustes → Organización (ver "Cumpleaños"). El ingreso es para los aniversarios y la bienvenida (ver "Inicio").
- **Tus redes** (si te animás): LinkedIn, Behance, Instagram y Facebook. Se pega el link o el usuario solo; se guarda el link completo y la base revisa que sea de esa red.
- **En el estudio** (de Status): puesto, sector, hub o equipo, de quién dependés, tu gente a cargo y tus marcas **principales** y **secundarias**. Puesto, hub y jefes los carga un admin; tus marcas las elegís vos desde ahí, con **Principales y secundarias** (ver "Marcas principales y secundarias").
- **Con quién trabajás**: los que trabajan tus mismas marcas, como principal o secundaria (ej: la redactora y el CM de Changan), y la gente de tu hub.
- **Avisos por Slack**: qué te llega por privado del bot (menciones y tareas que te pasan, tu resumen de la mañana, los cumpleaños de tus compañeros). Ver "Slack".

**El perfil de los compañeros**: tocar a alguien en Status (su fila en Equipo, quien tiene una tarea, quien la valida, los asignados de Basecamp), en el organigrama, en Organización → Personas o en tu perfil abre su ficha: foto, estado, fuera de oficina, **en común con vos** (le reportás, te reporta, comparten tal marca, el mismo hub), lo suyo en el estudio y su mail para escribirle. En el organigrama, los admins pasan de ahí a **Editar** (puestos, hub, jefes, rol).

Lo de Status no se guarda en el perfil: sale del equipo (`supabase/migracion-equipo.sql`) y se cruza por el mail de la cuenta. Sin el equipo, el perfil muestra solo lo personal.

### Activarlo (una sola vez)

En Supabase → SQL Editor, correr `supabase/migracion-perfil.sql` (en el historial de migraciones: `feature_perfil`), después de `migracion-usuarios.sql` y `migracion-acceso.sql`. Se puede repetir: no mueve datos.

- Suma a `profiles` la foto elegida, el nombre para mostrar, el estado, "fuera de oficina hasta", el acento, la portada y las redes, y crea el bucket público `avatares` (cada uno sube y borra solo en su carpeta).
- Todo el estudio lee los perfiles; cada uno edita solo el suyo. El mail, el nombre y la foto de Google no se pueden cambiar desde la app (el mail es lo que cruza el perfil con el equipo) y se actualizan solos en cada ingreso.
- Sin la migración, la página se ve pero avisa que falta y no guarda nada.
- La portada con imagen propia necesita además `supabase/migracion-perfil-portada.sql` (en el historial de migraciones: `feature_perfil_portada`), después de `migracion-perfil.sql`: suma `portada_path` y deja elegir "Tu imagen". Se puede repetir: no mueve datos.

---

## Librerías

Los assets de todos los días, cada uno en su sección: **Emojis**, **GIFs** e **Íconos**. En la sidebar van juntos, aparte de las herramientas, y en Inicio son una sola tarjeta.

- **Cada librería tiene su ruta** (`/library/emojis`, `/library/gifs`, `/library/iconos`). `/library` abre la última que usaste en ese navegador (la primera vez, Emojis). `/emojis` sigue andando: lleva a `/library/emojis`.
- **Lo primero de la barra** es el selector de librería (`components/library/LibrarySwitcher.tsx`): pasa de una a otra sin abrir la sidebar. Después vienen el buscador y los controles de cada una.
- **Pensadas para usarse desde otras herramientas**: la búsqueda de cada librería es una función (`fetchGifs` en `lib/library/gifs.client.ts`, `fetchIcons` en `lib/library/iconos.client.ts`) y `hooks/usePagedSearch.ts` arma la búsqueda paginada con cualquiera de las dos. Copiar y bajar también son funciones sueltas (`copyGif`, `downloadGif`, `copySvg`, `copyPng`, `downloadIcon`). Un selector de GIFs dentro de Ads o de íconos dentro de Tarjetas se arma con eso, sin tocar la librería. En el registro (`lib/modules.ts`) las librerías son los módulos con `group: "librerias"`.

### GIFs

GIFs y stickers de [GIPHY](https://developers.giphy.com/). Sin búsqueda se ven las tendencias.

- **GIFs / Stickers** en la barra (se recuerda): los stickers tienen el fondo transparente y se ven sobre un cuadriculado.
- **Al pasar el mouse**: copiar o bajar el GIF. **Tocándolo** se abre en grande, con cada formato y lo que pesa:
  - **GIF**: el de siempre. **MP4**: para presentaciones (pesa mucho menos y anda en Keynote, PowerPoint y Slides; los stickers no tienen, porque el MP4 no tiene transparencia). **WEBP**: animado y liviano, para la web.
  - **Copiar GIF**: el portapapeles solo acepta imágenes quietas (PNG), así que se copia como HTML (una imagen que apunta a GIPHY) más su link. Gmail, Docs, Slides y Notion pegan el GIF animado; Slack y los chats pegan el link y lo muestran. También se puede copiar el link de la página de GIPHY.
- Las descargas pasan por `/api/library/gifs/archivo` (edge) para salir con su nombre; solo baja archivos de GIPHY (`media*.giphy.com`, `i.giphy.com`).
- La búsqueda la hace el servidor (`lib/library/giphy.server.ts`, con la key) y cada búsqueda queda una hora en la caché de datos de Next (las tendencias, diez minutos): si dos personas buscan lo mismo, GIPHY recibe un solo pedido. Se filtra hasta la clasificación PG-13 y se busca en español.
- **GIPHY pide que se vea "Powered by GIPHY"** donde se usa su API: está arriba de los resultados y en el detalle (`components/library/gifs/PoweredByGiphy.tsx`; si se suma el logo oficial, va ahí).

**Activarlo**: crear una app (tipo *API*) en [developers.giphy.com/dashboard](https://developers.giphy.com/dashboard) y cargar su key como `GIPHY_API_KEY` en `.env.local` y en Vercel. La key de prueba (*beta*) es gratis pero deja pocos pedidos por hora; para el uso de todo el estudio conviene pedir la de producción desde el mismo panel (GIPHY revisa la app y pide ver la atribución).

### Íconos

Los íconos de [Magnific](https://www.magnific.com/api) (los de Flaticon). Sin búsqueda se ven los destacados.

- **Estilo y tamaño** en la barra (se recuerda): todos, contorno, relleno, contorno a color o a mano; y el tamaño de los PNG (64, 128, 256 o 512 px).
- **Al pasar el mouse**: copiar o bajar el SVG. **Tocándolo** se abre el detalle: SVG (copiar o bajar) y PNG transparente del tamaño elegido (copiar o bajar).
- **Copiar SVG** copia el código: Figma e Illustrator lo pegan en vectores. **Copiar PNG** copia la imagen.
- **Buscar no gasta nada**: las miniaturas son públicas. **Copiar o bajar sí**: cada formato de cada ícono cuenta como una descarga del plan de Magnific. Por eso se pide solo al usarlo, y una sola vez por página abierta (copiar el SVG y después bajarlo es una sola descarga).
- Cómo funciona: `GET /api/library/iconos` busca (`GET /v1/icons` de Magnific, con la búsqueda guardada una hora en la caché) y `POST /api/library/iconos/descarga` pide el archivo (`GET /v1/icons/{id}/download`). Magnific devuelve un link que vence en minutos; la página lo baja por `/api/magnific/archivo`, la misma ruta firmada de Retoque (ver ahí). Un SVG servido desde nuestro dominio podría traer scripts: esa ruta lo manda con una CSP que no deja correr nada.
- **A confirmar con la key real**: el filtro de estilo usa `filters[shape]` (como la API de Freepik). Si Magnific lo nombra distinto, "Todos" sigue andando y el resto devuelve un error que se ve en la página; se corrige en `lib/library/iconos.ts`.

**Activarlo**: usa la misma `MAGNIFIC_API_KEY` de Retoque. Revisá que el plan incluya la API de íconos (*Icons API*).

---

## Emojis

Cerca de 1850 emojis de Apple, con nombres y etiquetas **en español y en inglés**, agrupados por categoría.

**Al entrar** se ven tus **favoritos**, los **recientes** (los últimos 16 que copiaste o bajaste) y las **categorías** (cada una con su primer emoji de portada). No se carga ningún listado hasta que elegís una categoría o buscás.

- **Categoría** (`/library/emojis?c=…`): trae los emojis de a 60 con **Cargar más**. Mientras llegan se ve un esqueleto y la página aparece entera, de una, cuando cargaron todas sus imágenes. El botón "atrás" del navegador vuelve al inicio.
- **Búsqueda**: el esqueleto aparece en cascada y los emojis lo van reemplazando **en orden** (izquierda a derecha, arriba a abajo), a medida que cargan.
- **Click** en un emoji → copia el PNG al portapapeles (o el carácter, si lo cambiás en ajustes).
- **Buscar + Enter** → copia el primer resultado sin tocar el mouse (si la búsqueda todavía no llegó, lo copia apenas llega).
- Al pasar el mouse: ⭐ favorito, ⬇ descargar PNG, ✓ seleccionar.
- **Ctrl + click** (o el ✓) selecciona varios: la barra ofrece bajarlos en un **ZIP** o copiarlos como texto.
- **Tono de piel** global (manos y personas) y **tamaño del PNG** (128, 256, 512 o el original de 1000 px).
- Arrastrar un emoji al escritorio guarda el PNG grande (Chrome).
- Favoritos, recientes y ajustes se guardan en `localStorage` (sobreviven a cerrar la pestaña, a diferencia de `sessionStorage`). Los recientes se borran desde Ajustes.

### De dónde sale cada cosa

- **Catálogo** (`data/emojis/catalog.json`): se genera con `npm run emojis:catalog` cruzando `emoji-datasource` (códigos y tonos), `emojibase-data` (nombres y etiquetas en español/inglés) y la lista de archivos que existen en Storage (`scripts/emojis/storage-ids.json`). Ya no depende de Firestore. Vive solo en el servidor: el navegador pide páginas a `/api/emojis?group=…&cursor=…` (o `?ids=…` para los favoritos) y a `/api/emojis/search?q=…&cursor=…`.
- **Imágenes**: siguen en el Firebase Storage del proyecto anterior (`emojis/apple/*.png` de 1000 px y `emojis/apple-placeholders/*.webp` de 100 px). Se sirven a través de `/api/emojis/img/[id]`, porque el CORS del bucket solo acepta los dominios viejos y porque Firebase no deja cachearlas; el proxy las marca como inmutables y la CDN las guarda.
- **Imágenes rotas**: al migrar se compararon las 3796 imágenes contra las oficiales de Apple. 151 estaban mal en Storage (un "?", el emoji partido en dos o recortado): son las de Emoji 15.0/15.1 (🫨 🩷 🪿 🛜 ⛓️‍💥, las personas "hacia la derecha", etc.). Están listadas en `scripts/emojis/broken-ids.json` y no se muestran. Si se suben bien a Storage, se borran de esa lista y se regenera el catálogo.

### Búsqueda

Dos capas que se mezclan:

1. **Por palabras**: nombres y etiquetas en los dos idiomas, sin acentos, con prioridad para los emojis más usados.
2. **Por significado** (opcional): la consulta se convierte en un vector con OpenAI (`text-embedding-3-small`) y se compara contra el de cada emoji. Así "festejo" encuentra 🎉 aunque la palabra no esté en sus etiquetas.

Para activar la segunda:

1. Agregá `OPENAI_API_KEY` en `.env.local` (y en Vercel).
2. Corré `npm run emojis:embeddings` una vez: genera `data/emojis/embeddings.json` (~1 MB, cuesta menos de un centavo de dólar). Commitealo.

Si te olvidás del paso 2 funciona igual: el servidor calcula el índice en memoria en la primera búsqueda (tarda unos segundos esa vez).

---

## GIF (ex Programática)

Soltás todos los frames juntos y sale un GIF por banner. Todo pasa en el navegador: las imágenes no se suben a ningún lado.

**Cómo se agrupan:** los archivos que se llaman igual y terminan en un número son frames del mismo GIF, y el número es el orden.

```
banner_1.jpg  banner_2.jpg      un GIF «banner» (separador _, -, espacio, punto o nada)
Frame 1.png   Frame (2).png     también vale el (2) de las copias
300x250_1.jpg 300x250_2.jpg     con la medida en el nombre, el GIF se llama «300x250»
verano_300x600_2-1.5s.jpg       prefijo, medida y duración opcional al final (-1.5s o -800ms)
summer_1_es.jpg                 si no termina en número se usa el último: GIF «summer_es»
```

- Las mayúsculas y los separadores no cuentan: `Banner-1` y `banner_2` van juntos.
- Si el nombre no dice la medida, se usa la de la imagen, y los de distinta medida van en GIF distintos (un GIF tiene una sola). Si dos GIF quedan con el mismo nombre se les suma la medida (`Frame_300x250`, `Frame_728x90`).
- Avisa si falta un número del orden, si hay uno repetido o si una imagen no tiene la proporción del GIF.

**Sueltas:** lo dudoso no se agrupa solo. Una imagen sin número, o la única con ese nombre, queda en **Sueltas**, arriba de los GIF:

- Arrastrar una suelta sobre otra arma un GIF nuevo con las dos (se llama como la de abajo); soltarla sobre la tarjeta de un GIF la suma al final.
- También se eligen con un clic, en el orden que van, y **Armar GIF con N**.
- En los dos casos se abre **Ordenar** para acomodarlas.

**Ordenar** (en cada tarjeta) es el popup del GIF:

- Los frames se arrastran al lugar que van (con el teclado: ↑ ↓ sobre el elegido). Al ordenar a mano el número del nombre deja de mandar y se van los avisos de orden.
- Las sueltas aparecen abajo: se arrastran al lugar exacto de la lista o se suman al final con **+**. Un frame arrastrado hasta ahí (o con el botón de sacar) sale del GIF y queda suelto; si el GIF queda con uno solo, ese también vuelve a sueltas.
- El nombre de arriba se edita: es el del archivo que se descarga.
- Cada frame tiene su duración (vacío = la de por defecto) y se puede quitar.

**Ajustes** (en la barra): duración por defecto, loop, calidad (cantidad de colores), **peso máximo** y **ajustar al peso máximo**.

**Exportar** baja todos en un ZIP (las sueltas no); cada tarjeta también baja su GIF suelto. Una vez generado, la tarjeta muestra el **GIF final** (con su compresión real), no los frames originales.

### Compresión

- Desde el segundo frame, los píxeles que no cambian se guardan transparentes: el GIF deja el que ya estaba. En el caso típico (misma foto, cambia el texto) eso baja el peso entre 40 y 60 % sin perder calidad.
- Con **ajustar al peso máximo** activo, si un GIF se pasa del límite se prueba con menos colores (192 → 160 → 128 → 96 → 64 → 48 → 32) hasta que entre. La tarjeta muestra con cuántos colores quedó y avisa en ámbar si bajó a 48 o menos, porque ahí los degradés pueden verse escalonados. Si ni con 32 entra, queda en rojo.

Probado con 6 banners de 2–3 frames (300x250, 300x600, 728x90, 160x600, 320x50, 970x250): GIF válidos, duraciones y loop correctos, y todos dentro de 150 KB.

Respecto de Programática se corrigió: la guía decía `300x600_1.jpg` pero solo se aceptaba `300x600-1.jpg`; "Agregar más" reemplazaba todo en vez de sumar; la duración por defecto no se actualizaba en los frames ya cargados; y la vista previa ignoraba los milisegundos. Y ya no hace falta la medida en el nombre: un archivo que no sigue el formato queda suelto en vez de descartado.

---

## Redacción

Un lugar para escribir rápido (posteos, copys, mails) y sacar el texto más rápido todavía.

- **Formato**: negrita, cursiva, subrayado, tachado, listas y mayúsculas/minúsculas, desde la barra de arriba del texto o con los atajos de siempre (ver la tabla). Pegar desde Word o Docs conserva negritas y cursivas; pegar texto común respeta las líneas vacías. Los `#hashtags` y las `@menciones` se pintan.
- **Nombre**: cada redacción se llama como su primera línea hasta que le pongas uno. Si lo borrás, vuelve al automático.
- **Cliente**: cada redacción puede tener uno (la misma lista de Tarjetas y Clientes). Si no está, se crea desde el mismo selector con **Nuevo cliente…**. Una nueva sigue con el cliente de la anterior.
- **A la izquierda** (en pantallas chicas, en la barra), dos pestañas:
  - **Recientes**: todas, de la más nueva a la más vieja, con nombre, cliente y hace cuánto se editó. Se buscan por nombre, texto o cliente.
  - **Clientes**: cada cliente con sus redacciones (de la más nueva a la más vieja; arriba el que tiene la más reciente). Se filtran escribiendo el nombre, o tocando un cliente para ver solo las suyas. Con el **+** de cada cliente se empieza una nueva para él.
- Se guarda todo solo, mientras escribís.

### Copiar

El botón amarillo de la barra (o `Ctrl + Enter`) copia con formato: donde se entiende (Docs, Word, un mail) llega con negritas y listas; donde no (Instagram, WhatsApp), llega el texto. En **Exportar**:

| Opción | Para qué |
| --- | --- |
| Copiar sin formato | Solo el texto (las listas con `•` y `1.`) |
| Copiar para WhatsApp | `*negrita*`, `_cursiva_` y `~tachado~`, que WhatsApp muestra con formato |
| Copiar para Instagram / LinkedIn | La negrita y la cursiva con letras especiales (𝗻𝗲𝗴𝗿𝗶𝘁𝗮, 𝘤𝘶𝘳𝘴𝘪𝘷𝘢), porque ahí no hay formato. Los hashtags, menciones y links quedan normales para que sigan funcionando. Ojo: los lectores de pantalla las leen mal; usarlas para resaltar, no para párrafos enteros |
| Copiar sin hashtags / solo los hashtags | Para cuando los hashtags van en el primer comentario |
| Descargar .txt · Compartir | El texto, como archivo o al menú de compartir del celular |

### Emojis y hashtags

Las dos burbujas al costado del texto (☺ y #) abren un panel. Arriba del panel se elige de qué cliente mostrar: arranca en el del texto, pero se puede cambiar para ver o cargar los de otro sin tocar el texto (un aviso indica que no es el del texto, con **Volver**).

- **Emojis**: una versión chica del módulo Emojis: buscar, los fijados del cliente, recientes, favoritos (los mismos que en `/library/emojis`, con el mismo tono de piel) y, al final, las categorías. Click inserta donde está el cursor, sin sacarte del texto. Con el **+** de cada emoji queda fijado en el cliente.
- **Hashtags**: los del cliente (uno o todos de un click: inserta solo los que faltan), los que ya escribiste en este texto (con un botón para guardarlos en el cliente) y los recientes de tus otras redacciones.

### Texto predictivo e IA

Son dos cosas separadas, y las dos aprenden del cliente del texto. No hace falta apretar espacio para que aparezcan: salen mientras escribís la palabra (y, si ya la terminaste, ofrecen lo que sigue).

- **Texto predictivo** (sin IA, instantáneo, no sale del navegador): en gris aparece lo que seguiría, como en Google. Parte de un diccionario base en español y aprende de lo que ya se escribió para ese cliente (o, si el texto no tiene cliente, de las redacciones sin cliente), de los textos de su **material de marca** y de lo que tenés abierto: las palabras del cliente pesan más que las del diccionario. Completa la palabra que estás escribiendo y, cuando el cliente repite siempre la misma frase, también la palabra que sigue. `Tab` (o `→` al final del renglón) lo acepta y `Esc` lo descarta; si movés el cursor, se va solo. Aparece al tipear (no al borrar ni al pegar). Cuantas más redacciones y material tenga el cliente, mejor acierta.
- **Palabras de la IA**: cuando dejás de escribir ~0,6 s, la IA propone hasta 3 palabras que podrían entrar en ese punto de la frase. Aparecen abajo a la izquierda del texto, en burbujas negras. Se eligen con un click o con `Alt + 1`, `Alt + 2` y `Alt + 3`, y la palabra reemplaza las letras que lleves escritas de la actual (respeta mayúsculas). No completa frases: solo ofrece palabras.

El botón de destellos (✨) de la barra **apaga o enciende las dos a la vez** (queda guardado en el navegador y se lee en `aria-pressed`). Apagado, no se pide nada a la IA ni se muestra lo gris; `Ctrl + Espacio` igual pide las palabras ya, cuando las quieras.

Para las dos conviene cargar en la ficha del cliente cómo habla (voseo, qué evitar, palabras de la marca) y su [material de marca](#material-de-marca).

Las palabras de la IA van por `POST /api/redaccion/ia` (solo con sesión del estudio) y usan `OPENAI_API_KEY`. Cada pedido cuesta del orden de $0,0005 con `gpt-4o-mini`. A OpenAI le llega: el texto hasta el cursor (los últimos ~1500 caracteres), lo que hay después (hasta 200), las letras de la palabra en curso, el nombre y las notas del cliente, hasta 4 textos anteriores suyos y hasta 3 fragmentos de su material de marca (con la nota de cada archivo). Si falta la clave, avisa una vez y deja de pedir sola.

### Atajos

| Atajo | Qué hace |
| --- | --- |
| `Ctrl + B` · `Ctrl + I` · `Ctrl + U` | Negrita, cursiva, subrayado |
| `Ctrl + Shift + S` | Tachado |
| `Shift + F3` | minúsculas → MAYÚSCULAS → Capitalizar (como en Word). Sin selección, cambia la palabra del cursor |
| `Ctrl + Shift + 8` · `Ctrl + Shift + 7` | Lista con viñetas, lista numerada |
| `Ctrl + \` | Quitar formato |
| `:` + nombre | Sugiere emojis mientras escribís (`:fuego` → 🔥) |
| `#` | Sugiere los hashtags del cliente del texto (si no tiene, los de todos) y los recientes |
| `Ctrl + E` · `Ctrl + H` | Abren la lista de emojis o de hashtags donde está el cursor |
| `↑ ↓` · `Enter` / `Tab` · `Esc` | Elegir, insertar, cerrar |
| `Tab` · `→` · `Esc` (con lo gris a la vista) | Aceptar o descartar el texto predictivo |
| `Alt + 1` · `Alt + 2` · `Alt + 3` | Insertar la palabra sugerida por la IA (burbujas de abajo) |
| `Ctrl + Espacio` | Pedirle palabras a la IA ya, desde el cursor (también con ✨ apagado) |
| `Ctrl + Enter` | Copiar todo el texto |

Si un hashtag ya está escrito entero, `Enter` hace un salto de línea en vez de elegirlo. Las sugerencias de emojis usan `/api/emojis/search?modo=palabras` (sin la búsqueda por significado: tiene que responder letra por letra).

### Dónde se guarda

- **Sin sesión**: en el navegador (`localStorage`).
- **Con sesión**: además, cada redacción en la tabla `redacciones` (`supabase/migracion-redaccion.sql`: el texto con formato y el texto plano) y los emojis/hashtags de cada cliente en `user_prefs`. Al entrar desde otra computadora aparece todo. Entre dos computadoras gana la edición más nueva (la base no deja que una versión vieja pise a una más nueva). Lo escrito sin sesión se sube a la cuenta con la que entrás.
- Al cerrar sesión se borra la copia del navegador si ya estaba toda en la cuenta. Si quedó algo sin subir (por ejemplo, porque falta la tabla), se guarda sin mostrarse hasta que vuelvas a entrar.
- Abajo a la derecha del editor se ve el estado: *En este navegador*, *Guardando…*, *Guardado en tu cuenta* o *Sin respaldo* (no se pudo guardar en la cuenta; se reintenta solo).

---

## Clientes

Todo lo de cada cliente en un solo lugar. Son la tabla `brands` de siempre (en Tarjetas se llamaban marcas).

- **Crear uno, desde cualquier lado**: el **+** de Clientes en la sidebar, **Nuevo cliente** en Clientes, **+ Nuevo** al lado del cliente en el editor de una tarjeta, o **Nuevo cliente…** en el selector de Redacción. Pide nombre, color y, si lo tenés, el logo: el color se saca solo del logo. El cliente nuevo queda elegido donde lo creaste y aparece al instante en los otros módulos. Si ya existe uno con ese nombre (sin importar mayúsculas ni acentos), ofrece usar ese.
- **La lista** (`/clientes`): cada cliente con su logo (o sus iniciales), su paleta y cuánto tiene a su nombre. El logo se ve siempre cuadrado, como casi todos los logos y las fotos de perfil (también en la ficha y en sus logos).
  - **Tres vistas**, con los botones de la barra (en el celular, uno solo que pasa a la siguiente): **Fichas** (logo, colores y resumen), **Compacta** (solo logo y nombre, para ver muchos de una) y **Lista** (una fila por cliente, con su resumen y sus colores). Cada uno tiene la suya: se recuerda en la cuenta.
  - **Favoritos**: la estrella de cada cliente (o la de la barra, en su ficha) lo marca. Los favoritos van primero, aparte, arriba de todo. Son de cada uno, no del estudio: se guardan en la cuenta (`clientes:favoritos` en `user_prefs`), como los favoritos de Emojis.
- **La ficha** (`/clientes/<id>`), donde se edita todo y se guarda solo:
  - **Logo**: se suelta encima o, sin logo, se elige con un click (SVG, PNG, JPG, WEBP o GIF, hasta 5 MB). Con el mouse encima aparecen dos botones (en el celular están siempre): **Subir** (otro archivo) y **Editar**, que abre:
    - **Sus logos**: los que ya están subidos en Logos, para que uno pase a ser el de arriba con un click (con su fondo).
    - **Editar logo** (abajo del cuadro): el color de **fondo** a elegir (blanco, negro, el del cliente, los de su paleta u otro a medida) y, si el logo es un SVG, el **color del logo** por separado (se pinta con una máscara, el archivo no cambia; el botón de descargar baja el original). El ↺ vuelve al original. **Margen**: sin margen, 8, 16 o 32 px (sobre un cuadro de 256 px: escala con el tamaño del logo; no cuenta para las fotos de perfil). Necesita `supabase/migracion-logo-colores.sql` y `supabase/migracion-logo-margen.sql`. Los cuadros flotantes (como este) bajan o se achican con scroll si no entran en la pantalla.
    - **O su foto de perfil**: cada una de sus redes con su foto. Una foto de perfil ocupa todo el recuadro del logo (cuadrada, sin círculo). Cada red la da de un tamaño: Facebook 720 px, YouTube 900, X 400, LinkedIn 200, TikTok 100 e Instagram 100 sin iniciar sesión; con la cuenta de Instagram del estudio conectada (ver Descargas) sale a su tamaño original (1080 px), pedida desde la PC de la oficina (hay que actualizar `worker/youtube/server.mjs`). Si la cuenta o la PC no responden, sigue con la de 100 px.
    - El fondo sobre el que se ve (claro, oscuro o su color: un logo blanco no se ve sobre papel), descargarlo y quitarlo.
    - Si el de arriba es una foto de perfil y ya hay logos subidos, debajo se sugieren para cambiarlo de un click. Sin logo y con logos o redes, **Elegir uno de sus logos** abre lo mismo.
  - **Logos** (todos los del cliente, cada uno con sus formatos): se sueltan o se eligen muchos archivos de una vez (SVG, AI, EPS, PDF, PNG, JPG, WEBP o GIF, hasta 50 MB cada uno).
    - **Los que se llaman igual son el mismo logo**: `horizontal.svg`, `horizontal.png` y `horizontal.ai` quedan como un logo «Horizontal» con tres formatos. Sin importar mayúsculas, tildes ni separadores (`Logo_Horizontal` = `logo-horizontal`), y sin el nombre del cliente adelante (`Changan_Isotipo.pdf` → «Isotipo»). Un archivo que se llama como un logo que ya estaba se le suma; si ese logo ya tenía ese formato, lo reemplaza.
    - **Los formatos son etiquetas**: cada una descarga ese archivo (al pasar el mouse dice su medida y su peso). Los vectoriales (SVG, AI, EPS, PDF) van primero y en negro. El **+** suma otro formato al logo, se llame como se llame el archivo (también se le puede soltar encima). Arriba se filtra por formato («solo los SVG») y **Descargar** baja lo que se ve en un .zip, con una carpeta por grupo.
    - **Cada grupo ocupa una fila**: si tiene más de 4 logos, se ven los primeros 3 y en el cuarto lugar **+N más**, con una muestra de los que faltan; un click lo abre entero y **Mostrar menos** lo vuelve a cerrar. El grupo que recibe logos nuevos se abre solo, para verlos.
    - **Grupos**: se crean con **Nuevo grupo** (un nombre o uno de los de siempre: Principal, Horizontal, Isotipo, Negativo…), se renombran en el lugar y se suben o bajan desde su menú. Los logos se arrastran de un grupo a otro, o antes de otro logo para ordenarlos; también con **Mover a** en el menú de cada logo. Archivos soltados en un grupo entran en ese grupo. Eliminar un grupo deja sus logos sin grupo (o los borra, si se elige así).
    - **Cada logo**: nombre editable, el fondo sobre el que se ve (claro, oscuro o su color; al subirlo se elige solo: un logo blanco con transparencia va sobre oscuro), **Usar como logo del cliente** (pasa a ser el de arriba, su cara en toda la app; lo marca la estrella), **Juntar con** otro logo (para dos archivos con nombres distintos que son el mismo logo), **Quitar un formato**, descargar todos sus formatos en un .zip y eliminarlo.
    - Si el cliente no tenía logo arriba, el primero que se sube con vista previa pasa a serlo. Un logo que se había subido solo arriba se suma a la lista con **Sumarlo**. AI, EPS y PDF no tienen vista previa: se ve el nombre del formato.
  - **Nombre y color**: el color es el que lo identifica en las listas y los filtros. Se elige a mano solo mientras no tenga colores de marca: con la paleta cargada la fila no aparece y el color es el de la estrella de Colores (o el primero, si el de antes no está en la paleta). Lo resuelve `brandColorOf` (`lib/clients/color.ts`) al leer los clientes, así que vale en toda la app, y se guarda cada vez que cambia la paleta.
  - **Redes**: Instagram, TikTok, Facebook, YouTube, X y LinkedIn, cada una con su ícono y su color: un click abre el perfil y, con el mouse encima, se desliza al costado el botón que copia el link. Con el lápiz se suman (se pega el link al perfil, y la red sale sola del link, o se escribe el usuario y se elige la red) y se quitan. En Ads, elegir el cliente pone su usuario de Instagram.
  - **Notas**: libres (tono, contactos, links). Son una sección más: se ponen donde cada uno quiera.
  - **Colores**: la paleta, con nombre para cada color. Un click copia el HEX (o el RGB). Si hay logo, sugiere sus colores para sumarlos de un click. La estrella marca el color del cliente.
  - **Tipografías**: se eligen entre las subidas, se suben ahí mismo (quedan en la biblioteca de Tarjetas) o se anota una que todavía no está. Cada peso se copia con su nombre completo, como lo nombran Illustrator e InDesign.
  - **Productos**: se agregan y se quitan ahí.
  - **Tarjetas** y **Redacciones**: las suyas, con atajos para crear una nueva para el cliente. Las redacciones son las tuyas (las de los demás no se ven).
  - **Emojis y hashtags**: los que guardaste para el cliente desde los paneles de Redacción. Un click copia.
  - **Material de marca**: una sección compacta con los PDFs, presentaciones, logos y assets del cliente (ver abajo).
  - **Eliminar cliente**: borra su ficha, sus logos, su material y sus productos. Las tarjetas y las redacciones quedan, sin cliente.
- **Ordenar la ficha** (el botón de la barra, al lado de la estrella): cada uno acomoda las secciones como le sirve. Un redactor pone Voz de marca y Notas arriba; un diseñador, Colores y Logos.
  - **Se arrastran desde su nombre** (la pestaña de arriba de cada una). Soltada al lado de otra, se dividen el espacio: en partes iguales si la fila estaba pareja, o a la mitad lo que ocupaba la otra si alguien la había acomodado a mano. Arriba o abajo de una fila, va en una fila nueva. Una línea muestra dónde cae. Cerca del borde de la pantalla, la página se mueve sola.
  - **El ancho**: el borde entre dos secciones se arrastra (en columnas de 12; doble click: mitad y mitad). **El alto**: el borde de abajo le da a la fila un alto fijo y lo de adentro scrollea (doble click: vuelve a automático). Con el teclado: las flechas en el nombre la mueven de fila o de lugar, y en los bordes cambian el ancho o el alto.
  - **Mínimos**: cada sección tiene un ancho mínimo (Logos, Correo e Influencers 5 columnas; Notas, Colores, Productos y Emojis 3; el resto 4) y entran hasta 4 por fila. Si no hay lugar, va en una fila nueva y lo avisa.
  - **Responsive**: el mínimo también es en px. En una pantalla ancha cualquier fila entra entera; en una más angosta, lo que no entra baja a otra línea, y en el celular queda todo apilado (sin altos fijos). Lo de adentro de cada sección se arma según el ancho de su lugar, no el de la pantalla (variantes `ficha-sm`, `ficha-md` y `ficha-lg` en `tailwind.config.ts`: container queries).
  - **Ocultar**: el ojo de cada una, o arrastrarla a **Ocultas**. De ahí vuelve arrastrándola o con **Mostrar** (al final). Mirando, una sección que con ese cliente no tiene nada (Basecamp sin conectar) tampoco ocupa lugar.
  - **Es personal y vale para todos los clientes**: se guarda en tus preferencias (`clientes:ficha` en `user_prefs`, y en el navegador), como los favoritos. Pesa menos de 1 KB por persona. **Restablecer** la deja como viene. El modelo (filas, anchos, mínimos, mover y dividir) está en `lib/clients/fichaLayout.ts`; la pantalla, en `components/clients/profile/FichaCanvas.tsx`.

### Material de marca

En la ficha, la sección **Material de marca** (la estadística «archivos de marca» de arriba lleva hasta ahí) junta lo que ayuda a la IA de Redacción a escribir como el cliente. Todo se hace en el mismo lugar:

- **Sumar**: con **Sumar** o arrastrando archivos encima de la sección. Acepta PDFs, presentaciones (`.pptx`), documentos (`.docx`, `.txt`, `.md`, `.csv`), logos y assets (imágenes, SVG, video, etc.), hasta 30 MB cada uno y 60 por cliente. El tipo se detecta solo y se puede cambiar. Se pueden soltar varios a la vez; cada uno muestra su avance y, si falla, por qué.
- **Qué lee la IA**: de PDFs, presentaciones y documentos se extrae el texto **en tu navegador** al subirlos (no hace falta nada más). Las imágenes, los logos y los videos se guardan y se descargan, pero **no se analizan**: de ellos la IA solo ve el nombre y la nota que les pongas.
- **Nota para la IA** (hasta 600 caracteres, por archivo): una línea que le explica a la IA qué es o cómo usarlo («manual de voz: hablamos de vos, sin solemnidad»). Es lo que más rinde, sobre todo para los logos y assets.
- **Interruptor «La IA usa…»**: cada archivo con texto se puede dejar de usar sin borrarlo. El menú **⋯** abre su ficha para editar nombre, tipo y nota, descargarlo o eliminarlo (pide confirmación). Se ve un máximo de 5 filas y el resto con **Ver los N**; los filtros (Todo, Documentos, Presentaciones, Logos, Assets) ayudan cuando hay muchos. El ícono **?** de la sección explica en una frase qué hace la IA con todo esto.
- **Cómo se usa**: en Redacción, con el cliente del texto, se parte el material en fragmentos y se buscan los 3 más relacionados con lo que estás escribiendo; esos van junto con las notas a la IA. Además, el texto de los documentos alimenta el texto predictivo gris (que no usa IA ni sale del navegador).
- **Privacidad**: los archivos viven en el bucket privado `material` (solo con sesión del estudio, links firmados de 1 hora). Los fragmentos de texto elegidos (y las notas) sí viajan a OpenAI cuando la IA está encendida; lo demás no sale de Supabase.

### Activarlo (una sola vez)

En Supabase → SQL Editor, corré `supabase/migracion-clientes.sql`. Suma a `brands` el logo, el fondo del logo, la paleta, las tipografías y las notas, y crea el bucket público `logos`. Se puede correr antes o después de `migracion-acceso.sql` (las dos dejan los logos solo para el estudio) y más de una vez. Sin ella, Clientes muestra todo pero avisa que no puede guardar la ficha.

Para los **logos** (varios por cliente, en grupos y con sus formatos), corré `supabase/migracion-logos.sql`: suma a `brands` los logos (`logos`) y sus grupos (`logo_groups`), y deja que el bucket `logos` acepte PDF, AI y EPS de hasta 50 MB. Se puede repetir. Sin ella, la ficha avisa en Logos y todo lo demás (incluido el logo de arriba) anda igual. Cada logo y cada archivo están en `lib/types.ts` (`BrandLogo`, `LogoFile`); cómo se juntan los archivos por nombre, se mueven y se borran los que quedan sin usar, en `lib/clients/logos.ts`; la pantalla, en `components/clients/profile/LogosSection.tsx` y `LogoTile.tsx`.

Para las **redes**, después corré `supabase/migracion-redes.sql`: suma a `brands` las cuentas (`socials`) y de cuál salió el logo (`logo_from`). Se puede repetir. Sin ella, la ficha avisa en Redes y todo lo demás (incluido subir un logo a mano) anda igual. La foto de perfil la busca `GET /api/clientes/foto?red=…&cuenta=…` (solo con sesión del estudio): lee la página pública de cada red y devuelve la imagen, solo si viene del CDN de esa red.

Para el **Material de marca**, después corré `supabase/migracion-material.sql` (necesita que ya estén `migracion-acceso.sql` y `migracion-clientes.sql`): crea la tabla `brand_materials` y el bucket privado `material`, con acceso solo para el estudio. Se puede repetir sin problema. Sin ella, la sección avisa que falta y no deja subir nada; el resto de la ficha funciona igual.

---

## Tarjetas

Guarda textos con su formato y su tipografía, y los copia listos para pegar.

- Tarjetas con texto enriquecido (negrita, cursiva, subrayado, listas, tamaño)
- Cambio de caja: MAYÚSCULAS, minúsculas y Capitalizar Cada Palabra — reescribe las letras de verdad, así viajan bien al portapapeles
- **Cada fragmento guarda su tipografía exacta**, incluido el peso: "Montserrat Light" y "Montserrat Bold" conviven en el mismo párrafo
- Subida de archivos de fuente (`.woff2`, `.woff`, `.ttf`, `.otf`) con detección automática de familia y peso
- Clasificación por **cliente**, **producto** (el modelo dentro del cliente) y **categoría**, con filtros de selección múltiple (en la barra, ícono de filtros)
- Las tarjetas se agrupan solas: el cliente es una columna (con su logo y un link a su ficha) y cada producto abre su propia fila
- Copiar con formato · Copiar sin formato · Descargar `.rtf` / `.svg`

### Supabase

1. Entrá a [supabase.com](https://supabase.com) → **New project**.
2. **SQL Editor** → **New query** → pegá el contenido de `supabase/schema.sql` → **Run**.
3. **Project Settings → API**: copiá **Project URL** y la key **anon public** a `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

> Si ya habías corrido una versión anterior de `schema.sql`, corré `supabase/migracion-productos.sql`: agrega la tabla de productos, la columna `product_id` en las tarjetas y la columna que marca las fuentes variables.

Eso crea las tablas, los permisos y el bucket `fonts` para los archivos de tipografía.

### Clientes, productos y categorías

Son tres clasificaciones independientes que se cruzan:

- **Cliente** — Changan, por ejemplo. Se crean y se editan en [Clientes](#clientes) (o con **+ Nuevo** en el editor de la tarjeta); ya no están en Ajustes.
- **Producto** — el modelo dentro de ese cliente: Lumin, Hunter, Eado, CS55, Q05. Un producto siempre pertenece a un cliente, así que el selector de producto solo te ofrece los modelos del cliente elegido, tanto al crear una tarjeta como al filtrar. Se cargan en la ficha del cliente o en Ajustes → Productos.
- **Categoría** — transversal a todos los clientes: Autonomía, Seguridad, Tecnología.

Las tarjetas se ordenan solas en dos niveles. El cliente es una columna, y adentro cada producto abre un divisor con su nombre a la izquierda y sus tarjetas en fila. El encabezado del cliente aparece solo cuando hay más de uno a la vista. Las tarjetas sin producto quedan al final bajo "Sin producto".

Desde la ficha de un cliente, `/tarjetas?cliente=<id>` abre Tarjetas filtrado por él y `/tarjetas?nueva=<id>` abre una tarjeta nueva con él elegido. Borrar un cliente borra también sus productos; las tarjetas sobreviven, quedan sin cliente.

### Cómo pegar en Illustrator conservando la tipografía

**La condición que no se puede saltear:** Illustrator usa las fuentes instaladas en la computadora, no las del navegador. Si en la tarjeta hay "Montserrat Light", esa fuente tiene que estar instalada en la máquina donde pegás.

- **Copiar** (el botón principal) pone HTML con fuente, peso, tamaño y estilo por fragmento. Funciona muy bien en Word, Google Docs, InDesign y Figma. En Illustrator no conserva los cambios de peso dentro de una misma línea: es una limitación del portapapeles, no de la app.
- **Descargar .svg** (menú `···`) es el mejor camino a Illustrator: cada fragmento sale como un `<tspan>` con su propia `font-family` y entra como texto vivo y editable, con cada peso en su lugar.
- **Descargar .rtf** sirve para InDesign y Word: **Archivo → Colocar**, destildando "Eliminar formato de texto".

### Cómo se cargan las tipografías

**Ajustes** (engranaje de la barra) → pestaña **Tipografías** → seleccioná todos los archivos de la familia de una vez.

**No se elige ni el peso ni el estilo.** La app lee los metadatos reales de la fuente (tablas `name`, `fvar` y `OS/2`), así que familia, estilo y peso salen de adentro del archivo. Con `.woff2` se deduce por el nombre y el grupo queda marcado como "Deducido del nombre". Cada peso en la cola se previsualiza con su propio archivo antes de guardar.

**Fuentes variables:** un archivo como `Montserrat-VariableFont_wght.ttf` trae todos los pesos. La app los muestra para que elijas cuáles registrar; cada uno queda fijado con `font-variation-settings`. Para Illustrator conviene instalar los pesos estáticos (carpeta `static/` del .zip de Google Fonts).

Cada archivo se registra con su **nombre completo** ("Montserrat Light") como si fuera una fuente independiente: así el navegador nunca inventa una negrita falsa y el nombre coincide con el que usan Illustrator e InDesign. Si el texto está en Light y apretás **negrita**, la app cambia al archivo Bold si lo subiste.

### Sobre el acceso

Ven y editan todo quienes iniciaron sesión con una cuenta del estudio: `supabase/migracion-acceso.sql` reemplaza las políticas `acceso abierto` de `schema.sql` por "solo el estudio". Si más adelante querés tarjetas privadas, se puede sumar una política basada en `auth.uid()` y `owner_id`.

---

## Conversor

Conversor y compresor de archivos con la API de [FreeConvert](https://www.freeconvert.com/api/v1/).

- **Convertir / Comprimir** se elige en la barra. Los formatos posibles se leen en vivo de FreeConvert para cada archivo.
- **Opciones avanzadas** (ícono de ajustes en cada archivo): el formulario se arma con el esquema que publica FreeConvert para ese par de formatos. Las etiquetas vienen de la API, en inglés.
- **Configuración** (en la barra): archivos en paralelo y formato preferido por tipo (imágenes, videos, audio, documentos).

Necesita `FREECONVERT_API_KEY` (sacala en [freeconvert.com/api](https://www.freeconvert.com/api)). La key vive solo en el servidor (`app/api/freeconvert/*`): el navegador recibe un formulario de subida firmado y manda el archivo directo a FreeConvert, así que los archivos grandes no pasan por Vercel. Cada conversión consume minutos de tu plan.

---

## Descargas

Baja lo que hay en links de YouTube, Instagram y Pinterest, en la mejor calidad que den, a la compu, a una carpeta de Drive o a las dos.

- **Pegar links**: en la caja de la página (o en el botón de lista de la barra) entra un mensaje o una lista entera: muestra cuántos links reconoce y de qué plataforma antes de agregarlos. También anda Ctrl+V en cualquier parte de la página, el botón de pegar de la barra o escribir en la barra + Enter. Entra un link por fila; los repetidos y los de otras páginas se ignoran (y se avisa cuántos).
- **YouTube**: videos, Shorts y vivos ya terminados. Se elige la calidad en cada fila (hasta 1080p en H.264 + AAC, el MP4 que abre cualquier editor). Lo baja **el servicio de la PC de la oficina** (ver abajo): si esa PC está apagada, arriba de la lista aparece un aviso ("YouTube no está disponible ahora"; la página lo revisa al abrirse, al volver a la pestaña y cada minuto mientras está apagado, y se va solo cuando la prenden) y la tarjeta de YouTube dice *Apagado ahora*. Lo pregunta `/api/descargas/youtube/estado`, que le pega al `/health` del servicio.
- **Instagram**: posteos (`/p/…`), reels (`/reel/…`, también con el usuario adelante) y `/tv/…`, de cuentas públicas. Los videos salen en MP4 (720p, lo que da Instagram sin sesión), las fotos en su mayor tamaño (1080 px) y los carruseles enteros: **Descargar** baja todo en un `.zip` y la tira de miniaturas baja cada archivo por separado. El ícono de copiar trae el texto del posteo. Las historias no se pueden: piden sesión. Los posteos que Instagram solo le muestra a una cuenta mayor de edad (los de marcas de bebidas con alcohol) salen con **la cuenta de Instagram del estudio**, si un admin la conectó (ver abajo).
- **Pinterest**: pins de video y de imagen, de cualquier dominio (`pinterest.com/pin/…`, `ar.pinterest.com`, `pinterest.es`…) y los links cortos (`pin.it/…`, los que da la app de Pinterest al compartir). Las imágenes salen en su tamaño original.
- **Cada fila**: debajo del título, el logo de la plataforma (Instagram, YouTube o Pinterest; el nombre sale al pasar el mouse) y los datos del posteo. El botón dice siempre **Descargar**; al pasar el mouse dice qué va a bajar y adónde ("Descargar el video y su portada a tu compu"). Si el link tiene algún video, pegado a Descargar está el botón de **qué bajar de ese link**: el video, el video y su portada, o solo la portada (si no trae portada, solo deja el video).
- **Cómo se guarda** (ícono de ajustes de la barra, o el resumen debajo del título, que muestra lo elegido con íconos). Las opciones son íconos: el nombre sale al pasar el mouse (y es lo que leen los lectores de pantalla) y a la derecha de cada título dice lo elegido. Se recuerda en la cuenta de cada uno:
  - *Qué bajar de los videos*: lo mismo que el botón de cada fila, para todas. Elegirlo acá lo cambia en todas las filas. Si se cambia una sola fila, pasa solo a **Personalizado** (no se elige a mano); los links nuevos salen con lo último que se eligió acá. La portada es la imagen que se ve antes de darle play, en su tamaño completo: en Instagram la de cada video (también dentro de los carruseles, numerada igual), en Pinterest la imagen del pin y en YouTube la miniatura más grande que tenga (1280×720 si existe). Sale como `… (portada).jpg`. Las fotos se bajan igual en los tres modos, y con *Solo portada* el sonido no cuenta. La portada de YouTube sale directo de YouTube: no necesita la PC (pero leer el link sí).
  - *Sonido de los videos*: con audio, sin audio (el video mudo) o solo audio (`.m4a`). No se vuelve a comprimir nada: se copian las pistas tal cual. En Instagram y Pinterest lo hace el navegador (`lib/downloads/audio.client.ts`, con [mediabunny](https://mediabunny.dev)); en YouTube, el servicio de la PC.
  - *Dónde*: compu, compu y Drive, o solo Drive.
  - *Carpeta de Drive*: se pega el link de la carpeta. La primera vez Google pide permiso y abre su selector ya parado en esa carpeta, para confirmarla con un click; después queda guardada.
- Los archivos se llaman como el posteo: `@cuenta - primera línea del texto.mp4` en Instagram, `Canal - Título.mp4` en YouTube y el título del pin en Pinterest; con `(3)` si es del carrusel, `(sin audio)`, `(audio)` o `(portada)`. Con dos o más links listos aparece **Descargar todo** en la barra, que baja cada fila con lo suyo.
- **Varios archivos van en un `.zip`**: una fila con más de un archivo (un carrusel, o un video con su portada) sale como `@cuenta - título.zip`, y **Descargar todo** arma un solo `Descargas <fecha>.zip`, con una carpeta por posteo de varios archivos. Es por el navegador: Chrome deja bajar un archivo por click y, si una página baja varios seguidos, pide permiso ("descargar varios archivos") y hasta que se le contesta no baja ninguno más, ni siquiera los de a uno. Así un carrusel bajaba solo la primera foto y las demás quedaban frenadas. A Drive va cada archivo por separado. Los videos de YouTube que van solo a la compu quedan afuera del `.zip` (pueden pesar cientos de MB): los baja el navegador directo de la PC. Si alguien ya le dijo *Bloquear* a ese permiso, se vuelve a habilitar en Chrome: candado de la barra de direcciones → *Configuración del sitio* → *Descargas automáticas* → *Permitir*.

### Cómo funciona

- `/api/descargas/info?url=…` lee el link en el servidor:
  - **Instagram** (`lib/downloads/instagram.server.ts`): abre la página *embed* del posteo (`/p/<código>/embed/captioned/`, la que usan los sitios para insertar un posteo), que trae los datos sin sesión. Solo responde si el pedido parece una navegación (`Sec-Fetch-Mode: navigate`), y el `fetch()` de Node no deja poner ese encabezado: por eso va con `node:https`. Las fotos sueltas no traen datos y se leen del HTML del embed. Las APIs internas (GraphQL, `?__a=1`) piden iniciar sesión.
  - **La cuenta de Instagram** (`lib/downloads/instagram-cuenta.server.ts`): sin sesión, Instagram muestra igual un posteo borrado, uno de una cuenta privada y uno de una marca de bebidas con alcohol (que pide ser mayor de edad). Si el embed no trae el posteo y hay una cuenta conectada, se le pide a la API (`/api/v1/media/<número>/info/`, el número sale del código del link; primero en `i.instagram.com` y, si no deja, en `www`) con la sesión de esa cuenta. **Ese pedido sale desde la PC de la oficina** (el servicio de YouTube, `POST /instagram`): desde Vercel Instagram no lo acepta (`www` contesta 429 con la página vacía e `i`, «Se produjo un error»). La app arma el pedido con la cookie y el servicio solo lo hace y devuelve la respuesta, así que si Instagram cambia lo que pide alcanza con actualizar la app. La cuenta se usa solo cuando el embed no alcanza: los posteos públicos siguen sin usarla y no pasan por la PC, así que andan aunque esté apagada. Si Instagram cerró la sesión o pide confirmar que es la cuenta, la fila lo dice, queda anotado en la conexión y el ícono de la cuenta en la barra se marca con un **!**. Cada respuesta de Instagram que no da el dato queda en los logs de Vercel (`[descargas/instagram]`, sin la cookie).
- **Conectar la cuenta** (ícono de Instagram en la barra de Descargas, solo admins de la app): desde un servidor no se puede entrar con usuario y contraseña (Instagram los frena o pide verificar), así que se entra a la cuenta en una ventana de incógnito, se copia la cookie `sessionid` (F12 → Application → Cookies → instagram.com) y se pega en el panel. Se prueba contra Instagram antes de guardarla (desde la PC; si la PC no responde o Instagram no deja ver cuál es, se guarda «sin confirmar» y se prueba con el primer posteo) y queda cifrada en `integraciones` (proveedor `instagram`), como los tokens de Basecamp o Influencity. Después se cierra la ventana **sin cerrar sesión** (cerrar sesión la invalida). Conviene una cuenta del estudio, no una personal, con una fecha de nacimiento de mayor de edad. Si Instagram pide confirmar el ingreso, se confirma desde la app de Instagram con esa cuenta y se vuelve a probar el link. Necesita `supabase/migracion-instagram.sql`.
  - **Pinterest** (`lib/downloads/pinterest.server.ts`): abre la página pública del pin y lee el schema.org que publica para los buscadores (`VideoObject` en los videos, `SocialMediaPosting` en las imágenes). A Vercel muchas veces le manda la página sin esos datos: ahí lee el pin de la API de los embeds (`widgets.pinterest.com`). Los `pin.it` se resuelven siguiendo las redirecciones. La API interna de Pinterest pide sesión.
  - **YouTube** (`lib/downloads/youtube.server.ts`): le pide los datos al servicio de la PC con la clave compartida y firma un permiso para ese video (vence a las 6 horas). El navegador le habla directo al servicio con ese permiso: le pide que prepare el archivo, sigue el avance y lo baja de ahí. Los videos de YouTube no pasan por Vercel.
- `/api/descargas/file?src=…&name=…` baja los archivos de Instagram y Pinterest, y las portadas, a través del servidor (edge), para que salgan con su nombre (y porque el CDN de Pinterest no habilita CORS). Solo acepta archivos de los CDN de Pinterest (`v*.pinimg.com/videos`, `i.pinimg.com/originals`, `i.pinimg.com/videos/thumbnails/originals`), de Instagram (`*.fbcdn.net`, `*.cdninstagram.com`) y las miniaturas de YouTube (`i.ytimg.com/vi/<id>/maxres|sd|hqdefault`), y la extensión la decide el tipo que manda el origen. A Pinterest le pide con `Referer: https://www.pinterest.com/`, reintenta una vez si se corta o el CDN da 5xx, y si falla responde un texto que la página muestra en la fila (y deja una línea `[descargas/file]` en los logs de Vercel con lo que respondió el CDN). Cada descarga pasa por Vercel, así que consume transferencia.
- `lib/downloads/targets.ts` decide qué sale de cada fila según *Qué bajar* (el de la fila o, si no eligió, el de todos) y arma la descripción del botón Descargar. Las opciones con sus íconos están en `components/downloads/modes.tsx` y los logos de las plataformas en `components/downloads/PlatformIcon.tsx`. `lib/downloads/save.client.ts` arma cada guardado: de dónde sale el archivo, si hay que sacarle o separarle el audio y adónde va. Todo se baja primero a la memoria de la página (así un error se ve en la fila y no como una descarga fallida del navegador, y se puede armar el `.zip`, con [client-zip](https://github.com/Touffy/client-zip), sin comprimir); la excepción son los videos de YouTube que van solo a la compu, que los baja el navegador directo de la PC.
- **El `fetch` de las rutas pasa por React**, que junta los pedidos GET repetidos y devuelve una copia de la respuesta. Cancelar el cuerpo de esa copia espera a la original, que nadie lee: el pedido queda colgado para siempre (así se colgaban los `pin.it`). Y mientras se manda un archivo, la original se queda con todo el archivo en memoria. Por eso los pedidos de Descargas llevan su propio `signal` (con eso React no los toca) y los `cancel()` no se esperan.
- **Drive** (`lib/downloads/drive.client.ts`) usa la cuenta de Google de cada persona, con el permiso `drive.file`: la app solo ve lo que ella sube y las carpetas que la persona le confirma en el selector de Google (Google Picker). Así nadie le da acceso a todo su Drive y Google no pide verificar la app. Los archivos van directo del navegador a Google.
- Los links de archivos de Instagram vencen a los pocos días: si una fila quedó abierta mucho tiempo, sacala y volvé a pegar el link.
- **Si un día deja de andar**, lo más probable es que Instagram o Pinterest hayan cambiado su página: lo que hay que ajustar está en esos dos archivos. Instagram además puede tratar distinto a los servidores en la nube que a una conexión de oficina; si en Vercel falla y en local anda, es eso.

### YouTube: el servicio de la PC

YouTube corta las descargas en buena calidad que salen de servidores en la nube (deja bajar el primer mega y después responde 403, si el pedido no trae un token que genera su reproductor). Por eso lo baja un servicio aparte, `worker/youtube/`, con [yt-dlp](https://github.com/yt-dlp/yt-dlp) y ffmpeg, en una PC con conexión de oficina. Está en Node sin dependencias; los programas van en `worker/youtube/bin/` (fuera de git) y yt-dlp se actualiza solo cada día. Las instrucciones para instalarlo en otra PC (o en el servidor de la empresa) están en [`worker/youtube/README.md`](worker/youtube/README.md).

Para que lo alcancen Vercel y los navegadores del equipo, el servicio abre solo un **túnel de Cloudflare sin cuenta** (gratis, con `bin/cloudflared.exe`). Esa dirección (`https://<palabras>.trycloudflare.com`) cambia cada vez que arranca, así que el servicio la anota en un **Blob store de Vercel** y la app la lee de ahí (`lib/downloads/youtube.server.ts`). Nadie tiene que copiar direcciones a mano.

1. **Crear el Blob store** (una sola vez): en Vercel, **Storage → Create → Blob**, y conectarlo al proyecto (Production, Preview y Development). Vercel agrega solo la variable `BLOB_READ_WRITE_TOKEN` al proyecto. Ese mismo token (en el store, pestaña *.env.local*) va también en `worker/youtube/.env`, para que el servicio pueda anotar la dirección.
2. **Cargar en Vercel** `YOUTUBE_WORKER_SECRET`: la clave que está en `worker/youtube/.env` (se crea la primera vez que se abre el servicio). Después, *Redeploy*.
3. **Arrancar el servicio**: doble click en `worker/youtube/ServicioYouTube.exe` (si no está, se arma con `worker/youtube/app/compilar.cmd`). Es una app de la bandeja: corre sin ventana, queda junto al reloj con un punto verde cuando funciona y arranca sola con Windows. Ver `worker/youtube/README.md`. Sigue estando `iniciar.cmd`, que lo abre en una consola (útil para probar), pero no los dos a la vez.

En local, `.env.local` tiene `YOUTUBE_WORKER_URL=http://localhost:8787`: una dirección fija manda sobre la anotada (sirve también si el servicio pasa a un servidor con dirección propia). Los túneles sin cuenta de Cloudflare no tienen garantía de funcionamiento y Cloudflare pide no usarlos para mover mucho video: para lo que baja el estudio alcanza, pero si el uso crece, lo prolijo es el servidor de la empresa o un túnel con cuenta y dominio.

### Métricas: quién baja qué

Cada archivo que alguien baja (o sube a Drive) desde Descargas queda anotado en la tabla `descargas_registro`: quién (su cuenta), cuándo, de qué plataforma y posteo (link, título y cuenta), qué salió (video, foto, portada o audio, con la calidad y el número dentro del carrusel), a dónde y cuánto pesó (exacto si pasó por la página; si no, lo que informó el origen). Lo manda la página después de cada guardado a `POST /api/descargas/registro` (`lib/downloads/registro.ts`); si falla no se avisa, porque la descarga ya se hizo.

- **Desde dónde**: si fue desde la red de la oficina. El servidor compara en el momento la IP de quien baja con la IP pública de la oficina, y anota solo sí o no: **la IP no se guarda** (está en `/privacidad`). La IP de la oficina la averigua el servicio de YouTube (corre en una PC de ahí) y la anota en el Blob store junto con su dirección; se revisa cada media hora porque puede cambiar. También se puede fijar con `OFICINA_IPS` en Vercel (separadas por coma). Sin ninguna de las dos, queda "–" (no se sabe). En IPv6 se compara la red, no la dirección (`lib/downloads/oficina.server.ts`).
- **La página** `/descargas/metricas` (botón de gráfico en la barra de Descargas) la ven solo quienes estén en `descargas_admins`; para el resto no existe (404). Tiene el período (7, 30 o 90 días, o todo), los totales, las descargas por día (por semana si el período es largo; con vista de tabla), por plataforma, qué se baja y a dónde, por persona, lo más bajado y la actividad reciente. Tocar una plataforma o una persona filtra todo. **Exportar CSV** baja lo filtrado (separado por punto y coma, para que Excel en español lo abra en columnas).
- **Activarlo**: correr `supabase/migracion-descargas-registro.sql` (después de `migracion-usuarios.sql` y `migracion-acceso.sql`). Crea el registro, `descargas_admins` (con `fmachado@camaratbwa.com`) y la función que lee el registro con el nombre de cada uno. Para sumar a alguien: `insert into public.descargas_admins (email) values ('…@camaratbwa.com');`. Sin la migración no se anota nada y la página avisa que falta.
- En la PC, la app de la bandeja muestra en vivo quién pide cada video de YouTube y si es desde la oficina (pestaña **Descargas**, ver `worker/youtube/README.md`). El nombre lo firma la app junto con el permiso del video, así el servicio no puede mostrar uno falso.

### Drive: activarlo (una sola vez)

En el proyecto de Google Cloud del cliente OAuth que ya usa Presentaciones (`GOOGLE_OAUTH_CLIENT_ID`):

1. **APIs y servicios → Biblioteca**: habilitar *Google Drive API* y *Google Picker API*.
2. **Credenciales → Crear credenciales → Clave de API**: restringirla a *Google Picker API* y, en "Restricciones de aplicaciones", a sitios web: el dominio de producción, el de testing/preview y `http://localhost:3000`. Va en `GOOGLE_PICKER_API_KEY`.
3. **Credenciales → el cliente OAuth → Orígenes autorizados de JavaScript**: agregar los mismos dominios (producción, preview y `http://localhost:3000`).
4. **Pantalla de consentimiento → Acceso a los datos**: agregar el permiso `.../auth/drive.file` (no es sensible: no hace falta verificar la app).
5. Cargar `GOOGLE_OAUTH_CLIENT_ID` y `GOOGLE_PICKER_API_KEY` en Vercel (y en `.env.local`). Sin ellas, las opciones de Drive aparecen deshabilitadas.

---

## Ads

Para ver cada pieza de una pauta como sale en Instagram antes de publicarla y saber si algo del creativo queda tapado.

**Cómo se usa**

1. **Agregar pieza** (barra de arriba): se elige qué es, como en Presentaciones: **post**, **carrusel**, **reel** o **historia**.
2. Se sube el archivo. En un carrusel, de 2 a 10: ahí mismo se ordenan arrastrándolos (con el teclado, ← y → sobre el elegido), y se saca o se suma alguno.
3. Se eligen los **mockups**: vienen marcados los de su proporción (9:16 → historia y Reels; 4:5 o 1:1 → feed) y los demás se pueden sumar.
4. Listo: la pieza queda en su fila, con un teléfono por mockup **en fila horizontal**. En un carrusel, cada teléfono muestra un slide y tiene **flechas** para pasar (no salen en la imagen que se descarga). Arriba de cada teléfono va su nombre (y, si Meta lo adapta, cómo) y debajo sus acciones: **ver en pantalla completa**, copiar o descargar ese mockup. Tocar el teléfono también lo abre en grande, sobre un fondo oscuro y del tamaño que entre en la ventana (en un carrusel, con sus flechas); se cierra con la X, tocando afuera o con `Esc`.

También se pueden arrastrar o pegar (Ctrl+V) los archivos: la pieza se arma sola (varios archivos → carrusel; 9:16 → reel si es video o historia si es imagen; si no, post) y el tipo se cambia arriba de sus mockups.

**Cada fila** tiene, en una línea: el número y el tipo de pieza (se puede cambiar), el archivo y su proporción (con ⚠ si algo no está bien), el selector de **mockups** (un menú con casillas, agrupado en feed, Reels e historias; los que Meta adapta lo dicen), "Con fondo / Recortado" si hace falta, **reemplazar** el archivo (o soltar otro encima de su teléfono) u **Ordenar slides** si es un carrusel, el color del botón (sale del creativo; se puede cambiar), descargar todos sus mockups y quitarla.

**Carruseles**: a la izquierda de sus mockups hay un lugar para **soltar fotos** (o hacer click) y sumarlas como slides; al soltarlas se abre **Ordenar slides**, con los nuevos al final y marcados, para acomodarlos arrastrando, sacar alguno o sumar más. El mismo orden se abre cuando se quiera con el botón **Ordenar slides**; nada cambia hasta «Listo». Soltar una foto sobre un teléfono reemplaza el slide que se ve. Arrastrar archivos al resto de la fila también abre el orden (en un post, uno solo lo reemplaza y varios lo vuelven carrusel).

**Los mockups** (todos salen de capturas reales en un iPhone de 390 × 844 pt):

| Mockup | Qué tapa o muestra | Captura de referencia |
| --- | --- | --- |
| **Feed** | El inicio: la barra de Instagram, la cuenta con «Publicidad», el creativo (4:5 como mucho de alto), la barra del botón debajo, me gusta / comentar / enviar / guardar, «Me gusta», dos líneas de texto y la barra de abajo. En un carrusel, el «2/5» arriba a la derecha (lo único que va encima del creativo) y los puntitos. | Sin calibrar todavía: medidas típicas de Instagram |
| **Reels** | En la pestaña Reels: la tarjeta con miniatura y título pegada al botón, los íconos del costado, todos con su número abajo (me gusta, comentarios, compartidos y enviados: así se ve lo más que ocupan), la cuenta con el anillo de historia, dos líneas de texto que terminan en «… Publicidad» y la barra de abajo. | Jetour (738 × 1600 px) |
| **Reels desde el feed** | La flecha para atrás, los íconos del costado (también con su número abajo), las burbujas de seguidores, el botón, la cuenta, una línea de texto con «Publicidad» y la barra de comentarios. | Changan (923 × 2000 px) |
| **Historia** | La barra de progreso (una por archivo si es un carrusel), la cuenta, ⋯ y ✕; el sticker blanco del enlace; abajo, «Publicidad» con me gusta y responder. | Leapmotor |
| **Historia con «Me interesa»** | Lo mismo más «No me interesa» y «Me interesa» (anuncios de clientes potenciales). | Leapmotor |
| **Historia con formulario** | El sticker y, debajo del creativo, «Desliza hacia arriba para ver el formulario». | Changan |

**Cuando Meta adapta la pieza.** Con las ubicaciones Advantage+ (las automáticas), un mismo anuncio puede salir en feed, historias y Reels aunque se haya armado para uno solo. Andromeda, el sistema con el que Meta elige qué anuncio mostrarle a cada persona, premia tener creativos variados, pero no cambia formatos: lo que adapta la pieza es la ubicación. Entonces:

- Un **post o carrusel 4:5 o 1:1 en historias o Reels** se muestra entero con fondo (en el mockup, el mismo creativo desenfocado) o, si está prendido "Ampliar imagen" de Advantage+ creative, Meta lo completa a 9:16 con IA (eso no se puede simular: es contenido nuevo). "Con fondo / Recortado" elige cómo verlo.
- Un **reel o historia 9:16 en el feed** se recorta a 4:5.

Los mockups adaptados lo dicen debajo del teléfono.

**La barra de arriba**: Agregar pieza; **ver sin la interfaz**, **marcar lo que tapa** (en rojo), **zona segura**, **detectar texto fuera de la zona segura** (el de los destellos) y **burbujas de seguidores**; el **engranaje** con la configuración; y **descargar todo**.

- **Zona segura**: la de la Guía de anuncios para 9:16 (Reels y Stories de Instagram y Facebook, unificada en 2026): dejar libre el 14 % de arriba, el 35 % de abajo y el 6 % de cada costado (en 1080 × 1920: 269, 672 y 65 px). Es lo mismo que el "Safe Zone Guardrail" de Ads Manager. En el feed no aplica: no hay nada encima del creativo. En los dos de Reels se le suma la **columna de íconos** del costado, medida con todos sus números (por eso la zona segura tiene un escalón abajo a la derecha).
- **Detectar texto fuera de la zona segura** (destellos; apagado de entrada y se recuerda en la cuenta: se busca recién al prenderlo): la app busca texto en cada creativo, sin IA y sin que el archivo salga del navegador. Las letras dejan muchos bordes seguidos y parejos en una misma línea, y las fotos casi nunca. Si al menos un 15 % de un texto cae en lo que no es seguro (o queda recortado fuera de la pantalla), se marca en rojo en el mockup y debajo del teléfono dice cuántos; la fila lo avisa con ⚠. De un video se miran varios cuadros (uno cada ~2 s, de 3 a 8), porque el texto puede aparecer en cualquier momento. Es una estimación: si marca algo que no es texto, o está bien así, **Ignorar** lo apaga para ese archivo. La idea es la del «Validador de márgenes - Meta Reels»; acá se cruza con la zona de cada mockup.
- **Burbujas de seguidores** (Reels desde el feed): no siempre salen (dependen de quién lo ve), pero cuando salen tapan.
- **Configuración** (engranaje; vale para todas las piezas y se recuerda en la cuenta): el cliente (pone su logo de foto de perfil y, si tiene su Instagram en la ficha, ese usuario), el usuario y la foto, el texto (se ve solo el principio, como lo corta Instagram en cada mockup), el título (tarjeta de Reels), el botón (los de Meta) y el idioma de Instagram (español o inglés: cambian «Más información» / «Learn more», «Publicidad» / «Ad»… y no miden lo mismo).

**Descargas**: cada teléfono copia o descarga su mockup; cada fila baja todos los suyos (un `.zip` si son varios); **descargar todo** arma un `.zip` con una carpeta por pieza (`01 Post - nombre/Feed.png`, `02 Carrusel - nombre/Feed - 2 de 5.png`…). Son PNG a 3×, como una captura de iPhone (1236 × 2598 px, esquinas transparentes); de un video sale el cuadro que se está viendo (o, en lote, uno de adentro). Copiar necesita un navegador que deje copiar imágenes (Chrome, Edge, Safari y Firefox recientes).

**Cómo está hecho**: los tipos de pieza, los mockups, qué se marca por defecto y dónde va el creativo están en `lib/ads/placements.ts`; los textos en los dos idiomas en `lib/ads/text.ts`; la zona segura (con la columna de íconos) y qué texto cae afuera, en `lib/ads/safe.ts`; la búsqueda de texto, en `lib/ads/textScan.ts`. Cada mockup se dibuja una sola vez, en un canvas (`components/ads/draw.ts`, sin librerías): en pantalla el creativo va en un `<img>`/`<video>` debajo (así los videos se reproducen) y al descargar se dibuja adentro. Las piezas y la lectura de archivos están en `components/ads/pieces.ts`; el diálogo en `AddPieceDialog.tsx`, cada fila en `PieceRow.tsx` y la configuración en `AdsSettings.tsx`. Nada se sube a ningún lado: los archivos se abren en el navegador.

---

## Retoque

Quitarle el fondo a una imagen con la API de [Magnific](https://www.magnific.com/api) (lo que antes era la API de Freepik). Sale un PNG con el fondo transparente, del mismo tamaño que la original (hasta 25 MP). Es el primer retoque: el módulo está pensado para sumar más (agrandar, cambiar la luz, ampliar el formato…).

- **Agregar**: elegir, arrastrar o pegar (Ctrl+V, desde cualquier parte de la página) una o varias imágenes. Se procesan solas apenas entran, de a dos (Magnific limita los pedidos simultáneos). Cada imagen gasta créditos de Magnific.
- **Cada tarjeta** muestra en qué paso va (preparando, subiendo, quitando el fondo, bajando el PNG) y, al terminar, el resultado. **Pasando el mouse** (o el dedo) por la imagen se ve la original de un lado de la línea, para comparar los bordes. Se copia (para pegar en Figma, Illustrator o un chat) o se descarga como `nombre (sin fondo).png`. Si falla dice por qué y se puede reintentar.
- **La barra**: agregar imágenes; sobre qué ver el resultado (cuadriculado para ver la transparencia, blanco o negro para ver los bordes; se recuerda en la cuenta); vaciar la lista; y **Descargar** (con varias, un ZIP `Sin fondo.zip`).
- **Lo que acepta Magnific**: JPG o PNG de hasta 20 MB y 25 MP. Lo demás (WEBP, GIF, AVIF, una foto enorme) la página lo pasa a JPG, y si hace falta lo achica, antes de subirlo; la tarjeta lo avisa con un ícono ámbar. HEIC solo si el navegador lo abre (Safari sí, Chrome no): si no, pasarla a JPG en el Conversor.

### Cómo funciona

Magnific solo recibe imágenes **por URL**, así que la imagen tiene que estar un rato en internet:

1. La página la prepara (`lib/retoque/prepare.client.ts`) y la sube al bucket **privado** `retoque` de Supabase, en la carpeta de la cuenta de quien la sube (`<id de la cuenta>/<uuid>.jpg`).
2. `POST /api/retoque/fondo` (`app/api/retoque/fondo/route.ts`) firma un link a esa imagen que vence a los 10 minutos y se lo pasa a Magnific (`POST /v1/ai/beta/remove-background`, que contesta al toque, sin tarea para consultar después). Al terminar, salga bien o mal, **borra la imagen subida** (y lo que haya quedado de más de una hora, por si alguien cerró la pestaña a mitad de camino).
3. Magnific devuelve la URL del PNG, que vence a los 5 minutos. El servidor no la baja: le da a la página un link firmado a `/api/magnific/archivo` (edge), que lo trae de Magnific y se lo pasa a la página, que lo guarda en memoria para mostrarlo, copiarlo o meterlo en el ZIP. Esa ruta solo baja URLs que firmó una ruta nuestra (con la key de Magnific como clave, `lib/magnific/firma.ts`), así que no es un proxy abierto, y solo les manda la key a los dominios de Magnific. La usan también los íconos de Librerías.

La key vive solo en el servidor (`lib/magnific/api.ts`, header `x-magnific-api-key`; el pedido de quitar fondo está en `lib/retoque/fondo.ts`). Los errores de Magnific se traducen ahí (key inválida, sin créditos, plan sin la función, demasiados pedidos). La cola de cada página está en `hooks/useRetoqueQueue.ts` y la pantalla en `components/retoque/`.

### Activarlo (una sola vez)

1. Sacar una API key en [magnific.com/api](https://www.magnific.com/api) y cargarla como `MAGNIFIC_API_KEY` en `.env.local` y en Vercel (**Settings → Environment Variables**, sin `NEXT_PUBLIC_`). Después, *Redeploy*.
2. En Supabase → SQL Editor, correr `supabase/migracion-retoque.sql` (después de `migracion-acceso.sql`). Crea el bucket privado `retoque` (JPG y PNG, hasta 20 MB) con la regla de que cada uno solo sube, lee y borra en su carpeta. Se puede correr más de una vez. Sin ella, las tarjetas avisan que falta correrla.

---

## Rest

Un recreo: juegos cortos para cortar un rato, con ranking del estudio. `/rest` muestra los juegos y quién va primero esta semana en cada uno; cada juego tiene su página, con el ranking al costado. El ranking es **de esta semana** (arranca de cero cada lunes, hora de Montevideo: siempre hay revancha) o **de siempre**, y cuenta la mejor partida de cada uno, con su nombre y su foto de Google.

- **Dino** (`/rest/dino`): el del navegador, con pixel art propio. Espacio o ↑ salta (manteniendo, salta más alto) y ↓ se agacha (en el aire, cae más rápido); en el celular se toca. Los cactus vienen de a uno a tres; desde cierta velocidad aparecen pájaros a tres alturas: bajo (hay que saltarlo), a la altura de la cabeza (agacharse) y alto (pasa por arriba). Cada 700 puntos se hace de noche un rato. Si se cambia de pestaña o de ventana, queda en pausa. HI es tu mejor marca.
- **Buscaminas** (`/rest/buscaminas`): principiante (9 × 9, 10 minas), intermedio (16 × 16, 40) y experto (30 × 16, 99), cada uno con su ranking por tiempo. El primer click nunca explota. Click abre, click derecho pone o saca la bandera y click sobre un número que ya tiene sus banderas abre lo de alrededor; en el celular, mantener apretado pone la bandera. Con el teclado: flechas, Enter y F. **Nueva partida** (barra de arriba) o F2 arranca otra. En un celular el experto se muestra parado (16 de ancho): es el mismo tablero.
- **Viborita** (`/rest/viborita`): una grilla de 24 × 16. Flechas o WASD doblan (en el celular, deslizar el dedo; se puede doblar dos veces sin levantarlo) y Espacio pone pausa. Cada fruta suma un punto y la hace crecer; cada fruta va un poco más rápido (de un paso cada 140 ms hasta uno cada 65 ms). Chocar con el borde o con la propia cola termina la partida. Si se cambia de pestaña o de ventana, queda en pausa.
- **Paleta** (`/rest/paleta`): ¿de quién es esta paleta? Se muestran los colores de una marca del estudio y hay que elegirla entre cuatro, contrarreloj: 45 segundos, un punto por acierto y 2 segundos menos por cada error. Se responde con click o con las teclas 1 a 4. Juega con las marcas que tienen al menos dos colores en su ficha (sin dos con los mismos colores): con menos de cuatro, pide cargar paletas en Clientes. Hay una versión de una sola pregunta en el Inicio.
- **Fusión** (`/rest/fusion`): un tablero de 4 × 4. Flechas o WASD (en el celular, deslizar) mueven todas las fichas hacia ese lado; dos iguales que chocan se juntan en una del doble, y lo que valga la nueva suma al puntaje. Después de cada jugada aparece un 2 (a veces un 4). Al llegar a 2048 avisa y se puede seguir. La partida se guarda cuando no quedan jugadas, o cuando se deja a medias (**Nueva partida** en la barra de arriba, o irse a otro juego): lo que se sumó, cuenta.

**Contra las trampas**: cada partida se abre en la base cuando arranca y se cierra con el puntaje, y la base anota las dos horas. En el dino no entran más de 21 puntos por segundo jugado (el juego da como mucho 19,5); en el buscaminas el tiempo no puede ser menor que el que la base vio pasar entre el primer click y el final (con 3 s de margen por la red), ni que un piso por dificultad; en la viborita no entran más de 16 frutas por segundo (a toda velocidad da un paso cada 65 ms), ni más de las que entran en la grilla; en Fusión pasan al menos 80 ms entre jugada y jugada, y con eso la base calcula el máximo que se puede haber sumado en el tiempo jugado; en Paleta no entran más de 2,5 aciertos por segundo, ni más de 120. Alcanza para un ranking entre compañeros, no para frenar a alguien que se ponga a programar una partida.

### Activarlo (una sola vez)

En Supabase → SQL Editor, corré `supabase/migracion-juegos.sql`, después de `migracion-usuarios.sql` y `migracion-acceso.sql`. Crea `juego_partidas`, que no se lee directo: todo pasa por `empezar_partida`, `terminar_partida` y `ranking_juego`, solo para el estudio. Se puede repetir (no mueve datos). Si ya la habías corrido antes de que llegaran la viborita, Fusión o Paleta, hay que volver a correrla para que tengan ranking. Sin ella se juega igual, pero el ranking avisa que falta y no se guarda nada.

**Cómo está hecho**: los juegos y las dificultades están en `lib/rest/juegos.ts`; lo de la base, en `lib/rest/partidas.ts` y `hooks/useRanking.ts`. El dino es un canvas sin librerías: la física, los obstáculos y el dibujo están en `lib/rest/dino/motor.ts`, que corre a pasos fijos de 1/60 s (así va igual de rápido en una pantalla de 60 Hz que en una de 144 Hz y el ranking es parejo), y el pixel art en `lib/rest/dino/sprites.ts` (de cada dibujo salen también sus cajas de choque). La lógica del buscaminas está en `lib/rest/buscaminas.ts`; la de la viborita, en `lib/rest/viborita.ts` (se dibuja en SVG, con los colores del tema); la de Fusión, en `lib/rest/fusion.ts` (cada jugada devuelve un tablero nuevo; las fichas se deslizan con transiciones de CSS). Las flechas, WASD y los deslizamientos de la viborita y Fusión están en `lib/rest/teclado.ts`.

---

## Spotify: el Jam del estudio

Una sola música para todo el estudio, con el **Jam** de Spotify. Una persona, el **DJ**, arma un Jam en su Spotify (Premium) y conecta su cuenta en `/spotify`. Desde ahí cualquiera con sesión en la app ve qué suena y **suma canciones a la cola**, sin conectar su propia cuenta. Para escuchar, cada uno se une al Jam desde Spotify, con el botón o el QR. Spotify se encarga de que suene igual para todos; la app nunca toca ni retransmite el audio.

**Dónde se ve**

- **La burbuja**, abajo a la derecha en cualquier módulo, aparece solo si hay un Jam armado. Cerrada es la tapa del disco con un anillo de progreso. Al tocarla se abre lo que suena (tapa, canción, artista y álbum, la onda de progreso) con tres cosas:
  - **Unirse al Jam**, que abre el link en Spotify.
  - **QR**, un widget aparte para unirse desde el celular.
  - **Cola**, que se despliega hacia arriba con el buscador arriba de todo. Las que ya suenan o están en la cola aparecen como "Ya está" y no se suman de nuevo. Se compara por URI o por nombre y artistas, porque la misma canción puede tener otra URI en un single.
- No tiene play, pausa ni saltear: eso lo maneja el DJ desde su Spotify. `Esc` cierra de a una cosa.
- En el celular, la cola y el QR se turnan para entrar en la pantalla.
- **`/spotify`** (en la sidebar) muestra lo mismo pero entero, más lo del DJ: conectarse, pegar el link del Jam, volver a conectar y terminar el Jam. Tiene también el interruptor para mostrar u ocultar la burbuja, que se recuerda en la cuenta de cada uno. En `/spotify` la burbuja no aparece.

### Activarlo (una sola vez)

1. En [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), crear una app con **Web API**. La dueña de la app tiene que tener **Premium** (Development Mode no funciona sin eso).
2. Redirect URIs, exactas: `http://127.0.0.1:3000/api/spotify/callback` en local y la del entorno donde se use (ej: `https://brand-assets-center.vercel.app/api/spotify/callback`). Después de agregarlas, apretar **Save** al pie. Si no quedó guardada, Spotify no dice "URI inválida": vuelve con un `server_error` sin más datos. Spotify **no acepta `localhost`**: en local hay que abrir la app en `http://127.0.0.1:3000` e iniciar sesión ahí.
3. En **User Management**, sumar la cuenta de Spotify de cada persona que vaya a ser **DJ**. Son 5 como mucho, pero solo las que conectan: el resto del estudio usa el Jam sin cuenta.
4. Cargar `SPOTIFY_CLIENT_ID` y `SPOTIFY_CLIENT_SECRET` (solo servidor) e `INTEGRACIONES_SECRET` (32 caracteres o más; es la misma clave de las integraciones de Board). `SPOTIFY_REDIRECT_URI` es opcional; si no está, se usa `<origen>/api/spotify/callback`.
5. En Supabase → SQL Editor, correr `supabase/migracion-spotify.sql`, después de `migracion-acceso.sql`.

**Para armar el Jam**: el DJ abre Spotify, pone algo y arranca un Jam. Después, en `/spotify`, aprieta "Conectar Spotify y ser el DJ" y pega el link (Spotify → Jam → Invitar → Copiar link). Si otra persona se conecta, pasa a ser el DJ y el link anterior se borra.

### Límites de Spotify (revisados el 10/11/2026)

- **No hay API de Jam**: la app no puede crear el Jam ni su link, por eso el DJ lo pega. Lo que se suma va a la cola de lo que suena en la cuenta del DJ, que es la del Jam.
- El DJ necesita **Premium**, porque sumar a la cola es solo para Premium. Los invitados al Jam, no.
- La búsqueda trae **10 resultados** como mucho (Development Mode).
- La conexión del DJ **vence a los 6 meses** de autorizar. Después la app avisa que tiene que volver a conectar.
- Lo que suena se le pregunta a Spotify **como mucho cada 5 segundos**, y lo comparten todas las burbujas abiertas (por instancia del servidor), para no gastar la cuota de la app.

**Cómo está hecho**:

- `lib/spotify/auth.ts`: OAuth (Authorization Code con client secret).
- `lib/spotify/oauth.ts`: el `state` de OAuth.
- `lib/spotify/jam.ts`: el DJ en la tabla `spotify_jam`, con los tokens cifrados (leer la tabla no alcanza para usar la cuenta). También renueva el token y guarda en caché lo que suena.
- `lib/spotify/catalogo.ts`: pasa las canciones de la API a la app y decide si una ya está en la cola. Lo usan el servidor y la burbuja.
- `app/api/spotify/` tiene las rutas:
  - `jam`: el estado (GET), el link (PATCH) y terminar (DELETE). El link y terminar son solo para el DJ.
  - `cola`: sumar una canción.
  - `buscar`, `conectar` y `callback`.
- La pantalla está en `components/spotify/jam/` (estética propia: negro y verde de Spotify, vidrio, brillos y botones en relieve, en `estilo.ts`) y `components/spotify/SpotifyJam.tsx`. La burbuja se monta en `AppFrame`.
- El QR sale de `lib/qr.ts`, sin librerías: modo byte, corrección M, hasta 213 bytes. Lo dibuja `components/ui/codigo-qr.tsx`, que usa también la app del celu.
- `SPOTIFY_ACCOUNTS_URL` y `SPOTIFY_API_URL` existen solo para probar contra una API simulada.

## App del celu

Herramientas también se instala en el celular como app, con su ícono en la pantalla de inicio y sin la barra del navegador. Abre en **`/celu`**, con pestañas abajo en lugar de la sidebar: **Jam** y **Rest** para todos, y **Acceso** (los pedidos para entrar, con aprobar y rechazar) solo para los admins. Es para cuentas del estudio, como el resto: hay que entrar con la cuenta una vez adentro de la app.

**Cómo se llega:** tu foto (arriba a la derecha) → **App del celu**. Desde el celu lleva a `/celu?instalar`; desde la compu muestra un QR con ese link para escanearlo con el celu. Ya instalada, o estando en `/celu`, la fila no aparece (`components/celu/AppCeluFila.tsx`).

**Cómo se instala:** en iPhone, en Safari: Compartir → **Agregar a inicio**. En Android, Chrome ofrece instalarla. Si `/celu` se abre en el navegador, un cartel lo explica (`components/celu/CeluInstalar.tsx`); si alguien lo cierra no vuelve, salvo que llegue con `?instalar`.

- El manifiesto es `app/manifest.ts` y los metadatos del iPhone están en `app/layout.tsx`. El manifiesto, los íconos (`public/pwa`) y el service worker (`public/sw.js`) quedan fuera del middleware, porque Safari los pide sin las cookies de la sesión.
- **Avisos al celu** (solo admins, por ahora cuando alguien pide entrar): se activan en Acceso → **Avisos en este celu**. En iPhone solo andan con la app agregada a inicio (iOS 16.4 o más nuevo). Los manda `lib/avisos/push.server.ts` con Web Push.

### Activarlo (una sola vez)

1. En Supabase → SQL Editor, correr `supabase/migracion-avisos-celu.sql` (guardada como *Feature \| Avisos celu*). Se puede repetir: no mueve datos.
2. En Vercel, las claves de los avisos: `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` (esta, *Sensitive*), un par por entorno, que sale de `npx web-push generate-vapid-keys`. Si se cambian, cada celu tiene que volver a activar los avisos. Usa también `SUPABASE_SERVICE_ROLE_KEY`. `VAPID_SUBJECT` es opcional (por defecto, `APP_URL`).

---

## Status y Ajustes

**Status** (`/board`) es lo que está haciendo cada uno, con las tareas de Basecamp que trae la cuenta del estudio: todos ven las de todos, también las de marcas que no son suyas. Tiene dos pestañas:

- **Mi tablero** (`/board`): tus tareas (o las de otra persona, o las de todo el estudio) en columnas por etapa, o en **tabla**.
- **Equipo** (`/board/equipo`): una fila por persona con sus tareas, para repartir arrastrando, o en **tabla**: una tabla por persona, que se abre o se cierra tocando su nombre (con *Abrir todas* / *Cerrar todas*), y adentro lo más prioritario primero. Lo que se elige (filas o tabla) se recuerda.

**Ajustes** es la configuración del estudio, solo para admins: **Organización** (`/board/organizacion`), **Basecamp** (`/board/basecamp`), **Accesos** (`/board/accesos`) y **Uso** (`/board/uso`, ver "Uso: quién usa qué"). En la sidebar van abajo de todo, en amarillo; arriba de cada uno, la barra pasa de uno a otro. Las direcciones siguen siendo las de antes, así no se rompe ningún link (ni la vuelta de Basecamp).

### Marcas principales y secundarias

Las marcas de cada persona salen de los proyectos de Basecamp en los que está (los que trae la sincronización). Entre esas, cada uno elige —desde su perfil o con **Mis marcas** en Mi tablero— cuáles son:

- **Principales**: es el designado de esa marca en su sector. Las tareas nuevas de la marca le llegan a él y lo de la marca le avisa como **tuya**. Hay una sola principal por marca y sector: si ya es de otro, aparece "Principal: …" y solo un admin se la puede pasar.
- **Secundarias**: también la trabaja (pueden ser varios por marca y sector). Se entera de sus novedades en **Todo** de la campanita, como **tu marca**, sin que le lleguen las tareas.

Se marca en cada marca con **Principal** o **Secundaria**; tocar la que ya está la saca. Un admin puede cambiar las de cualquiera (desde Organización) y, con **Todas**, elegir también marcas de proyectos donde la persona no está (por ejemplo, alguien que no está en Basecamp). En el perfil se ven las dos listas, y en Organización cuántas tiene cada uno ("3 principales · 2 secundarias").

**Activarlo:** correr `supabase/migracion-marcas.sql` (guardada en el SQL Editor como *Logic \| Marcas*; se corre como query, no como migración), después de `migracion-equipo.sql` y `migracion-presentaciones-board.sql`. Se puede repetir: no mueve datos. Las secundarias son filas de `marca_equipo` con `principal = false` (la columna ya estaba); la migración solo cambia el aviso de los comentarios de una presentación, para que a las secundarias les llegue como "tu marca" y no como "tuya".

## Notificaciones de Basecamp

La campanita de arriba a la derecha junta lo que pasa en Basecamp (y en Status) y muestra **primero lo que es para vos**. Veinte comentarios de algo que no es tuyo nunca tapan una mención o una tarea tuya que vence mañana.

- **A quién le llega.** Cada aviso se reparte solo a quien le importa, con un motivo: **te nombraron** (@vos), **te la asignaron** (en Basecamp, o te la pasaron en Status), **tu tarea** (asignada, tomada o la marca es principal tuya en esa etapa), **tu conversación** (la creaste, comentaste o te nombraron ahí) o **tu marca** (algo de una marca tuya, principal o secundaria, en tu sector: una card de Medios de Amstel no le llega a la redactora de Amstel; Cuentas sigue todos los tableros de sus marcas). A quien no le corresponde nada de eso, no le llega nada. Lo que hace uno mismo no le avisa.
- **Cómo se ordena.** Se agrupa por conversación ("5 comentarios" es una fila). Arriba, **Para vos, ahora**: menciones, asignaciones y novedades en algo tuyo vencido o que vence hoy o mañana. Después **tus tareas y conversaciones**. Lo de **tus marcas** que no es tuyo no aparece en "Para mí" (ni suma al número de la campanita): está en **Todo**, plegado. Dentro de cada grupo manda un puntaje: el motivo (mención 5, asignación 4, tu tarea 3, tu conversación 2, tu marca 1) más lo urgente de la tarea (vencida +4, vence pronto +2).
- **Filtros**: Para mí · Menciones · Todo, y el orden: **Prioridad** o **Recientes**. Se recuerdan en la cuenta de cada uno.
- Tocar una fila la abre en Basecamp (en la respuesta exacta) y la marca como leída; si es una card, **Ver en Status** abre la tarea. Con la app abierta, solo lo de "Para vos, ahora" muestra además un aviso.
- **Solo si me citan / ocultar.** En cualquier tarea (en su detalle, o con la campanita tachada de cada fila) cada uno elige que de esa tarea solo le llegue lo que lo nombra o se la pasa. **Ocultarla** además la saca de su tablero (se ve con *Ocultas*). Lo elige cada uno para sí, queda en la base (sirve en todos lados) y lo que no se tiene que avisar ni se guarda.
- **Fechas que sirven.** Casi ninguna fecha de Basecamp está al día. Cada tarea puede tener su **fecha de entrega en la app** (en su detalle; Basecamp no se toca), que manda sobre la de Basecamp. Si la de Basecamp venció hace más de 14 días y no hay otra, la tarea queda como **Fecha vieja**: no se pone roja ni sube en la campanita, y en Mi tablero un botón las junta para ponerles fecha. Lo que espera a otro (validación o cliente) tampoco se pone rojo.
- Los avisos llegan al instante por **webhooks** de Basecamp, que además dejan la card al día en Status (columna, asignados, comentarios) sin esperar a la sincronización.

### Activarlo (una sola vez)

1. En Supabase → SQL Editor, correr `supabase/migracion-notificaciones.sql`, después de `migracion-integraciones.sql`, `migracion-board.sql`, `migracion-equipo.sql` y `migracion-flujo.sql`. Se puede repetir.
2. Que la app publicada sepa su dirección: en Vercel alcanza con el dominio de producción; si no, `APP_URL=https://…` (tiene que ser https: Basecamp no avisa a otra cosa).
3. Sincronizar Basecamp desde la app publicada (Ajustes → Basecamp → Actualizar). El paso **Avisos al instante** registra un webhook en cada proyecto activo y guarda el hash de la llave. Abajo de la sincronización dice en cuántos proyectos quedaron.

Desde local o desde un preview el paso se saltea a propósito: así ninguna copia de prueba se queda con los avisos.

**Modo de prueba en un preview.** Para probar los avisos antes de producción, en una sola rama:

1. Vercel → Settings → Deployment Protection → **Protection Bypass for Automation**: crear el secreto. Vercel lo pasa a los deploys como `VERCEL_AUTOMATION_BYPASS_SECRET`, y Basecamp lo manda en la URL para pasar la protección del preview.
2. Agregar `BASECAMP_WEBHOOKS_EN_PREVIEW=1` en el entorno Preview, solo para esa rama.
3. Volver a hacer el deploy de la rama y sincronizar desde su link fijo. Los webhooks quedan apuntando a ese link (`VERCEL_BRANCH_URL`) hasta que se sincronice desde producción, que los vuelve a apuntar a la app publicada.

### La conexión con Basecamp (solo admins)

Hay dos cuentas de Basecamp distintas:

- **La del estudio**: una sola, la autoriza un **admin de Basecamp** y trae todo (proyectos, tareas, gente y los avisos al instante). La ven y la manejan solo los admins de la app, en Ajustes → Basecamp.
- **La personal de cada uno**: su persona de Basecamp, que se vincula sola por el mail. De ahí salen sus tareas y sus notificaciones. No hay que conectar nada.

Si quien administra la app no es admin de Basecamp, en Ajustes → Basecamp genera un **link para un admin de Basecamp**. Se lo manda (ej: a Milena), ella lo abre, autoriza con su cuenta y listo: no necesita entrar a la app. El link vale 24 h y una sola vez; generar otro invalida el anterior. Después la conexión se renueva sola. Si la cuenta que autorizó no es admin de Basecamp, la página lo avisa: la app solo ve los proyectos donde está esa persona.

- **Roles**: los admins de Basecamp pasan a ser admins de la app al sincronizar. Si un admin le cambia el rol a alguien a mano, queda fijo y la sincronización no lo vuelve a tocar.
- **Los Ajustes** (Organización, Basecamp y Accesos) son solo para admins (la base también lo frena: solo un admin lee la conexión, sincroniza o genera el link). Las marcas principales y secundarias las elige cada uno, y un admin las de cualquiera.
- Activarlo: correr `supabase/migracion-basecamp-conexion.sql` después de `migracion-notificaciones.sql`. En un preview, el link solo lo puede abrir quien tenga acceso al preview en Vercel: para mandárselo a alguien de afuera, usar **Share** en el deploy.

### Cómo funciona por dentro

- Basecamp no firma los avisos: la URL (`/api/basecamp/webhook?llave=…`) lleva una llave que sale de `INTEGRACIONES_SECRET`. En la base queda solo su hash, y `bc_recibir_evento` (la única puerta, sin sesión) valida cada aviso contra él. Cambiar `INTEGRACIONES_SECRET` invalida la llave hasta la próxima sincronización, que la actualiza en cada webhook.
- Basecamp reintenta hasta 10 veces un aviso que no conteste 2xx y después **apaga el webhook**. La sincronización revisa cada proyecto una vez por día y lo vuelve a prender.
- Las menciones se reconocen por el `<bc-attachment sgid="…">` de Basecamp (adentro viene el id de la persona).
- Cada uno ve solo sus notificaciones (RLS). Se guardan 45 días; los eventos, 90.

## Presentaciones

Donde se prepara el material de una tarea para mostrárselo al cliente. Cada presentación es de un **tipo**: Planificación (el contenido orgánico del mes), Pauta, Leads / Ads, Programática / YouTube, o uno nuevo que se crea desde la app ("Otro tipo" al crear una). El tipo se ve siempre como una etiqueta de color.

- **Desde Basecamp**: cada tipo tiene palabras con las que se lo reconoce en el título de una tarea ("plani", "leads", "programatica"…). Las tareas vivas que coinciden y todavía no tienen presentación aparecen en *Para arrancar*. Basecamp solo se lee: la app nunca escribe ahí. Se ven de a 6, con *Ver más* y un buscador (por tarea o marca); la búsqueda la hace la base.
- **Por rol**: cada uno abre la vista de su sector (Redacción, Diseño o CM) y ve lo suyo. Redacción: copys, indicaciones, links e **inspiración** (imágenes que sube para Diseño; el cliente no las ve y no entran en la descarga; en el editor, el mockup las muestra hasta que está el diseño final) y, en las historias, los **stickers**. Diseño: lo que pidió Redacción y el material final para subir al Drive. CM: el material para bajar y lo programado (si falta programar la historia de un post, o al revés, lo dice).
- **Pegar un comentario entero**: al pegar en Indicaciones, los links van solos a Referencias (los de Drive y parecidos, a Assets) y el "Refe:" que quedaba suelto se va. Un "Copy:" adelante del copy también.
- **Post e historia juntos**: "Adaptar a historia" abre la historia en el mismo bloque. Diseño puede soltar las dos imágenes a la vez: la vertical va a la historia. Si un archivo es de otra medida, avisa que se ve recortado y, si es de la otra, ofrece pasarlo. Al mover el post de día, su historia va con él.
- **Etapas que mueven Status**: con "Redacción lista → Diseño" (y así en cada etapa) la presentación pasa de etapa y, si está vinculada a una tarea, la tarea pasa a esa etapa en Status y al designado de la marca en ese sector le llega el aviso. Solo en la app: Basecamp no se toca. Si hay ajustes, se vuelve a la etapa anterior desde el mismo paso a paso. Desde la tarea en el Board se abre su presentación.
- **Y al revés**: si la tarea cambia de etapa en Status (alguien la arrastra) o la card pasa de columna en Basecamp, la presentación pasa a la etapa que corresponde. Las tareas con presentación siguen a Basecamp en el momento en que llega el aviso (las demás, al abrir el Board, como siempre). Si la card se mueve en Basecamp, manda Basecamp.
- **Traer de Google Slides** (en el ⋯ de Google Slides o, si está vacía, ahí mismo): una plani que ya está armada en Slides pasa a ser piezas de la app, con sus días, copys y comentarios. Ver "De Google Slides a la presentación".
- **Las herramientas de la app, adentro**: cada tipo dice qué herramientas usa (se elige al crearlo). Con **Ads** (Leads, Pauta), cada pieza se ve como el anuncio real, en Feed, Reels o Historia según los lugares que elige Redacción, con el título y el botón (CTA); el cliente lo ve igual en su link. Con **GIF** (Programática), aparece el formato **Banner** con su medida (300×250, 728×90… o una a mano), y Diseño arma el GIF ahí mismo con los frames, con un peso máximo (150 KB por defecto); el GIF queda como material final.
- **La cabecera**: arriba, las etapas, cómo viene (con material, aprobadas y programadas, en un desplegable) y el botón para pasar de etapa. Abajo, la franja de las apps: **Drive**, **Google Slides** y **Magnific**, cada una con su logo (en gris si falta conectarla o elegir algo), su estado en dos palabras y, en el ⋯, lo que se usa de vez en cuando. El consejo de cada etapa se muestra una sola vez por persona.
- **La carpeta de cada pieza**: el logo de Drive en la pieza abre la carpeta donde está su material (`/api/drive/pieza/<id>`). Como el material se ordena por día, las piezas de un mismo día comparten carpeta. En gris: todavía no tiene material final, y abre la del día o, si no existe, la de la presentación.
- **Comentarios**: en cada pieza y en los generales. Se puede **responder** a un comentario (queda abajo, en el mismo hilo) y **nombrar con @** a alguien del equipo. A la campanita le llega a quien nombraste, a los principales de la marca (Redacción, Diseño, CM y Cuentas; a los que la tienen de secundaria, como "tu marca"), a quien tiene la tarea y a los que ya comentaron esa pieza; tocar el aviso abre la presentación en esa pieza. Lo que comenta el cliente también avisa.
- **El mes** sale de la tarea ("Plani Octubre" es de octubre; en diciembre, "Plani Enero" es del año que viene). Se cambia en *Más*, y al vincular una tarea de otro mes la presentación pasa a ese. En el tablero, las de meses anteriores que no están listas siguen apareciendo, con su mes marcado.
- **Drive**: el material va a las carpetas del estudio, como ya las ordenan: **PAUTAS DIGITAL / 2026 / MARCA / 10_OCTUBRE / Plani** (o *Anuncios*, según la carpeta de cada tipo), en una carpeta por día. La marca se busca por nombre (sin importar mayúsculas ni tildes) y se recuerda; el año, el mes y la carpeta del tipo se crean si faltan. Si la marca no aparece, lo que se sube queda en *Sin carpeta* hasta que alguien elija la carpeta (la sugerida, pegando un link o buscándola) y ahí se mueve, sin volver a subir nada. **Sin carpeta no se pasa de Diseño a Revisión.** Nadie necesita acceso propio al Drive: la app muestra todo con la conexión del estudio.
- **Google Slides** (en la franja de las apps): arma la presentación en Google Slides con las piezas y su material. Ver "De la presentación a Google Slides".
- **Rápido**: el tablero trae solo lo que muestra cada tarjeta (sus números y hasta 3 imágenes), no las piezas enteras, y no espera a sincronizar Basecamp. Cuando ya está todo a la vista, precarga las presentaciones de tu etapa (si sos de Diseño, las que están en Diseño), así abrirlas es al toque.
- **Para el cliente**: un link privado (`/p/<token>`) donde la ve, comenta y aprueba sin cuenta. Las credenciales del Drive nunca salen del servidor: la base solo confirma que el archivo es de esa presentación, y el servidor abre el Drive con una llave propia (sale de `INTEGRACIONES_SECRET`, que tiene que estar como *Sensitive* en Vercel).
- **Descargas**: el material baja de a pedazos y va directo a un archivo en la compu (en Chrome y Edge), así ni un .zip de varios GB pasa por la memoria del navegador.

- **Pasar a Magnific** (en la franja de las apps, en cualquier vista; hasta que se conecta la cuenta, en su lugar hay un botón de todo el ancho, **Conectar a Magnific**): lleva las indicaciones y las referencias al Space de la presentación, con un grupo por día. Ver "De la presentación a Magnific".

En el código se sigue llamando `plani` (empezó como la planificación del mes): `components/plani`, `lib/plani`.

### Activarlo (una sola vez)

1. En Supabase → SQL Editor, correr `supabase/migracion-presentaciones.sql`, `supabase/migracion-presentaciones-cliente.sql` y `supabase/migracion-presentaciones-board.sql`, en ese orden (después de `migracion-integraciones.sql`, `migracion-equipo.sql`, `migracion-flujo.sql` y `migracion-notificaciones.sql`). Si existían las tablas de Planificación, se renombran sin perder nada.
2. En Google Cloud, en el cliente OAuth del Drive: sumar el permiso `https://www.googleapis.com/auth/drive` en la pantalla de consentimiento (*Data access*) y dejar la app **en producción** (*In production*): en "Testing" la conexión se vence cada 7 días. Como Google no la revisó, al conectar muestra "Google no verificó esta app": *Avanzado → Ir a …*. Solo lo ve quien conecta.
3. Un admin conecta el Drive del estudio (Presentaciones → Conexiones) con la cuenta que tiene PAUTAS DIGITAL, y pega el link de esa carpeta como raíz. Además de lo anterior, necesita `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` e `INTEGRACIONES_SECRET`, y la dirección de vuelta `/api/auth/google/callback` en el cliente OAuth de Google Cloud.

### De la presentación a Google Slides

Cada presentación puede tener su archivo de Google Slides, en el Drive del estudio. Va en un solo sentido: de la app a Slides.

- **Crear en Slides** copia la plantilla del tipo (o la presentación que se pegue, si tiene los slides modelo) a la carpeta que se elija. La app solo cambia la copia, nunca la plantilla.
- **Cada pieza suma sus slides** a partir de los modelos de la plantilla: post 1:1 y 4:5, carrusel (la portada y sus slides), reel, historia, historias y banner. Llevan la fecha, el copy, la hora, los estados, el link al material y los íconos de las redes. También se arman el calendario del mes, el feed y el logo de la marca.
- **Se actualiza sola** 15 segundos después del último cambio, y con el botón **Actualizar**. Solo rehace las piezas que cambiaron: lo retocado a mano en las demás queda. *Rehacer todos los slides* arma todo de nuevo (sirve si cambiaron los modelos).
- **La plantilla** se marca con notas del orador ("app: post 4:5", "app: cierre", "app: calendario"…), textos entre llaves ("{{fecha}}", "{{copy}}"…) y textos alternativos ("app: imagen 1", "app: logo"…). La lista completa está en la app, en *Plantilla de…*, y en `lib/plani/slides/plantilla.ts`.

Para activarlo (una sola vez):

1. En Supabase → SQL Editor, correr `supabase/migracion-presentaciones-slides.sql` (después de `migracion-presentaciones.sql`). Solo agrega columnas.
2. En Google Cloud, en el proyecto del cliente OAuth del Drive: **APIs y servicios → Biblioteca → Google Slides API → Habilitar**. Alcanza con el permiso de Drive que ya pide la app.
3. Un admin conecta el Drive del estudio (Presentaciones → Conexiones). Si se conectó antes de que existiera el link del cliente, hay que volver a conectarlo: Google baja las imágenes con esa misma llave del servidor.
4. En una presentación de ese tipo: Google Slides → **Elegir plantilla**, y pegar el link de la plantilla (la cuenta del Drive la tiene que poder ver).
5. Solo en los `*.vercel.app` (previews, testing): activar *Protection Bypass for Automation* en Vercel → Settings → Deployment Protection. Si no, Google no puede bajar las imágenes. En el dominio propio no hace falta.

### De la presentación a Magnific

El botón **Pasar** de Magnific lleva la presentación (planificación, leads, programática, del tipo que sea) a un Space de Magnific, con **un grupo por día** ("Viernes 8") y una fila por pieza.

- **Un Space por presentación, siempre el mismo.** Se crea la primera vez ("Plani | Marca | Mes", o con el nombre del tipo) y queda guardado. Se puede pasar un día solo, o una pieza: lo que se sume después va a ese mismo Space, al grupo de su día. La ventana marca lo que ya está; si borran una pieza (o el Space) en Magnific, vuelve a figurar como pendiente. Al pasar, el Space se abre en una pestaña nueva.
- **La carpeta** se elige recorriendo la ruta de Magnific: hub (que es un proyecto), persona, marca. Propone la de la marca y, si adentro hay una del mes, del año o del tipo de trabajo, esa.
- **La plantilla** es qué se crea por pieza: texto, imágenes, asistente, generador de imágenes y generador de video. De entrada, texto e imágenes. Si unas piezas llevan otra cosa (los reels con video, por ejemplo), se pasan aparte.
- La carpeta y la plantilla **se eligen una vez por marca** (lo del primer export queda para la marca) y se pueden cambiar en cada presentación.

Qué lleva cada cosa:

- **Texto**: lo que escribió Redacción (en un carrusel, slide por slide).
- **Imágenes**: las referencias (los links de Pinterest e Instagram se bajan con lo mismo que Descargas; de un video, la portada; con `?img_index=3`, solo esa foto; más las que Redacción subió al Drive, hasta 6 por pieza) y los assets que sean una imagen suelta del Drive. Los demás links (una carpeta, una web) quedan en un cuadro de texto.
- **Asistente**: con el modelo y la instrucción de siempre, conectado al texto, a las imágenes y a la BIBLIA (la guía de prompts), que se copia una vez por Space del último "Plani" que la tenga: para cambiarla alcanza con editarla ahí. Nunca se guarda en este repo.
- **Generadores**: el prompt les llega del asistente o, sin asistente, directo del texto. El de video arranca de la imagen generada; sin generador de imágenes, usa las referencias. Si no hay foto del producto, queda el lugar vacío y ya conectado para soltarla.

**No genera nada ni gasta créditos**, y no toca los Spaces que se armaron a mano. Las adaptaciones a historia no se repiten (usan la imagen de su post). Si una pieza falla, las demás siguen y se puede reintentar esa sola. También se puede bajar el plan en un `.json`, para dárselo a Claude con la conexión de Magnific.

Cómo funciona: la API con key de Magnific (`MAGNIFIC_API_KEY`) no maneja Spaces, así que se usa su servidor MCP (`https://mcp.magnific.com/mcp`), que entra con la cuenta del estudio (OAuth). La app se registra sola al conectar; los tokens y ese registro se guardan cifrados en `integraciones` y se renuevan solos. Los nodos los arma `lib/magnific/space.server.ts` (un pedido por pieza, para no pasar el límite de tiempo de Vercel), que antes de cada una mira cómo está el tablero, porque en el medio cada uno mueve sus cosas, y lo que se le pide al Assistant está en `lib/plani/magnific-space.ts`.

**Activarlo (una sola vez)**

1. Correr `supabase/migracion-magnific.sql` (`Feature | Magnific`) después de `migracion-presentaciones.sql` y `migracion-slack.sql`. Se puede repetir: no mueve datos.
2. Un admin toca **Conectar a Magnific** (en cualquier presentación, o en Presentaciones → Conexiones) y entra con la cuenta de Magnific del estudio: la que ve todos los hubs, porque la app solo muestra las carpetas de esa cuenta. Necesita `INTEGRACIONES_SECRET`; no hace falta ninguna key.

### De Google Slides a la presentación

**Traer piezas de Google Slides** lee una plani que se armó a mano en Slides y la pasa a piezas. Primero muestra lo que entendió de cada slide, para corregir el formato o el día y sacar lo que no va; recién al confirmar se guarda.

- **De dónde**: el link de la presentación (con el Drive del estudio conectado, y la presentación compartida con esa cuenta) o el PowerPoint que se baja de ahí (*Archivo → Descargar → Microsoft PowerPoint*), que anda sin conectar nada.
- **El día** sale del slide ("Jueves 8") y el mes, de la portada. Si el día de la semana no coincide con el número, avisa. Si la portada es de otro mes, pregunta si los días quedan en ese o pasan al de la presentación.
- **El formato** también está en el slide: "Feed 4:5", "Feed 1:1", "Carrusel", "Feed reel + portada", "Historia". Los slides seguidos de un mismo carrusel son una sola pieza.
- **El copy** es el texto que empieza con "Copy:" o, si ninguno, el más largo. **La hora** y **el enlace** (a assets) salen de la tabla. Si en un estado dice "programado", la pieza entra como **programada** (y con la hora, si la dice: "programado 23:59"). **Las redes**, de los íconos de la plantilla.
- **Los comentarios**: los links van a **referencias** (los de Drive, WeTransfer y parecidos, a **assets**) y el resto a **indicaciones**. "Slide 1: …, Slide 2: …" se reparte en los slides del carrusel. "Adaptar a historia" une la historia con la pieza de ese día, aunque esté mal tipeado. También se une la historia que no tiene su propia tabla: usa la de esa pieza.
- **Lo que ya está no se repite ni se pisa**: si la pieza ya existe (la misma que armó la app, la de ese día con ese copy, o la de ese día y formato), solo se le suman las referencias y las indicaciones que no tenía, y el copy y la hora si estaban vacíos. Así se puede traer de nuevo la misma presentación para sumar los comentarios nuevos.
- **Los comentarios resueltos** también se traen, pero solo por el link: el PowerPoint que baja Google trae nada más que los abiertos. La cuenta del estudio tiene que poder comentar en la presentación; si no se pudieron leer, la ventana lo dice.
- **No se traen** las imágenes ni las aprobaciones: si un estado dice otra cosa, la ventana lo avisa. La portada, el calendario, los separadores y los slides ocultos se saltean (la ventana dice cuáles).

Cómo funciona: siempre se lee un `.pptx`. `GET /api/plani/slides?link=` lo exporta del Drive, sin tocar nada, y el navegador lo lee: `lib/plani/importar/pptx.ts` saca lo que dice cada slide y `lib/plani/importar/piezas.ts` decide qué es cada cosa. Los comentarios, con los resueltos, salen de `GET /api/plani/slides/comentarios?link=` (la API de Google Slides, con `commentsViewMode`) y reemplazan a los del archivo. No necesita migración.

## Cumpleaños

El día y el mes de cada uno (sin año), guardados en el equipo del Board (`equipo.cumple_dia`, `equipo.cumple_mes`). Es el único lugar donde se guarda: de ahí leen el perfil, el Inicio, el Calendario, el `.ics` y Slack.

- **Es opcional**: cada uno lo carga o lo saca en su **Perfil → Fechas para festejar**. Hay que estar en el equipo: si no, no hay dónde guardarlo.
- **Un admin también lo carga**, para quien no lo hizo: en **Ajustes → Organización → Personas** (debajo del nombre de cada uno: *Agregar cumpleaños*) o en la ficha de la persona.
- **Dónde se ve**: en el perfil de cada uno ("Cumple el 12 de marzo"; el día del cumple, con el botón **Saludar**), en el **Inicio** (los festejos del estudio, tu calendario de dos semanas y el confeti el día del tuyo), en el **Calendario** y en el link `.ics` de cada uno.
- **El 29 de febrero** se festeja el 28 los años que no tienen 29.
- **Saludar** (`/saludar?a=<persona>`): un saludo para copiar (o escribir otro) y el botón que lo copia y abre su privado en la app de Slack. El saludo lo manda cada uno desde su cuenta: el bot no saluda en nombre de nadie.
- Activarlo: correr `supabase/migracion-cumpleanos.sql` (`feature_cumpleanos`) después de `migracion-equipo.sql` y `migracion-organigrama.sql`. Se puede repetir. Mueve datos una sola vez: si quedó `profiles.cumple` (de una versión anterior de `migracion-inicio.sql`), pasa esos cumpleaños al equipo, sin pisar los que ya estén, y borra la columna. También define quiénes son los **compañeros** de cada uno (su hub, sus directores y la gente de sus mismas marcas), a quienes les llega el aviso.

## Calendario

En **/calendario**, el mes del estudio en una grilla (en el celular, puntitos; tocás el día y abajo está todo):

- **Entregas de tareas**: las tareas sin terminar con fecha de entrega (la de la app manda sobre la de Basecamp). Arriba se elige **Mías** (asignadas en Basecamp o que tenés en el Board), **Mis marcas** (además, las de tus marcas y tu hub) o **Todo**. Las vencidas, en rojo. Cada una abre en el Board o en Basecamp.
- **Reuniones**: las del **Google Calendar del estudio** (la cuenta camtbwa@gmail.com, la misma del Drive), con su link de Meet.
- **Cumpleaños**, **feriados** (los de Uruguay, del calendario público de Google) y **quién está fuera de oficina** (de hoy hasta el día que vuelve).
- **Qué se ve** (el ícono de capas) prende o apaga cada cosa; se recuerda en la cuenta.
- **Agendar**: título, día y hora (o todo el día), duración, invitados (gente del estudio o cualquier mail, y de un toque *el equipo de la marca*) y link de **Google Meet**. Queda en el calendario del estudio y a los invitados les llega la invitación por mail (sea Gmail u Outlook). Quien la agendó (o un admin) la puede cancelar desde la app; las demás se manejan en Google Calendar.
- **Verlo en Google Calendar u Outlook**: cada uno tiene su **link personal** (`/api/calendario/ics/<token>`) con sus entregas y los cumpleaños del estudio. Se agrega en Google Calendar (*Otros calendarios → Desde URL*, o con el botón), en Outlook (*Agregar calendario → Suscribirse desde la web*, o en el clásico *Calendarios de Internet*) o en el calendario del celular. Se actualiza solo (Google tarda unas horas). Es personal: quien tenga el link ve esas entregas; se puede cambiar por uno nuevo y el anterior deja de andar. Si a la persona le sacan el acceso al estudio, su link deja de andar.

¿Por qué no se conecta el calendario de cada uno? El mail del estudio está en `mail.camaratbwa.com` (no es Google ni Microsoft 365), así que no hay una API para leer la agenda de cada persona. Por eso: lo del estudio vive en el Google Calendar de la cuenta del estudio, y cada uno lo trae a su calendario con su link.

### Activarlo (una sola vez)

1. Correr `supabase/migracion-calendario.sql` (`feature_calendario`) después de `migracion-acceso.sql`, `migracion-flujo.sql` y `migracion-cumpleanos.sql`. Se puede repetir: no mueve datos.
2. En Google Cloud, en el mismo proyecto del cliente OAuth del Drive: **activar la Google Calendar API** (*APIs & Services → Library*) y sumar el permiso `https://www.googleapis.com/auth/calendar` en la pantalla de consentimiento (*Data access*).
3. Un admin **vuelve a conectar Google** con la cuenta del estudio (en el Calendario aparece el botón, o desde Presentaciones) y tilda **Google Calendar**. El Drive sigue igual: es la misma conexión con un permiso más. Sin ese permiso, el Calendario muestra todo menos las reuniones y los feriados, y avisa qué falta.
4. Por defecto usa el calendario principal de la cuenta. Un admin puede elegir otro (uno propio de la app, por ejemplo) con el ícono de ajustes de la barra del Calendario.

## Slack

Un bot del estudio ("Herramientas"), conectado una sola vez por un admin en **Ajustes → Slack**. La gente se cruza por el mail (el de Slack tiene que ser el mismo que el del Board).

- **Cada mañana** (tipo 8 a 9, de la tarea de `vercel.json`):
  - En el **canal del estudio** (lo elige un admin): quién cumple años y quién está fuera de oficina.
  - A los **compañeros** del que cumple (su hub, sus directores, la gente de sus marcas): un privado con el botón **Saludar**, que abre `/saludar` con un saludo para copiar y el privado con esa persona.
  - Al que cumple: un saludo del estudio.
  - A quien lo pidió, de lunes a viernes: **su resumen** (lo suyo vencido, lo que vence hoy y mañana). Si no hay nada, no llega.
- **Al instante, por privado**, a quien lo pidió en su perfil: cuando lo **nombran** o le **pasan una tarea** (en Basecamp o en la app; las mismas que la campanita marca como más importantes).
- **Un canal por marca**: en Ajustes → Slack, **Crear canal** (o *Usar uno existente*). El bot invita al equipo de la marca (los designados, la gente del hub y sus directores); si cambia la gente, el botón de invitar los vuelve a sumar. Ahí llega lo que **comenta o aprueba el cliente** en la presentación compartida (las aprobaciones seguidas salen juntas: "aprobó 12 piezas"). Se apaga por marca.
- **Avisar al equipo**: en la ficha de cada cliente (barra de arriba, el megáfono) cualquiera del estudio le escribe al equipo de la marca, en su canal o en un privado en grupo (Slack deja hasta 8 personas por grupo; si son más, le llega a cada uno). Sale del bot con el nombre de quien lo escribe.
- **Qué le llega a cada uno** lo elige cada uno en **Perfil → Avisos por Slack**: menciones y tareas que te pasan (apagado de entrada), tu resumen de la mañana (apagado) y los cumpleaños de tus compañeros (prendido).

### Activarlo (una sola vez)

1. Correr `supabase/migracion-slack.sql` (`feature_slack`) después de `migracion-cumpleanos.sql` (y de las de integraciones, notificaciones y presentaciones). Se puede repetir: no mueve datos.
2. Crear la app de Slack: en Ajustes → Slack, mientras no esté conectado, está el **manifiesto** para copiar (con la dirección de vuelta de esa URL). En [api.slack.com/apps](https://api.slack.com/apps) → *Create New App → From a manifest*, elegir el Slack del estudio y pegarlo. Una app por entorno (producción y testing), porque cada una tiene su dirección de vuelta (`/api/auth/slack/callback`).
3. Cargar en Vercel `SLACK_CLIENT_ID` y `SLACK_CLIENT_SECRET` (de *Basic Information* de la app de Slack), `INTEGRACIONES_SECRET` si no estaba y `CRON_SECRET` (cualquier texto largo al azar), y volver a hacer el deploy.
4. Un admin entra a Ajustes → Slack, toca **Conectar Slack** y acepta. Después elige el canal del estudio y crea los canales de las marcas. **Mandar lo de hoy ahora** corre el aviso del día a mano (no repite lo que ya salió).

### Cómo funciona por dentro

- El token del bot se guarda cifrado en `integraciones` (como Basecamp y el Drive). Lo que sale sin sesión (la tarea de la mañana, los avisos de Basecamp, la página del cliente) se identifica con la **llave del servidor** (`servidor_llaves`, uso `slack`): sale de `INTEGRACIONES_SECRET` y en la base queda solo su hash. La anota un admin al conectar Slack o al abrir Ajustes → Slack.
- Las menciones, las asignaciones y lo del cliente entran a una **cola** (`slack_cola`) por triggers de la base, y el servidor la vacía: después de cada aviso de Basecamp, cuando el cliente comenta o aprueba (`/api/p/<token>/aviso`), cuando alguien pasa una tarea o nombra con @ en la app (`/api/slack/enviar`) y en la tarea de la mañana. Dos servidores nunca mandan lo mismo, lo que falla se reintenta hasta 3 veces y lo de más de un día no sale.
- Lo del día tiene una clave por envío (`slack_envios`): correr la tarea de nuevo no duplica nada.
- La tarea de la mañana es `/api/cron/diario` (`vercel.json`: `0 11 * * *`, las 8 de Montevideo). En el plan Hobby, Vercel la corre una vez por día y en algún momento de esa hora; solo en producción. Valida `CRON_SECRET`.

## Stack

Next.js 14 (App Router) · React · TypeScript · Tailwind + Radix · Tiptap · Supabase (Tarjetas, login con Google, visitas) · gifenc + JSZip (GIF) · OpenAI embeddings (Emojis, opcional) · Magnific (Retoque e Íconos) · GIPHY (GIFs)
