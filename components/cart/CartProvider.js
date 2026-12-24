"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

const CartContext = createContext(null);
const STORAGE_KEY = "storely-carts";

export function CartProvider({ children }) {
  const [carts, setCarts] = useState({});
  const [loaded, setLoaded] = useState(false);

  // 1. on first load, read the saved carts
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setCarts(JSON.parse(saved));
    } catch {}
    setLoaded(true);
  }, []);

  // 2. every time the carts change, save them
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(carts));
    } catch {}
  }, [carts, loaded]);

  // bring saved items up to date with the store's current prices and stock
  const syncCart = useCallback((slug, products) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    setCarts((all) => {
      const items = all[slug];
      if (!items) return all;
      const next = items
        .filter((item) => byId.get(item.id)?.available)
        .map((item) => ({ ...item, ...byId.get(item.id) }));
      return { ...all, [slug]: next };
    });
  }, []);

  function getCart(slug) {
    return carts[slug] ?? [];
  }

  function getQty(slug, id) {
    return getCart(slug).find((item) => item.id === id)?.qty ?? 0;
  }

  function addToCart(product, qty, slug) {
    const items = getCart(slug);
    const existing = items.find((item) => item.id === product.id);

    const updated = existing
      ? items.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + qty } : item,
        )
      : [...items, { ...product, qty }];

    setCarts({ ...carts, [slug]: updated });
  }

  function updateQty(slug, id, change) {
    const updated = getCart(slug).map((item) =>
      item.id === id ? { ...item, qty: Math.max(1, item.qty + change) } : item,
    );
    setCarts({ ...carts, [slug]: updated });
  }

  function removeFromCart(slug, id) {
    const updated = getCart(slug).filter((item) => item.id !== id);
    const next = { ...carts };
    if (updated.length === 0) delete next[slug];
    else next[slug] = updated;
    setCarts(next);
  }

  function clearCart(slug) {
    const rest = { ...carts };
    delete rest[slug];
    setCarts(rest);
  }

  function getTotal(slug) {
    return getCart(slug).reduce((sum, item) => sum + item.price * item.qty, 0);
  }

  function getCount(slug) {
    return getCart(slug).reduce((sum, item) => sum + item.qty, 0);
  }

  return (
    <CartContext.Provider
      value={{
        getCart,
        syncCart,
        getQty,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        getTotal,
        getCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
