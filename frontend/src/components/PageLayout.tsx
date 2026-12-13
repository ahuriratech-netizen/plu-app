import type { ReactNode } from "react";
import { useState } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "./ui/PageHeader";

interface PageLayoutProps {
  title: string;
  icon?: ReactNode;
  color?: string;
  data: any[];
  renderCard: (item: any, index: number) => ReactNode;
  onAddNew?: () => void;
  onExport?: () => void;
  variant?: "user" | "admin";
}

export function PageLayout({ title, icon, data, renderCard, variant }: PageLayoutProps) {
  const [search, setSearch] = useState("");

  const filteredData = data.filter((item) =>
    JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <PageHeader title={title} description={`${filteredData.length} items`} icon={icon} variant={variant}>
      <div className="mb-4">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
          <input
            type="text"
            aria-label={`Search ${title}`}
            placeholder={`Search ${title.toLowerCase()}...`}
            value={search}
            onChange={(e: any) => setSearch(e.target.value)}
            className="w-full h-12 pl-12 pr-4 bg-white border border-gray-200 rounded-xl text-black placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-yellow-400 shadow-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filteredData.length > 0 ? (
          filteredData.map((item, index) => renderCard(item, index))
        ) : (
          <div className="col-span-full py-6 text-center bg-white rounded-2xl border border-gray-200">
            <p className="font-bold text-black mb-1">No items found</p>
            <p className="text-sm text-gray-500">Try adjusting your search.</p>
          </div>
        )}
      </div>
    </PageHeader>
  );
}



