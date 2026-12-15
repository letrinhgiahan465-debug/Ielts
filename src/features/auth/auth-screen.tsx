"use client";

import Link from "next/link";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { MascotSays } from "@/components/mascot/mascot-says";
import { Logo } from "@/components/navigation/logo";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { normalizeInviteCode } from "@/domain/auth/invite";

export interface AuthValues {
  name?: string;
  /** Register only. Sent as user metadata: signUp({ options: { data: { invite_code } } }). */
  inviteCode?: string;
  email: string;
  password: string;
}

interface AuthScreenProps {
  mode: "login" | "register";
  /** Supabase Auth Server Action (src/server/auth/actions.ts). Redirects on success. */
  onSubmit: (values: AuthValues) => Promise<{ error?: string; info?: string } | undefined>;
  /** Shown above the form, e.g. after an expired email link. */
  notice?: string;
}

type Errors = Partial<Record<"name" | "inviteCode" | "email" | "password" | "terms", string>>;

export { normalizeInviteCode };

function validate(mode: AuthScreenProps["mode"], v: AuthValues, terms: boolean): Errors {
  const errors: Errors = {};
  if (mode === "register" && !v.name?.trim()) errors.name = "Tell us what to call you.";
  if (mode === "register" && normalizeInviteCode(v.inviteCode ?? "").length !== 12)
    errors.inviteCode = "An invite code has 12 characters, for example ABCD-EFGH-JKLM.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.email = "That email does not look right, for example linh@gmail.com";
  if (v.password.length < 8) errors.password = "A password needs at least 8 characters.";
  if (mode === "register" && !terms) errors.terms = "Please accept the terms to create an account.";
  return errors;
}

export function AuthScreen({ mode, onSubmit, notice }: AuthScreenProps) {
  const isLogin = mode === "login";
  const [values, setValues] = useState<AuthValues>({ name: "", inviteCode: "", email: "", password: "" });
  const [terms, setTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "loading" | "info" | "error">("idle");
  const [serverMessage, setServerMessage] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(mode, values, terms);
    setErrors(found);
    if (Object.keys(found).length) return;
    setStatus("loading");
    const result = await onSubmit(values);
    // Success redirects; anything returned is a message to show.
    if (result?.error) {
      setServerMessage(result.error);
      setStatus("error");
    } else if (result?.info) {
      setServerMessage(result.info);
      setStatus("info");
    } else {
      setStatus("idle");
    }
  }

  const set = (key: keyof AuthValues) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));

  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Art panel: desktop only, so the form is first on phones */}
      <aside className="bg-paper relative hidden flex-col justify-between overflow-hidden bg-sky p-10 lg:flex">
        <Logo />
        <div className="max-w-md">
          <p className="ipa text-6xl font-bold text-blue/30">
            {isLogin ? "/wɛlˈkʌm bæk/" : "/həˈləʊ/"}
          </p>
          <h2 className="mt-2 text-4xl font-black">{isLogin ? "Your streak is waiting, nicely warm." : "Band 8.0 starts with one steady session."}</h2>
        </div>
        <MascotSays mood={isLogin ? "happy" : "cheer"} size={120}>
          {isLogin ? "Shall we review a few words today?" : "I'm Earl. Let's get your IELTS brewing!"}
        </MascotSays>
      </aside>

      <main className="flex flex-col px-4 py-6 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto my-auto w-full max-w-md py-10">
          <h1 className="text-3xl font-black">{isLogin ? "Sign in" : "Create an account"}</h1>
          <p className="mt-2 text-ink-muted">
            {isLogin ? "No account yet? " : "Already have an account? "}
            <Link href={isLogin ? "/register" : "/login"} className="font-bold text-blue underline-offset-4 hover:underline">
              {isLogin ? "Create one" : "Sign in"}
            </Link>
          </p>

          <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-5">
            {notice && status === "idle" && <Alert tone="warning" title={notice} />}
            {status === "error" && (
              <Alert tone="danger" title={isLogin ? "Could not sign in" : "Could not create the account"}>
                {serverMessage}
              </Alert>
            )}
            {status === "info" && <Alert tone="success" title={serverMessage} />}

            {!isLogin && (
              <Field label="Invite code" error={errors.inviteCode} hint="Shino IELTS is invite only for now." required>
                {(p) => (
                  <Input
                    {...p}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={values.inviteCode}
                    onChange={set("inviteCode")}
                    placeholder="ABCD-EFGH-JKLM"
                    className="tracking-wider uppercase"
                  />
                )}
              </Field>
            )}
            {!isLogin && (
              <Field label="Display name" error={errors.name} required>
                {(p) => <Input {...p} autoComplete="nickname" value={values.name} onChange={set("name")} placeholder="Linh" />}
              </Field>
            )}
            <Field label="Email" error={errors.email} required>
              {(p) => <Input {...p} type="email" inputMode="email" autoComplete="email" value={values.email} onChange={set("email")} placeholder="you@email.com" />}
            </Field>
            <Field
              label="Password"
              error={errors.password}
              hint={isLogin ? undefined : "At least 8 characters. Mix letters and numbers."}
              required
              labelAction={
                isLogin ? (
                  <Link href="/forgot-password" className="text-sm font-bold text-blue underline-offset-4 hover:underline">
                    Forgot password?
                  </Link>
                ) : undefined
              }
            >
              {(p) => (
                <div className="relative">
                  <Input
                    {...p}
                    type={showPassword ? "text" : "password"}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    value={values.password}
                    onChange={set("password")}
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:bg-sunken"
                  >
                    {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
              )}
            </Field>

            {!isLogin && (
              <div>
                <Checkbox
                  id="terms"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                  aria-invalid={errors.terms ? true : undefined}
                  label={
                    <>
                      I agree to the <Link href="/legal#terms" className="font-bold text-blue underline">terms</Link> and the{" "}
                      <Link href="/legal#privacy" className="font-bold text-blue underline">privacy notice</Link>.
                    </>
                  }
                />
                {errors.terms && <p className="text-sm font-semibold text-danger">{errors.terms}</p>}
              </div>
            )}

            <Button type="submit" size="lg" block disabled={status === "loading"}>
              {status === "loading" && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {status === "loading" ? "Working…" : isLogin ? "Sign in" : "Create account"}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
