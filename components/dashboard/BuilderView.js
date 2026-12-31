"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import StoreLoader from "@/components/loader/StoreLoader";
import { api, uploadPhoto } from "@/lib/api";
import { useData } from "@/lib/cache";
import { resizeImage } from "@/lib/productImage";
import { SECTION_TYPES, sectionsFor } from "@/lib/storeBrand";
import StorePreview from "./StorePreview";
import styles from "./AppearanceView.module.scss";
import own from "./BuilderView.module.scss";

const LOADERS = [
  ["", "Ring"],
  ["pulse", "Pulse"],
  ["bounce", "Bounce"],
  ["bar", "Line"],
];

const HEADERS = [
  ["", "Logo on the left"],
  ["center", "Logo in the middle"],
];

// which fields each kind of section has
const FIELDS = {
  hero: ["title", "text", "button", "image"],
  products: ["title"],
  featured: ["title", "products"],
  story: ["title", "text", "image"],
  gallery: ["title", "pictures"],
  text: ["title", "text"],
  faq: ["title", "questions"],
  reviews: ["title"],
  contact: ["title", "text"],
};

// these can be moved but never taken off the page
const KEPT = ["products", "reviews"];

const MAX_SECTIONS = 16;
const MAX_ITEMS = 8;

// a steady name for each block while it is being moved around
let nextId = 0;
const tag = (section) => ({ ...section, _id: ++nextId });
const untag = ({ _id, ...section }) => section;

export default function BuilderView({ store, plan }) {
  const [sections, setSections] = useState(() =>
    sectionsFor(store.theme ?? {}).map(tag),
  );
  const [header, setHeader] = useState(store.theme?.header ?? "");
  const [loader, setLoader] = useState(store.theme?.loader ?? "");
  const [open, setOpen] = useState(null);
  const [view, setView] = useState("design");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const products = useData("/products");
  const mine = (products.data ?? []).filter((p) => p.store_id === store.id);

  const theme = useMemo(
    () => ({
      ...(store.theme ?? {}),
      header,
      loader,
      sections: sections.map(untag),
    }),
    [store.theme, header, loader, sections],
  );
  const design = useMemo(
    () => ({
      name: store.name,
      color: store.brand_color,
      logoUrl: store.logo_url,
      theme,
      plan: "business",
    }),
    [store.name, store.brand_color, store.logo_url, theme],
  );

  function touch(change) {
    setSections(change);
    setSaved(false);
  }

  const set = (id, patch) =>
    touch((list) => list.map((s) => (s._id === id ? { ...s, ...patch } : s)));

  function move(index, by) {
    touch((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function add(type) {
    const section = tag({ type });
    // above the reviews and contact blocks, where new content usually goes
    touch((list) => {
      const end = list.findIndex((s) => ["reviews", "contact"].includes(s.type));
      const at = end < 0 ? list.length : end;
      return [...list.slice(0, at), section, ...list.slice(at)];
    });
    setOpen(section._id);
  }

  async function upload(event, done) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image.");
      return;
    }
    setError("");
    setBusy("upload");
    try {
      done(await uploadPhoto(store.id, await resizeImage(file, 1600)));
    } catch (problem) {
      setError(problem.message || "We couldn’t upload that image.");
    }
    setBusy("");
  }

  async function save(next) {
    setBusy("save");
    setError("");
    setSaved(false);
    try {
      await api(`/stores/${store.id}`, {
        method: "PATCH",
        body: { theme: next },
      });
      setSaved(true);
    } catch (problem) {
      setError(problem.message);
    }
    setBusy("");
  }

  const topBar = (
    <div className={styles.topbar}>
      <Link
        href={`/dashboard/profile/store/${store.slug}`}
        className={styles.back}
        aria-label="Go back"
      >
        <Icon name="back" size={24} />
      </Link>
      <h1 className={styles.heading}>Website builder</h1>
    </div>
  );

  if (plan !== "business") {
    return (
      <>
        {topBar}
        <section className={styles.lockCard}>
          <p className={styles.lockTitle}>Build your own website</p>
          <p className={styles.lockText}>
            Choose what goes on your page and in what order: banners, featured
            products, your story, pictures and questions. Add your own loading
            screen with your logo. Included in the Business plan.
          </p>
          <Button href="/pricing" size="large" full>
            See plans
          </Button>
        </section>
      </>
    );
  }

  const imageField = (value, done, label) => (
    <div className={own.image}>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" />
      )}
      <label className={styles.upload}>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className={styles.fileInput}
          aria-label={label}
          disabled={busy !== ""}
          onChange={(e) => upload(e, done)}
        />
        {value ? "Change picture" : label}
      </label>
      {value && (
        <button type="button" className={styles.remove} onClick={() => done("")}>
          Remove
        </button>
      )}
    </div>
  );

  function fields(section) {
    const items = section.items ?? [];
    const setItem = (i, patch) =>
      set(section._id, {
        items: items.map((item, j) => (j === i ? { ...item, ...patch } : item)),
      });
    const dropItem = (i) =>
      set(section._id, { items: items.filter((_, j) => j !== i) });

    return FIELDS[section.type].map((field) => {
      if (field === "image") {
        return (
          <div key={field}>
            {imageField(
              section.image,
              (url) => set(section._id, { image: url }),
              "Add picture",
            )}
          </div>
        );
      }
      if (field === "pictures") {
        return (
          <div key={field} className={own.stack}>
            {items.map((item, i) => (
              <div key={item.image} className={own.image}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt="" />
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => dropItem(i)}
                >
                  Remove
                </button>
              </div>
            ))}
            {items.length < MAX_ITEMS &&
              imageField(
                "",
                (url) => set(section._id, { items: [...items, { image: url }] }),
                "Add a picture",
              )}
          </div>
        );
      }
      if (field === "questions") {
        return (
          <div key={field} className={own.stack}>
            {items.map((item, i) => (
              <div key={i} className={own.question}>
                <input
                  className={styles.input}
                  aria-label={`Question ${i + 1}`}
                  placeholder="Do you deliver outside town?"
                  value={item.title ?? ""}
                  maxLength={120}
                  onChange={(e) => setItem(i, { title: e.target.value })}
                />
                <textarea
                  className={styles.area}
                  aria-label={`Answer ${i + 1}`}
                  placeholder="Your answer"
                  value={item.text ?? ""}
                  maxLength={500}
                  onChange={(e) => setItem(i, { text: e.target.value })}
                />
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => dropItem(i)}
                >
                  Remove question
                </button>
              </div>
            ))}
            {items.length < MAX_ITEMS && (
              <button
                type="button"
                className={styles.remove}
                onClick={() => set(section._id, { items: [...items, {}] })}
              >
                Add a question
              </button>
            )}
          </div>
        );
      }
      if (field === "products") {
        const picked = section.products ?? [];
        return (
          <fieldset key={field} className={own.picks}>
            <legend className={styles.fieldLabel}>
              Pick up to {MAX_ITEMS}
            </legend>
            {mine.length === 0 && (
              <p className={styles.hint}>Add some products first.</p>
            )}
            {mine.map((p) => {
              const id = String(p.id);
              const on = picked.includes(id);
              return (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!on && picked.length >= MAX_ITEMS}
                    onChange={() =>
                      set(section._id, {
                        products: on
                          ? picked.filter((x) => x !== id)
                          : [...picked, id],
                      })
                    }
                  />
                  {p.name}
                </label>
              );
            })}
          </fieldset>
        );
      }
      const long = field === "text";
      const Field = long ? "textarea" : "input";
      const label = { title: "Heading", text: "Words", button: "Button label" }[
        field
      ];
      return (
        <label key={field} className={styles.choice}>
          <span className={styles.fieldLabel}>{label}</span>
          <Field
            className={long ? styles.area : styles.input}
            value={section[field] ?? ""}
            maxLength={long ? 1000 : field === "button" ? 30 : 80}
            onChange={(e) => set(section._id, { [field]: e.target.value })}
          />
        </label>
      );
    });
  }

  const choice = (label, options, value, pick) => (
    <div className={styles.choice}>
      <p className={styles.fieldLabel}>{label}</p>
      <div className={styles.segments} role="radiogroup" aria-label={label}>
        {options.map(([id, text]) => (
          <button
            key={text}
            type="button"
            role="radio"
            aria-checked={value === id}
            className={value === id ? styles.segmentOn : styles.segment}
            onClick={() => {
              pick(id);
              setSaved(false);
            }}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );

  const has = (type) => sections.some((s) => s.type === type);

  return (
    <div className={styles.editor} data-view={view}>
      <div className={styles.head}>
        {topBar}
        <div className={styles.tabs} role="tablist">
          {[
            ["design", "Build"],
            ["preview", "Preview"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              className={view === id ? styles.segmentOn : styles.segment}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) save(theme);
        }}
      >
        <Link
          href={`/dashboard/profile/store/${store.slug}/appearance`}
          className={styles.editing}
        >
          <Icon name="store" size={16} />
          <span className={styles.editingText}>
            Logo, colours and lettering
          </span>
          <Icon name="chev" size={16} />
        </Link>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Your page, top to bottom</h2>
          <ol className={own.list}>
            {sections.map((section, i) => {
              const type = SECTION_TYPES[section.type];
              const shown = open === section._id;
              return (
                <li
                  key={section._id}
                  className={section.hidden ? own.off : ""}
                >
                  <div className={own.row}>
                    <button
                      type="button"
                      className={own.name}
                      aria-expanded={shown}
                      onClick={() => setOpen(shown ? null : section._id)}
                    >
                      <b>{type.label}</b>
                      <span>
                        {section.hidden ? "Hidden" : section.title || type.hint}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={own.arrow}
                      aria-label={`Move ${type.label} up`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={own.arrow}
                      aria-label={`Move ${type.label} down`}
                      disabled={i === sections.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </button>
                  </div>
                  {shown && (
                    <div className={own.body}>
                      {fields(section)}
                      {!KEPT.includes(section.type) && (
                        <div className={styles.logoButtons}>
                          <button
                            type="button"
                            className={styles.remove}
                            onClick={() =>
                              set(section._id, { hidden: !section.hidden })
                            }
                          >
                            {section.hidden ? "Show" : "Hide"}
                          </button>
                          <button
                            type="button"
                            className={styles.remove}
                            onClick={() =>
                              touch((list) =>
                                list.filter((s) => s._id !== section._id),
                              )
                            }
                          >
                            Delete section
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {sections.length < MAX_SECTIONS && (
            <div className={own.add}>
              <p className={styles.fieldLabel}>Add a section</p>
              {Object.entries(SECTION_TYPES)
                // one catalogue and one review block are enough
                .filter(([id]) => !(KEPT.includes(id) && has(id)))
                .map(([id, type]) => (
                  <button key={id} type="button" onClick={() => add(id)}>
                    + {type.label}
                  </button>
                ))}
            </div>
          )}
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Header</h2>
          {choice("Where your logo sits", HEADERS, header, setHeader)}
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Loading screen</h2>
          <p className={styles.hint}>
            What buyers see while a page opens: your logo, moving the way you
            pick.
          </p>
          <div className={own.loader}>
            <StoreLoader
              full={false}
              brand={{
                plan: "business",
                loader,
                name: store.name,
                logoUrl: store.logo_url,
                color: store.brand_color || undefined,
              }}
            />
          </div>
          {choice("Movement", LOADERS, loader, setLoader)}
          {!store.logo_url && (
            <p className={styles.hint}>
              Upload a logo on the design page to see it here.
            </p>
          )}
        </section>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className={styles.success} role="status">
            Published. Your website shows the changes within a few seconds.
          </p>
        )}

        <Button type="submit" size="large" full disabled={busy !== ""}>
          {busy === "save"
            ? "Publishing..."
            : busy === "upload"
              ? "Uploading picture..."
              : "Publish website"}
        </Button>
        <Button
          size="large"
          variant="secondary"
          full
          disabled={busy !== ""}
          onClick={() => {
            const standard = { ...theme, sections: [] };
            setSections(sectionsFor(standard).map(tag));
            setHeader("");
            save({ ...standard, header: "" });
          }}
        >
          Go back to the standard page
        </Button>
      </form>

      <div className={styles.side}>
        <StorePreview slug={store.slug} design={design} />
      </div>
    </div>
  );
}
