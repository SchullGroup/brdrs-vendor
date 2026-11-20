// Static: only the restaurant setup is built, so the first tab is always current and the
// others jump to their examples on the page (.scratch/listing-products/spec.md).
export function SetupTabs({ label, tabs }: { label: string; tabs: { label: string; href: string }[] }) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {tabs.map((tab, i) => (
          <li key={tab.href}>
            <a
              href={tab.href}
              aria-current={i === 0 ? "true" : undefined}
              className={`block rounded-md border px-4 py-2 text-[15px] ${
                i === 0 ? "border-brand bg-brand-soft font-medium text-brand" : "border-line bg-white hover:bg-subtle"
              }`}
            >
              {tab.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
