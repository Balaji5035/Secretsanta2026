import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Heart,
  Lock,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { JoinCodeInlineForm } from "@/components/features/JoinCodeInlineForm";
import { SantaEmblem } from "@/components/features/ChristmasEffects";

const STEPS = [
  {
    icon: Compass,
    title: "1. Swipe Your Gift Vibe",
    desc: "Swipe quick gift cards so your Secret Santa knows what makes you smile—no awkward guessing.",
  },
  {
    icon: MessageCircle,
    title: "2. Chat Anonymously",
    desc: "Ask your recipient questions and reply to your Secret Santa while identities stay completely secret.",
  },
  {
    icon: Search,
    title: "3. Trade Mystery Clues",
    desc: "Drop playful clues, complete Christmas challenges, and submit your Secret Santa prediction.",
  },
  {
    icon: Sparkles,
    title: "4. Christmas Grand Reveal",
    desc: "Unwrap your animated gift box when the countdown hits zero and share festive memories.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-cream text-ink relative">
      {/* Festive Red & Snow Navbar */}
      <header className="sticky top-0 z-30 bg-forest-700 text-white shadow-soft">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <SantaEmblem size="sm" />
            <div>
              <span className="font-serif text-xl font-bold tracking-tight text-white block leading-none">
                Tolaram Secret Santa
              </span>
              <span className="text-[10px] uppercase tracking-widest text-festive-gold font-semibold">
                ❄ Christmas 2026 Celebration ❄
              </span>
            </div>
          </Link>
          <Link href="/auth">
            <Button variant="gold" size="sm">
              Sign In
            </Button>
          </Link>
        </div>
      </header>

      {/* Festive Hero Section */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-18 sm:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge tone="gold" className="px-3.5 py-1.5 text-xs">
              🎅 Tolaram Secret Santa — Christmas 2026
            </Badge>
            <h1 className="font-serif text-4xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-forest-700">
              Ho Ho Ho! Everyone has a secret.{" "}
              <span className="text-forest-500 italic">Yours comes with a gift.</span>
            </h1>
            <p className="text-base text-ink-muted max-w-lg leading-relaxed">
              Welcome to <strong>Tolaram Secret Santa 2026</strong>! Sign up to join the
              celebration, swipe your gift vibe, chat anonymously with your Santa, and
              count down together to our Christmas Grand Reveal.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link href="/auth?mode=register">
                <Button size="lg" className="w-full sm:w-auto">
                  🎅 Join as Participant <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/auth">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  Sign In (Participant / Admin)
                </Button>
              </Link>
            </div>

            <div className="pt-2 max-w-md">
              <JoinCodeInlineForm />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-forest-600" />
                Verified Secret Matching
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-forest-600" />
                Private Anonymous Chat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart className="h-4 w-4 text-festive-red" />
                Less guessing. More gifting.
              </span>
            </div>
          </div>

          {/* Santa Crimson Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-[2rem] bg-gradient-to-br from-forest-700 via-forest-800 to-forest-900 text-white p-6 sm:p-7 shadow-elevated space-y-5 relative overflow-hidden border-2 border-festive-gold/40">
              <div className="absolute -top-12 -right-12 text-8xl opacity-15 pointer-events-none select-none">
                🎅
              </div>
              <div className="flex items-center justify-between relative">
                <span className="text-xs uppercase tracking-widest text-festive-gold font-semibold">
                  🎄 Tolaram Secret Mission
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs">
                  ❄️ Snow & Magic
                </span>
              </div>

              <div className="rounded-2xl bg-cream text-ink p-4 space-y-2 shadow-soft relative">
                <p className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                  Your Secret Recipient’s Vibe
                </p>
                <p className="font-serif text-xl font-bold">The Cozy Collector ✨</p>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Loves specialty coffee, thoughtful books, and desk accessories.
                  Prefers practical gifts and asked to avoid strong perfumes.
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 p-4 space-y-1.5 border border-white/15 relative">
                <p className="text-[11px] uppercase tracking-wider text-festive-gold">
                  Anonymous Chat · Secret Santa 🎅
                </p>
                <p className="text-sm text-white/95">
                  “Ho ho ho! Do you prefer coffee beans or a thermal travel mug?”
                </p>
                <p className="text-xs text-white/80 text-right">
                  “Coffee beans always win! ☕🎄”
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Festive 4-Step Christmas Journey */}
      <section className="py-14 bg-cream-beige/70 border-y border-forest-700/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-forest-600">
              ❄️ How Tolaram Secret Santa Works
            </p>
            <h2 className="font-serif text-3xl font-bold text-forest-700">
              Four festive steps to Christmas joy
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

      <footer className="bg-forest-800 text-white py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-serif text-lg font-bold text-white">
              🎅 Tolaram Secret Santa
            </span>{" "}
            <span className="text-white/75">— Christmas 2026</span>
          </div>
          <div className="flex items-center gap-5 text-white/85">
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
