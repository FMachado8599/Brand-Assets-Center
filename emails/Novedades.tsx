import { Body, Button, Container, Head, Html, Img, Preview, Section, Text, Heading, Hr } from "@react-email/components";

/**
 * El mail de novedades (React Email). Se renderiza a HTML con @react-email/render y se manda por Resend
 * (como el resto de los mails de la app, ver lib/mail.server.ts). Las imágenes tienen que ser URLs
 * absolutas: salen de public/novedades/ en `base`.
 */

export type NovedadMail = { titulo: string; bajada: string; puntos: string[]; imagen: string; alt: string; boton: string; href: string };

export const NOVEDADES_MAIL: NovedadMail[] = [
  {
    titulo: "Pasá la presentación a Magnific",
    bajada: "Las indicaciones y las referencias, ya bajadas, en un Space con un grupo por día.",
    puntos: [
      "En la presentación, al lado de Drive y Google Slides, el botón negro con el anillo de colores: Pasar. Va entera, un día solo o las piezas que elijas.",
      "Cada presentación tiene su Space: lo que sumes después va al mismo.",
      "Elegís la carpeta y qué se crea por pieza. No genera nada: no gasta créditos.",
    ],
    imagen: "mail-magnific.gif",
    alt: "Magnific",
    boton: "Ir a Presentaciones",
    href: "/presentaciones",
  },
  {
    titulo: "Redacción con Word y Google Docs",
    bajada: "Si ya tenés el texto en un Word o un Google Doc, traelo; y si lo escribiste acá, llevátelo con su formato.",
    puntos: [
      "Importar: subí un Word (.docx) o pegá el link de un Google Doc.",
      "Exportar: bajalo como Word o creá un Google Doc en el Drive del estudio.",
      "Se mantienen negrita, cursiva, subrayado, títulos y listas. Colores, tablas e imágenes no.",
    ],
    imagen: "mail-docs.gif",
    alt: "Google Drive, Google Slides y Google Docs",
    boton: "Ir a Redacción",
    href: "/redaccion",
  },
];

const crema = "#f4f1ea";
const tinta = "#1c1b1a";

export default function Novedades({ base = "https://www.fliphub.studio", novedades = NOVEDADES_MAIL }: { base?: string; novedades?: NovedadMail[] }) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Magnific, Word y Google Docs, ya en Herramientas</Preview>
      <Body style={{ margin: 0, backgroundColor: crema, fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", color: tinta }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "24px 12px" }}>
          <Section style={{ backgroundColor: "#ffd23f", borderRadius: "20px 20px 0 0", padding: "28px 32px" }}>
            <Text style={{ margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" }}>Herramientas · Novedades</Text>
            <Heading as="h1" style={{ margin: "8px 0 0", fontSize: 44, lineHeight: "1", fontWeight: 800 }}>
              Lo nuevo
            </Heading>
          </Section>
          <Section style={{ backgroundColor: "#ffffff", padding: "24px 32px 8px" }}>
            <Text style={{ margin: 0, fontSize: 15, lineHeight: "22px" }}>Hola, equipo. Dos cosas nuevas para probar:</Text>
          </Section>
          {novedades.map((n) => (
            <Section key={n.titulo} style={{ backgroundColor: "#ffffff", padding: "16px 32px 8px" }}>
              <Img src={`${base}/novedades/${n.imagen}`} alt={n.alt} width="496" style={{ width: "100%", height: "auto", borderRadius: 16, display: "block" }} />
              <Heading as="h2" style={{ margin: "16px 0 4px", fontSize: 22, lineHeight: "28px" }}>
                {n.titulo}
              </Heading>
              <Text style={{ margin: "0 0 8px", fontSize: 14, lineHeight: "21px", color: "#555" }}>{n.bajada}</Text>
              {n.puntos.map((p) => (
                <Text key={p} style={{ margin: "0 0 4px", fontSize: 14, lineHeight: "21px", color: "#333", paddingLeft: 14, textIndent: -14 }}>
                  ✓&nbsp; {p}
                </Text>
              ))}
              <Button href={`${base}${n.href}`} style={{ marginTop: 14, backgroundColor: tinta, color: "#fff", fontSize: 14, fontWeight: 700, padding: "11px 22px", borderRadius: 999 }}>
                {n.boton}
              </Button>
              <Hr style={{ borderColor: "#eee", margin: "24px 0 0" }} />
            </Section>
          ))}
          <Section style={{ backgroundColor: "#ffffff", borderRadius: "0 0 20px 20px", padding: "20px 32px 28px" }}>
            <Button href={`${base}/novedades`} style={{ backgroundColor: "#ffd23f", color: tinta, fontSize: 14, fontWeight: 700, padding: "11px 22px", borderRadius: 999 }}>
              Ver todas las novedades
            </Button>
          </Section>
          <Text style={{ textAlign: "center", fontSize: 12, color: "#888", margin: "16px 0 0" }}>Herramientas del estudio · {base.replace("https://", "")}</Text>
        </Container>
      </Body>
    </Html>
  );
}
