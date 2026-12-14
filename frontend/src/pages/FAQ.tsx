import { HelpCircle } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { Card } from "../components/ui/Card";

// Answers describe how the app actually works today.
const FAQS = [
  { q: "How do I get my PC number?", a: "Your PC number is issued immediately when you create an account. It is shown on the success screen and on your card in Settings." },
  { q: "Why is my status “Tentative”?", a: "New accounts start as Tentative. A reviewer checks your photo and details; once approved your status becomes Active." },
  { q: "I forgot my PIN. What do I do?", a: "Tap “Forgot PIN?” on the sign-in screen. The reset code is sent to the email on your account. If you did not give an email, ask your district officer for help." },
  { q: "Can I report corruption anonymously?", a: "Yes. Anonymous is the default on the report form. Keep the tracking code you receive so you can follow your report." },
  { q: "How can someone check that my card is real?", a: "They can scan the QR code on your card, or enter your PC number on the Verify page. They see your name, photo, PC number, status and area. Your phone number, email and ID number are never shown." },
  { q: "Is my data safe?", a: "Your PIN is never stored in readable form, connections are encrypted (HTTPS), and only authorised party staff can see member details. You can ask the party to show, correct or delete your data under the Uganda Data Protection and Privacy Act 2019." },
  { q: "Can I use the app without internet?", a: "Pages you have opened before still open offline, and you can install the app on your phone's home screen. Signing up, signing in and sending reports need a connection." },
];

/** Frequently asked questions. Native <details> works with keyboard and screen readers. */
export default function FAQ() {
  return (
    <PageHeader title="Questions & answers" icon={<HelpCircle className="w-5 h-5" />}>
      <div className="max-w-md mx-auto px-4 pt-4 pb-28 space-y-3">
        {FAQS.map(f => (
          <Card key={f.q} className="overflow-hidden">
            <details className="group">
              <summary className="flex items-center justify-between gap-3 p-4 min-h-[56px] cursor-pointer list-none font-bold text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow">
                {f.q}
                <span aria-hidden="true" className="text-subtle transition-transform group-open:rotate-180">▾</span>
              </summary>
              <p className="px-4 pb-4 text-sm text-muted leading-relaxed">{f.a}</p>
            </details>
          </Card>
        ))}
      </div>
    </PageHeader>
  );
}
