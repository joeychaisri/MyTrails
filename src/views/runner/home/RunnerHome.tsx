import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useEventsStore } from "@/contexts/EventsContext";
import { eventPhase, nextSalesOpenDate } from "@/lib/eventPhase";
import type { Event } from "@/data/mockData";
import heroImg from "@/assets/hero-trail.webp";
import { I } from "../RunnerComponents";
import { LanguageProvider, useLang, type Lang } from "../i18n";
import { provinceRegion } from "../runnerEvents";
import "../ds/runner-ds.css";

// Runner home (lab redesign) — built on the runner design system lifted from
// the Pong Yaeng landing. Everything shown is derived from the shared store:
// no invented counts, no dead links.

type Group = "open" | "soon" | "past";
type State = "open" | "almost" | "sold" | "closed" | "ongoing" | "upcoming" | "finished";

interface Race {
  event: Event;
  date: Date | null;
  group: Group;
  state: State;
  opensAt: Date | null;
  distances: number[];
  elevation: number;
  priceFrom: number;
  left: number;
  region: string;
}

const BUCKETS = [
  { id: "short", label: "<25", min: 0, max: 24.99, key: "rh.distShort" },
  { id: "mid", label: "25–49", min: 25, max: 49.99, key: "rh.distHalf" },
  { id: "long", label: "50–99", min: 50, max: 99.99, key: "rh.distLong" },
  { id: "ultra", label: "100+", min: 100, max: Infinity, key: "rh.distUltra" },
] as const;

const REGIONS = [
  { id: "all", key: "rh.regionAll" },
  { id: "north", key: "rh.regionNorth" },
  { id: "central", key: "rh.regionCentral" },
  { id: "south", key: "rh.regionSouth" },
] as const;

function toRace(event: Event, now: Date): Race {
  const parsed = event.date ? new Date(`${event.date}T00:00:00`) : null;
  const date = parsed && !isNaN(parsed.getTime()) ? parsed : null;
  const phase = eventPhase(event, now);
  const left = Math.max(0, event.capacity - event.sold);
  const soldOut = event.capacity > 0 && left === 0;

  let group: Group;
  let state: State;
  if (phase === "finished") { group = "past"; state = "finished"; }
  else if (phase === "ongoing") { group = "soon"; state = "ongoing"; }
  else if (soldOut) { group = "soon"; state = "sold"; }
  else if (phase === "registration_open") {
    group = "open";
    state = event.capacity > 0 && left / event.capacity <= 0.15 ? "almost" : "open";
  } else if (phase === "upcoming") { group = "soon"; state = "upcoming"; }
  else { group = "soon"; state = "closed"; }

  const prices = event.categories.flatMap((c) => c.tickets).map((t) => t.price);
  return {
    event, date, group, state,
    opensAt: state === "upcoming" ? nextSalesOpenDate(event, now) : null,
    distances: [...new Set(event.categories.map((c) => c.distance))].sort((a, b) => a - b),
    elevation: event.categories.reduce((m, c) => Math.max(m, c.elevation), 0),
    priceFrom: prices.length ? Math.min(...prices) : 0,
    left,
    region: provinceRegion(event.province),
  };
}

/** Day + short month in the UI language, always on the Gregorian calendar. */
function useDateParts() {
  const { locale } = useLang();
  return useMemo(() => {
    const greg = `${locale}-u-ca-gregory`;
    const month = new Intl.DateTimeFormat(greg, { month: "short" });
    const dayMonth = new Intl.DateTimeFormat(greg, { day: "numeric", month: "short" });
    return {
      day: (d: Date | null) => (d ? String(d.getDate()).padStart(2, "0") : "—"),
      month: (d: Date | null) => (d ? `${month.format(d)} ${d.getFullYear()}` : ""),
      dayMonth: (d: Date) => dayMonth.format(d),
    };
  }, [locale]);
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const raceTitle = (e: Event, lang: Lang) => (lang === "th" && e.titleTh ? e.titleTh : e.title);
const raceAltTitle = (e: Event, lang: Lang) => (lang === "th" && e.titleTh && e.titleTh !== e.title ? e.title : "");

// ————— NAV —————

function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="rd-lang" role="group" aria-label="Language">
      <button type="button" aria-pressed={lang === "th"} onClick={() => setLang("th")}>ไทย</button>
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
    </div>
  );
}

function BrandMark() {
  return (
    <span className="rd-logo">
      <span className="mark"><I name="mountain" size={20} /></span>
      My Trails
    </span>
  );
}

function Nav() {
  const { t } = useLang();
  return (
    <nav className="rd-nav">
      <div className="rd-nav-inner">
        <Link to="/" aria-label="My Trails"><BrandMark /></Link>
        <div className="links">
          <a href="#races">{t("rh.navRaces")}</a>
          <a href="#how">{t("rh.navHow")}</a>
          <Link to="/registration/lookup">{t("rh.navLookup")}</Link>
          <Link to="/organizer/login">{t("rh.navOrganizer")}</Link>
        </div>
        <div className="right">
          <LangToggle />
          <a href="#races" className="rd-btn rd-btn-orange sm hide-sm">{t("rh.navCta")}</a>
        </div>
      </div>
    </nav>
  );
}

// ————— HERO —————

function Countdown({ to }: { to: Date }) {
  const { t } = useLang();
  const now = useNow(1000);
  const ms = Math.max(0, to.getTime() - now.getTime());
  const cells = [
    { n: Math.floor(ms / 86_400_000), l: t("rh.days") },
    { n: Math.floor(ms / 3_600_000) % 24, l: t("rh.hours") },
    { n: Math.floor(ms / 60_000) % 60, l: t("rh.minutes") },
    { n: Math.floor(ms / 1000) % 60, l: t("rh.seconds") },
  ];
  return (
    <div className="rd-countdown" aria-hidden="true">
      {cells.map((c) => (
        <div className="cell" key={c.l}>
          <div className="n rd-num">{String(c.n).padStart(2, "0")}</div>
          <div className="l">{c.l}</div>
        </div>
      ))}
    </div>
  );
}

function Hero({ open, next }: { open: Race[]; next: Race | undefined }) {
  const { t, lang } = useLang();
  const fmt = useDateParts();
  const provinces = new Set(open.map((r) => r.event.province)).size;
  const dists = open.flatMap((r) => r.distances);
  const range = dists.length ? `${Math.min(...dists)}–${Math.max(...dists)}` : "—";

  return (
    <header className="rd-hero">
      {/* Media slot: swap this <img> for the home-page film (<video autoplay muted loop playsInline>) when footage is ready. */}
      <div className="media"><img src={heroImg} alt="" width={1920} height={1080} /></div>
      <div className="grad" />
      <div className="stage">
        <div className="eyebrow"><span className="line" />{t("rh.heroEyebrow")}</div>
        <h1 className="rd-display rd-latin">Run wild.<br />Run <span className="rd-accent">Thailand.</span></h1>
        <p className="th">{t("rh.heroSub")}</p>
        <div className="row">
          <div className="left">
            <div className="metas">
              <div className="meta">
                <div className="k">{t("rh.statOpen")}</div>
                <div className="v rd-num">{open.length}<small>{t("rh.unitRaces")}</small></div>
              </div>
              <div className="meta">
                <div className="k">{t("rh.statProvinces")}</div>
                <div className="v rd-num">{provinces}</div>
              </div>
              <div className="meta">
                <div className="k">{t("rh.statRange")}</div>
                <div className="v rd-num">{range}<small>{t("rh.unitKm")}</small></div>
              </div>
            </div>
            <div className="actions">
              <a href="#races" className="rd-btn rd-btn-orange">{t("rh.heroBrowse")}<I name="chevRight" size={18} /></a>
              <Link to="/registration/lookup" className="rd-btn rd-btn-ghost-light">{t("rh.heroLookup")}</Link>
            </div>
          </div>
          {next?.date && (
            <Link to={`/events/${next.event.id}/preview`} className="rd-next">
              <div className="lbl"><span className="dot" />{t("rh.nextLabel")}</div>
              <div>
                <div className="name">{raceTitle(next.event, lang)}</div>
                <div className="where">{fmt.day(next.date)} {fmt.month(next.date)} · {next.event.province}</div>
              </div>
              <Countdown to={next.date} />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

// ————— RACE CARD / ROW —————

function StatusPill({ race }: { race: Race }) {
  const { t } = useLang();
  const fmt = useDateParts();
  const map: Record<State, { cls: string; label: string }> = {
    open: { cls: "open", label: t("rh.statusOpen") },
    almost: { cls: "almost", label: t("rh.statusAlmost") },
    sold: { cls: "sold", label: t("rh.statusSold") },
    closed: { cls: "sold", label: t("rh.statusClosed") },
    ongoing: { cls: "open", label: t("rh.statusOngoing") },
    finished: { cls: "sold", label: t("rh.statusFinished") },
    upcoming: { cls: "almost", label: race.opensAt ? t("rh.opens", { date: fmt.dayMonth(race.opensAt) }) : t("rh.statusClosed") },
  };
  const s = map[race.state];
  return <span className={`rd-pill ${s.cls}`}>{s.label}</span>;
}

function RaceCard({ race, featured }: { race: Race; featured?: boolean }) {
  const { t, lang } = useLang();
  const fmt = useDateParts();
  const e = race.event;
  const alt = raceAltTitle(e, lang);
  const pct = e.capacity > 0 ? Math.min(100, Math.round((e.sold / e.capacity) * 100)) : 0;
  return (
    <article className={`rd-race${featured ? " featured" : ""}`}>
      <div className="img">
        {e.coverImage && <img src={e.coverImage} alt="" loading="lazy" />}
        <div className="status"><StatusPill race={race} /></div>
        <div className="stamp">
          <span className="d rd-num">{fmt.day(race.date)}</span>
          <span className="m">{fmt.month(race.date)}</span>
        </div>
      </div>
      <div className="body">
        <div>
          <h3 className="name">
            <Link to={`/events/${e.id}/preview`} className="cover-link">{raceTitle(e, lang)}</Link>
          </h3>
          <div className="sub"><I name="pin" size={13} />{e.province}{alt ? ` · ${alt}` : ""}</div>
        </div>
        <div className="dists">
          {race.distances.map((d, i) => (
            <span key={d} style={{ display: "contents" }}>
              {i > 0 && <span className="sep rd-num">/</span>}
              <span className="n rd-num">{d}</span>
            </span>
          ))}
          <span className="unit">{t("rh.unitKm")}</span>
        </div>
        <div className="meta">
          <div><div className="rd-k">{t("rh.metaElev")}</div><div className="v rd-num">{race.elevation.toLocaleString()}<small style={{ marginLeft: 3, marginRight: 0 }}>M+</small></div></div>
          <div><div className="rd-k">{t("rh.metaFrom")}</div><div className="v rd-num"><small>฿</small>{race.priceFrom.toLocaleString()}</div></div>
          <div><div className="rd-k">{t("rh.metaLeft")}</div><div className="v rd-num">{race.left.toLocaleString()}</div></div>
        </div>
        <div className="rd-track" role="img" aria-label={t("rh.filled", { sold: e.sold, cap: e.capacity })}><div style={{ width: `${pct}%` }} /></div>
        <div className="foot">
          <span className="left"><b>{pct}%</b> · {t("rh.filled", { sold: e.sold.toLocaleString(), cap: e.capacity.toLocaleString() })}</span>
          <span className="go" aria-hidden="true">{t("rh.view")}<I name="chevRight" size={15} /></span>
        </div>
      </div>
    </article>
  );
}

function RaceRow({ race }: { race: Race }) {
  const { t, lang } = useLang();
  const fmt = useDateParts();
  const e = race.event;
  const dists = race.distances.join(" / ");
  return (
    <Link to={`/events/${e.id}/preview`} className={`rd-row${race.group === "past" ? " past" : ""}`}>
      <div className="date">
        <div className="d rd-num">{fmt.day(race.date)}</div>
        <div className="m">{fmt.month(race.date)}</div>
      </div>
      <div>
        <div className="name">{raceTitle(e, lang)}</div>
        <div className="sub">{e.province}</div>
        <div className="mobile-meta"><StatusPill race={race} /><span>{dists} {t("rh.unitKm")}</span></div>
      </div>
      <div className="dists rd-num">{dists}<small>{t("rh.unitKm")}</small></div>
      <div className="state"><StatusPill race={race} /></div>
      <I name="chevRight" size={18} />
    </Link>
  );
}

// ————— PAGE —————

function HomeContent() {
  const { t, lang } = useLang();
  const { events } = useEventsStore();
  const now = useNow(60_000);

  const [region, setRegion] = useState<string>("all");
  const [bucket, setBucket] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const all = useMemo(
    () =>
      events
        .filter((e) => e.status === "live")
        .map((e) => toRace(e, now))
        .sort((a, b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity)),
    [events, now],
  );

  const inBucket = (r: Race, id: string) => {
    const b = BUCKETS.find((x) => x.id === id)!;
    return r.distances.some((d) => d >= b.min && d <= b.max);
  };

  const term = q.trim().toLowerCase();
  const matchesBase = (r: Race) =>
    (region === "all" || r.region === region) &&
    (!term || `${r.event.title} ${r.event.titleTh} ${r.event.province}`.toLowerCase().includes(term));
  const shown = all.filter((r) => matchesBase(r) && (!bucket || inBucket(r, bucket)));

  const allOpen = all.filter((r) => r.group === "open");
  const open = shown.filter((r) => r.group === "open");
  const soon = shown.filter((r) => r.group === "soon");
  const past = shown.filter((r) => r.group === "past").reverse();
  const filtered = region !== "all" || !!bucket || !!term;
  const reset = () => { setRegion("all"); setBucket(null); setQ(""); };
  // Bucket counts respect region + search, and only count races still ahead.
  const upcomingBase = all.filter((r) => r.group !== "past" && matchesBase(r));

  return (
    <div className="rd" lang={lang}>
      <Nav />
      <Hero open={allOpen} next={allOpen[0] ?? all.find((r) => r.group === "soon")} />

      <section className="rd-sec" id="races">
        <div className="rd-sec-head">
          <div>
            <div className="rd-eyebrow"><span className="dot" />{t("rh.openEyebrow")}</div>
            <h2 className="rd-display rd-title">{t("rh.openTitle1")}<span className="rd-accent">{t("rh.openTitle2")}</span></h2>
            <p className="rd-lede">{t("rh.openLede")}</p>
          </div>
        </div>

        <div className="rd-filters">
          <div className="rd-dist">
            {BUCKETS.map((b) => {
              const count = upcomingBase.filter((r) => inBucket(r, b.id)).length;
              return (
                <button key={b.id} type="button" aria-pressed={bucket === b.id} disabled={count === 0 && bucket !== b.id}
                  onClick={() => setBucket(bucket === b.id ? null : b.id)}>
                  <span className="v rd-num">{b.label}<small>{t("rh.unitKm")}</small></span>
                  <span className="name">{t(b.key)}</span>
                  <span className="count">{t("rh.count", { count })}</span>
                </button>
              );
            })}
          </div>
          <div className="rd-filter-row">
            <div className="rd-tabs" role="group">
              {REGIONS.map((r) => (
                <button key={r.id} type="button" aria-pressed={region === r.id} onClick={() => setRegion(r.id)}>{t(r.key)}</button>
              ))}
            </div>
            <label className="rd-search">
              <I name="search" size={16} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("rh.searchPlaceholder")} aria-label={t("rh.searchPlaceholder")} />
            </label>
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="rd-empty">
            <h3 className="rd-display">{t("rh.emptyTitle")}</h3>
            <p>{t("rh.emptyBody")}</p>
            {filtered && <button type="button" className="rd-btn rd-btn-ink sm" onClick={reset}>{t("rh.reset")}</button>}
          </div>
        ) : open.length === 0 ? (
          <div className="rd-empty">
            <h3 className="rd-display">{t("rh.noOpenTitle")}</h3>
            <p>{t("rh.noOpenBody")}</p>
            {filtered && <button type="button" className="rd-btn rd-btn-ink sm" onClick={reset}>{t("rh.reset")}</button>}
          </div>
        ) : (
          <div className="rd-races">
            {open.map((r, i) => <RaceCard key={r.event.id} race={r} featured={i === 0} />)}
          </div>
        )}
      </section>

      {soon.length > 0 && (
        <section className="rd-sec tight">
          <div className="rd-eyebrow"><span className="dot" />{t("rh.soonEyebrow")}</div>
          <h2 className="rd-display rd-title">{t("rh.soonTitle1")}<span className="rd-accent">{t("rh.soonTitle2")}</span></h2>
          <div className="rd-rows" style={{ marginTop: 24 }}>{soon.map((r) => <RaceRow key={r.event.id} race={r} />)}</div>
        </section>
      )}

      {past.length > 0 && (
        <section className="rd-sec tight">
          <div className="rd-eyebrow"><span className="dot" />{t("rh.pastEyebrow")}</div>
          <h2 className="rd-display rd-title">{t("rh.pastTitle1")}<span className="rd-accent">{t("rh.pastTitle2")}</span></h2>
          <div className="rd-rows" style={{ marginTop: 24 }}>{past.map((r) => <RaceRow key={r.event.id} race={r} />)}</div>
        </section>
      )}

      <div className="rd-band" id="how">
        <section className="rd-sec">
          <div className="rd-how">
            <div>
              <div className="rd-eyebrow"><span className="dot" />{t("rh.howEyebrow")}</div>
              <h2 className="rd-display rd-title">{t("rh.howTitle1")}<span className="rd-accent">{t("rh.howTitle2")}</span></h2>
              <div className="rd-steps">
                {[1, 2, 3].map((n) => (
                  <div className="rd-step" key={n}>
                    <div className="num rd-num">{n}</div>
                    <div>
                      <div className="head">{t(`rh.step${n}`)}</div>
                      <div className="txt">{t(`rh.step${n}b`)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rd-card">
              <h3 className="rd-display">{t("rh.lookupTitle")}</h3>
              <p>{t("rh.lookupBody")}</p>
              <Link to="/registration/lookup" className="rd-btn rd-btn-orange">{t("rh.lookupCta")}<I name="chevRight" size={18} /></Link>
              <p className="fine">{t("rh.lookupFine")}</p>
            </div>
          </div>
        </section>
      </div>

      <section className="rd-sec">
        <div className="rd-org">
          <div>
            <h3 className="rd-display">{t("rh.orgTitle")}</h3>
            <p>{t("rh.orgBody")}</p>
          </div>
          <Link to="/organizer/login" className="rd-btn rd-btn-orange">{t("rh.orgCta")}<I name="chevRight" size={18} /></Link>
        </div>
      </section>

      <footer className="rd-footer">
        <div className="rd-footer-inner">
          <div className="rd-footer-top">
            <div className="brand">
              <BrandMark />
              <p>{t("rh.footTag")}</p>
            </div>
            <div className="cols">
              <div>
                <h4>{t("rh.footRunner")}</h4>
                <ul>
                  <li><a href="#races">{t("rh.navRaces")}</a></li>
                  <li><a href="#how">{t("rh.navHow")}</a></li>
                  <li><Link to="/registration/lookup">{t("rh.navLookup")}</Link></li>
                  <li><Link to="/pdpa">{t("rh.footPdpa")}</Link></li>
                </ul>
              </div>
              <div>
                <h4>{t("rh.footOrganizer")}</h4>
                <ul>
                  <li><Link to="/organizer/login">{t("rh.orgCta")}</Link></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="rd-footer-bot"><span>{t("rh.footRights")}</span></div>
        </div>
      </footer>
    </div>
  );
}

export default function RunnerHome() {
  return (
    <LanguageProvider defaultLang="th">
      <HomeContent />
    </LanguageProvider>
  );
}
