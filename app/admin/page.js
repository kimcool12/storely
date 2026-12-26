"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import styles from "./admin.module.scss";

const CARDS = [
  ["users", "Total users"],
  ["new_users", "New in 7 days"],
  ["waiting", "Waiting for email code"],
  ["stores", "Stores"],
  ["products", "Products"],
  ["orders", "Orders"],
  ["pro", "On Pro"],
  ["business", "On Business"],
];

export default function AdminPage() {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const explain = (e) =>
    setError(
      e.status === 401
        ? "Log in first, then open this page again."
        : e.status === 404
          ? "This account is not an admin."
          : e.message,
    );

  useEffect(() => {
    api("/admin/overview").then(setOverview).catch(explain);
  }, []);

  useEffect(() => {
    let current = true;
    const wait = setTimeout(() => {
      api(`/admin/users?q=${encodeURIComponent(search)}`)
        .then((data) => current && setUsers(data.users ?? []))
        .catch(explain);
    }, 300);
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [search]);

  if (error) return <main className={styles.page}>{error}</main>;

  return (
    <main className={styles.page}>
      <h1>Storely Admin</h1>

      <dl className={styles.cards}>
        {CARDS.map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{overview ? overview[key] : "…"}</dd>
          </div>
        ))}
      </dl>

      <label className={styles.search}>
        Search by name, email or store
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>

      <div className={styles.table}>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Signed up</th>
              <th>Plan</th>
              <th>Stores</th>
              <th>Products</th>
            </tr>
          </thead>
          <tbody>
            {users?.map((u) => (
              <tr key={u.email}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{new Date(u.joined_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}</td>
                <td>{u.plan}</td>
                <td>{u.stores || "None"}</td>
                <td>{u.products}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {users === null && <p>Loading users…</p>}
      {users?.length === 0 && <p>No users match that search.</p>}
    </main>
  );
}
