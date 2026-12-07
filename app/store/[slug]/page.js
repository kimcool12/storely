import { store } from "../../../data/store";
import style from "./page.module.scss";
import Link from "next/link";

export default function StorePage() {
  const initial = store.name?.trim().slice(0, 1).toUpperCase() || "";
  return (
    <div className={style.storeheader}>
      <div className={style.logo}>
        <div className={style.storetitle}>
          <h1 className={style.initial}>
            <Link href="/">{initial}</Link>
          </h1>
          <h3 className={style.storename}>
            <Link href="/">{store.name}</Link>
          </h3>
        </div>
      </div>

      <p className={style.pragraph}>
        {store.location} •{" "}
        {[...new Set(store.products.map((product) => product.category))].join(
          " • ",
        )}
      </p>
    </div>
  );
}
