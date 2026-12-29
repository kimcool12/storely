import Cards from "./Cards";
import Table from "./Table";
import { PAYMENT_COLUMNS } from "./sections";
import styles from "./admin.module.scss";

export default function Overview({ data }) {
  const plans = [
    ["Free", data.free, styles.free],
    ["Pro", data.pro, styles.pro],
    ["Business", data.business, styles.business],
  ];
  return (
    <>
      <Cards
        items={[
          ["Total users", data.users],
          ["New this week", data.new_users],
          ["Stores", data.stores],
          ["Products", data.products],
          ["Orders", data.orders],
        ]}
      />

      <div className={styles.pair}>
        <section className={styles.panel}>
          <h2>Plans</h2>
          <div className={styles.split} aria-hidden="true">
            {plans.map(([name, count, tone]) => (
              <span key={name} className={tone} style={{ flexGrow: count }} />
            ))}
          </div>
          <ul className={styles.legend}>
            {plans.map(([name, count, tone]) => (
              <li key={name}>
                <span className={tone} />
                {name}
                <strong>{count}</strong>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.panel}>
          <h2>Needs a look</h2>
          <a href="#moderation" className={styles.todo}>
            Reported items <strong>{data.reported}</strong>
          </a>
          <a href="#signups" className={styles.todo}>
            Unfinished sign-ups <strong>{data.waiting}</strong>
          </a>
        </section>
      </div>

      <h2 className={styles.subhead}>Latest payments</h2>
      <Table
        section={{ columns: PAYMENT_COLUMNS, empty: "No payments yet." }}
        rows={data.recent}
      />
    </>
  );
}
