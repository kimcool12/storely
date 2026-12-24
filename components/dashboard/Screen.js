"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Skeleton from "@/components/ui/Skeleton/Skeleton";
import { load } from "@/lib/cache";

// Shows a dashboard screen once its data is here. Forms pass `confirmed` so
// they never start from a saved copy that may be out of date.
export default function Screen({ queries, confirmed = false, children }) {
  const router = useRouter();
  const failed = queries.find((q) => q.error);
  const loggedOut = failed?.error.status === 401;
  const ready = queries.every((q) =>
    confirmed ? q.confirmed : q.data !== undefined,
  );

  // once a form is open it stays open while a save refreshes its data
  const [opened, setOpened] = useState(false);
  if (ready && !opened) setOpened(true);

  useEffect(() => {
    if (loggedOut) router.replace("/login");
  }, [loggedOut, router]);

  if (opened && queries.every((q) => q.data !== undefined) && !loggedOut) {
    return children(...queries.map((q) => q.data));
  }
  if (failed && !loggedOut) {
    return (
      <main>
        <p role="alert">{failed.error.message}</p>
        <Button onClick={() => load("/me").then(() => location.reload())}>
          Try again
        </Button>
      </main>
    );
  }
  return <Skeleton />;
}
