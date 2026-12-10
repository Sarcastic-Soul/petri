import { ArrowRight } from "@phosphor-icons/react/dist/ssr";

/**
 * A plain GET form: sends the address to /check?url=..., where the audit runs.
 * No script needed.
 */
export function AuditForm({ id = "hero-url" }: { id?: string }) {
  return (
    <form action="/check" method="get" className="max-w-xl">
      <label htmlFor={id} className="small block font-medium">
        Site address
      </label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          id={id}
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          required
          placeholder="https://your-site.example/"
          className="min-h-12 min-w-0 flex-1 border-2 px-4 text-base"
          style={{ borderColor: "var(--ink)", background: "var(--bg)" }}
        />
        <button type="submit" className="btn justify-center">
          Audit a site <ArrowRight weight="bold" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
