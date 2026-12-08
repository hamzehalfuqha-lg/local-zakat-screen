import { useState } from "react";
import { useParams } from "wouter";
import { useRemoveFollow } from "@workspace/api-client-react";
import { REMOVE_PAGE, NEED_PAGE } from "@workspace/content";

/** /remove/:token — "Remove my number". Needs a tap, so link previews can't trigger it. */
export default function RemoveNumber() {
  const { token = "" } = useParams<{ token: string }>();
  const remove = useRemoveFollow();
  const [done, setDone] = useState(false);
  return (
    <div className="min-h-[100dvh] w-full">
      <main className="mx-auto max-w-md px-5 py-12">
        {done ? (
          <div data-testid="panel-removed">
            <h1 className="font-serif text-3xl font-semibold">{REMOVE_PAGE.doneHeading}</h1>
            <p className="text-muted-foreground mt-3">{REMOVE_PAGE.doneText}</p>
          </div>
        ) : (
          <>
            <h1 className="font-serif text-3xl font-semibold">{REMOVE_PAGE.heading}</h1>
            <p className="text-muted-foreground mt-3">{REMOVE_PAGE.text}</p>
            {remove.error && <p className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{remove.error.data?.error ?? NEED_PAGE.errors.generic}</p>}
            <button type="button" data-testid="button-remove-number" disabled={remove.isPending}
              onClick={() => remove.mutate({ data: { token } }, { onSuccess: () => setDone(true) })}
              className="mt-6 w-full rounded-xl bg-primary text-primary-foreground py-4 text-lg font-semibold disabled:opacity-60">
              {remove.isPending ? REMOVE_PAGE.busy : REMOVE_PAGE.button}
            </button>
          </>
        )}
      </main>
    </div>
  );
}
