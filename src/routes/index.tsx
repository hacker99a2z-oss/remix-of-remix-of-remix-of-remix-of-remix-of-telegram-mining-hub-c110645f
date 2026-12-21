import { createFileRoute } from "@tanstack/react-router";
import { GameMap } from "@/components/GameMap";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Neno Mining" },
      { name: "description", content: "Neno Mining Telegram mini app" },
      { property: "og:title", content: "Neno Mining" },
      { property: "og:description", content: "Neno Mining Telegram mini app" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// Home keeps the draggable map behind the fixed profile, Neno balance and bottom tabs.
function Index() {
  return (
    <div
      data-testid="home-screen"
      className="fixed inset-0 overflow-hidden bg-background select-none"
    >
      <GameMap />
    </div>
  );
}
