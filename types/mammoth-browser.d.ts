declare module "mammoth/mammoth.browser" {
  type Mensaje = { type: string; message: string };
  type Opciones = { arrayBuffer: ArrayBuffer };
  type Estilos = { styleMap?: string[] };
  export function convertToHtml(entrada: Opciones, opciones?: Estilos): Promise<{ value: string; messages: Mensaje[] }>;
}
