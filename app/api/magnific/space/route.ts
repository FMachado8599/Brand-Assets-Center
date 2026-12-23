import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { sugerirCarpeta } from "@/lib/magnific/carpetas";
import { conMagnific } from "@/lib/magnific/conexion.server";
import { UUID, deMarca, dePresentacion, errorDeSpace, explicar, piezasPasadas, SIN_CONEXION } from "@/lib/magnific/rutas.server";
import { carpetas, crearSpace, leerTablero } from "@/lib/magnific/space.server";
import { limpiarNodos, NODOS_DE_ENTRADA, nombreSpace } from "@/lib/plani/magnific-space";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Presentacion = { id: string; brand_id: string; anio: number; mes: number; tipo: string; brands: { name: string } | null };
type Tipo = { id: string; nombre: string; palabras: string[] | null };

async function presentacion(db: SupabaseClient, id: string | null | undefined) {
  if (!id || !UUID.test(id)) return null;
  const { data } = await db.from("presentaciones").select("id, brand_id, anio, mes, tipo, brands(name)").eq("id", id).maybeSingle<Presentacion>();
  return data;
}

async function tipos(db: SupabaseClient): Promise<Tipo[]> {
  const { data } = await db.from("presentacion_tipos").select("id, nombre, palabras");
  return data ?? [];
}

const NO_EXISTE = () => NextResponse.json({ error: "No existe esa presentación" }, { status: 404 });

/**
 * ?plani=<id> → el Space de la presentación, qué piezas ya están ahí (`hechas`) y su plantilla (`nodos`). Si todavía no
 * tiene Space (o lo borraron: `perdido`), también las carpetas de Magnific y en cuál crearlo: la elegida para la
 * presentación o la que se propone según la marca y el mes.
 */
export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const db = createSupabaseServer();
    const p = await presentacion(db, request.nextUrl.searchParams.get("plani"));
    if (!p) return NO_EXISTE();
    const [propio, marca] = await Promise.all([dePresentacion(db, p.id), deMarca(db, p.brand_id)]);
    const config = {
      nodos: limpiarNodos(propio?.nodos ?? marca?.nodos ?? NODOS_DE_ENTRADA),
      marca: marca && { carpeta: marca.carpeta_id, nodos: limpiarNodos(marca.nodos) },
    };
    const r = await conMagnific(db, async (llamar) => {
      const tablero = propio?.space_id ? await leerTablero(llamar, propio.space_id) : null;
      if (propio?.space_id && tablero) {
        // Si borraron la pieza en Magnific, se puede volver a pasar.
        const estan = new Set(tablero.nodos.map((n) => n.id));
        const pasadas = await piezasPasadas(db, propio.space_id);
        return { ...config, space: { id: propio.space_id, url: propio.url }, hechas: pasadas.filter((x) => estan.has(x.nodo_id)).map((x) => x.pieza_id) };
      }
      const [lista, todos] = await Promise.all([carpetas(llamar), tipos(db)]);
      const nombres = (t: Tipo) => [t.nombre, ...(t.palabras ?? []), ...(t.id === "planificacion" ? ["plani"] : [])];
      const elegida = lista.find((c) => c.id === propio?.carpeta_id)?.id;
      return {
        ...config,
        space: null,
        perdido: Boolean(propio?.space_id),
        hechas: [],
        carpetas: lista,
        carpeta:
          elegida ??
          sugerirCarpeta(lista, {
            marca: p.brands?.name ?? "",
            anio: p.anio,
            mes: p.mes,
            palabras: todos.filter((t) => t.id === p.tipo).flatMap(nombres),
            otrosTipos: todos.filter((t) => t.id !== p.tipo).flatMap(nombres),
            deMarca: marca?.carpeta_id ?? null,
          }),
      };
    });
    return r ? NextResponse.json(r) : SIN_CONEXION();
  } catch (e) {
    return errorDeSpace("leer", e);
  }
}

/** Lo que mandan PUT y POST: la plantilla y, mientras no haya Space, la carpeta donde va. */
async function pedido(request: NextRequest) {
  const b = (await request.json().catch(() => ({}))) as { plani?: string; carpeta?: unknown; nodos?: unknown; marca?: unknown };
  const carpeta = typeof b.carpeta === "string" && UUID.test(b.carpeta) ? b.carpeta : null;
  return { plani: b.plani, nodos: limpiarNodos(b.nodos), carpeta, marca: b.marca === true };
}

async function guardar(db: SupabaseClient, donde: "marca" | "presentacion", id: string, c: { carpeta: string | null; nodos: string[] }) {
  const fila = { nodos: c.nodos, ...(c.carpeta ? { carpeta_id: c.carpeta } : {}) };
  const { error } = await (donde === "marca"
    ? db.from("marca_magnific").upsert({ brand_id: id, ...fila })
    : db.from("presentacion_magnific").upsert({ presentacion_id: id, ...fila }));
  if (error) throw explicar(error);
}

/** { plani, nodos, carpeta, marca } → guarda la plantilla y la carpeta de la presentación, y con `marca` también las de la marca. */
export async function PUT(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const db = createSupabaseServer();
    const b = await pedido(request);
    const p = await presentacion(db, b.plani);
    if (!p) return NO_EXISTE();
    if (!b.nodos.length) return NextResponse.json({ error: "Elegí al menos una cosa para crear" }, { status: 400 });
    await guardar(db, "presentacion", p.id, b);
    if (b.marca) await guardar(db, "marca", p.brand_id, b);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorDeSpace("guardar", e);
  }
}

/**
 * { plani, nodos, carpeta } → el Space de la presentación: si no tiene, lo crea en esa carpeta y lo guarda. Lo que
 * la marca no tenía elegido, le queda de acá. Las piezas se suman después, de a una, en /pieza.
 */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const db = createSupabaseServer();
    const b = await pedido(request);
    const p = await presentacion(db, b.plani);
    if (!p) return NO_EXISTE();
    if (!b.nodos.length) return NextResponse.json({ error: "Elegí al menos una cosa para crear" }, { status: 400 });
    const [propio, marca] = await Promise.all([dePresentacion(db, p.id), deMarca(db, p.brand_id)]);

    const space = await conMagnific(db, async (llamar) => {
      const anterior = propio?.space_id ?? null;
      const sigue = anterior !== null && (await leerTablero(llamar, anterior)) !== null;
      if (!sigue && !b.carpeta) throw new Error("Elegí en qué carpeta de Magnific se crea");
      await guardar(db, "presentacion", p.id, b);
      if (!marca?.carpeta_id) await guardar(db, "marca", p.brand_id, { carpeta: b.carpeta, nodos: marca?.nodos ?? b.nodos });
      if (sigue) return { id: anterior, url: propio!.url };

      const tipo = (await tipos(db)).find((t) => t.id === p.tipo);
      const nuevo = await crearSpace(llamar, nombreSpace(p, p.brands?.name ?? "Marca", tipo?.nombre ?? "Presentación"), b.carpeta!);
      const cambio = db.from("presentacion_magnific").update({ space_id: nuevo.id, url: nuevo.url }).eq("presentacion_id", p.id);
      const { data, error } = await (anterior ? cambio.eq("space_id", anterior) : cambio.is("space_id", null)).select("space_id");
      if (error) throw new Error(`El Space se creó en Magnific, pero no se pudo guardar: ${error.message}`);
      if (data.length) return nuevo;
      // Otra persona lo creó al mismo tiempo: vale el que se guardó primero.
      const otro = await dePresentacion(db, p.id);
      return { id: otro!.space_id!, url: otro!.url };
    });
    return space ? NextResponse.json({ space }) : SIN_CONEXION();
  } catch (e) {
    return errorDeSpace("crear", e);
  }
}
