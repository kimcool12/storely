"use client";
import { useEffect, useRef } from "react";

const SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export default function CaptchaBox({ onToken }) {
  const box = useRef(null);

  useEffect(() => {
    let id;
    function render() {
      if (id !== undefined || !window.turnstile || !box.current) return;
      id = window.turnstile.render(box.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
        callback: onToken,
        "expired-callback": () => onToken(""),
        "error-callback": () => onToken(""),
      });
    }

    let script = document.querySelector(`script[src="${SRC}"]`);
    if (!script && !window.turnstile) {
      script = document.createElement("script");
      script.src = SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    script?.addEventListener("load", render);
    render();

    return () => {
      script?.removeEventListener("load", render);
      if (id !== undefined) window.turnstile.remove(id);
    };
  }, [onToken]);

  return <div ref={box} />;
}
