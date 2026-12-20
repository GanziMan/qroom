"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Turnstile } from "./Turnstile";

type TrialState = { status: "loading" } | { status: "ready"; user: User } | { status: "error"; message: string };

const TrialContext = createContext<TrialState>({ status: "loading" });
export const useTrialSession = () => useContext(TrialContext);

/**
 * Try-first flow: makes sure the visitor has a Supabase session. Signed-in hosts keep theirs;
 * everyone else gets an anonymous session (Turnstile-protected when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set).
 */
export function TrialSession({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TrialState>({ status: "loading" });
  const [needsCaptcha, setNeedsCaptcha] = useState(false);
  const hasCaptcha = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  const startAnonymous = useCallback(async (captchaToken?: string) => {
    const { data, error } = await supabaseBrowser().auth.signInAnonymously({ options: { captchaToken } });
    if (error || !data.user) {
      setState({ status: "error", message: "We couldn't start your free try. Please reload the page." });
      return;
    }
    setNeedsCaptcha(false);
    setState({ status: "ready", user: data.user });
  }, []);

  useEffect(() => {
    let cancelled = false;
    supabaseBrowser()
      .auth.getUser()
      .then(({ data }) => {
        if (cancelled) return;
        if (data.user) setState({ status: "ready", user: data.user });
        else if (hasCaptcha) setNeedsCaptcha(true);
        else void startAnonymous();
      });
    return () => {
      cancelled = true;
    };
  }, [hasCaptcha, startAnonymous]);

  return (
    <TrialContext.Provider value={state}>
      {needsCaptcha && <Turnstile onToken={(t) => void startAnonymous(t)} />}
      {children}
    </TrialContext.Provider>
  );
}
