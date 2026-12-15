import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/navigation/logo";

export const metadata: Metadata = { title: "Terms and privacy" };

/** Plain-language terms and privacy notice for a small, invite-only learning site. */
export default function LegalPage() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <Logo />
      </header>
      <main className="mx-auto max-w-3xl space-y-10 px-4 py-10 sm:px-6">
        <section id="terms" className="scroll-mt-6 space-y-3">
          <h1 className="text-3xl font-black">Terms of use</h1>
          <p>Shino IELTS is a personal, invite-only practice site. It is not a commercial service and does not sell anything.</p>
          <p>
            All tests, questions and model answers are original practice written for this site. Scores and bands are estimates for practice, not official IELTS results, and must not be presented as such.
          </p>
          <p>
            IELTS is a registered trademark of the British Council, IDP IELTS and Cambridge University Press &amp; Assessment. This site is independent and is not affiliated with or endorsed by them.
          </p>
          <p>Please do not share your invite code or account. An administrator can remove accounts that misuse the site.</p>
        </section>
        <section id="privacy" className="scroll-mt-6 space-y-3">
          <h2 className="text-2xl font-black">Privacy notice</h2>
          <p>We store your email, display name, study goals, practice answers, essays, feedback and progress so the site can work. Data is kept in Supabase (Singapore region).</p>
          <p>
            When you ask for Writing or Speaking feedback, your essay or transcript is sent to Anthropic&apos;s Claude API. Speaking recordings are sent to Microsoft Azure Speech for transcription and pronunciation scores. Neither service uses API data to train its models by default.
          </p>
          <p>Speaking practice is not open yet. Before it opens, this notice will say how long recordings are kept. You can delete your whole account at any time from your profile; this removes your data from the database.</p>
        </section>
        <p>
          <Link href="/" className="font-bold text-blue underline underline-offset-4">Back to the home page</Link>
        </p>
      </main>
    </div>
  );
}
