import Link from "next/link";
import { AudioLines, BookOpenText, Gem, Headphones, Mic, PenLine } from "lucide-react";
import { Mascot } from "@/components/mascot/mascot";
import { Logo } from "@/components/navigation/logo";
import { ThemeToggle } from "@/components/theme/theme";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const skills = [
  { icon: Headphones, title: "Listening", text: "Four parts and 40 questions in 30 minutes, scored the moment you finish.", tone: "bg-sky" },
  { icon: BookOpenText, title: "Reading", text: "Three Academic passages and 40 questions in 60 minutes, with every answer explained.", tone: "bg-mint" },
  { icon: PenLine, title: "Writing", text: "Task 1 and Task 2 with AI feedback on Task Response, Coherence, Lexical Resource and Grammar.", tone: "bg-butter" },
  { icon: Mic, title: "Speaking", text: "Parts 1 to 3 with a transcript, AI feedback and phoneme-level pronunciation scores.", tone: "bg-pink" },
];

const extras = [
  { icon: AudioLines, title: "IPA course", text: "All 44 sounds of English, minimal pairs and word stress, with the slips Vietnamese speakers make most." },
  { icon: Gem, title: "Academic vocabulary", text: "Words with IPA and Vietnamese meanings, reviewed just before you would forget them." },
];

const faqs = [
  {
    q: "Are the tests real IELTS papers?",
    a: "No. Every test is original practice written for Shino IELTS in the official format, and it says so on the page. Nothing is copied from Cambridge, IDP or the British Council.",
  },
  {
    q: "How accurate is the band score?",
    a: "Listening and Reading are marked against an answer key, then turned into an estimated band with a published reference table. Writing and Speaking bands come from AI feedback on the public criteria, so they are estimates. We check them against official sample answers and hide the number if it drifts too far.",
  },
  {
    q: "Do you score pronunciation?",
    a: "Yes, in the Speaking and IPA sections, with Microsoft Azure pronunciation assessment. It scores sounds, stress and fluency. It does not give an official IELTS band.",
  },
  {
    q: "Is it Academic or General Training?",
    a: "Academic first. Listening and Speaking are the same in both modules; General Training Reading and Writing sets come later.",
  },
];

export function LandingScreen() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <nav aria-label="About Shino IELTS" className="hidden items-center gap-6 font-heading font-bold text-ink-muted md:flex">
            <a href="#skills" className="hover:text-ink">Skills</a>
            <a href="#ipa" className="hover:text-ink">IPA</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }), "hidden sm:inline-flex")}>
              Sign in
            </Link>
            <Link href="/register" className={buttonVariants({ size: "md" })}>
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="bg-paper overflow-hidden bg-sky">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:py-20">
          <div>
            <Badge tone="pink" className="mb-4 text-sm">IELTS Academic · all four skills</Badge>
            <h1 className="text-[clamp(2.2rem,5vw,3.4rem)] font-black text-ink">
              Practise for band 8, one steady session at a time.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-ink-muted">
              Original practice tests in the real format, instant Listening and Reading scores, detailed feedback on Writing and Speaking, and an IPA course built for Vietnamese speakers.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href="/register" className={buttonVariants({ size: "lg" })}>
                Create an account
              </Link>
              <Link href="/login" className={buttonVariants({ size: "lg", variant: "secondary" })}>
                I already have one
              </Link>
            </div>
            <p className="mt-3 text-sm text-ink-muted">Invite only for now.</p>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="rotate-[1.5deg] rounded-panel border-2 border-line bg-surface p-6 pb-24 shadow-lift">
              <div className="flex items-center justify-between">
                <Badge tone="sky">IPA · Consonants</Badge>
                <span className="text-sm font-bold text-ink-muted">Sound 12 of 44</span>
              </div>
              <div className="mt-5 grid place-items-center rounded-card bg-sunken py-8">
                <p className="ipa text-6xl font-bold text-blue">/θ/</p>
                <p className="mt-2 font-heading text-lg font-extrabold">
                  <span className="ipa">think /θɪŋk/</span>
                </p>
              </div>
              <div className="mt-4 rounded-control bg-butter p-3 text-sm">
                <strong>Tip:</strong> /θ/ is not /t/. Put the tip of your tongue between your teeth and blow gently: <span className="ipa font-bold">three</span>, not <span className="ipa font-bold">tree</span>.
              </div>
            </div>
            <div className="absolute -bottom-10 -left-2 sm:-left-10">
              <Mascot mood="cheer" size={140} />
            </div>
          </div>
        </div>
      </section>

      <section id="skills" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-black">All four skills, in the format you will sit.</h2>
        <p className="mt-3 max-w-2xl text-ink-muted">Timings, question types and section lengths follow the published IELTS Academic format.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skills.map((skill) => (
            <div key={skill.title} className={cn("rounded-card p-5", skill.tone)}>
              <skill.icon className="size-7 text-ink" aria-hidden="true" />
              <h3 className="mt-3 text-xl font-black">{skill.title}</h3>
              <p className="mt-1 text-ink">{skill.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="ipa" className="scroll-mt-20 bg-mint">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-center">
          <div>
            <h2 className="text-3xl font-black">Pronunciation you can see.</h2>
            <p className="mt-3 text-ink-muted">Every word shows its IPA. Record yourself and see which sound or stress slipped.</p>
            <Mascot mood="thinking" size={120} className="mt-6" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {extras.map((e) => (
              <div key={e.title} className="rounded-card bg-surface p-5 shadow-sticker">
                <e.icon className="size-7 text-leaf" aria-hidden="true" />
                <h3 className="mt-3 text-xl font-black">{e.title}</h3>
                <p className="mt-1 text-ink">{e.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 bg-sunken">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-black">Questions</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-card border border-line bg-surface p-5 shadow-sticker">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-heading text-lg font-extrabold">
                  {f.q}
                  <span aria-hidden="true" className="text-2xl text-blue transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-ink-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo />
          <p>
            IELTS is a registered trademark of the British Council, IDP IELTS and Cambridge University Press &amp; Assessment. Shino IELTS is an independent practice site and is not affiliated with or endorsed by them.{" "}
            <Link href="/legal" className="font-bold underline underline-offset-4">Terms and privacy</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
