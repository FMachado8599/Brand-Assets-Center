import { Instrument_Serif } from "next/font/google";
import localFont from "next/font/local";

/** Serif editorial para Inicio y Privacidad. El resto de la app sigue con la tipografía del sistema. */
export const display = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

/**
 * Mona Sans (de GitHub, licencia abierta OFL): la letra de la identidad nueva. Es variable en peso (200 a 900) y en
 * ancho (75% a 125%): con un solo archivo van el título apretado, el título ancho y el texto. Por ahora la usan la
 * portada y Entrar.
 */
export const mona = localFont({
  src: "./fuentes/MonaSans.woff2",
  weight: "200 900",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
  variable: "--font-mona",
  display: "swap",
});
