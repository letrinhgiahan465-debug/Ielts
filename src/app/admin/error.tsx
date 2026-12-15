"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Alert tone="danger" title="The admin page did not load" action={<Button size="sm" variant="secondary" onClick={reset}>Try again</Button>}>
      Reading the data failed. If it keeps happening, check your connection or tell an administrator.
    </Alert>
  );
}
