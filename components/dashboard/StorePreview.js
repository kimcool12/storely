"use client";
import { useEffect, useRef, useState } from "react";
import styles from "./StorePreview.module.scss";

const DEVICES = [
  { id: "phone", label: "Phone", width: 390 },
  { id: "computer", label: "Computer", width: 1280 },
];

// The real store page in a frame, redrawn with the unsaved choices.
export default function StorePreview({ slug, design }) {
  const frame = useRef(null);
  const box = useRef(null);
  const [device, setDevice] = useState("phone");
  const [ready, setReady] = useState(0); // goes up each time the frame loads
  const [room, setRoom] = useState({ width: 0, height: 0 });

  useEffect(() => {
    function onMessage(event) {
      if (
        event.origin === window.location.origin &&
        event.data?.type === "storely-preview-ready"
      ) {
        setReady((n) => n + 1);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    frame.current?.contentWindow?.postMessage(
      { type: "storely-design", design },
      window.location.origin,
    );
  }, [ready, design]);

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) =>
      setRoom({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const { width } = DEVICES.find((d) => d.id === device);
  // a wide page is shrunk to fit
  const scale = room.width ? Math.min(1, room.width / width) : 1;

  return (
    <div className={styles.preview}>
      <div className={styles.devices} role="radiogroup" aria-label="Screen">
        {DEVICES.map((d) => (
          <button
            key={d.id}
            type="button"
            role="radio"
            aria-checked={device === d.id}
            className={device === d.id ? styles.on : ""}
            onClick={() => setDevice(d.id)}
          >
            {d.label}
          </button>
        ))}
      </div>
      <div className={styles.box} ref={box}>
        <div
          className={styles.screen}
          style={{ width: width * scale, height: room.height }}
        >
          <iframe
            ref={frame}
            title="Your store"
            src={`/store/${slug}?preview=1`}
            style={{
              width,
              height: room.height / scale,
              transform: `scale(${scale})`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
