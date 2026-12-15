"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { MascotSays } from "@/components/mascot/mascot-says";
import { Logo } from "@/components/navigation/logo";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Result = { error?: string; info?: string } | undefined;

interface PasswordScreenProps {
  mode: "forgot" | "reset";
  onSubmit: (value: string) => Promise<Result>;
}

/** Forgot password (ask for a link) and reset password (choose a new one). */
export function PasswordScreen({ mode, onSubmit }: PasswordScreenProps) {
  const forgot = mode === "forgot";
  const [value, setValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [status, setStatus] = useState<"idle" | "loading" | "info" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (forgot && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setFieldError("That email does not look right, for example linh@gmail.com");
    if (!forgot && value.length < 8) return setFieldError("A password needs at least 8 characters.");
    if (!forgot && value !== confirm) return setFieldError("The two passwords do not match.");
    setFieldError(undefined);
    setStatus("loading");
    const res = await onSubmit(value);
    if (res?.error) {
      setMessage(res.error);
      setStatus("error");
    } else if (res?.info) {
      setMessage(res.info);
      setStatus("info");
    } else setStatus("idle");
  }

  return (
    <main className="flex min-h-dvh flex-col bg-bg px-4 py-6 sm:px-10">
      <Logo />
      <div className="mx-auto my-auto w-full max-w-md py-10">
        <MascotSays mood={forgot ? "thinking" : "happy"} size={84}>
          <h1 className="font-heading text-2xl font-black">{forgot ? "Forgot your password?" : "Set a new password"}</h1>
        </MascotSays>
        <p className="mt-3 text-ink-muted">
          {forgot ? "Enter the email you sign in with. We will send a link to reset your password." : "Choose a new password for your account."}
        </p>
        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-5">
          {status === "error" && <Alert tone="danger" title={message} />}
          {status === "info" && <Alert tone="success" title={message} />}
          {forgot ? (
            <Field label="Email" error={fieldError} required>
              {(p) => <Input {...p} type="email" inputMode="email" autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} />}
            </Field>
          ) : (
            <>
              <Field label="New password" hint="At least 8 characters. Mix letters and numbers." error={fieldError} required>
                {(p) => <Input {...p} type="password" autoComplete="new-password" value={value} onChange={(e) => setValue(e.target.value)} />}
              </Field>
              <Field label="Repeat the new password" required>
                {(p) => <Input {...p} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
              </Field>
            </>
          )}
          <Button type="submit" size="lg" block disabled={status === "loading"}>
            {status === "loading" && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {forgot ? "Send link" : "Save new password"}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-bold text-blue underline-offset-4 hover:underline">Back to sign in</Link>
        </p>
      </div>
    </main>
  );
}
