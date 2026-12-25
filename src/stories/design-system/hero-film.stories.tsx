import type { Meta, StoryObj } from "@storybook/react-vite";
import HeroFilm from "@/views/runner/HeroFilm";

// HeroFilm — the full-bleed film behind a runner hero (home page and event pages).
// It fills its positioned parent, swaps to a 9:16 cut on phones, pauses when scrolled
// out of view, and shows the poster only for reduced-motion or Save-Data visitors.
// Anatomy of a film hero: HeroFilm → scrim (Surfaces · "Media scrim") → eyebrow →
// one `.mt-display` headline (Typography · "Display") → primary Button.
// Files: public/hero-film/<name>.mp4 + <name>-mobile.mp4 with matching .webp posters.
const meta: Meta<typeof HeroFilm> = {
  title: "Design System/Components/HeroFilm",
  component: HeroFilm,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof HeroFilm>;

const scrim =
  "linear-gradient(180deg, hsl(var(--foreground) / .6) 0%, hsl(var(--foreground) / .1) 30%, hsl(var(--foreground) / .45) 65%, hsl(var(--foreground) / .92) 100%)";

export const FilmOnly: Story = {
  render: (args) => (
    <div className="relative h-[70vh] overflow-hidden bg-foreground">
      <HeroFilm {...args} />
    </div>
  ),
};

export const WithHeadline: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div className="relative flex h-[80vh] flex-col justify-end overflow-hidden bg-foreground text-primary-foreground">
      <HeroFilm />
      <div className="absolute inset-0" style={{ background: scrim }} />
      <div className="relative mx-auto w-full max-w-7xl px-5 pb-12 md:px-8">
        <div className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest">
          <span className="h-px w-10 bg-primary" />
          Pong Yaeng, Chiang Mai · 16–17 Oct 2027
        </div>
        <h1 className="mt-display">
          Pong Yaeng<br />Trail<span className="text-primary">.</span>
        </h1>
      </div>
    </div>
  ),
};
