import { PageLayout } from "../components/PageLayout";
import { HelpCircle, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Card } from "../components/ui/Card";

export default function FAQ() {
  const [openId, setOpenId] = useState<number | null>(null);
  const faqs = [
    { id: 1, q: "How do I get my PC number?",  a: "Your PC number is issued immediately when you create an account. It is shown on the success screen and on your card." },
    { id: 2, q: "Is my data safe?",            a: "Your PIN is never stored in readable form, connections are encrypted (HTTPS), and only authorised party staff can see member details. You can ask the party to show, correct or delete your data under the Uganda Data Protection and Privacy Act 2019." },
    { id: 3, q: "Can I report anonymously?",   a: "Yes, our corruption reporting tool allows fully anonymous submissions." },
  ];

  return (
    <PageLayout
      title="FAQ"
      icon={<HelpCircle className="w-5 h-5" />}
      color="#FFD400"
      data={faqs}
      renderCard={(item) => (
        <Card key={item.id} className="overflow-hidden hover:border-accent transition-colors">
          <button
            onClick={() => setOpenId(openId === item.id ? null : item.id)}
            className="w-full flex items-center justify-between p-6 text-left"
            aria-expanded={openId === item.id}
          >
            <span className="font-bold text-text pr-4">{item.q}</span>
            <ChevronDown className={`w-5 h-5 text-subtle transition-transform shrink-0 ${openId === item.id ? "rotate-180" : ""}`} />
          </button>
          {openId === item.id && (
            <div className="px-6 pb-6 text-muted text-sm border-t border-border pt-4">
              {item.a}
            </div>
          )}
        </Card>
      )}
    />
  );
}

