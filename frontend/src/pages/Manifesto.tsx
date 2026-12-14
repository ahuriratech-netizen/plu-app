import { BookOpen } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { PLU } from "../data/plu";

/** The party's founding statements, from the verified PLU data card. */
export default function Manifesto() {
  return (
    <PageHeader title="Manifesto" description={PLU.name} icon={<BookOpen className="w-5 h-5" />}>
      <article className="max-w-md mx-auto px-4 pt-4 pb-28 space-y-4">
        <p className="text-center text-sm font-black uppercase tracking-wider text-text">{PLU.motto}</p>

        <Card><CardBody>
          <h2 className="text-lg font-bold text-text mb-2">Our vision</h2>
          <p className="text-muted leading-relaxed">{PLU.vision}</p>
        </CardBody></Card>

        <Card><CardBody>
          <h2 className="text-lg font-bold text-text mb-2">Our mission</h2>
          <p className="text-muted leading-relaxed">{PLU.mission}</p>
        </CardBody></Card>

        <Card><CardBody>
          <h2 className="text-lg font-bold text-text mb-3">Core values</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PLU.coreValues.map(v => (
              <li key={v} className="flex items-start gap-2 text-sm text-text">
                <span aria-hidden="true" className="mt-1.5 w-2 h-2 rounded-full bg-plu-red shrink-0" />{v}
              </li>
            ))}
          </ul>
        </CardBody></Card>

        <Card><CardBody>
          <h2 className="text-lg font-bold text-text mb-3">Our history</h2>
          <ol className="border-l-2 border-border ml-1 space-y-4">
            {PLU.history.map(h => (
              <li key={h.date} className="pl-4 relative">
                <span aria-hidden="true" className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-plu-yellow ring-2 ring-surface" />
                <p className="text-xs font-bold uppercase tracking-wide text-muted">{h.date}</p>
                <p className="text-sm text-text">{h.event}</p>
              </li>
            ))}
          </ol>
        </CardBody></Card>

        <p className="text-xs text-center text-muted">
          Head office: {PLU.headOffice} · <a href={PLU.website} target="_blank" rel="noopener noreferrer" className="underline text-text">{PLU.website.replace("https://", "")}</a>
        </p>
      </article>
    </PageHeader>
  );
}
