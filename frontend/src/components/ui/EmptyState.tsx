import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

/** Consistent "nothing here" message for lists that can be empty. */
export function EmptyState({ icon, title, description, action }: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-center text-center py-12 px-6">
      <div aria-hidden="true" className="w-14 h-14 rounded-full bg-ink-50 dark:bg-ink-800 text-subtle flex items-center justify-center mb-4">
        {icon ?? <Inbox className="w-7 h-7" />}
      </div>
      <p className="font-bold text-text">{title}</p>
      {description && <p className="text-sm text-muted mt-1 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
