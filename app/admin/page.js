"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/layout/Logo/Logo";
import Skeleton from "@/components/ui/Skeleton/Skeleton";
import { api } from "@/lib/api";
import { load, useData } from "@/lib/cache";
import Overview from "./Overview";
import Table from "./Table";
import Cards from "./Cards";
import { SECTIONS } from "./sections";
import styles from "./admin.module.scss";

// the section is kept in the address (#users) so Back and reload work
function subscribe(onChange) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readHash = () => window.location.hash.slice(1);

export default function AdminPage() {
  const hash = useSyncExternalStore(subscribe, readHash, () => "");
  const section = SECTIONS.find((s) => s.id === hash) ?? SECTIONS[0];
  // a new section starts with an empty search
  return <Console key={section.id} section={section} />;
}

function Console({ section }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const wait = setTimeout(() => setSearch(typed.trim()), 250);
    return () => clearTimeout(wait);
  }, [typed]);

  const query = search ? `?q=${encodeURIComponent(search)}` : "";
  const path = `/admin/${section.id}${query}`;
  const { data, error } = useData(path);

  const loggedOut = error?.status === 401;
  useEffect(() => {
    if (loggedOut) router.replace("/login");
  }, [loggedOut, router]);

  // the API answers "not found" to anyone who is not an admin
  if (error?.status === 404) {
    return (
      <main className={styles.closed}>
        <h1>This page isn’t available.</h1>
        <Link href="/dashboard">Back to your dashboard</Link>
      </main>
    );
  }

  async function act(action) {
    if (action.confirm && !window.confirm(action.confirm)) return;
    setProblem("");
    try {
      await api(action.path, { method: "POST", body: action.body });
      await load(path);
    } catch (e) {
      setProblem(e.message);
    }
  }

  return (
    <div className={styles.shell}>
      <nav className={styles.menu} aria-label="Admin">
        <div className={styles.brand}>
          <Logo reversed />
          <span>Admin</span>
        </div>
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={s.id === section.id ? "page" : undefined}
          >
            {s.name}
          </a>
        ))}
        <Link href="/dashboard" className={styles.leave}>
          Leave admin
        </Link>
      </nav>

      <main className={styles.content}>
        <header className={styles.head}>
          <div>
            <h1>{section.name}</h1>
            <p>{section.about}</p>
          </div>
          {section.search && (
            <input
              type="search"
              aria-label={`Search ${section.name}`}
              placeholder={section.search}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          )}
        </header>

        {(problem || (error && !loggedOut)) && (
          <p className={styles.error} role="alert">
            {problem || error.message}
          </p>
        )}

        {!data ? (
          <Skeleton />
        ) : section.id === "overview" ? (
          <Overview data={data} />
        ) : (
          <>
            {section.cards && <Cards items={section.cards(data)} />}
            <Table section={section} rows={section.rows(data)} act={act} />
          </>
        )}
      </main>
    </div>
  );
}
