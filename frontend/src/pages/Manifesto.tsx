import { PageLayout } from "../components/PageLayout";
import { BookOpen, ChevronRight } from "lucide-react";
import { Card, CardBody } from "../components/ui/Card";
import { PLU } from "../data/plu";

export default function Manifesto() {
  const chapters = [
    { id: 1, title: "Our Vision", desc: PLU.vision },
    { id: 2, title: "Our Mission", desc: PLU.mission },
    { id: 3, title: "Core Values", desc: PLU.coreValues.join(" · ") },
    { id: 4, title: "Our History", desc: PLU.history.map(h => h.date + ": " + h.event).join(". ") + "." },
  ];

  return (
    <PageLayout
      title="PLU Manifesto"
      icon={<BookOpen className="w-5 h-5" />}
      color="#FFD400"
      data={chapters}
      renderCard={(item) => (
        <Card key={item.id} className="cursor-pointer hover:border-accent transition-colors group">
          <CardBody>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-control bg-brand-yellow/20 flex items-center justify-center text-text font-extrabold text-xl">
                {item.id}
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-text group-hover:text-accent transition-colors">{item.title}</h3>
                <p className="text-muted text-sm">{item.desc}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-subtle group-hover:text-accent transition-colors" />
            </div>
          </CardBody>
        </Card>
      )}
    />
  );
}
