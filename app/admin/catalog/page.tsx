import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { UNITS } from "@/lib/units";
import { Card, inputClass, labelClass, primaryButton, smallButton } from "@/components/ui";
import { Flash } from "@/components/flash";
import { addCatalogItem, addConversion, addSynonym, deleteConversion, deleteSynonym } from "../actions";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ q?: string; ok?: string; error?: string }> }) {
  await requireRole("ADMIN");
  const { q = "", ok, error } = await searchParams;
  const query = q.trim().toLowerCase();
  const items = await prisma.catalogItem.findMany({
    where: query
      ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { synonyms: { some: { term: { contains: query } } } }, { category: { contains: query, mode: "insensitive" } }] }
      : undefined,
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: { synonyms: { orderBy: { term: "asc" } }, conversions: true, parent: true, _count: { select: { listings: true } } },
  });
  const globals = await prisma.catalogConversion.findMany({ where: { catalogItemId: null } });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl font-bold">Catalog</h1>
      <Flash ok={ok} error={error} />

      <Card title="Add an item">
        <form action={addCatalogItem} className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>Name<input name="name" required className={inputClass} placeholder="Purple Carrot" /></label>
          <label className={labelClass}>Category<input name="category" required className={inputClass} placeholder="Roots" /></label>
          <label className={labelClass}>
            Base unit
            <select name="baseUnit" defaultValue="LB" className={inputClass}>
              {UNITS.map((u) => <option key={u} value={u}>{u.toLowerCase()}</option>)}
            </select>
          </label>
          <label className={labelClass}>Variety of (optional)<input name="parent" className={inputClass} placeholder="Carrot" /></label>
          <label className={`${labelClass} sm:col-span-2`}>
            Synonyms (comma separated)
            <input name="synonyms" className={inputClass} placeholder="purple carrots, cosmic purple carrots" />
          </label>
          <button type="submit" className={`${primaryButton} sm:col-span-2`}>Add item</button>
        </form>
      </Card>

      <form className="flex gap-2" action="/admin/catalog">
        <input name="q" defaultValue={q} placeholder="Search items, synonyms, categories" className={inputClass} aria-label="Search catalog" />
        <button type="submit" className={smallButton}>Search</button>
      </form>

      <p className="text-sm text-bark/70">
        {items.length} items. Global conversions:{" "}
        {globals.map((g) => `1 ${g.fromUnit.toLowerCase()} = ${Number(g.factor)} ${g.toUnit.toLowerCase()}`).join(" · ")}.
        Conversions also work in reverse.
      </p>

      <div className="space-y-3">
        {items.map((item) => (
          <details key={item.id} className="rounded-2xl border border-sand bg-white p-4 shadow-sm">
            <summary className="min-h-11 cursor-pointer">
              <span className="font-semibold">{item.name}</span>{" "}
              <span className="text-sm text-bark/70">
                {item.category} · sold by {item.baseUnit.toLowerCase()}
                {item.parent ? ` · variety of ${item.parent.name}` : ""} · {item.synonyms.length} synonyms · {item._count.listings} listings
              </span>
            </summary>
            <div className="mt-3 space-y-4">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Synonyms</h3>
                <div className="flex flex-wrap gap-2">
                  {item.synonyms.map((s) => (
                    <form key={s.id} action={deleteSynonym} className="inline-flex items-center rounded-full bg-sand/50 pl-3 text-sm">
                      {s.term}
                      <input type="hidden" name="id" value={s.id} />
                      <button type="submit" aria-label={`Remove synonym ${s.term}`} className="min-h-9 px-3 text-bark/60 hover:text-tomato">×</button>
                    </form>
                  ))}
                </div>
                <form action={addSynonym} className="mt-2 flex gap-2">
                  <input type="hidden" name="catalogItemId" value={item.id} />
                  <input type="hidden" name="q" value={q} />
                  <input name="term" placeholder="Add a synonym" aria-label={`New synonym for ${item.name}`} className={inputClass} />
                  <button type="submit" className={smallButton}>Add</button>
                </form>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Unit conversions</h3>
                <ul className="space-y-1 text-sm">
                  {item.conversions.map((c) => (
                    <li key={c.id} className="flex items-center gap-2">
                      1 {c.fromUnit.toLowerCase()} = {Number(c.factor)} {c.toUnit.toLowerCase()}
                      <form action={deleteConversion}>
                        <input type="hidden" name="id" value={c.id} />
                        <button type="submit" aria-label="Remove conversion" className="min-h-9 px-2 text-bark/60 hover:text-tomato">×</button>
                      </form>
                    </li>
                  ))}
                  {!item.conversions.length && <li className="text-bark/60">Only global conversions.</li>}
                </ul>
                <form action={addConversion} className="mt-2 grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-2 text-sm">
                  <input type="hidden" name="catalogItemId" value={item.id} />
                  <input type="hidden" name="q" value={q} />
                  <span>1</span>
                  <select name="fromUnit" aria-label="From unit" className={inputClass}>
                    {UNITS.map((u) => <option key={u} value={u}>{u.toLowerCase()}</option>)}
                  </select>
                  <span>=</span>
                  <div className="flex gap-2">
                    <input name="factor" inputMode="decimal" placeholder="0.25" aria-label="Factor" className={inputClass} />
                    <select name="toUnit" aria-label="To unit" defaultValue={item.baseUnit} className={inputClass}>
                      {UNITS.map((u) => <option key={u} value={u}>{u.toLowerCase()}</option>)}
                    </select>
                  </div>
                  <button type="submit" className={smallButton}>Save</button>
                </form>
              </div>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
