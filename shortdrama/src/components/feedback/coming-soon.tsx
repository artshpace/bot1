import Link from "next/link";
import { Hammer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./empty-state";

/** Temporary screen for routes scheduled for a later development stage. */
export function ComingSoon({ title, stage }: { title: string; stage: number }) {
  return (
    <EmptyState
      icon={Hammer}
      title={title}
      description={`Раздел появится на этапе ${stage} разработки.`}
      action={
        <Button asChild variant="secondary">
          <Link href="/">На главную</Link>
        </Button>
      }
    />
  );
}
