"use client";
import { useEffect, useState } from "react";
import { SITE } from "@/lib/site";
import Link from "next/link";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import Input from "@/components/ui/Input/Input";
import TurnstileBox from "@/components/auth/TurnstileBox";
import CodeField from "@/components/auth/CodeField";
import {
  AuthPage,
  AuthStep,
  AuthTopBar,
  AuthHeading,
  ProgressBar,
  SwitchLink,
} from "@/components/auth/AuthParts";
import { api } from "@/lib/api";
import { slugify, cleanSlug } from "@/lib/slug";
import { toWhatsAppNumber } from "@/lib/phone";
import { PLAN_NAMES, STORE_LIMITS } from "@/lib/plans";
import styles from "./page.module.scss";

const NEEDS_CAPTCHA = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
const categories = ["Fashion", "Gadgets", "Food", "Beauty", "Other"];

export default function SignUpPage() {
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // step 1
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  // the emailed code, between step 1 and step 2
  const [token, setToken] = useState("");
  const [code, setCode] = useState("");

  // step 2
  const [storeName, setStoreName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugCheck, setSlugCheck] = useState({ slug: "", status: "idle" });
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [fee, setFee] = useState("");

  // plan limit reached
  const [limitPlan, setLimitPlan] = useState(null);

  // success screen
  const [copied, setCopied] = useState(false);

  // a logged-in trader goes straight to store setup,
  // unless their plan has no room for another store
  useEffect(() => {
    let cancelled = false;

    async function check() {
      let me;
      try {
        me = await api("/me");
      } catch {
        return; // not logged in: start at step 1
      }
      if (cancelled) return;

      const { plan } = me.user;
      if ((me.stores?.length ?? 0) >= STORE_LIMITS[plan]) setLimitPlan(plan);
      setStep(2);
    }

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  // is this store link free? (waits 400ms after the seller stops typing)
  useEffect(() => {
    if (slug.length < 3) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      let status = "error";
      try {
        const { available } = await api(`/slugs/${slug}`);
        status = available ? "free" : "taken";
      } catch {
        // timed out or no connection: status stays "error"
      }
      if (!cancelled) setSlugCheck({ slug, status });
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug]);

  const slugChecked = slugCheck.slug === slug;
  const slugTooShort = slug.length > 0 && slug.length < 3;
  const slugChecking = slug.length >= 3 && !slugChecked;
  const slugTaken = slugChecked && slugCheck.status === "taken";
  const slugFree = slugChecked && slugCheck.status === "free";
  const slugUnchecked = slugChecked && slugCheck.status === "error";
  // a failed check doesn't block you: the database refuses duplicates anyway
  const slugUsable = slug.length >= 3 && slugChecked && !slugTaken;

  let slugHint;
  let slugTone;
  if (slugTooShort) {
    slugHint = "Use at least 3 characters.";
  } else if (slugChecking) {
    slugHint = "Checking...";
  } else if (slugTaken) {
    slugHint = "This link is taken. Try another.";
    slugTone = "error";
  } else if (slugUnchecked) {
    slugHint = "Couldn’t check this link right now. You can still continue.";
  } else if (slugFree) {
    slugHint = "✓ This link is available";
    slugTone = "success";
  }

  const whatsappNumber = toWhatsAppNumber(whatsapp);
  const whatsappValid =
    whatsappNumber.length >= 12 && whatsappNumber.length <= 15;

  const step1Valid =
    fullName.trim() !== "" &&
    /\S+@\S+\.\S+/.test(email) &&
    password.length >= 8 &&
    agreed;

  const step2Valid =
    storeName.trim() !== "" &&
    slugUsable &&
    category !== "" &&
    city.trim() !== "" &&
    whatsappValid;

  function onStoreNameChange(value) {
    setStoreName(value);
    // keep the link in step with the name until the seller edits the link
    if (!slugTouched) setSlug(slugify(value).slice(0, 40));
  }

  function goTo(next) {
    setError("");
    setStep(next);
    window.scrollTo(0, 0);
  }

  async function handleStep1(e) {
    e.preventDefault();
    if (!step1Valid || (NEEDS_CAPTCHA && !captcha) || busy) return;

    setBusy(true);
    setError("");

    try {
      const sent = await api("/auth/signup", {
        method: "POST",
        body: {
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          captcha_token: captcha,
        },
      });
      setToken(sent.token);
      setCode("");
    } catch (problem) {
      setError(problem.message);
      return;
    } finally {
      setBusy(false);
      // each CAPTCHA token works once, so load a fresh box
      setCaptcha("");
      setCaptchaKey((k) => k + 1);
    }

    goTo("code");
  }

  async function handleCode(e) {
    e.preventDefault();
    if (code.length !== 6 || busy) return;

    setBusy(true);
    setError("");
    try {
      await api("/auth/verify", { method: "POST", body: { token, code } });
    } catch (problem) {
      setError(problem.message);
      return;
    } finally {
      setBusy(false);
    }

    goTo(2);
  }

  async function handleStep2(e) {
    e.preventDefault();
    if (!step2Valid || busy) return;

    setBusy(true);
    setError("");

    try {
      await api("/stores", {
        method: "POST",
        body: {
          name: storeName.trim(),
          slug,
          category,
          city: city.trim(),
          whatsapp_number: whatsappNumber,
          delivery_fee: Number(fee || 0),
        },
      });
    } catch (problem) {
      if (problem.code === "store_limit_reached") setLimitPlan("free");
      else setError(problem.message);
      return;
    } finally {
      setBusy(false);
    }

    goTo(3);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/store/${slug}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  function shareOnWhatsApp() {
    const url = `${window.location.origin}/store/${slug}`;
    const text = `Shop at ${storeName} on Storely: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  // ---------- store created ----------
  if (step === 3) {
    return (
      <AuthPage>
        <AuthTopBar />
        <AuthStep key="done">
          <div className={styles.success}>
            <div className={styles.successIcon}>
              <Icon name="check-success" size={36} />
            </div>
            <h1 className={styles.successTitle}>Your store is live</h1>
            <p className={styles.successText}>
              Share this link with your customers. Every order lands on your
              WhatsApp.
            </p>
          </div>

          <div className={styles.linkCard}>
            <p className={styles.linkLabel}>Your store link</p>
            <div className={styles.linkRow}>
              <span className={styles.linkText}>
                {SITE}/store/{slug}
              </span>
              <button
                type="button"
                className={styles.copyIcon}
                onClick={copyLink}
                aria-label="Copy store link"
              >
                <Icon name={copied ? "check-success" : "copy"} size={18} />
              </button>
            </div>
          </div>

          <div className={styles.shareButtons}>
            <Button
              variant="secondary"
              size="large"
              full
              onClick={shareOnWhatsApp}
            >
              Share on WhatsApp Status
            </Button>
            <Button variant="secondary" size="large" full onClick={copyLink}>
              {copied
                ? "Link copied"
                : "Copy link for Instagram, X or Telegram"}
            </Button>
          </div>

          <div className={styles.spacer} />

          <Button href="/dashboard" size="large" full>
            Go to my dashboard
          </Button>
        </AuthStep>
      </AuthPage>
    );
  }

  // ---------- confirm the email ----------
  if (step === "code") {
    return (
      <AuthPage>
        <AuthTopBar onBack={() => goTo(1)} />
        <ProgressBar step={1} />
        <AuthStep key="code" onSubmit={handleCode}>
          <AuthHeading
            title="Check your email"
            subtitle={`We sent a code to ${email.trim()}. It works for 10 minutes.`}
          />
          <CodeField token={token} value={code} onChange={setCode} />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button
            type="submit"
            size="large"
            full
            disabled={code.length !== 6 || busy}
          >
            {busy ? "Checking..." : "Confirm email"}
          </Button>
        </AuthStep>
      </AuthPage>
    );
  }

  // ---------- plan has no room for another store ----------
  if (step === 2 && limitPlan) {
    const limit = STORE_LIMITS[limitPlan];
    return (
      <AuthPage>
        <AuthTopBar backHref="/dashboard" />
        <AuthStep key="limit">
          <AuthHeading
            title="You’ve used all your stores"
            subtitle={`Your ${PLAN_NAMES[limitPlan]} plan includes ${limit} ${
              limit === 1 ? "store" : "stores"
            }. Upgrade to add more.`}
          />
          <div className={styles.spacer} />
          <Button href="/pricing" size="large" full>
            See plans
          </Button>
          <Button href="/dashboard" size="large" variant="secondary" full>
            Back to my dashboard
          </Button>
        </AuthStep>
      </AuthPage>
    );
  }

  // ---------- step 2: store setup ----------
  if (step === 2) {
    return (
      <AuthPage>
        <AuthTopBar onBack={() => goTo(1)} />
        <ProgressBar step={2} />
        <AuthStep key="store" onSubmit={handleStep2}>
          <AuthHeading
            title="Set up your store"
            subtitle="You can change all of this later."
          />

          <div className={styles.form}>
            <Input
              label="Store name"
              size="large"
              value={storeName}
              onChange={(e) => onStoreNameChange(e.target.value)}
              placeholder="e.g. Tunde’s Gadgets"
              autoComplete="organization"
            />

            <Input
              label="Your store link"
              size="large"
              prefix={`${SITE}/store/`}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(cleanSlug(e.target.value).slice(0, 40));
              }}
              placeholder="your-store-name"
              autoCapitalize="none"
              spellCheck={false}
              hint={slugHint}
              hintTone={slugTone}
            />

            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>What do you sell?</legend>
              <div
                className={styles.chips}
                role="radiogroup"
                aria-label="What do you sell?"
              >
                {categories.map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={category === item}
                    onClick={() => setCategory(item)}
                    className={`${styles.chip} ${category === item ? styles.chipActive : ""}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>

            <Input
              label="City"
              size="large"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Ibadan"
              autoComplete="address-level2"
            />

            <Input
              label="WhatsApp number for orders"
              size="large"
              type="tel"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="0803 000 0000"
              autoComplete="tel"
              hint="Buyers’ orders arrive on this number."
            />

            <Input
              label="Delivery fee"
              size="large"
              prefix="₦"
              inputMode="numeric"
              value={fee ? Number(fee).toLocaleString("en-NG") : ""}
              onChange={(e) =>
                setFee(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="2,000"
              hint="Added to every order. You can set it to 0."
            />
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <Button
            type="submit"
            size="large"
            full
            disabled={!step2Valid || busy}
          >
            {busy ? "Creating your store..." : "Create my store"}
          </Button>
        </AuthStep>
      </AuthPage>
    );
  }

  // ---------- step 1: account ----------
  return (
    <AuthPage>
      <AuthTopBar backHref="/" />
      <ProgressBar step={1} />
      <AuthStep key="account" onSubmit={handleStep1}>
        <AuthHeading
          title="Create your account"
          subtitle="Free to start. Storely is open to traders for now."
        />

        <div className={styles.form}>
          <Input
            label="Full name"
            size="large"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Tunde Adeyemi"
            autoComplete="name"
          />
          <Input
            label="Email"
            size="large"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
          <Input
            label="Password"
            size="large"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
        </div>

        <label className={styles.terms}>
          <input
            type="checkbox"
            className={styles.checkInput}
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <span className={styles.checkBox}>
            <Icon name="check-white" size={14} />
          </span>
          <span className={styles.termsText}>
            I agree to the{" "}
            <Link href="/terms" target="_blank">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank">
              Privacy Policy
            </Link>
          </span>
        </label>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <TurnstileBox key={captchaKey} onToken={setCaptcha} />

        <Button
          type="submit"
          size="large"
          full
          disabled={!step1Valid || (NEEDS_CAPTCHA && !captcha) || busy}
        >
          {busy ? "Creating your account..." : "Continue"}
        </Button>

        <SwitchLink
          text="Already have an account?"
          linkText="Log in"
          href="/login"
        />
      </AuthStep>
    </AuthPage>
  );
}
