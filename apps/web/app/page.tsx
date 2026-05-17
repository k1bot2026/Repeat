import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

/**
 * Placeholder homepage. Real content comes in TASK-020 (after ux-designer copy).
 */
export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="flex max-w-xl flex-col items-center gap-6 text-center">
        <h1 className="text-5xl font-bold tracking-tight">{t.app.title}</h1>
        <p className="text-xl text-muted-foreground">{t.app.tagline}</p>
        <div className="flex gap-4">
          <Button size="lg">{t.cta.getStarted}</Button>
          <Button variant="outline" size="lg">
            {t.cta.learnMore}
          </Button>
        </div>
      </div>
    </main>
  );
}
