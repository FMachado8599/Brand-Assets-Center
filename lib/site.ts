export const STUDIO = "Cámara TBWA";

/**
 * El nombre público de la app (www.fliphub.studio). Tiene que ser el mismo de la pantalla de consentimiento
 * de Google (Google Auth Platform → Branding): Google lo compara con el que se ve en Inicio al verificar la marca.
 */
export const APP_NAME = "FlipHub";
export const APP_URL = "https://www.fliphub.studio";

/** Solo los mails de este dominio pueden crear cuenta: lo controla la base (supabase/migracion-acceso.sql). */
export const STUDIO_DOMAIN = "camaratbwa.com";

/** Contacto de la política de privacidad (para consultas y para pedir que se borre una cuenta). */
export const CONTACT_EMAIL = "camtbwa@gmail.com";

/** A dónde llegan las sugerencias y errores que se mandan desde el Inicio (se puede cambiar con FEEDBACK_TO). */
export const FEEDBACK_EMAIL = "fmachado@camaratbwa.com";
