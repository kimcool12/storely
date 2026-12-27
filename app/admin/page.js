"use client";

import { useState } from "react";
import { SCREENS } from "./data";
import styles from "./admin.module.scss";

export default function AdminPage() {
  const [name, setName] = useState("Overview");
  const [search, setSearch] = useState("");
  const [changed, setChanged] = useState({}); // item -> true once suspended or hidden
  const [log, setLog] = useState([]);

  // Sample screens are for your laptop only, never the live site.
  if (process.env.NODE_ENV === "production") {
    return <main className={styles.content}>This page isn’t available.</main>;
  }

  const screen = SCREENS[name];
  const rows = (name === "Activity log" ? log : screen.rows).filter((row) =>
    row.join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  const open = (next) => {
    setName(next);
    setSearch("");
  };

  const toggle = (item, isOff) => {
    const action = screen.actions[isOff ? 1 : 0];
    if (!window.confirm(`${action} “${item}”?`)) return;
    setChanged({ ...changed, [item]: !isOff });
    setLog([[new Date().toLocaleString("en-GB"), action, item], ...log]);
  };

  return (
    <div className={styles.shell}>
      <nav className={styles.menu}>
        <strong>Storely Admin</strong>
        {Object.keys(SCREENS).map((n) => (
          <button key={n} aria-current={n === name ? "page" : undefined} onClick={() => open(n)}>
            {n}
          </button>
        ))}
      </nav>

      <main className={styles.content}>
        <h1>{name}</h1>
        <p>Sample data. Nothing here changes the real app.</p>

        {screen.cards && (
          <dl className={styles.cards}>
            {screen.cards.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}

        <input
          type="search"
          aria-label={`Search ${name}`}
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className={styles.table}>
          <table>
            <thead>
              <tr>
                {screen.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
                {screen.actions && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const item = name === "Stores" ? row[0] : row[1];
                const last = row[row.length - 1];
                const isOff = changed[item] ?? last === "Suspended";
                const status = isOff ? (name === "Stores" ? "Suspended" : "Hidden") : name === "Stores" ? "Active" : "Visible";
                return (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{screen.actions && j === row.length - 1 ? status : cell}</td>
                    ))}
                    {screen.actions && (
                      <td>
                        <button onClick={() => toggle(item, isOff)}>{screen.actions[isOff ? 1 : 0]}</button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p>Nothing to show yet.</p>}
      </main>
    </div>
  );
}
