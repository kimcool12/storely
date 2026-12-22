import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_FAILURES = 6;
const BLOCK_SECONDS = 3600;

function getIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "local";
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const email = String(body?.email ?? "").trim();
  const password = String(body?.password ?? "");
  if (!email || !password) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const ip = getIp(request);
  const admin = createAdminClient();

  // 1. is this IP already blocked?
  const { data: waiting, error: statusError } = await admin.rpc(
    "login_block_seconds",
    { p_ip: ip },
  );
  if (statusError) {
    console.error("login block check failed:", statusError);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
  if (waiting > 0) {
    return NextResponse.json(
      { error: "blocked", retryAfter: waiting },
      { status: 429 },
    );
  }

  // 2. try the login (this also sets the login cookies on success)
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (!error) {
    return NextResponse.json({ ok: true });
  }

  // 3. wrong email or password: count it
  if (error.code === "invalid_credentials") {
    const { data: failures } = await admin.rpc("record_login_failure", {
      p_ip: ip,
      p_email: email,
    });

    if (failures >= MAX_FAILURES) {
      return NextResponse.json(
        { error: "blocked", retryAfter: BLOCK_SECONDS },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: "invalid", attemptsLeft: MAX_FAILURES - failures },
      { status: 401 },
    );
  }

  // any other problem (for example an unconfirmed email) is not counted
  return NextResponse.json(
    { error: "auth", message: error.message },
    { status: 400 },
  );
}
