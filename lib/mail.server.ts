import "server-only";

/**
 * Los mails de la app salen por Resend desde el dominio verificado de AUTH_MAIL_FROM
 * ("Nombre <acceso@dominio>"). Cada tipo de mail usa su propio nombre y casilla de ese dominio
 * (Acceso, Sugerencias…), así en la bandeja se distingue de un vistazo quién lo manda.
 * Sin AUTH_MAIL_FROM no hay dominio: devuelve null.
 */
export function remitente(nombre: string, usuario: string) {
  const dominio = process.env.AUTH_MAIL_FROM?.match(/@([^>\s]+)>?\s*$/)?.[1];
  return dominio ? `${nombre} <${usuario}@${dominio}>` : null;
}
