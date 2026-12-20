"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import Input from "@/components/ui/Input/Input";
import { createClient } from "@/lib/supabase/client";
import { imagePath, resizeImage } from "@/lib/productImage";
import styles from "./ProductForm.module.scss";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";

// change this list to whatever categories you want sellers to pick from
const CATEGORIES = [
  "Gadgets",
  "Accessories",
  "Audio",
  "Fashion",
  "Shirts",
  "Shoes",
  "Caps",
  "Food",
  "Beauty",
  "Other",
];

export default function ProductForm({ stores, product, initialSlug, atLimit }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const editing = Boolean(product);

  const activeStores = stores.filter((s) => s.active);
  const startStore = editing
    ? stores.find((s) => s.id === product.storeId)
    : (activeStores.find((s) => s.slug === initialSlug) ?? activeStores[0]);

  const [storeId, setStoreId] = useState(startStore?.id ?? "");
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [available, setAvailable] = useState(product?.available ?? true);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [newImage, setNewImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [limitHit, setLimitHit] = useState(false);

  const previewUrl = useMemo(
    () => (newImage ? URL.createObjectURL(newImage) : ""),
    [newImage],
  );
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const shownImage = previewUrl || imageUrl;
  const currentStore = stores.find((s) => s.id === storeId);
  const priceNumber = Number(price || 0);
  const valid =
    storeId !== "" && name.trim() !== "" && priceNumber > 0 && category !== "";
  const categoryOptions =
    CATEGORIES.includes(category) || category === ""
      ? CATEGORIES
      : [category, ...CATEGORIES];

  async function onPickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose a photo.");
      return;
    }

    try {
      setNewImage(await resizeImage(file));
      setError("");
    } catch {
      setError("We couldn’t read that photo. Try another one.");
    }
  }

  function removePhoto() {
    setNewImage(null);
    setImageUrl("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!valid || busy) return;

    setBusy(true);
    setError("");

    let nextUrl = imageUrl;
    let uploadedPath = null;

    if (newImage) {
      const path = `${storeId}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(path, newImage, { contentType: "image/jpeg" });

      if (uploadError) {
        setBusy(false);
        setError(
          isNetworkError(uploadError)
            ? NETWORK_MESSAGE
            : "We couldn’t upload the photo. Please try again.",
        );
        return;
      }

      uploadedPath = path;
      nextUrl = supabase.storage.from("product-images").getPublicUrl(path)
        .data.publicUrl;
    }

    const row = {
      name: name.trim(),
      price: priceNumber,
      category,
      description: description.trim(),
      available,
      image_url: nextUrl || null,
    };

    const { error: saveError } = editing
      ? await supabase.from("products").update(row).eq("id", product.id)
      : await supabase.from("products").insert({ ...row, store_id: storeId });

    if (saveError) {
      if (uploadedPath) {
        supabase.storage.from("product-images").remove([uploadedPath]);
      }
      setBusy(false);
      if (isNetworkError(saveError)) {
        setError(NETWORK_MESSAGE);
      } else if (saveError.message.includes("product_limit_reached")) {
        setLimitHit(true);
      } else {
        setError("We couldn’t save this product. Please try again.");
      }
      return;
    }

    // the old photo is no longer used
    if (editing && product.imageUrl && product.imageUrl !== nextUrl) {
      const old = imagePath(product.imageUrl);
      if (old) supabase.storage.from("product-images").remove([old]);
    }

    router.push("/dashboard/products");
    router.refresh();
  }

  const topBar = (
    <div className={styles.topbar}>
      <Link
        href="/dashboard/products"
        className={styles.back}
        aria-label="Go back"
      >
        <Icon name="back" size={24} />
      </Link>
      <h1 className={styles.heading}>
        {editing ? "Edit product" : "Add product"}
      </h1>
    </div>
  );

  if ((!editing && atLimit) || limitHit) {
    return (
      <>
        {topBar}
        <section className={styles.card}>
          <p className={styles.cardTitle}>You’ve reached your product limit</p>
          <p className={styles.cardText}>
            The Free plan includes 10 products. Upgrade to add more.
          </p>
          <Button href="/pricing" size="large" full>
            See plans
          </Button>
        </section>
      </>
    );
  }

  if (!editing && activeStores.length === 0) {
    return (
      <>
        {topBar}
        <section className={styles.card}>
          <p className={styles.cardTitle}>No active store</p>
          <p className={styles.cardText}>
            {stores.length === 0
              ? "Create a store first, then add products to it."
              : "Your stores are paused. Upgrade your plan to add products."}
          </p>
          <Button
            href={stores.length === 0 ? "/signup" : "/pricing"}
            size="large"
            full
          >
            {stores.length === 0 ? "Create my store" : "See plans"}
          </Button>
        </section>
      </>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {topBar}

      <label className={styles.adding}>
        <Icon name="store" size={16} />
        <span className={styles.addingText}>
          {editing ? "Editing in" : "Adding to"} {currentStore?.name}
        </span>
        {!editing && activeStores.length > 1 && (
          <>
            <Icon name="down" size={16} />
            <select
              className={styles.addingSelect}
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              aria-label="Store"
            >
              {activeStores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </>
        )}
      </label>

      <div className={styles.photoWrap}>
        <label
          className={`${styles.photo} ${shownImage ? styles.photoHas : ""}`}
        >
          <input
            type="file"
            accept="image/*"
            className={styles.fileInput}
            onChange={onPickPhoto}
          />
          {shownImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shownImage}
              alt="Product preview"
              className={styles.photoImg}
            />
          ) : (
            <>
              <Icon name="camera" size={28} />
              <span className={styles.photoTitle}>Add product photo</span>
              <span className={styles.photoHint}>
                Tap to take or choose a photo
              </span>
            </>
          )}
        </label>
        {shownImage && (
          <div className={styles.photoActions}>
            <span>Tap the photo to change it</span>
            <button
              type="button"
              className={styles.removePhoto}
              onClick={removePhoto}
            >
              Remove photo
            </button>
          </div>
        )}
      </div>

      <div className={styles.fields}>
        <Input
          label="Product name"
          size="large"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Power Bank"
          maxLength={80}
        />

        <Input
          label="Price"
          size="large"
          prefix="₦"
          inputMode="numeric"
          value={price ? Number(price).toLocaleString("en-NG") : ""}
          onChange={(e) =>
            setPrice(e.target.value.replace(/\D/g, "").slice(0, 7))
          }
          placeholder="0"
        />

        <div className={styles.field}>
          <label htmlFor="product-category" className={styles.label}>
            Category
          </label>
          <div className={styles.selectBox}>
            <select
              id="product-category"
              className={`${styles.select} ${category ? "" : styles.selectEmpty}`}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="" disabled>
                Choose a category
              </option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Icon name="down-grey" size={18} />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="product-description" className={styles.label}>
            Description (optional)
          </label>
          <textarea
            id="product-description"
            className={styles.textarea}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Size, colour, condition…"
            maxLength={500}
          />
        </div>

        <div className={styles.availability}>
          <div className={styles.availText}>
            <p className={styles.availTitle}>Available in store</p>
            <p className={styles.availSub}>Buyers can order this product</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={available}
            aria-label="Available in store"
            className={`${styles.switch} ${available ? styles.switchOn : ""}`}
            onClick={() => setAvailable(!available)}
          >
            <span className={styles.knob} />
          </button>
        </div>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <Button type="submit" size="large" full disabled={!valid || busy}>
        {busy ? "Saving..." : "Save product"}
      </Button>
      <Button href="/dashboard/products" size="large" variant="secondary" full>
        Cancel
      </Button>
    </form>
  );
}
