import { createFileRoute } from "@tanstack/react-router";
import MachineShowcase from "@/components/showcase/MachineShowcase";

export const Route = createFileRoute("/machine")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "3D Mining Machine" },
      { name: "description", content: "3D mining machine with spinning fan, smoke chimney and water inlet pipe." },
      { property: "og:title", content: "3D Mining Machine" },
      { property: "og:description", content: "3D mining machine with spinning fan, smoke chimney and water inlet pipe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MachineShowcase,
});
