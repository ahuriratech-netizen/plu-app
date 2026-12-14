import { useNavigate } from "react-router-dom";
import { Clock } from "lucide-react";
import { PageHeader } from "./ui/PageHeader";
import { Card, CardBody } from "./ui/Card";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";

/** Honest placeholder for a feature whose server side is not live yet (no fake data). */
export function NotAvailableYet({ title, description }: { title: string; description: string }) {
  const navigate = useNavigate();
  return (
    <div className="animate-page-in max-w-md mx-auto px-4 pt-4 pb-28">
      <PageHeader title={title} description={description} />
      <Card><CardBody>
        <EmptyState icon={<Clock className="w-7 h-7" />} title="Not available yet"
          description="This feature is being prepared and will open after the next server update."
          action={<Button variant="secondary" size="sm" onClick={() => navigate(-1)}>Go back</Button>} />
      </CardBody></Card>
    </div>
  );
}
