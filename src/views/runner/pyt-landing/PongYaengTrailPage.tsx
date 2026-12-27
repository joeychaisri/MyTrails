/**
 * Pong Yaeng Trail event landing — built on the shared Design System: Inter + Noto Sans
 * Thai, token colours only, the Tailwind type scale (plus the `mt-display` hero step),
 * shadcn primitives and the shared Logo. Replaced the hand-styled Anton version on
 * 25 Dec 2026 (old code: git history before that date).
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useEvent } from "@/hooks/data/useEvents";
import { PYT_EVENT_ID } from "@/data/mockData";
import { ArrowRight, Download, Facebook, Instagram, MapPin, Play, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Logo } from "../RunnerComponents";
import { cn } from "@/lib/utils";
import "./pyt-landing.css";

const FILM = import.meta.env.BASE_URL + "hero-film/";
const HERO_VIDEO = FILM + "pyt-hero.mp4";
const HERO_VIDEO_MOBILE = FILM + "pyt-hero-mobile.mp4";
const HERO_POSTER = FILM + "pyt-hero.webp";
const RACE_DATE = new Date("2027-10-16T06:00:00+07:00").getTime();

const NAV_LINKS = [
  ["#categories", "Categories"],
  ["#course", "Course"],
  ["#kit", "Race Kit"],
  ["#schedule", "Schedule"],
  ["#highlights", "Highlights"],
  ["#faq", "FAQ"],
] as const;

// ——— shared section pieces ———
function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary", className)}>
      <span className="h-2 w-2 rounded-full bg-primary" />
      {children}
    </div>
  );
}

function SectionTitle({ children, accent }: { children: React.ReactNode; accent: string }) {
  return (
    <h2 className="text-3xl font-bold leading-tight tracking-tight md:text-4xl">
      {children}
      <span className="text-primary">{accent}</span>
    </h2>
  );
}

function Lede({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">{children}</p>;
}

const Section = ({ id, className, children }: { id?: string; className?: string; children: React.ReactNode }) => (
  <section id={id} className={cn("mx-auto w-full max-w-7xl scroll-mt-20 px-5 py-16 md:px-8 md:py-24", className)}>
    {children}
  </section>
);

// ——— NAV: transparent over the hero, solid once scrolled ———
function PageNav({ solid }: { solid: boolean }) {
  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        solid ? "border-b bg-background/95 text-foreground backdrop-blur" : "pyt-nav-clear border-b border-transparent text-primary-foreground",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 md:px-8">
        <a href="#top" aria-label="MyTrails"><Logo /></a>
        <nav className="hidden items-center gap-7 text-sm font-medium lg:flex">
          {NAV_LINKS.map(([href, label]) => (
            <a key={href} href={href} className="opacity-80 transition-opacity hover:opacity-100">{label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          <span className="hidden text-xs font-semibold tracking-widest sm:inline">
            TH <span className="opacity-50">· EN</span>
          </span>
          <Button asChild><a href="#register">สมัครเลย</a></Button>
        </div>
      </div>
    </header>
  );
}

// ——— COUNTDOWN ———
function useCountdown(target: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, target - now);
  return [
    { n: Math.floor(diff / 86400000), l: "Days" },
    { n: Math.floor((diff / 3600000) % 24), l: "Hours" },
    { n: Math.floor((diff / 60000) % 60), l: "Min" },
    { n: Math.floor((diff / 1000) % 60), l: "Sec" },
  ];
}

function Countdown() {
  const cells = useCountdown(RACE_DATE);
  return (
    <div className="flex gap-2">
      {cells.map((c) => (
        <div key={c.l} className="pyt-glass min-w-16 rounded-md px-3 py-2 text-center">
          <div className="text-3xl font-bold leading-none tabular-nums">{String(c.n).padStart(2, "0")}</div>
          <div className="mt-1 text-xs font-medium uppercase tracking-wider opacity-70">{c.l}</div>
        </div>
      ))}
    </div>
  );
}

// ——— HERO ———
function Hero({ initialVideo = true }: { initialVideo?: boolean }) {
  const [hasVideo, setHasVideo] = useState(initialVideo);
  // One file per screen: the portrait cut on phones, the 16:9 cut everywhere else.
  const [src] = useState(() => (window.matchMedia?.("(max-width: 767px)").matches ? HERO_VIDEO_MOBILE : HERO_VIDEO));
  return (
    <div id="top" className="pyt-hero relative flex min-h-svh flex-col justify-end overflow-hidden text-primary-foreground">
      <div className="absolute inset-0">
        {hasVideo ? (
          <video autoPlay muted loop playsInline preload="auto" poster={HERO_POSTER} onError={() => setHasVideo(false)}
            className="h-full w-full object-cover">
            <source src={src} type="video/mp4" />
          </video>
        ) : (
          <img src={HERO_POSTER} alt="Pong Yaeng Trail" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="pyt-hero-scrim absolute inset-0" />

      <div className="relative mx-auto w-full max-w-7xl px-5 pb-10 pt-28 md:px-8 md:pb-14">
        <div className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest md:text-sm">
          <span className="h-px w-10 bg-primary" />
          Edition 12 · Pong Yaeng, Chiang Mai · 16–17 Oct 2027
        </div>
        <h1 className="mt-display">
          Pong Yaeng<br />Trail<span className="text-primary">.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-xl font-semibold md:text-2xl">
          เส้นทางเทรลในตำนาน · กลางขุนเขาและสายหมอกของโป่งแยง
        </p>

        <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <dl className="pyt-hairline grid grid-cols-2 gap-x-8 gap-y-4 border-t pt-5 md:flex md:flex-wrap">
              {[
                ["Race Weekend", "16–17 Oct 2027"],
                ["Location", "โป่งแยง · เชียงใหม่"],
                ["Distances", "20K · 45K · 70K · 100K · 160K"],
                ["UTMB Index", "100M · 6,660m D+"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-semibold uppercase tracking-widest opacity-70">{k}</dt>
                  <dd className="mt-1 text-base font-semibold md:text-lg">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg"><a href="#register">สมัครเลย <ArrowRight /></a></Button>
              <Button asChild size="lg" variant="outline" className="pyt-glass text-primary-foreground hover:text-primary-foreground">
                <a href="#highlights"><Play /> Watch the trailer</a>
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-2 lg:items-end">
            <span className="text-xs font-semibold uppercase tracking-widest opacity-80">Race weekend begins in</span>
            <Countdown />
          </div>
        </div>
      </div>
    </div>
  );
}

// ——— RACE CATEGORIES ———
type CatBadge = { kind: "popular" | "almost" | "qual"; label: string } | null;
const CATEGORIES: { dist: number; name: string; th: string; elev: string; cutoff: string; price: number; oldPrice: number; sold: number; capacity: number; badge: CatBadge; featured?: boolean }[] = [
  { dist: 20,  name: "Trail Sprint",  th: "วิ่งเทรลเริ่มต้น",   elev: "850m",   cutoff: "5h",  price: 1500, oldPrice: 1800, sold: 1240, capacity: 1500, badge: { kind: "popular", label: "Most Popular" } },
  { dist: 45,  name: "Half Mountain", th: "ระยะกลางสายภูเขา",   elev: "2,100m", cutoff: "12h", price: 2200, oldPrice: 2600, sold: 820,  capacity: 1000, badge: { kind: "almost",  label: "Almost Full" } },
  { dist: 70,  name: "Skyline Loop",  th: "เส้นทางคลาสสิก",      elev: "3,400m", cutoff: "18h", price: 2900, oldPrice: 3400, sold: 540,  capacity: 800,  badge: null, featured: true },
  { dist: 100, name: "Hundred Miler", th: "ระดับ Ultra",          elev: "4,800m", cutoff: "30h", price: 3800, oldPrice: 4200, sold: 380,  capacity: 500,  badge: { kind: "qual",    label: "UTMB Qualifier" } },
  { dist: 160, name: "The Beast",     th: "สายตัวจริงต้องลอง",   elev: "6,660m", cutoff: "44h", price: 4800, oldPrice: 5400, sold: 145,  capacity: 200,  badge: { kind: "qual",    label: "UTMB · 100M" } },
];

function CategoryBadge({ badge }: { badge: NonNullable<CatBadge> }) {
  if (badge.kind === "popular") return <Badge>{badge.label}</Badge>;
  if (badge.kind === "almost") return <Badge className="border-warning/40 bg-warning/15 text-warning-foreground hover:bg-warning/15">{badge.label}</Badge>;
  return <Badge variant="secondary">{badge.label}</Badge>;
}

function RaceCategories({ onPick }: { onPick: (dist: string) => void }) {
  // Seats move with real registrations; the rest of the card is page copy.
  const { data: event } = useEvent(PYT_EVENT_ID);
  const soldOf = (c: (typeof CATEGORIES)[number]) => event?.categories.find((x) => x.distance === c.dist)?.tickets.reduce((s, t) => s + t.sold, 0) ?? c.sold;
  return (
    <Section id="categories">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow>Race Categories</Eyebrow>
          <SectionTitle accent="ของคุณ">เลือกระยะ</SectionTitle>
          <Lede>5 ระยะ ตั้งแต่ 20 กิโลเมตรสำหรับมือใหม่ ไปจนถึง 160 กิโลเมตร UTMB qualifier</Lede>
        </div>
        <Button asChild variant="link" className="px-0"><a href="#register">ดูทั้งหมด <ArrowRight /></a></Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CATEGORIES.map((c) => (
          <article key={c.dist}
            className={cn(
              "flex flex-col gap-6 rounded-2xl border bg-card p-6 shadow-card transition-shadow hover:shadow-elevated",
              c.featured && "pyt-featured border-primary",
            )}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-4xl font-bold leading-none tracking-tight">
                  {c.dist}<span className="ml-1 text-lg font-semibold text-muted-foreground">KM</span>
                </div>
                <div className="mt-2 text-base font-semibold">{c.name}</div>
                <div className="text-sm text-muted-foreground">{c.th}</div>
              </div>
              {c.featured ? <Badge variant="outline" className="border-primary text-primary">Classic Route</Badge>
                : c.badge && <CategoryBadge badge={c.badge} />}
            </div>
            <dl className="grid grid-cols-3 gap-4 border-t pt-5">
              {[["Elevation", "+" + c.elev], ["Cut-off", c.cutoff], ["Start", "06:00"]].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{k}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <div>
              <div className="mb-2 flex justify-between text-xs">
                <span className="text-muted-foreground">Spots filled</span>
                <span className="font-semibold tabular-nums">{soldOf(c).toLocaleString()} / {c.capacity.toLocaleString()}</span>
              </div>
              <Progress value={(soldOf(c) / c.capacity) * 100} className="h-1.5" />
            </div>
            <div className="mt-auto flex items-end justify-between gap-4">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Early Bird</div>
                <div className="text-3xl font-bold leading-tight tabular-nums">฿{c.price.toLocaleString()}</div>
                <div className="text-xs text-muted-foreground line-through">฿{c.oldPrice.toLocaleString()}</div>
              </div>
              <Button asChild><a href="#register" onClick={() => onPick(String(c.dist))}>เลือกระยะนี้ <ArrowRight /></a></Button>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

// ——— COURSE ———
const COURSE_DATA: Record<string, { dPlus: string; highest: string; lowest: string; aid: number; cutoff: string; profile: string }> = {
  "20":  { dPlus: "850m",   highest: "1,180m", lowest: "620m", aid: 3,  cutoff: "5h",  profile: "M0,80 L100,70 L200,55 L300,40 L400,30 L500,45 L600,55 L700,70 L800,85" },
  "45":  { dPlus: "2,100m", highest: "1,420m", lowest: "580m", aid: 5,  cutoff: "12h", profile: "M0,85 L80,60 L160,40 L240,25 L320,38 L400,55 L480,30 L560,15 L640,40 L720,65 L800,85" },
  "70":  { dPlus: "3,400m", highest: "1,685m", lowest: "580m", aid: 8,  cutoff: "18h", profile: "M0,90 L40,75 L80,55 L120,30 L150,15 L180,28 L220,45 L260,40 L300,20 L340,35 L380,55 L420,40 L460,25 L500,8 L540,25 L580,42 L620,55 L660,50 L700,68 L740,80 L780,72 L800,90" },
  "100": { dPlus: "4,800m", highest: "1,820m", lowest: "560m", aid: 11, cutoff: "30h", profile: "M0,90 L40,70 L80,40 L120,15 L160,30 L200,55 L240,35 L280,10 L320,30 L360,55 L400,30 L440,5 L480,25 L520,50 L560,30 L600,15 L640,40 L680,60 L720,75 L760,82 L800,90" },
  "160": { dPlus: "6,660m", highest: "1,820m", lowest: "560m", aid: 14, cutoff: "44h", profile: "M0,90 L30,72 L60,50 L90,25 L120,5 L150,28 L180,52 L210,35 L240,12 L270,32 L300,55 L330,30 L360,8 L390,28 L420,50 L450,25 L480,5 L510,28 L540,50 L570,72 L600,55 L630,30 L660,55 L690,75 L720,60 L750,80 L800,90" },
};

const MARKERS = [
  { left: "13%", top: "80%", dot: "bg-background", lbl: "Start" },
  { left: "63%", top: "23%", dot: "bg-primary",    lbl: "Doi · 1,685m" },
  { left: "33%", top: "47%", dot: "bg-success",    lbl: "AID · 12K" },
  { left: "78%", top: "55%", dot: "bg-destructive", lbl: "MED · 38K" },
  { left: "33%", top: "78%", dot: "bg-primary",    lbl: "Finish" },
];

function CourseMap() {
  const [tab, setTab] = useState("70");
  const c = COURSE_DATA[tab];
  return (
    <Section id="course">
      <Eyebrow>Course &amp; Route</Eyebrow>
      <SectionTitle accent="ที่จะพิชิต">เส้นทาง</SectionTitle>
      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList>
          {Object.keys(COURSE_DATA).map((d) => <TabsTrigger key={d} value={d}>{d}K</TabsTrigger>)}
        </TabsList>
      </Tabs>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="pyt-map relative min-h-96 overflow-hidden rounded-2xl border text-primary-foreground lg:col-span-3 lg:min-h-[30rem]">
          <div className="pyt-map-bg absolute inset-0" />
          <div className="pyt-map-scrim absolute inset-0" />
          <Badge variant="secondary" className="absolute left-4 top-4 gap-2">
            <MapPin className="h-3 w-3 text-primary" /> Course · {tab}K · Pong Yaeng
          </Badge>
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 400" preserveAspectRatio="none" aria-hidden>
            <path d="M80,320 C160,260 200,220 260,200 C320,180 360,140 380,100 C400,60 460,80 500,140 C540,200 480,260 420,280 C360,300 280,290 200,310 C140,325 100,330 80,320 Z"
              fill="none" stroke="hsl(var(--primary))" strokeWidth="3" strokeDasharray="4 4" />
          </svg>
          {MARKERS.map((m) => (
            <div key={m.lbl} className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1" style={{ left: m.left, top: m.top }}>
              <span className={cn("h-3.5 w-3.5 rounded-full border-2 border-background shadow-card", m.dot)} />
              <span className="pyt-map-label whitespace-nowrap rounded-sm px-1.5 py-0.5 text-xs font-semibold">{m.lbl}</span>
            </div>
          ))}
          <div className="absolute bottom-4 right-4 flex gap-2">
            <Button size="sm" variant="secondary"><Download /> GPX</Button>
            <Button size="sm" variant="secondary">Open in Maps</Button>
          </div>
        </div>

        <div className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-card lg:col-span-2">
          <div>
            <Eyebrow className="mb-2">Elevation Profile · {tab}K</Eyebrow>
            <div className="text-2xl font-bold tabular-nums">+{c.dPlus} D+ / -{c.dPlus} D-</div>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            {[["Highest", c.highest], ["Lowest", c.lowest], ["Aid stations", String(c.aid)], ["Cut-off", c.cutoff]].map(([k, v]) => (
              <div key={k} className="rounded-md bg-muted p-3">
                <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{k}</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <svg className="h-36 w-full" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id="pytds-elev" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <path d={c.profile + " L800,100 L0,100 Z"} fill="url(#pytds-elev)" />
            <path d={c.profile} fill="none" stroke="hsl(var(--primary))" strokeWidth="2" />
            {[0, 1, 2, 3].map((i) => (
              <line key={i} x1={i * 200 + 100} y1="0" x2={i * 200 + 100} y2="100" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="2 2" />
            ))}
          </svg>
          <div className="flex flex-wrap gap-4 border-t pt-4 text-xs text-muted-foreground">
            {[["Route", "bg-primary"], ["Aid station", "bg-success"], ["Medical", "bg-destructive"], ["Start/Finish", "border bg-background"]].map(([l, cls]) => (
              <span key={l} className="inline-flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded-full", cls)} />{l}</span>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

// ——— RACE KIT ———
const KIT = [
  { name: "Finisher Tee",   th: "เสื้อเทคนิคสำหรับนักวิ่งทุกคน · UV protect", img: "https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=900&q=80", tag: "Race Kit", features: ["Tech fabric", "UPF 50+", "Sizes XS–3XL"], lg: true },
  { name: "Finisher Medal", th: "เหรียญสลักลายดอยภาคเหนือ",                    img: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?w=600&q=80", tag: "Finisher", features: ["Brass alloy", "70mm"] },
  { name: "BIB & Chip",     th: "เลข BIB พร้อมชิปจับเวลา",                     img: "https://images.unsplash.com/photo-1571008887538-b36bb32f4571?w=600&q=80", tag: "Bib",      features: ["RFID timing"] },
  { name: "Race Pack Bag",  th: "ถุงผ้าใบใหญ่สำหรับเก็บของฝาก",               img: "https://images.unsplash.com/photo-1622445275576-721325763afe?w=600&q=80", tag: "Souvenir", features: ["Cotton canvas"] },
  { name: "Buff Headwear",  th: "ผ้าบัฟลายเฉพาะรุ่น",                          img: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&q=80", tag: "Souvenir", features: ["UV print"] },
];

function RaceKit({ onZoom }: { onZoom: (src: string) => void }) {
  return (
    <Section id="kit">
      <Eyebrow>Race Kit &amp; Souvenirs</Eyebrow>
      <SectionTitle accent="คุณจะได้">สิ่งที่</SectionTitle>
      <Lede>รับ Race Pack ได้ที่จุดลงทะเบียนล่วงหน้า · 14–15 ต.ค. 2027 · The Memory Hill, Pong Yaeng</Lede>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {KIT.map((it) => (
          <button key={it.name} type="button" onClick={() => onZoom(it.img)}
            className={cn(
              "group flex flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-card transition-shadow hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              it.lg && "sm:col-span-2 lg:col-span-1 lg:row-span-2",
            )}>
            <div className={cn("relative w-full overflow-hidden", it.lg ? "aspect-[4/3] lg:aspect-auto lg:flex-1" : "aspect-[4/3]")}>
              <img src={it.img} alt={it.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
              <Badge variant="secondary" className="absolute left-3 top-3">{it.tag}</Badge>
              <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-secondary text-secondary-foreground"><ZoomIn className="h-4 w-4" /></span>
            </div>
            <div className="flex flex-col gap-1 p-5">
              <div className="text-base font-semibold">{it.name}</div>
              <div className="text-sm text-muted-foreground">{it.th}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {it.features.map((f) => <Badge key={f} variant="outline" className="font-medium text-muted-foreground">{f}</Badge>)}
              </div>
            </div>
          </button>
        ))}
      </div>
    </Section>
  );
}

// ——— SCHEDULE ———
type TlItem = { time: string; name: string; th: string; cutoff?: string; kind?: "start" | "award" };
const PRE_EVENT: TlItem[] = [
  { time: "10:00", name: "Race Pack Pickup opens",        th: "เปิดรับ Race Pack วันแรก" },
  { time: "14:00", name: "Course briefing · 100K & 160K", th: "ประชุมเส้นทาง · บังคับเข้าร่วม" },
  { time: "17:00", name: "Mandatory Gear Check",          th: "ตรวจอุปกรณ์บังคับ" },
  { time: "19:00", name: "Pasta Party",                   th: "งานเลี้ยงต้อนรับ" },
];
const RACE_DAY: TlItem[] = [
  { time: "04:00", name: "Start · 160K The Beast",     th: "ปล่อยตัว 160K", cutoff: "Cut-off 44h", kind: "start" },
  { time: "05:00", name: "Start · 100K Hundred Miler", th: "ปล่อยตัว 100K", cutoff: "Cut-off 30h", kind: "start" },
  { time: "06:00", name: "Start · 70K Skyline Loop",   th: "ปล่อยตัว 70K",  cutoff: "Cut-off 18h", kind: "start" },
  { time: "07:00", name: "Start · 45K Half Mountain",  th: "ปล่อยตัว 45K",  cutoff: "Cut-off 12h", kind: "start" },
  { time: "08:00", name: "Start · 20K Trail Sprint",   th: "ปล่อยตัว 20K",  cutoff: "Cut-off 5h",  kind: "start" },
  { time: "14:00", name: "Awards · 20K & 45K",         th: "พิธีมอบรางวัล", kind: "award" },
];

function Timeline({ title, sub, items }: { title: string; sub: string; items: TlItem[] }) {
  return (
    <div>
      <h3 className="text-2xl font-bold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
      <ol className="relative mt-7 space-y-6 border-l-2 pl-7">
        {items.map((it) => (
          <li key={it.time} className="relative">
            <span className={cn(
              "absolute -left-[2.2rem] top-1 h-3 w-3 rounded-full border-2 bg-card",
              it.kind === "start" && "border-primary bg-primary ring-4 ring-primary/15",
              it.kind === "award" && "border-success bg-success",
            )} />
            <div className={cn("text-xl font-bold leading-none tabular-nums", it.kind === "start" && "text-primary")}>{it.time}</div>
            <div className="mt-1.5 text-sm font-semibold">{it.name}</div>
            <div className="text-xs text-muted-foreground">{it.th}</div>
            {it.cutoff && <Badge className="mt-2 border-warning/40 bg-warning/15 text-warning-foreground hover:bg-warning/15">{it.cutoff}</Badge>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ScheduleSection() {
  return (
    <Section id="schedule">
      <Eyebrow>Event Schedule</Eyebrow>
      <SectionTitle accent="งาน">ตาราง</SectionTitle>
      <Lede>รับ Race Pack 14–15 ตุลาคม · แข่ง 16–17 ตุลาคม 2027 ปิดท้ายด้วยพิธีมอบรางวัล</Lede>
      <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-16">
        <Timeline title="Pre-event" sub="14–15 ต.ค. · The Memory Hill, Pong Yaeng" items={PRE_EVENT} />
        <Timeline title="Race Day" sub="16 ตุลาคม 2027 · Pong Yaeng Start Line" items={RACE_DAY} />
      </div>
    </Section>
  );
}

// ——— HIGHLIGHTS ———
const PHOTOS = [
  { src: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=1200&q=80", span: "col-span-2 row-span-2" },
  { src: "https://images.unsplash.com/photo-1551524559-8af4e6624178?w=900&q=80", span: "" },
  { src: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?w=900&q=80", span: "" },
  { src: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=900&q=80", span: "col-span-2" },
  { src: "https://images.unsplash.com/photo-1517649763962-0c623066013b?w=900&q=80", span: "row-span-2" },
  { src: "https://images.unsplash.com/photo-1530143584546-02191bc84eb5?w=900&q=80", span: "" },
  { src: "https://images.unsplash.com/photo-1502904550040-7534597429ae?w=900&q=80", span: "" },
];

function Highlights({ onZoom }: { onZoom: (src: string) => void }) {
  return (
    <Section id="highlights">
      <Eyebrow>Past Editions</Eyebrow>
      <SectionTitle accent="บนเส้นทางเดียวกัน">11 ปี </SectionTitle>
      <dl className="mt-8 grid grid-cols-2 gap-6 rounded-2xl bg-foreground p-6 text-background md:grid-cols-4 md:p-8">
        {[["5,820", "Runners · 2025"], ["28", "Nationalities"], ["98%", "Finish rate · 20K"], ["11", "Editions held"]].map(([v, k]) => (
          <div key={k}>
            <dd className="text-4xl font-bold leading-none tabular-nums text-primary">{v}</dd>
            <dt className="mt-2 text-xs font-medium uppercase tracking-wider opacity-70">{k}</dt>
          </div>
        ))}
      </dl>
      <div className="mt-6 grid auto-rows-[9rem] grid-cols-2 gap-2 md:auto-rows-[12.5rem] md:grid-cols-4">
        {PHOTOS.map((p, i) => (
          <button key={p.src} type="button" onClick={() => onZoom(p.src)} aria-label={`เปิดดูภาพที่ ${i + 1}`}
            className={cn("group relative overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", p.span)}>
            <img src={p.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
          </button>
        ))}
      </div>
    </Section>
  );
}

// ——— REGISTRATION ———
/** Hands what the runner typed here to the shared registration flow, with distance and ticket chosen. */
function Registration({ dist, onDist }: { dist: string; onDist: (dist: string) => void }) {
  const navigate = useNavigate();
  const { data: event } = useEvent(PYT_EVENT_ID);
  const [size, setSize] = useState("M"), [nat, setNat] = useState("TH");
  const race = CATEGORIES.find((c) => String(c.dist) === dist)!;
  const category = event?.categories.find((c) => String(c.distance) === dist), ticket = category?.tickets[0];
  const soldOut = Boolean(ticket && ticket.sold >= ticket.quantity);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), text = (k: string) => String(f.get(k) ?? "").trim();
    const thai = /[\u0E00-\u0E7F]/.test(text("firstName") + text("lastName"));
    navigate(`/events/${PYT_EVENT_ID}/register`, { state: {
      categoryId: category?.id, ticketId: ticket?.id,
      prefill: {
        ...(thai ? { firstNameTh: text("firstName"), lastNameTh: text("lastName") } : { firstName: text("firstName"), lastName: text("lastName") }),
        email: text("email"), phone: text("phone"), shirtSize: size, nationality: nat === "TH" ? "Thai" : "",
      },
    } });
    window.scrollTo(0, 0);
  };
  return (
    <div className="bg-muted">
      <Section id="register">
        <Eyebrow>Registration</Eyebrow>
        <SectionTitle accent="3 ขั้นตอน">สมัคร </SectionTitle>
        <Lede>Early Bird ปิดรับ 31 พฤษภาคม 2027 · ส่วนลด 18% สำหรับนักวิ่งกลุ่มแรก</Lede>
        <div className="mt-10 grid items-center gap-8 lg:grid-cols-5 lg:gap-16">
          <ol className="flex flex-col gap-4 lg:col-span-2">
            {[
              { n: 1, head: "เลือกระยะ",  body: "เลือกจาก 5 ระยะ — 20K ถึง 160K", active: true },
              { n: 2, head: "กรอกข้อมูล", body: "ชื่อ เพศ อายุ ไซส์เสื้อ Emergency contact และ ITRA index" },
              { n: 3, head: "ชำระเงิน",   body: "บัตรเครดิต / เดบิต หรือ QR PromptPay" },
            ].map((s) => (
              <li key={s.n} className={cn("flex gap-4 rounded-lg border bg-card p-4", s.active && "pyt-featured border-primary")}>
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-base font-semibold text-muted-foreground", s.active && "bg-primary text-primary-foreground")}>{s.n}</span>
                <div>
                  <div className="text-base font-semibold">{s.head}</div>
                  <div className="text-sm text-muted-foreground">{s.body}</div>
                </div>
              </li>
            ))}
          </ol>

          <form className="rounded-2xl border bg-card p-6 shadow-elevated md:p-8 lg:col-span-3" onSubmit={submit}>
            <h3 className="text-2xl font-bold">เริ่มสมัครเลย</h3>
            <p className="mt-1 text-sm text-muted-foreground">กรอกข้อมูลพื้นฐาน 30 วินาที ที่เหลือทำต่อในขั้นถัดไปได้</p>
            <div className="mt-6 grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="pyt-dist">ระยะที่เลือก</Label>
                <Select value={dist} onValueChange={onDist}>
                  <SelectTrigger id="pyt-dist"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.dist} value={String(c.dist)}>{c.dist}K · {c.name} · ฿{c.price.toLocaleString()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2"><Label htmlFor="pyt-fn">ชื่อ</Label><Input id="pyt-fn" name="firstName" placeholder="สมชาย" /></div>
                <div className="grid gap-2"><Label htmlFor="pyt-ln">นามสกุล</Label><Input id="pyt-ln" name="lastName" placeholder="ใจดี" /></div>
                <div className="grid gap-2"><Label htmlFor="pyt-em">อีเมล</Label><Input id="pyt-em" name="email" type="email" placeholder="you@example.com" /></div>
                <div className="grid gap-2"><Label htmlFor="pyt-ph">เบอร์โทร</Label><Input id="pyt-ph" name="phone" placeholder="08X-XXX-XXXX" /></div>
                <div className="grid gap-2">
                  <Label htmlFor="pyt-size">ไซส์เสื้อ</Label>
                  <Select value={size} onValueChange={setSize}>
                    <SelectTrigger id="pyt-size"><SelectValue /></SelectTrigger>
                    <SelectContent>{["XS", "S", "M", "L", "XL", "2XL"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="pyt-nat">สัญชาติ</Label>
                  <Select value={nat} onValueChange={setNat}>
                    <SelectTrigger id="pyt-nat"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="TH">ไทย (TH)</SelectItem><SelectItem value="OTHER">Other</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2 rounded-lg bg-muted p-4">
              <span className="mr-1 text-xs font-semibold">ช่องทางชำระ</span>
              {["PromptPay QR", "บัตรเครดิต / เดบิต"].map((p) => (
                <Badge key={p} variant="outline" className="bg-card">{p}</Badge>
              ))}
            </div>
            <Button type="submit" size="lg" className="mt-5 w-full" disabled={soldOut}>{soldOut ? "ระยะนี้เต็มแล้ว" : <>ดำเนินการต่อ · ฿{race.price.toLocaleString()} <ArrowRight /></>}</Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">ราคายังไม่รวมค่าบริการ แสดงยอดรวมก่อนจ่าย</p>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              โดยการดำเนินการต่อ คุณยอมรับ <a href="#faq" className="text-primary underline-offset-4 hover:underline">ข้อตกลง</a> และ <Link to="/refund-policy" className="text-primary underline-offset-4 hover:underline">นโยบายคืนเงิน</Link>
            </p>
          </form>
        </div>
      </Section>
    </div>
  );
}

// ——— FAQ ———
const FAQ_DATA = [
  { q: "Cut-off time ของแต่ละระยะคือเท่าไร?", a: "20K · 5 ชั่วโมง / 45K · 12 ชั่วโมง / 70K · 18 ชั่วโมง / 100K · 30 ชั่วโมง / 160K · 44 ชั่วโมง — มี cut-off ระหว่างทางที่ aid station แต่ละจุด ดูรายละเอียดในคู่มือนักวิ่ง" },
  { q: "ถ้าสมัครแล้วยกเลิกได้ไหม นโยบายคืนเงินเป็นอย่างไร?", a: "แจ้งภายใน 12 เม.ย. 2027 คืน 100% หักค่าดำเนินการ ฿250 · ภายใน 31 ก.ค. 2027 คืน 70% · ภายใน 30 ก.ย. 2027 คืน 50% · หลังจากนั้นไม่คืนเงิน · ค่าระบบและค่ารับชำระไม่คืน · สามารถโอนสิทธิ์ให้ผู้อื่นได้จนถึง 21 วันก่อนงาน" },
  { q: "รับ Race Pack ได้วันไหน ฝากคนอื่นรับแทนได้ไหม?", a: "รับได้ 14–15 ต.ค. 2027 ที่ The Memory Hill, Pong Yaeng เวลา 10:00–20:00 · ฝากคนอื่นรับแทนได้โดยใช้สำเนาบัตรประชาชน + หนังสือมอบอำนาจ" },
  { q: "มีที่จอดรถและที่พักไหม?", a: "ที่จอดรถฟรีรองรับ 1,200 คันที่จุด Start · บริการ Shuttle จากตัวเมืองเชียงใหม่ · มีที่พักแบบเต็นท์ในงาน 800 บาท/คืน · โรงแรมพันธมิตรในเครือ Pong Yaeng ส่วนลด 15%" },
  { q: "เด็กอายุต่ำกว่า 18 สมัครได้ไหม?", a: "20K สมัครได้ตั้งแต่ 16 ปี (ต้องมีผู้ปกครองยินยอม) · 45K ขึ้นไปต้องอายุ 18 ปีขึ้นไป · 100K และ 160K ต้องอายุ 20 ปีขึ้นไป + มี ITRA index ขั้นต่ำ" },
  { q: "ถ้าฝนตกหรือมีพายุ จัดงานปกติไหม?", a: "งานจัดต่อเนื่องในสภาพอากาศปกติ · กรณี severe weather อาจมีการปรับเส้นทางหรือเลื่อน start time · หากต้องยกเลิกงาน เราจะคืนเงิน 70% ของค่าสมัคร" },
];

function FAQ() {
  return (
    <Section id="faq">
      <Eyebrow>FAQ</Eyebrow>
      <SectionTitle accent="พบบ่อย">คำถาม</SectionTitle>
      <Accordion type="single" collapsible defaultValue="faq-0" className="mt-8 max-w-3xl">
        {FAQ_DATA.map((it, i) => (
          <AccordionItem key={it.q} value={`faq-${i}`}>
            <AccordionTrigger className="text-left text-base font-semibold">{it.q}</AccordionTrigger>
            <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{it.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Section>
  );
}

// ——— SPONSORS ———
const SPONSOR_TIERS = [
  { tier: "Platinum",       cols: "grid-cols-2 md:grid-cols-3", size: "text-xl text-foreground", names: ["SALOMON", "HOKA", "TAILWIND"] },
  { tier: "Gold",           cols: "grid-cols-2 md:grid-cols-4", size: "text-lg",                 names: ["SUUNTO", "GARMIN", "BLACK DIAMOND", "UTMB INDEX"] },
  { tier: "Silver & Media", cols: "grid-cols-3 md:grid-cols-6", size: "text-sm",                 names: ["VIBRAM", "ULTIMATE", "NATHAN", "PETZL", "RUDY", "PEAK"] },
];

function TierHead({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
      {children}<span className="h-px flex-1 bg-border" />
    </div>
  );
}

function Sponsors() {
  return (
    <div className="bg-muted">
      <Section>
        <Eyebrow>Partners</Eyebrow>
        <SectionTitle accent="หลัก">ผู้สนับสนุน</SectionTitle>
        <div className="mt-8 space-y-8">
          <div>
            <TierHead>Title Sponsor</TierHead>
            <div className="grid place-items-center rounded-lg bg-foreground px-6 py-10 text-center text-2xl font-bold tracking-wider text-background md:text-3xl">
              <span>SINGHA <span className="text-primary">TRAIL</span> SERIES</span>
            </div>
          </div>
          {SPONSOR_TIERS.map((t) => (
            <div key={t.tier}>
              <TierHead>{t.tier}</TierHead>
              <div className={cn("grid gap-3", t.cols)}>
                {t.names.map((s) => (
                  <div key={s} className={cn("grid aspect-[2/1] place-items-center rounded-lg border bg-card p-3 text-center font-bold tracking-wide text-muted-foreground", t.size)}>{s}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

// ——— FOOTER ———
function PageFooter() {
  return (
    <footer className="pyt-footer bg-foreground text-background">
      <div className="mx-auto max-w-7xl px-5 pb-8 pt-14 md:px-8">
        <div className="pyt-hairline grid gap-10 border-b pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed opacity-70">เส้นทางเทรลในตำนาน กลางขุนเขาและสายหมอกของโป่งแยง · จัดต่อเนื่องเป็นปีที่ 12</p>
            <div className="mt-5 flex gap-2">
              <a href="#top" aria-label="Facebook" className="pyt-glass grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-primary"><Facebook className="h-4 w-4" /></a>
              <a href="#top" aria-label="Instagram" className="pyt-glass grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-primary"><Instagram className="h-4 w-4" /></a>
            </div>
          </div>
          {[
            { head: "Event", links: [["#categories", "Categories"], ["#course", "Course"], ["#schedule", "Schedule"], ["#kit", "Race Kit"]] },
            { head: "Support", links: [["#faq", "FAQ"], ["/refund-policy", "Refund policy"], ["#top", "Volunteer"], ["/refund-policy", "Contact"]] },
          ].map((col) => (
            <div key={col.head}>
              <h4 className="mb-4 text-xs font-semibold uppercase tracking-widest opacity-60">{col.head}</h4>
              <ul className="space-y-2.5 text-sm">
                {col.links.map(([href, label]) => <li key={label}>{href.startsWith("/") ? <Link to={href} className="opacity-85 transition-colors hover:text-primary hover:opacity-100">{label}</Link> : <a href={href} className="opacity-85 transition-colors hover:text-primary hover:opacity-100">{label}</a>}</li>)}
              </ul>
            </div>
          ))}
          <div>
            <h4 className="mb-4 text-xs font-semibold uppercase tracking-widest opacity-60">Newsletter</h4>
            <p className="mb-3 text-sm opacity-70">รับข่าว Early Bird ก่อนใคร</p>
            <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
              <Input type="email" placeholder="your@email.com" aria-label="อีเมล" className="pyt-footer-input" />
              <Button type="submit">Subscribe</Button>
            </form>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-6 text-xs opacity-60">
          <span>© 2026 Pong Yaeng Trail · Organized by Trail Events Co. · Powered by My Trails</span>
          <span><Link to="/pdpa" className="hover:underline">Privacy</Link> · <a href="#top" className="hover:underline">Terms</a></span>
        </div>
      </div>
    </footer>
  );
}

// ——— PAGE ———
/** `initialVideo={false}` pins the poster fallback for the catalog; the app renders prop-less. */
export default function PongYaengTrailPage({ initialVideo = true }: { initialVideo?: boolean } = {}) {
  const [zoom, setZoom] = useState<string | null>(null);
  const [dist, setDist] = useState("70");
  const [solidNav, setSolidNav] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      if (heroRef.current) setSolidNav(heroRef.current.getBoundingClientRect().bottom < 80);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="pyt-ds bg-background text-foreground">
      <PageNav solid={solidNav} />
      <div ref={heroRef}><Hero initialVideo={initialVideo} /></div>
      <RaceCategories onPick={setDist} />
      <CourseMap />
      <RaceKit onZoom={setZoom} />
      <ScheduleSection />
      <Highlights onZoom={setZoom} />
      <Registration dist={dist} onDist={setDist} />
      <FAQ />
      <Sponsors />
      <PageFooter />

      <Dialog open={!!zoom} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogContent className="max-w-4xl overflow-hidden p-0">
          <DialogTitle className="sr-only">ภาพขยาย</DialogTitle>
          {zoom && <img src={zoom.replace(/w=\d+/, "w=1600")} alt="" className="max-h-[85vh] w-full object-contain" />}
        </DialogContent>
      </Dialog>

      {solidNav && (
        <div className="fixed inset-x-4 bottom-4 z-40 md:hidden">
          <Button asChild size="lg" className="w-full shadow-elevated"><a href="#register">สมัครเลย · Register Now</a></Button>
        </div>
      )}
    </div>
  );
}
