import { mismoOrigen, responder } from "@/lib/auth/servidor.server";
import { avisarA, avisosListos } from "@/lib/avisos/push.server";
import { createSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Un aviso de prueba a los celus de quien lo pide: para ver que llegan. */
export async function POST(req: Request) {
  if (!avisosListos()) return responder({ error: "Los avisos todavía no están configurados en el servidor" }, 503);
  if (!mismoOrigen(req)) return responder({ error: "Pedido no válido" }, 403);
  const { data } = await createSupabaseServer().auth.getUser();
  if (!data.user?.email) return responder({ error: "Iniciá sesión" }, 401);
  const llegaron = await avisarA([data.user.email], {
    titulo: "Avisos activados",
    cuerpo: "Así te van a llegar los pedidos de acceso.",
    url: "/celu/acceso",
    etiqueta: "prueba",
  });
  return llegaron ? responder({ ok: true, llegaron }) : responder({ error: "No llegó a ningún celu: probá desactivar y activar de nuevo" }, 404);
}
