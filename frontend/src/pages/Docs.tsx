import { FileText } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { Card } from "../components/ui/Card";

type Guide = { id: string; title: string; steps: string[]; staff?: boolean };

// Step-by-step help that matches how the app actually works.
const GUIDES: Guide[] = [
  { id: "join", title: "Join PLU and get your PC number", steps: [
    "Open the app and tap “Create account” (or use the /register link).",
    "Enter your full name, phone number, sex and age (16 or older).",
    "Take or upload a clear face photo. It is checked by a reviewer.",
    "Choose your region, district, sub-county and village, or select Diaspora.",
    "Choose a 6-digit PIN you will remember, accept the Terms, and tap Create Account.",
    "Your PC number appears straight away. Write it down with your PIN.",
  ] },
  { id: "signin", title: "Sign in and reset a forgotten PIN", steps: [
    "Enter your PC number or phone number and your 6-digit PIN.",
    "Forgot your PIN? Tap “Forgot PIN?” and enter your phone or email. The reset code is sent to the email on your account; if you did not give an email, ask your district officer for help.",
    "On a shared phone, always sign out from Settings when you finish.",
  ] },
  { id: "card", title: "Show, print or verify a PLU card", steps: [
    "Your card is on the Dashboard and in Settings.",
    "In Settings, tap “Download / Print card” to print it or save it as PDF.",
    "Anyone can scan the QR code on a card, or enter a PC number on the Verify page, to confirm membership.",
  ] },
  { id: "report", title: "Report corruption safely", steps: [
    "Tap Report in the bottom menu.",
    "Describe what happened, where and when. You may stay anonymous.",
    "Save the tracking code you receive. Use “Track a report” to follow progress.",
  ] },
  { id: "approve", title: "Approve new members (staff)", staff: true, steps: [
    "Open Approvals (or Review queue) from the menu.",
    "Compare the photo with the member's details, then approve or reject with a reason.",
    "Approved members become active and their card is valid.",
  ] },
];

/** In-app help guides. Native <details> keeps them keyboard- and screen-reader-friendly. */
export default function Docs() {
  return (
    <div className="animate-page-in max-w-md mx-auto px-4 pt-4 pb-28">
      <PageHeader icon={<FileText className="w-5 h-5" />} title="How to use PLU Mobi" description="Short step-by-step guides." />
      <div className="space-y-3">
        {GUIDES.map(g => (
          <Card key={g.id} className="overflow-hidden">
            <details className="group">
              <summary className="flex items-center justify-between gap-3 p-4 min-h-[56px] cursor-pointer list-none font-bold text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow">
                <span>{g.title}{g.staff && <span className="ml-2 text-xs font-semibold text-muted">(staff)</span>}</span>
                <span aria-hidden="true" className="text-subtle transition-transform group-open:rotate-180">▾</span>
              </summary>
              <ol className="list-decimal pl-9 pr-4 pb-4 space-y-1.5 text-sm text-muted">
                {g.steps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            </details>
          </Card>
        ))}
      </div>
    </div>
  );
}
