"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { GoogleG } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { SamplePaper } from "@/components/sample";
import { useStore } from "@/lib/store";

function SignInInner() {
  const { signIn, user, ready, authError, configured, missing, authBusy } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const [state, setState] = useState<"idle" | "opening" | "error">("idle");

  useEffect(() => {
    if (ready && user) router.replace(next);
  }, [ready, user, next, router]);

  const press = async () => {
    if (state === "opening") return;
    setState("opening");
    const ok = await signIn();
    if (ok) return; // the auth listener moves on to the next screen
    setState("error");
  };

  const busy = state === "opening" || authBusy;

  return (
    <main className="signin" id="main">
      <div className="signin__left">
        <div className="signin__logo">
          <Link href="/" aria-label="y-Paper home">
            <Logo height={34} />
          </Link>
        </div>

        <div className="signin__inner">
          <h1 className="signin__title">Welcome. Let&rsquo;s get your pen out.</h1>
          <p className="signin__lede">
            Sign in with Google. That is the only way in, so there is no password to remember.
          </p>

          <button
            type="button"
            className="btn btn-white signin__cta"
            onClick={press}
            aria-busy={busy}
            disabled={!configured}
          >
            {busy ? (
              <>
                <span className="signin__spinner" aria-hidden />
                Opening Google
              </>
            ) : (
              <>
                <GoogleG size={19} />
                Continue with Google
              </>
            )}
          </button>

          {!configured && (
            <p className="signin__error">
              Google sign-in is not connected in this deployment. Missing: {missing.join(", ")}. Add them in Vercel and
              redeploy: the page has to be built with them, because they are baked in at build time.
            </p>
          )}

          {authError && configured && authError !== "not-configured" && <p className="signin__error">{authError}</p>}

          {!authError && state === "error" && configured && (
            <p className="signin__error">We could not sign you in. Try again.</p>
          )}

          <p className="signin__rule">
            You get 5 credits every day. 1 credit is used for each corrected page. We only use your name and photo
            to say hello.
          </p>
        </div>
      </div>

      <aside className="signin__right" aria-hidden>
        <div className="signin__panel">
          <SamplePaper />
          <p className="signin__caption hand">see you inside</p>
        </div>
      </aside>
    </main>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>
      <SignInInner />
    </Suspense>
  );
}
