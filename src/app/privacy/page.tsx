import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/primitives";

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-cream py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/" className="text-sm text-forest-700 font-medium hover:underline">
          ← Back to Tolaram Secret Santa
        </Link>
        <Card className="space-y-4 p-8">
          <div className="flex items-center gap-2 text-forest-700">
            <ShieldCheck className="h-6 w-6" />
            <h1 className="font-serif text-3xl font-bold">Privacy Policy</h1>
          </div>
          <p className="text-sm text-ink-muted">
            Effective Date: December 2026 · Built with Privacy-by-Design principles aligned with NDPA & GDPR best practices.
          </p>
          <div className="space-y-3 text-sm text-ink leading-relaxed">
            <h2 className="font-semibold text-base">1. Data Minimisation</h2>
            <p>
              We collect only the information needed to deliver your gifting circles: your display name, optional nickname/bio, currency, timezone, and the gift preferences or wishlist items you explicitly add.
            </p>
            <h2 className="font-semibold text-base">2. Secret Assignment & Messaging Confidentiality</h2>
            <p>
              Secret Santa assignments are generated server-side and restricted strictly to each participant’s assigned recipient. Anonymous messages never expose sender IDs, emails, or real names to unauthorised clients. Event organisers and platform administrators do not routinely access private anonymous conversations.
            </p>
            <h2 className="font-semibold text-base">3. Visibility Controls & Negative Preferences</h2>
            <p>
              Every wishlist item and preference has explicit visibility controls (Only Me, My Assigned Santa, or Event Participants). Items marked “Not for me” are never publicly displayed.
            </p>
            <h2 className="font-semibold text-base">4. Data Retention, Export & Deletion</h2>
            <p>
              Anonymous conversations are scheduled for cleanup 90 days after event completion. You may export your personal data as JSON or delete your account at any time from Profile → Privacy & Data.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}

