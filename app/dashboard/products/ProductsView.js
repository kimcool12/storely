"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/formatPrice";
import { imagePath } from "@/lib/productImage";
import { PLAN_NAMES, PRODUCT_LIMITS } from "@/lib/plans";
import styles from "./page.module.scss";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";

export default function ProductsView({ plan, stores, initialProducts }) {
  const [supabase] = useState(() => createClient());
  const [products, setProducts] = useState(initialProducts);

  // when the server sends fresh products (after save or edit), use them
  const [seenInitial, setSeenInitial] = useState(initialProducts);
  if (initialProducts !== seenInitial) {
    setSeenInitial(initialProducts);
    setProducts(initialProducts);
  }
  const [storeFilter, setStoreFilter] = useState("all");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [menuId, setMenuId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const storeById = Object.fromEntries(stores.map((s) => [s.id, s]));
  const limit = PRODUCT_LIMITS[plan];
  const atLimit = products.length >= limit;
  const subtitle = Number.isFinite(limit)
    ? `${PLAN_NAMES[plan]} plan · ${products.length} of ${limit} products`
    : `${PLAN_NAMES[plan]} plan · unlimited products`;

  // store chips + search first, then the status chips count what is left
  const q = query.trim().toLowerCase();
  const scoped = products.filter(
    (p) =>
      (storeFilter === "all" || p.storeId === storeFilter) &&
      (q === "" ||
        p.name.toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q)),
  );
  const inCount = scoped.filter((p) => p.available).length;
  const outCount = scoped.length - inCount;
  const visible = scoped.filter(
    (p) => status === "all" || (status === "in" ? p.available : !p.available),
  );

  const addStore = storeById[storeFilter];
  const addHref = addStore
    ? `/dashboard/products/new?store=${addStore.slug}`
    : "/dashboard/products/new";

  // close the ⋮ menu on outside click or Escape
  useEffect(() => {
    if (menuId === null) return;
    function onDown(e) {
      if (!e.target.closest("[data-menu]")) setMenuId(null);
    }
    function onKey(e) {
      if (e.key === "Escape") setMenuId(null);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuId]);

  async function toggleAvailable(product) {
    const next = !product.available;
    setMenuId(null);
    setError("");
    setProducts((list) =>
      list.map((p) => (p.id === product.id ? { ...p, available: next } : p)),
    );

    const { error: updateError } = await supabase
      .from("products")
      .update({ available: next })
      .eq("id", product.id);

    if (updateError) {
      setProducts((list) =>
        list.map((p) => (p.id === product.id ? { ...p, available: !next } : p)),
      );
      setError(
        isNetworkError(updateError)
          ? NETWORK_MESSAGE
          : "Couldn’t update the product. Please try again.",
      );
    }
  }

  async function removeProduct(product) {
    setBusyId(product.id);
    setError("");

    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    setBusyId(null);

    if (deleteError) {
      setError(
        isNetworkError(deleteError)
          ? NETWORK_MESSAGE
          : "Couldn’t delete the product. Please try again.",
      );
      return;
    }

    const path = imagePath(product.imageUrl);
    if (path) supabase.storage.from("product-images").remove([path]);

    setConfirmId(null);
    setProducts((list) => list.filter((p) => p.id !== product.id));
  }

  return (
    <>
      <header className={styles.header}>
        <div className={styles.titles}>
          <h1 className={styles.title}>Products</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        {stores.length > 0 &&
          (atLimit ? (
            <Button href="/pricing" size="compact">
              Upgrade
            </Button>
          ) : (
            <Button href={addHref} size="compact">
              + Add product
            </Button>
          ))}
      </header>

      {atLimit && (
        <p className={styles.notice}>
          You’ve reached the {limit} product limit on the {PLAN_NAMES[plan]}{" "}
          plan. Upgrade to add more.
        </p>
      )}

      {stores.length === 0 ? (
        <section className={styles.emptyCard}>
          <p className={styles.emptyTitle}>Create a store first</p>
          <p className={styles.emptyText}>
            Products live inside a store. Set one up to start adding items.
          </p>
          <Button href="/signup" size="compact">
            Create my store
          </Button>
        </section>
      ) : (
        <>
          {stores.length > 1 && (
            <div
              className={styles.chips}
              role="radiogroup"
              aria-label="Filter by store"
            >
              {[{ id: "all", name: "All stores" }, ...stores].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={storeFilter === s.id}
                  onClick={() => setStoreFilter(s.id)}
                  className={`${styles.chip} ${storeFilter === s.id ? styles.chipActive : ""}`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          <label className={styles.search}>
            <Icon name="search" size={18} />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Search products"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>

          <div
            className={styles.chips}
            role="radiogroup"
            aria-label="Filter by stock"
          >
            {[
              { id: "all", label: `All (${scoped.length})` },
              { id: "in", label: `In stock (${inCount})` },
              { id: "out", label: `Out of stock (${outCount})` },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={status === s.id}
                onClick={() => setStatus(s.id)}
                className={`${styles.chip} ${status === s.id ? styles.chipActive : ""}`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <div className={styles.list}>
            {visible.length === 0 ? (
              <p className={styles.empty}>
                {products.length === 0
                  ? "No products yet. Tap + Add product to add your first one."
                  : "No products match."}
              </p>
            ) : (
              visible.map((product, index) => {
                const store = storeById[product.storeId];
                const paused = store && !store.active;

                return (
                  <article
                    key={product.id}
                    className={styles.row}
                    style={{ "--i": index }}
                  >
                    <div className={styles.top}>
                      <div className={styles.thumb}>
                        {product.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.imageUrl} alt="" />
                        )}
                      </div>

                      <div className={styles.details}>
                        <p className={styles.name}>{product.name}</p>
                        <p className={styles.category}>
                          {product.category}
                          {storeFilter === "all" &&
                            stores.length > 1 &&
                            ` · ${store?.name}`}
                        </p>
                        <p className={styles.price}>
                          {formatPrice(product.price)}
                        </p>
                      </div>

                      <div className={styles.menuWrap} data-menu>
                        <button
                          type="button"
                          className={styles.more}
                          aria-label={`Options for ${product.name}`}
                          aria-expanded={menuId === product.id}
                          onClick={() =>
                            setMenuId(menuId === product.id ? null : product.id)
                          }
                        >
                          <Icon name="more" size={20} />
                        </button>

                        {menuId === product.id && (
                          <div className={styles.menu}>
                            <button
                              type="button"
                              className={styles.menuItem}
                              onClick={() => toggleAvailable(product)}
                            >
                              {product.available
                                ? "Mark as out of stock"
                                : "Mark as in stock"}
                            </button>
                            <button
                              type="button"
                              className={`${styles.menuItem} ${styles.menuDanger}`}
                              onClick={() => {
                                setMenuId(null);
                                setConfirmId(product.id);
                              }}
                            >
                              Delete product
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {confirmId === product.id && (
                      <div className={styles.confirm} role="alert">
                        <span>Delete this product?</span>
                        <div className={styles.confirmActions}>
                          <button
                            type="button"
                            className={styles.confirmCancel}
                            onClick={() => setConfirmId(null)}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className={styles.confirmDelete}
                            disabled={busyId === product.id}
                            onClick={() => removeProduct(product)}
                          >
                            {busyId === product.id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className={styles.bottom}>
                      <span
                        className={`${styles.pill} ${
                          paused
                            ? styles.pillOut
                            : product.available
                              ? styles.pillIn
                              : styles.pillOut
                        }`}
                      >
                        {paused
                          ? "Store paused"
                          : product.available
                            ? "In stock"
                            : "Out of stock"}
                      </span>
                      <Button
                        href={`/dashboard/products/${product.id}`}
                        size="compact"
                        variant="secondary"
                      >
                        Edit
                      </Button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </>
      )}
    </>
  );
}
