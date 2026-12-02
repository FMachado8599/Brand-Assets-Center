/**
 * La extensión del Spotify de escritorio del DJ, para Spicetify (spicetify.app). Cuando el DJ arma un
 * Jam en ese Spotify, manda el link a la web; cuando el Jam termina, lo saca. Así nadie tiene que
 * pegarlo a mano.
 *
 * La API oficial de Spotify no tiene nada del Jam. La extensión corre adentro de la app de Spotify
 * y le pregunta a su API interna (la misma que usa la app para el Jam), con la sesión de la propia
 * app: no hay que guardar ninguna credencial de Spotify. Esa API no es pública: si Spotify la
 * cambia, la extensión deja de encontrar el Jam (no borra nada) y el link se vuelve a pegar a mano.
 *
 * El archivo lo arma la web para el DJ (app/api/spotify/extension) con la dirección de la web y una
 * llave adentro. La llave solo sirve para cambiar el link del Jam (supabase/migracion-spotify.sql →
 * spotify_jam_link_automatico) y deja de servir si el DJ descarga otra o si cambia el DJ.
 */

export const ARCHIVO_EXTENSION = "jam-del-estudio.js";

export function extensionSpicetify({ web, llave }: { web: string; llave: string }) {
  return `// Jam del estudio: extensión de Spicetify para el Spotify de escritorio del DJ.
// Cuando armás un Jam en este Spotify, manda el link a ${web}/spotify; cuando termina, lo saca.
// Adentro tiene una llave: no la compartas. Si descargás otra en la web, esta deja de andar.
// Cómo instalarla: ${web}/spotify → El DJ → Link automático.
(function jamDelEstudio() {
  "use strict";
  const S = window.Spicetify;
  if (!S || !S.CosmosAsync || !S.Platform || !S.showNotification) {
    setTimeout(jamDelEstudio, 500);
    return;
  }

  const WEB = ${JSON.stringify(web)};
  const LLAVE = ${JSON.stringify(llave)};
  const AVISO = WEB + "/api/spotify/extension/aviso";
  // La API interna de Spotify para el Jam: no es pública y puede cambiar.
  const SESION = "https://spclient.wg.spotify.com/social-connect/v2/sessions/current?alt=json";
  const CADA_MS = 15000; // cada cuánto se fija si hay Jam
  const LATIDO_MS = 10 * 60 * 1000; // aunque nada cambie, avisa cada 10 min: así la web sabe que anda
  const SIN_JAM_SEGUIDAS = 2; // lecturas seguidas sin Jam antes de sacar el link

  let enviado; // undefined: todavía nada · null: sin Jam · texto: el link
  let enviadoEn = 0;
  let sinJam = 0;
  let frenada = false;
  let corriendo = false;
  let ultimoError = "";

  const log = (...cosas) => console.log("[Jam del estudio]", ...cosas);

  // Cada error se notifica una sola vez (hasta que cambie o se arregle).
  function avisarError(mensaje) {
    log(mensaje);
    if (mensaje === ultimoError) return;
    ultimoError = mensaje;
    S.showNotification("Jam del estudio: " + mensaje, true);
  }

  function codigo(e) {
    const n = Number(e && (e.code || e.status || e.statusCode || (e.error && e.error.status)));
    if (n) return n;
    const m = String((e && e.message) || e).match(/\\b([1-5]\\d\\d)\\b/);
    return m ? Number(m[1]) : 0;
  }

  const sinPrefijo = (id) => (id ? String(id).replace(/^spotify:user:/, "") : null);

  // La cuenta de Spotify abierta en esta compu: la web no deja que otra cuenta pise el Jam del DJ.
  async function cuenta() {
    try {
      if (S.Platform.username) return sinPrefijo(S.Platform.username);
      const u = S.Platform.UserAPI && (await S.Platform.UserAPI.getUser());
      return sinPrefijo(u && u.username);
    } catch (e) {
      return null;
    }
  }

  // { link, cuenta } si hay un Jam tuyo · null si no hay · undefined si no se sabe (no se toca nada).
  async function leerJam() {
    let s;
    try {
      s = await S.CosmosAsync.get(SESION);
    } catch (e) {
      if (codigo(e) === 404) return null;
      log("Spotify no contestó por el Jam", e);
      return undefined;
    }
    if (!s || (typeof s === "object" && Object.keys(s).length === 0) || codigo(s) === 404) return null;
    // Un Jam que ya terminó, o el de otra persona (al que te uniste).
    if (s.active === false || s.is_session_owner === false) return null;
    if (!s.join_session_token) {
      log("Spotify contestó el Jam sin join_session_token", s);
      return undefined;
    }
    return {
      link: "https://open.spotify.com/socialsession/" + encodeURIComponent(s.join_session_token),
      cuenta: sinPrefijo(s.session_owner_id),
    };
  }

  async function avisar(link, deCuenta) {
    const res = await fetch(AVISO, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + LLAVE },
      body: JSON.stringify({ link: link, spotify: deCuenta }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      frenada = true;
      avisarError("esta extensión ya no sirve. Descargá la nueva en " + WEB + "/spotify");
      return false;
    }
    if (!res.ok) {
      avisarError(data.error || "la web contestó " + res.status);
      return false;
    }
    ultimoError = "";
    return true;
  }

  async function vuelta() {
    const jam = await leerJam();
    if (jam === undefined) return;
    if (jam === null) {
      sinJam += 1;
      if (sinJam < SIN_JAM_SEGUIDAS) return;
    } else {
      sinJam = 0;
    }
    const link = jam ? jam.link : null;
    if (link === enviado && Date.now() - enviadoEn < LATIDO_MS) return;
    const deCuenta = (jam && jam.cuenta) || (await cuenta());
    let ok = false;
    try {
      ok = await avisar(link, deCuenta);
    } catch (e) {
      avisarError("no se pudo llegar a la web (" + ((e && e.message) || e) + ")");
    }
    if (!ok) return;
    if (link && link !== enviado) S.showNotification("Jam del estudio: el link ya está en la web");
    enviado = link;
    enviadoEn = Date.now();
  }

  async function cadaTanto() {
    if (frenada || corriendo) return;
    corriendo = true;
    try {
      await vuelta();
    } catch (e) {
      log("algo falló", e);
    } finally {
      corriendo = false;
    }
  }

  // Para revisar desde las herramientas de desarrollo de Spotify (spicetify enable-devtools):
  // await JamDelEstudio.sesion() muestra lo que contesta Spotify sobre el Jam.
  window.JamDelEstudio = {
    sesion: () => S.CosmosAsync.get(SESION),
    estado: () => ({ enviado: enviado, enviadoEn: enviadoEn ? new Date(enviadoEn) : null, frenada: frenada }),
  };
  log("andando: avisa a " + WEB);
  cadaTanto();
  setInterval(cadaTanto, CADA_MS);
})();
`;
}
