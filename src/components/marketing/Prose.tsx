/** Plain long-form wrapper for legal and info pages (no typography plugin until the design pass). */
export function Prose({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-10 leading-relaxed [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_a]:underline">
      <h1 className="text-3xl font-semibold">{title}</h1>
      {updated && <p className="text-sm text-neutral-500">Last updated {updated}</p>}
      {children}
    </article>
  );
}
