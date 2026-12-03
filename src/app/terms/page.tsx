import Link from "next/link";
import { Card } from "@/components/ui/primitives";

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-cream py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/" className="text-sm text-forest-700 font-medium hover:underline">
          ← Back to Tolaram Secret Santa
        </Link>
        <Card className="space-y-4 p-8">
          <h1 className="font-serif text-3xl font-bold text-forest-700">Terms of Service</h1>
          <div className="space-y-3 text-sm text-ink leading-relaxed">
            <p>
              Welcome to Tolaram Secret Santa 2026. By creating an account or joining the exchange, you agree to treat other participants with respect and deliver your assigned Secret Santa gift on time.
            </p>
            <h2 className="font-semibold text-base">Community Conduct</h2>
            <p>
              Harassment, spam, impersonation, or sharing abusive content through anonymous chats, clues, or event memories is strictly prohibited and may result in account suspension.
            </p>
            <h2 className="font-semibold text-base">Gifting Responsibility</h2>
            <p>
              Likewise facilitates matching, discovery, and communication for your circles. Participants and organisers remain responsible for purchasing and delivering physical or digital gifts in accordance with their circle’s rules.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}

