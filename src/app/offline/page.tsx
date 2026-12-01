import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";

export default function OfflinePage() {
  return (
    <div className="min-h-dvh bg-cream flex items-center justify-center p-6">
      <Card className="max-w-md w-full text-center space-y-4 p-8">
        <div className="h-14 w-14 rounded-2xl bg-forest-700/10 text-forest-700 mx-auto flex items-center justify-center">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-forest-700">
          You’re currently offline
        </h1>
        <p className="text-sm text-ink-muted leading-relaxed">
          For your privacy, secret assignments, anonymous chats, and unrevealed Santa
          identities are never cached on your device. Reconnect to the internet and try again.
        </p>
        <Link href="/home" className="block pt-2">
          <Button className="w-full">Try Reconnecting</Button>
        </Link>
      </Card>
    </div>
  );
}

