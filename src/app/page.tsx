import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { JoinCodeInlineForm } from "@/components/features/JoinCodeInlineForm";

const STEPS = [
  {
    icon: Compass,
    title: "1. Swipe Your Gift Vibe",
    desc: "Swipe quick gift cards so your Secret Santa knows exactly what you'll love—no awkward guessing.",
  },
  {
    icon: MessageCircle,
    title: "2. Chat Anonymously",
    desc: "Ask your recipient questions and reply to your own Secret Santa while identities stay 100% hidden.",
  },
  {
    icon: Search,
    title: "3. Trade Mystery Clues",
    desc: "Drop fun clues, play daily Christmas challenges, and submit your Secret Santa guess.",
  },
  {
    icon: Sparkles,
    title: "4. Christmas Grand Reveal",
    desc: "Unwrap your animated digital gift box when the countdown hits zero and share gift memories.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-cream text-ink">
      {/* Clean Minimal Navbar */}
      <header className="sticky top-0 z-30 bg-cream/90 backdrop-blur-md border-b border-forest-700/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-forest-700 text-festive-gold flex items-center justify-center shadow-soft">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <span className="font-serif text-xl font-bold tracking-tight text-forest-700 block leading-none">
                likewise.
              </span>
              <span className="text-[10px] uppercase tracking-widest text-festive-red font-semibold">
                Christmas Secret Santa 2026
              </span>
            </div>
          </Link>
          <Link href="/auth">
            <Button size="sm">Sign In</Button>
          </Link>
        </div>
      </header>

      {/* Focused Christmas Secret Santa Hero */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge tone="gold" className="px-3.5 py-1.5 text-xs">
              <Sparkles className="h-3.5 w-3.5" /> Secretly Yours — Christmas 2026
            </Badge>
            <h1 className="font-serif text-4xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-forest-700">
              Everyone has a secret.{" "}
              <span className="text-forest-500 italic">Yours comes with a gift.</span>
            </h1>
            <p className="text-base text-ink-muted max-w-lg leading-relaxed">
              Welcome to our Christmas Secret Santa! Sign in to discover your gift
              vibe, peek at your secret recipient, chat anonymously, and count down
              to the Grand Reveal.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link href="/auth">
                <Button size="lg" className="w-full sm:w-auto">
                  Sign In to Secret Santa <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/auth?mode=register">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  New Participant? Join Now
                </Button>
              </Link>
            </div>

            <div className="pt-2 max-w-md">
              <JoinCodeInlineForm />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-forest-500" />
                100% Secret Assignments
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-forest-500" />
                Private Anonymous Chat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart className="h-4 w-4 text-festive-red" />
                Less guessing. More gifting.
              </span>
            </div>
          </div>

          {/* Festive Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-[2rem] bg-forest-700 text-cream p-6 sm:p-7 shadow-elevated space-y-5 relative overflow-hidden">
              <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-festive-gold/15 blur-2xl" />
              <div className="flex items-center justify-between relative">
                <span className="text-xs uppercase tracking-widest text-festive-gold font-semibold">
                  🎄 Christmas Secret Mission
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                  Secretly Yours
                </span>
              </div>

              <div className="rounded-2xl bg-cream text-ink p-4 space-y-2 shadow-soft relative">
                <p className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                  Your Recipient’s Vibe
                </p>
                <p className="font-serif text-xl font-bold">The Explorer ✨</p>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Loves specialty coffee, sci-fi books, and weekend travel gear.
                  Asked to avoid strong fragrances.
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 p-4 space-y-1.5 border border-white/10 relative">
                <p className="text-[11px] uppercase tracking-wider text-festive-gold">
                  Anonymous Chat · Secret Santa
                </p>
                <p className="text-sm text-cream/95">
                  “Whole-bean medium roast or an insulated travel mug?”
                </p>
                <p className="text-xs text-cream/75 text-right">
                  “Whole-bean always wins! ☕”
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Simple 4-Step Christmas Journey */}
      <section className="py-14 bg-cream-beige/55 border-y border-forest-700/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-forest-500">
              How it works
            </p>
            <h2 className="font-serif text-3xl font-bold text-forest-700">
              Four simple steps to Christmas magic
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s) => {
              const Icon = s.icon;
              return (
                <Card key={s.title} className="space-y-2.5">
                  <div className="h-10 w-10 rounded-2xl bg-forest-700/10 text-forest-700 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-ink">{s.title}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">{s.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="bg-forest-700 text-cream py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-serif text-lg font-bold text-white">likewise.</span>{" "}
            <span className="text-cream/70">— Christmas Secret Santa 2026</span>
          </div>
          <div className="flex items-center gap-5 text-cream/85">
            <Link href="/privacy" className="hover:text-festive-gold">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-festive-gold">
              Terms
            </Link>
            <Link href="/auth" className="hover:text-festive-gold">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
