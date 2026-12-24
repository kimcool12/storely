// Calls to the Go API from server components, as the person viewing the page.
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

export async function serverApi(path) {
  const jar = await cookies();
  const res = await fetch(`${BACKEND_URL}/api${path}`, {
    headers: { cookie: jar.toString() },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 401) redirect("/login");
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`API ${path} answered ${res.status}`);
  return res.json();
}

// the logged-in seller: { user, stores, product_count, unread }
export const getMe = () => serverApi("/me");
