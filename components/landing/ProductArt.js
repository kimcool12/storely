import styles from "./ProductArt.module.scss";

// Simple drawn products, so the examples need no photos.
const shapes = {
  powerbank: (
    <>
      <rect x="30" y="16" width="40" height="68" rx="10" />
      <rect className={styles.cut} x="42" y="24" width="16" height="4" rx="2" />
      <path className={styles.cut} d="M54 40 42 56h8l-4 14 14-19h-9z" />
    </>
  ),
  headphones: (
    <>
      <path className={styles.stroke} d="M24 62V48a26 26 0 0 1 52 0v14" />
      <rect x="17" y="54" width="18" height="28" rx="8" />
      <rect x="65" y="54" width="18" height="28" rx="8" />
    </>
  ),
  case: (
    <>
      <rect x="31" y="12" width="38" height="76" rx="11" />
      <rect className={styles.cut} x="37" y="19" width="14" height="18" rx="6" />
    </>
  ),
  speaker: (
    <>
      <rect x="28" y="14" width="44" height="72" rx="14" />
      <circle className={styles.cut} cx="50" cy="59" r="14" />
      <circle className={styles.cut} cx="50" cy="31" r="6" />
    </>
  ),
  shirt: (
    <path d="M36 18 16 30l8 18 9-4v40h34V44l9 4 8-18-20-12c-3 6-8 9-14 9s-11-3-14-9z" />
  ),
  bag: (
    <>
      <path className={styles.stroke} d="M37 40v-8a13 13 0 0 1 26 0v8" />
      <path d="M24 38h52l5 46H19z" />
    </>
  ),
  shoe: (
    <>
      <path d="M14 46c12 8 22 4 26-6l14 14c8 8 34 6 34 20H14z" />
      <rect x="14" y="76" width="74" height="7" rx="3.5" />
    </>
  ),
  jar: (
    <>
      <rect x="36" y="14" width="28" height="12" rx="4" />
      <rect x="28" y="28" width="44" height="58" rx="12" />
      <rect className={styles.cut} x="36" y="48" width="28" height="18" rx="4" />
    </>
  ),
};

export default function ProductArt({ kind }) {
  return (
    <span className={`${styles.art} ${styles[kind]}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {shapes[kind]}
      </svg>
    </span>
  );
}
