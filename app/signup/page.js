"use client";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import Input from "@/components/ui/Input/Input";
import {
  AuthPage,
  AuthStep,
  AuthTopBar,
  AuthHeading,
  ProgressBar,
  GoogleButton,
  OrDivider,
  SwitchLink,
} from "@/components/auth/AuthParts";
import { createClient } from "@/lib/supabase/client";
import { slugify, cleanSlug } from "@/lib/slug";
import { toWhatsAppNumber } from "@/lib/phone";
import styles from "./page.module.scss";

const categories = ["Fashion", "Gadgets", "Food", "Beauty", "Other"];
const SITE = "storely.com";

function signUpMessage(error) {
  switch (error.code) {
    case "user_already_exists":
      return "An account with this email already exists. Log in instead.";
    case "weak_password":
      return "That password is too weak. Try a longer one.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a minute and try again.";
    default:
      return error.message;
  }
}

export default function SignUpPage() {
  const [supabase] = useState(() => createClient());
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // step 1
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);

  // step 2
  const [storeName, setStoreName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugCheck, setSlugCheck] = useState({ slug: "", taken: false });
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [fee, setFee] = useState("");

  // success screen
  const [copied, setCopied] = useState(false);

  // is this store link free? (waits 400ms after the seller stops typing)
  useEffect(() => {
    if (slug.length < 3) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("stores")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      if (!cancelled) setSlugCheck({ slug, taken: Boolean(data) });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, supabase]);

  const slugChecked = slugCheck.slug === slug;
  const slugTooShort = slug.length > 0 && slug.length < 3;
  const slugChecking = slug.length >= 3 && !slugChecked;
  const slugTaken = slugChecked && slugCheck.taken;
  const slugOk = slug.length >= 3 && slugChecked && !slugCheck.taken;

  let slugHint;
  let slugTone;
  if (slugTooShort) {
    slugHint = "Use at least 3 characters.";
  } else if (slugChecking) {
    slugHint = "Checking...";
  } else if (slugTaken) {
    slugHint = "This link is taken. Try another.";
    slugTone = "error";
  } else if (slugOk) {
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
    slugOk &&
    category !== "" &&
    city.trim() !== "" &&
    whatsappValid;

  function onStoreNameChange(value) {
    setStoreName(value);
    // keep the link in step with the name until the seller edits the link
    if (!slugTouched) setSlug(slugify(value));
  }

  function goTo(next) {
    setError("");
    setStep(next);
    window.scrollTo(0, 0);
  }

  async function handleStep1(e) {
    e.preventDefault();
    if (!step1Valid || busy) return;

    setBusy(true);
    setError("");

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() } },
    });

    setBusy(false);

    if (signUpError) {
      setError(signUpMessage(signUpError));
      return;
    }

    // no session means "Confirm email" is still on in Supabase
    if (!data.session) {
      setError("Check your email to confirm your account, then log in.");
      return;
    }

    goTo(2);
  }

  async function handleStep2(e) {
    e.preventDefault();
    if (!step2Valid || busy) return;

    setBusy(true);
    setError("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setBusy(false);
      setError("Your session expired. Please log in and try again.");
      return;
    }

    const { error: insertError } = await supabase.from("stores").insert({
      owner_id: user.id,
      name: storeName.trim(),
      slug,
      category,
      city: city.trim(),
      whatsapp_number: whatsappNumber,
      delivery_fee: Number(fee || 0),
    });

    setBusy(false);

    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "That link was just taken. Choose another."
          : "We couldn’t create your store. Please try again.",
      );
      return;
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
                setSlug(cleanSlug(e.target.value));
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

  return (
    <AuthPage>
      <AuthTopBar backHref="/" />
      <ProgressBar step={1} />
      <AuthStep key="account" onSubmit={handleStep1}>
        <AuthHeading
          title="Create your account"
          subtitle="Free to start. Storely is open to traders for now."
        />

        <GoogleButton>Sign up with Google</GoogleButton>
        <OrDivider />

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
            I agree to the Terms and Privacy Policy
          </span>
        </label>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <Button type="submit" size="large" full disabled={!step1Valid || busy}>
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
