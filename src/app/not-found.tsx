import Link from "next/link";
import { bench } from "@/lib/bench";

export default function NotFound() {
  return (
    <section className="wrap pt-16 pb-10">
      <h1 className="display h-hero">Nothing grew here.</h1>
      <p className="lead mt-6">That page doesn't exist. These do:</p>
      <ul className="mt-8 space-y-3">
        <li>
          <Link className="link" href="/">
            The bench
          </Link>
        </li>
        {bench.sites.map((s) => (
          <li key={s.key}>
            <Link className="link" href={`/sites/${s.key}`}>
              {s.name} report
            </Link>
          </li>
        ))}
        <li>
          <Link className="link" href="/lab">
            The Lab
          </Link>
        </li>
      </ul>
    </section>
  );
}
