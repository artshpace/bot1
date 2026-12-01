import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SEARCH_MAX_LENGTH } from "@/lib/search";

type Props = {
  action: string;
  defaultValue?: string;
  autoFocus?: boolean;
  /** Extra params to keep when submitting (e.g. current genre). */
  hidden?: Record<string, string | undefined>;
};

/** Plain GET form: works without JavaScript and keeps the query in the URL. */
export function SearchForm({ action, defaultValue, autoFocus, hidden }: Props) {
  return (
    <form action={action} role="search" className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <Input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder="Название сериала"
        aria-label="Поиск по названию"
        maxLength={SEARCH_MAX_LENGTH}
        autoFocus={autoFocus}
        enterKeyHint="search"
        className="pl-10"
      />
      {Object.entries(hidden ?? {}).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
    </form>
  );
}
