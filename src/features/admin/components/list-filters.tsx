import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { STATUS_META } from "../i18n/labels";

/** Plain GET form: works without JavaScript and keeps filters in the URL. */
export function ListFilters({ q, status, searchLabel }: { q?: string; status?: string; searchLabel: string }) {
  return (
    <form role="search" method="get" className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
        <Input type="search" name="q" defaultValue={q} placeholder={searchLabel} aria-label={searchLabel} className="pl-11" maxLength={60} />
      </div>
      <Select name="status" defaultValue={status ?? "all"} aria-label="Status" className="sm:w-48">
        <option value="all">All statuses</option>
        {Object.entries(STATUS_META).map(([value, m]) => (
          <option key={value} value={value}>
            {m.label}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="secondary">
        Filter
      </Button>
    </form>
  );
}
