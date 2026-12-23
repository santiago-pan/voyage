import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type React from "react";
import {
  Play,
  Pause,
  Search,
  Heart,
  X,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  SkipBack,
  SkipForward,
  Infinity as Loop,
  EyeOff,
  Piano,
  Orbit,
} from "lucide-react";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import { pianoMixer, preferredSound, pianoSource, sounds } from "./pianoSound";
import { screenWake } from "./screenWake";
import {
  drawPianist,
  loadFavorite,
  saveFavorite,
  performance,
  recordingId,
  type Pianist,
} from "./ensemble";
import { switchPianist } from "./switchPianist";
import { PianistProfile } from "./PianistProfile";
import catalog from "./catalog.json";
import "./style.css";

type Item = (typeof catalog)[number] & { film?: string; mix?: string };
const mediaBase = (import.meta.env.VITE_MEDIA_BASE || "").replace(/\/$/, "");
const originals = catalog.filter((s) => s.composer === "Voyage Originals");
const original = originals[0];
const quietClassics = catalog.filter((s) => s.collection === "quiet-classics");
const ground = catalog.find((s) => s.id === "ground-in-c-minor")!;
const journeys: Item[] = [
  catalog[1],
  catalog[2],
  catalog[0],
  ground,
  ...[3, 4, 10, 7, 8, 5, 6, 13, 11, 12, 9].map((i) => catalog[i]),
  ...quietClassics,
  ...originals,
];
const sunset = originals.find(
  (s) => s.id === "until-the-sun-touches-the-sea",
)!;
const heartbeats = originals.find(
  (s) => s.id === "the-space-between-heartbeats",
)!;
const billion = originals.find(
  (s) => s.id === "a-billion-years-to-reach-you",
)!;
const lastLight = originals.find((s) => s.id === "after-the-last-light")!;
const nocturne = catalog.find((s) => s.id === "nocturne-op9-1")!;
// Cinema shows and plays the films in this order, strongest first.
const films: Item[] = [
  { ...lastLight, scene: "Infall", film: "infall", duration: 459.867 },
  {
    ...billion,
    scene: "Kilonova",
    film: "kilonova",
    mix: "Cinematic mix",
    duration: 298.333,
  },
  { ...sunset, scene: "The Shoreless Sea", film: "the-shoreless-sea" },
  {
    ...heartbeats,
    scene: "Daybreak Passage",
    film: "daybreak-passage",
    mix: "Electronic mix",
  },
  { ...catalog[2], scene: "Milky Way", film: "milky" },
  { ...ground, scene: "Eclipse", film: "eclipse" },
  { ...nocturne, scene: "Deep Sky", film: "deep-sky", duration: 328.367 },
  { ...catalog[1], scene: "Planetary", film: "planet" },
];
// Long enough to buffer the next recording on a slow phone connection.
const preloadSeconds = 30;
// Safari, and every browser on iOS, lets an element play without a tap only once
// a tap has started it. There the player keeps one element for the whole queue.
const oneElement =
  "webkitShowPlaybackTargetPicker" in HTMLMediaElement.prototype;
const featured = [original, journeys[0], journeys[1]];
const key = (s: Item) => s.film || s.id;
const image = (s: Item) =>
  s.film ? "/art/" + s.film + ".jpg" : "/art/" + s.id + ".webp";
const name = (s: Item) => s.title.split(",")[0];
const fmt = (n: number) =>
  Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const tabs = [
  "Discover",
  "Originals",
  "Cinema",
  "Saved",
  "All journeys",
  "Search",
  "Quiet Classics",
];
const pages = [
  "",
  "originals",
  "cinema",
  "saved",
  "journeys",
  "search",
  "quiet-classics",
];
const filmSlugs: Record<string, string> = {
  planet: "moonlight-sonata-planetary",
  "deep-sky": "deep-sky",
  milky: "clair-de-lune-milky-way",
  eclipse: "ground-in-c-minor-eclipse",
  "daybreak-passage": "daybreak-passage",
  "the-shoreless-sea": "the-shoreless-sea",
  kilonova: "kilonova",
  infall: "infall",
};
// Earlier film links that now open another film.
const filmAliases: Record<string, string> = {
  "clair-de-lune-deep-sky": "deep-sky",
  "until-the-sun-touches-the-sea-ring-pass": "the-shoreless-sea",
  "until-the-sun-touches-the-sea-ring-pass-ii": "the-shoreless-sea",
};
function pageURL(tab: number, query = "", index = 0) {
  if (tab === 5) return "/?" + new URLSearchParams({ search: query });
  if (tab) return "/?page=" + pages[tab];
  return index ? "/?featured=" + featured[index].id : "/";
}
function mediaURL(item: Item, score = false) {
  return item.film
    ? "/?film=" + filmSlugs[item.film]
    : "/?journey=" + item.id + (score ? "&mode=score" : "");
}
type PlayerHistory = { origin: string; queue: string[] };
function readRoute(
  previous?: { playing: Item | null; pianist?: Pianist; favorite?: Pianist },
  repeat = false,
  pianist?: Pianist,
) {
  const favorite = previous ? previous.favorite : loadFavorite();
  const params = new URLSearchParams(location.search);
  const playing =
    films.find((s) => {
      const film = params.get("film") ?? "";
      return filmSlugs[s.film!] === (filmAliases[film] ?? film);
    }) ??
    journeys.find((s) => s.id === params.get("journey")) ??
    null;
  // Keep the collection and queue local to this history entry. Shared links
  // open directly without exposing a search term or the listener's favorites.
  const entry: PlayerHistory | undefined = playing
    ? history.state?.voyage
    : undefined;
  const browse = entry
    ? new URL(entry.origin, location.origin).searchParams
    : params;
  const tab =
    playing && !entry
      ? playing.film
        ? 2
        : 4
      : browse.has("search")
        ? 5
        : Math.max(0, pages.indexOf(browse.get("page") ?? ""));
  const pool = playing?.film ? films : journeys;
  const queue = entry?.queue
    .map((id) => pool.find((s) => key(s) === id))
    .filter((s): s is Item => !!s);
  return {
    tab,
    index: Math.max(
      0,
      featured.findIndex((s) => s.id === browse.get("featured")),
    ),
    query: browse.get("search") ?? "",
    playing,
    favorite,
    pianist:
      playing && !playing.film && (repeat || playing !== previous?.playing)
        ? (favorite ?? pianist ?? drawPianist(previous?.pianist))
        : previous?.pianist,
    score: !playing?.film && params.get("mode") === "score",
    queue: playing && queue?.includes(playing) ? queue : pool,
    entry,
  };
}
function follow(action: () => void) {
  return (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.altKey || e.shiftKey || e.ctrlKey || e.metaKey)
      return;
    e.preventDefault();
    action();
  };
}
function loadSaved(): string[] {
  try {
    const ids: string[] = JSON.parse(
      localStorage.getItem("voyage:saved") || "[]",
    );
    // Deep Sky was saved as "deep" while it played Clair de Lune.
    return ids.map((id) => (id === "deep" ? "deep-sky" : id));
  } catch {
    return [];
  }
}
function App() {
  useEffect(() => {
    // Warm up the shared canvas textures outside the first playback gesture.
    const id = setTimeout(() => {
      if (!document.hidden) void import("./flight").catch(() => {});
    }, 1300);
    return () => clearTimeout(id);
  }, []);
  const [route, setRoute] = useState(() => readRoute());
  const { tab, index, query, playing, queue, score, entry } = route;
  const [saved, setSaved] = useState(loadSaved);
  const feature = featured[index];
  useEffect(() => {
    const restore = () => setRoute((previous) => readRoute(previous));
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function navigate(
    url: string,
    replace = false,
    origin?: PlayerHistory,
    repeat = false,
    pianist?: Pianist,
  ) {
    const state = origin ? { voyage: origin } : null;
    if (replace || location.pathname + location.search === url)
      history.replaceState(state, "", url);
    else history.pushState(state, "", url);
    setRoute(readRoute(route, repeat, pianist));
  }
  function go(i: number) {
    navigate(pageURL(i));
    window.scrollTo(0, 0);
  }
  const link = (i: number) => ({
    href: pageURL(i),
    onClick: follow(() => go(i)),
  });
  const start = (item: Item, list: Item[]) => ({
    href: mediaURL(item),
    onClick: follow(() =>
      navigate(mediaURL(item), false, {
        origin: pageURL(tab, query, index),
        queue: list.map(key),
      }),
    ),
  });
  function closePlayer() {
    if (entry) history.back();
    else navigate(pageURL(tab), true);
  }
  useEffect(() => {
    if (!playing) return;
    document.body.style.overflow = "hidden";
    document.title = playing.title + " · Voyage";
    return () => {
      document.body.style.overflow = "";
      document.title = "Voyage — Piano journeys";
    };
  }, [playing]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (!playing && e.key === "Escape") go(0);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [playing]);
  function save(s: Item) {
    const active = saved.includes(key(s));
    return (
      <button
        className="save"
        aria-pressed={active}
        aria-label={(active ? "Unsave " : "Save ") + s.title}
        onClick={() => {
          const ids = active
            ? saved.filter((i) => i !== key(s))
            : [...saved, key(s)];
          setSaved(ids);
          try {
            localStorage.setItem("voyage:saved", JSON.stringify(ids));
          } catch {}
        }}
      >
        <Heart size={20} fill={active ? "currentColor" : "none"} />
      </button>
    );
  }
  function shelf(label: string, list: Item[], row = false, more?: number) {
    const slide = (dir: number, e: React.MouseEvent) => {
      const box = e.currentTarget.closest("section")!.querySelector(".grid")!;
      const end = box.scrollWidth - box.clientWidth;
      box.scrollTo({
        left:
          dir < 0 && box.scrollLeft < 1
            ? end
            : dir > 0 && box.scrollLeft >= end - 1
              ? 0
              : box.scrollLeft + dir * (box.clientWidth + 20),
        behavior: "smooth",
      });
    };
    return (
      <section className="shelf" key={label}>
        <div className="heading">
          <h2>{label}</h2>
          {more !== undefined && (
            <a className="all" {...link(more)}>
              View all <ArrowRight size={16} />
            </a>
          )}
          {row && (
            <div className="arrows">
              {[-1, 1].map((d) => (
                <button
                  key={d}
                  aria-label={d < 0 ? "Previous journeys" : "More journeys"}
                  onClick={(e) => slide(d, e)}
                >
                  {d < 0 ? <ChevronLeft /> : <ChevronRight />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div
          className={
            "grid" + (row ? " row" : "") + (list[0]?.film ? " films" : "")
          }
        >
          {list.map((s) => (
            <article key={key(s)}>
              <a
                className="card"
                data-collection={
                  s.composer === "Voyage Originals" ? "originals" : s.collection
                }
                {...start(s, list)}
              >
                <div className="cover">
                  <img loading="lazy" src={image(s)} alt="" />
                  <span className="duration">
                    {fmt(Math.round(s.duration))}
                  </span>
                  <span className="hoverplay">
                    <Play fill="currentColor" />
                  </span>
                </div>
                <strong>{s.film ? s.scene : s.title}</strong>
                <span>
                  {s.film ? name(s) + " · " : ""}
                  {s.mix ?? s.composer}
                  {tab === 1 ? " · No. " + (originals.indexOf(s) + 1) : ""}
                </span>
              </a>
              {save(s)}
            </article>
          ))}
        </div>
      </section>
    );
  }
  const all = [...journeys, ...films];
  const results =
    tab === 1
      ? originals
      : tab === 2
        ? films
        : tab === 3
          ? all.filter((x) => saved.includes(key(x)))
          : tab === 4
            ? journeys
            : tab === 6
              ? quietClassics
              : all.filter((s) =>
                  normalize(
                    [s.title, s.composer, s.mood, s.scene, s.mix].join(" "),
                  ).includes(normalize(query.trim())),
                );
  return (
    <>
      <div inert={!!playing}>
        <header className="top">
          <a className="brand" {...link(0)}>
            <img src="/mark.svg" alt="" />
            VOYAGE
          </a>
          <nav>
            {tabs.slice(0, 3).map((t, i) => (
              <a
                key={t}
                aria-current={tab === i ? "page" : undefined}
                {...link(i)}
              >
                {t}
              </a>
            ))}
          </nav>
          <div className="tools">
            <a aria-label="Search" {...link(5)}>
              <Search size={21} />
            </a>
            <a
              aria-current={tab === 3 ? "page" : undefined}
              aria-label="Saved"
              {...link(3)}
            >
              <Heart size={20} />
              <span>Saved</span>
            </a>
          </div>
        </header>
        {tab === 0 ? (
          <>
            <div className="hero">
              <div
                key={index}
                className={"heroArt slide" + index}
                style={{
                  backgroundImage:
                    "url(" + (index ? image(feature) : "/art/hero.webp") + ")",
                }}
              />
              <div className="heroText" key={feature.id}>
                <div className="tag">
                  <span>✦</span>
                  {index ? "Featured classic" : "Voyage original"}
                </div>
                <h1>
                  {["The Distance", "Moonlight", "Clair de"][index]}
                  <br />
                  <em>{["Between Stars", "Sonata", "Lune"][index]}</em>
                </h1>
                <div className="details">
                  {index ? feature.composer : "Solo piano"}
                  <i />
                  {["D minor", "1st movement", "D-flat major"][index]}
                  <i />
                  {fmt(Math.round(feature.duration))}
                </div>
                <div className="actions">
                  <a className="primary" {...start(feature, journeys)}>
                    <Play size={17} fill="currentColor" />
                    Play journey
                  </a>
                  {save(feature)}
                </div>
              </div>
              <div className="dots">
                {featured.map((s, i) => (
                  <button
                    key={s.id}
                    aria-current={i === index}
                    aria-label={"Feature " + s.title}
                    onClick={() => navigate(pageURL(0, "", i), true)}
                  />
                ))}
              </div>
            </div>
            {shelf("Explore journeys", journeys, true, 4)}
            {shelf("Quiet Classics", quietClassics, true, 6)}
            {shelf("Ambient cinema", films, false, 2)}
          </>
        ) : (
          <div className="browse" key={tab}>
            <a className="back" aria-label="Back to Discover" {...link(0)}>
              <ArrowLeft size={17} />
              Discover
            </a>
            <h1>{tabs[tab]}</h1>
            {tab === 5 && (
              <label className="search">
                <Search />
                <input
                  autoFocus
                  type="search"
                  placeholder="Search music, composers or moods"
                  value={query}
                  onChange={(e) => navigate(pageURL(5, e.target.value), true)}
                />
              </label>
            )}
            {tab === 6 && <p>Ten pieces for quiet listening · 36 minutes</p>}
            {tab === 2 && <p>Full-length music films · 1080p</p>}
            {tab === 1 && <p>Original piano music composed for Voyage.</p>}
            {results.length ? (
              shelf("", results)
            ) : (
              <p>
                {tab === 3
                  ? "Tap the heart on a journey or film to save it on this device."
                  : "No matches. Try another title or composer."}
              </p>
            )}
          </div>
        )}
        <footer>
          <span>Voyage</span>
          <a href="/credits.html" target="_blank" rel="noreferrer">
            Music credits
          </a>
        </footer>
      </div>
      {playing && (
        <Player
          item={playing}
          pianist={playing.film ? undefined : route.pianist}
          favorite={route.favorite}
          onPianist={(pianist, favorite) => {
            setRoute((prev) =>
              prev.playing === playing ? { ...prev, pianist, favorite } : prev,
            );
          }}
          queue={queue}
          score={score}
          setScore={(value) => navigate(mediaURL(playing, value), true, entry)}
          change={(item, pianist) =>
            navigate(
              mediaURL(item, score),
              true,
              entry,
              item === playing,
              pianist,
            )
          }
          close={closePlayer}
        />
      )}
    </>
  );
}
function Player({
  item,
  pianist,
  favorite,
  onPianist,
  queue,
  score,
  setScore,
  change,
  close,
}: {
  item: Item;
  pianist?: Pianist;
  favorite?: Pianist;
  onPianist: (p: Pianist, favorite?: Pianist) => void;
  queue: Item[];
  score: boolean;
  setScore: (v: boolean) => void;
  change: (s: Item, pianist?: Pianist) => void;
  close: () => void;
}) {
  const root = useRef<HTMLDivElement>(null),
    media = useRef<HTMLMediaElement | null>(null);
  const engine = useRef<ReturnType<typeof import("./flight").flight> | null>(
    null,
  );
  const [time, setTime] = useState(0),
    [paused, setPaused] = useState(true),
    [volume, setVolume] = useState(0.8),
    [speed, setSpeed] = useState(1),
    [continuous, setContinuous] = useState(true),
    [focus, setFocus] = useState(false),
    [full, setFull] = useState(false),
    [message, setMessage] = useState("");
  const [unavailable, setUnavailable] = useState<Set<string>>(() => new Set());
  const recording = pianist ? recordingId(item.id, pianist) : item.id;
  const mixUrl =
    !item.film && !unavailable.has(recording)
      ? pianoSource(recording, mediaBase)
      : undefined;
  const context = useRef<AudioContext | null>(null);
  const mixer = useRef<ReturnType<typeof pianoMixer> | null>(null);
  const [sound, setSound] = useState(preferredSound);
  const [duration, setDuration] = useState(item.duration);
  const [request, setRequest] = useState<{
    item: Item;
    to: Pianist;
    favorite?: Pianist;
    id: number;
  }>();
  const [feedback, setFeedback] = useState("");
  const pending = request?.item === item ? request : undefined;
  const incoming = useRef<HTMLAudioElement>(null);
  const incomingMixer = useRef<typeof mixer.current>(null);
  const level = useRef(volume);
  // Where playback was asked to begin, until it is under way.
  const starting = useRef<number | null>(null);
  // Names the shared element. A new name replaces it, resuming take from at.
  const [seat, setSeat] = useState<{
    name: string;
    take?: string;
    at?: number;
  }>({ name: "player" });
  // Safari's element stays silent after an interruption that met it paused.
  const worn = useRef(false);
  // When the current recording last made progress loading or playing.
  const received = useRef(0);
  const prepared = useRef<{
    elapsed: number;
    node: HTMLAudioElement;
    mixer: typeof mixer.current;
  } | null>(null);
  const nextId = pending && recordingId(item.id, pending.to);
  const nextMix =
    nextId && !unavailable.has(nextId)
      ? pianoSource(nextId, mediaBase)
      : undefined;

  const seatKey = (name: string, mix?: string) => name + (mix ? "" : " stereo");
  const incomingSeat = "pianist " + pending?.id;
  const incomingKey = oneElement
    ? seatKey(incomingSeat, nextMix)
    : (nextMix ?? nextId);

  function commitChoice(to: Pianist, preference?: Pianist) {
    const stored = preference === favorite || saveFavorite(preference);
    setFeedback(
      stored ? "" : "This preference is only available for this visit.",
    );
    onPianist(to, preference);
    setRequest(undefined);
  }
  function choosePianist(to: Pianist, preference?: Pianist) {
    setFeedback("");
    if (to === pianist) commitChoice(to, preference);
    else setRequest({ item, to, favorite: preference, id: Date.now() });
  }

  function chooseSound(i: number) {
    mixer.current?.select(i);
    incomingMixer.current?.select(i);
    setSound(i);
  }
  useEffect(
    () => () => {
      void context.current?.close();
    },
    [],
  );
  const list = queue.filter((s) => !!s.film === !!item.film);
  const n = list.findIndex((s) => key(s) === key(item));
  const replay =
    list.length === 1 && !!(item.film || (favorite && favorite === pianist));
  // Draw the next pianist early so the right recording can be loaded in advance.
  const following = list[(n + 1) % list.length];
  const nextPianist = useMemo(
    () => (pianist ? (favorite ?? drawPianist(pianist)) : undefined),
    [item, pianist, favorite],
  );
  // Elsewhere each recording has its own element, so the next can load early.
  const take = mixUrl ?? recording;
  const playerKey = oneElement ? seatKey(seat.name, mixUrl) : take;
  const upcoming = useRef<HTMLAudioElement>(null);
  const upcomingId =
    !oneElement &&
    continuous &&
    !replay &&
    !pending &&
    nextPianist &&
    duration - time < preloadSeconds
      ? recordingId(following.id, nextPianist)
      : undefined;
  const upcomingMix =
    upcomingId && !unavailable.has(upcomingId)
      ? pianoSource(upcomingId, mediaBase)
      : undefined;
  function step(d: number) {
    if (replay) {
      media.current!.currentTime = 0;
      resume();
      return;
    }
    // Commit the new track before the ended event or lock screen action returns.
    // Phones may refuse playback, or stop the page, moments after the music does.
    flushSync(() => {
      setTime(0);
      change(
        list[(n + d + list.length) % list.length],
        d > 0 ? nextPianist : undefined,
      );
    });
  }
  // A phone can silence the audio context while the media element plays on.
  function silent() {
    const m = media.current;
    return (
      !m ||
      m.paused ||
      !!m.error ||
      (!!mixer.current && context.current?.state !== "running")
    );
  }
  function sync() {
    setPaused(silent());
  }
  function audioContext() {
    if (!context.current) {
      const ctx = new AudioContext();
      ctx.onstatechange = () => {
        // Some iOS versions interrupt the context on lock whatever the audio
        // session says, but let a page that is playing take it straight back.
        if ((ctx.state as string) === "interrupted") {
          if (media.current?.paused === false) ctx.resume().catch(() => {});
          else worn.current = true;
        }
        sync();
      };
      context.current = ctx;
    }
    return context.current;
  }
  function resume() {
    const m = media.current!;
    if (oneElement && worn.current && mixer.current) {
      rebuild();
      return;
    }
    starting.current = m.currentTime;
    // A connection lost while the phone slept leaves the element with an error or
    // an abandoned request. Neither recovers from play() alone.
    if (
      m.error ||
      (m.readyState < 3 &&
        m.networkState === HTMLMediaElement.NETWORK_LOADING &&
        Date.now() - received.current > 5000)
    ) {
      const at = m.currentTime;
      received.current = Date.now();
      m.load();
      if (at) m.currentTime = at;
    }
    const ctx = mixUrl ? context.current : null;
    if (
      ctx &&
      ctx.state !== "running" &&
      navigator.userActivation?.hasBeenActive === false
    ) {
      setMessage("Press play to begin.");
      return;
    }
    const unlock = ctx && ctx.state !== "running" ? ctx.resume() : undefined;
    Promise.all([unlock, m.play()]).catch((e) => {
      if (m !== media.current) return;
      if (e.name !== "AbortError")
        setMessage(
          e.name === "NotAllowedError"
            ? "Press play to begin."
            : "Playback unavailable. Check your connection.",
        );
    });
  }
  function toggle() {
    const m = media.current!;
    if (silent()) resume();
    else pause();
  }
  function pause() {
    starting.current = null;
    media.current!.pause();
  }
  function seek(t: number) {
    const m = media.current!;
    m.currentTime = Math.max(0, Math.min(duration, t));
    setTime(m.currentTime);
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (root.current?.requestFullscreen)
        await root.current.requestFullscreen();
      else setFocus(true);
    } catch {
      setFocus(true);
    }
  }
  useEffect(() => {
    let disposed = false;
    const m = media.current!;
    received.current = Date.now();
    worn.current = false;
    setMessage("");
    const elapsed = prepared.current?.node === m ? prepared.current.elapsed : 0;
    if (prepared.current?.node === m) {
      // The keyed incoming element is already cued and may already be playing.
      mixer.current = prepared.current.mixer;
      prepared.current = null;
      setTime(m.currentTime);
      setDuration(m.duration);
      sync();
    } else {
      setTime(0);
      // A recording loaded in advance has already reported its length.
      setDuration(mixUrl && m.readyState ? m.duration : item.duration);
      // An element can feed Web Audio only once, so it keeps its mixer.
      if (mixUrl && !mixer.current)
        mixer.current = pianoMixer(audioContext(), m, sound);
      setPaused(true);
      m.muted = volume === 0;
      m.volume = volume;
      m.defaultPlaybackRate = speed;
      m.playbackRate = speed;
      if (seat.at && seat.take === take) {
        m.currentTime = seat.at;
        setTime(seat.at);
        // The place is used once. Playing this recording again starts it over.
        seat.at = undefined;
      }
      resume();
    }
    if (pianist)
      Promise.all([import("./flight"), performance(item.id, pianist)])
        .then(([{ flight }, timeline]) => {
          if (!disposed)
            engine.current = flight(root.current, m, timeline, elapsed);
        })
        .catch(() => setMessage("Scene unavailable. Reload to try again."));
    return () => {
      disposed = true;
      // Release a detached player's pending range requests on rapid skips.
      if (m !== media.current) {
        m.pause();
        m.removeAttribute("src");
        m.load();
        mixer.current?.disconnect();
        mixer.current = null;
      }
      engine.current?.dispose();
      engine.current = null;
    };
  }, [item, mixUrl, pianist, playerKey]);

  useEffect(() => {
    const node = upcoming.current;
    return () => {
      // It either became the player or is no longer the next recording.
      if (node && node !== media.current) {
        node.removeAttribute("src");
        node.load();
      }
    };
  }, [upcomingMix ?? upcomingId]);

  useEffect(() => {
    // Keeps iOS from interrupting the audio context when the screen locks.
    const session = navigator.audioSession;
    if (session) session.type = "playback";
    const wake = () => {
      const m = media.current;
      if (document.hidden || !m) return;
      // Retry a start that was refused while locked. Leave a real pause alone.
      if (starting.current !== null || (!m.paused && silent()))
        controls.current.resume();
      else sync();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
      if (session) session.type = "auto";
    };
  }, []);

  const wake = useRef<ReturnType<typeof screenWake> | null>(null);
  useEffect(() => {
    const screen = (wake.current = screenWake());
    return () => screen.dispose();
  }, []);
  useEffect(() => {
    if (!paused) {
      wake.current?.set(true);
      return;
    }
    // Stay awake through the short pause while the next journey starts.
    const id = setTimeout(() => wake.current?.set(false), 5000);
    return () => clearTimeout(id);
  }, [paused]);

  function finish() {
    if (continuous) step(1);
    else {
      pause();
      seek(0);
    }
  }
  function rebuild() {
    // Commit now, so the new element starts within the tap that asked for it.
    flushSync(() =>
      setSeat({
        name: "player " + Date.now(),
        take,
        at: media.current!.currentTime,
      }),
    );
  }
  const controls = useRef({ resume, pause, step, seek, finish, rebuild });
  controls.current = { resume, pause, step, seek, finish, rebuild };
  useEffect(() => {
    if (!oneElement) return;
    // Safari can stop a recording's clock while reporting that it plays. At the
    // end of a journey its ended event then comes half a minute late.
    let node: HTMLMediaElement | null = null;
    let at = 0;
    let since = 0;
    const id = setInterval(() => {
      const m = media.current;
      const moving =
        !m ||
        m !== node ||
        m.seeking ||
        m.readyState < 3 ||
        silent() ||
        Math.abs(m.currentTime - at) > 0.05;
      if (moving) {
        node = m;
        at = m?.currentTime ?? 0;
        since = Date.now();
        return;
      }
      const stopped = Date.now() - since;
      if (stopped > 500 && m.currentTime > m.duration - 0.5) {
        since = Date.now();
        controls.current.finish();
      } else if (stopped > 1500) {
        since = Date.now();
        controls.current.rebuild();
      }
    }, 250);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!navigator.mediaSession) return;
    const session = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => controls.current.resume()],
      ["pause", () => controls.current.pause()],
      ["previoustrack", () => controls.current.step(-1)],
      ["nexttrack", () => controls.current.step(1)],
      ["seekto", (e) => controls.current.seek(e.seekTime ?? 0)],
    ];
    const set = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* Not every browser knows every action. */
      }
    };
    for (const [action, handler] of handlers) set(action, handler);
    return () => {
      for (const [action] of handlers) set(action, null);
      session.metadata = null;
    };
  }, []);
  useEffect(() => {
    if (!navigator.mediaSession) return;
    const composer = item.mix ?? item.composer;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: item.title,
      artist: pianist ? composer + " · " + pianist.name : composer,
      album: "Voyage",
      artwork: [{ src: new URL(image(item), location.href).href }],
    });
  }, [item, pianist]);

  useEffect(() => {
    setRequest(undefined);
    setFeedback("");
  }, [item]);

  useEffect(() => {
    if (!pending || !pianist || !nextId) return;
    const current = media.current!;
    const next = incoming.current!;
    // Loading during the tap lets Safari play this element later.
    if (oneElement) next.load();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let promoted = false;
    let disposed = false;

    let nextMixer: typeof mixer.current = null;
    if (nextMix) {
      nextMixer = pianoMixer(audioContext(), next, sound);
    }
    incomingMixer.current = nextMixer;
    const cancel = () => controller.abort();
    for (const event of ["seeking", "pause", "play", "ended", "ratechange"])
      current.addEventListener(event, cancel);
    switchPianist(
      item.id,
      pianist,
      pending.to,
      current,
      next,
      controller.signal,
      () => level.current,
    )
      .then(() => {
        controller.signal.throwIfAborted();
        next.volume = level.current;
        next.muted = current.muted;
        prepared.current = {
          node: next,
          mixer: nextMixer,
          elapsed: engine.current?.elapsed ?? 0,
        };
        promoted = true;
        setSeat({ name: incomingSeat });
        commitChoice(pending.to, pending.favorite);
      })
      .catch(() => {
        if (disposed) return;
        if (nextMix && next.error)
          setUnavailable((ids) => new Set(ids).add(nextId));
        else {
          setRequest(undefined);
          setFeedback("Couldn’t switch pianists. Please try again.");
        }
      });
    return () => {
      disposed = true;
      incomingMixer.current = null;
      clearTimeout(timeout);
      for (const event of ["seeking", "pause", "play", "ended", "ratechange"])
        current.removeEventListener(event, cancel);
      controller.abort();
      if (!promoted) {
        next.pause();
        next.removeAttribute("src");
        next.load();
        nextMixer?.disconnect();
        if (current === media.current) current.volume = level.current;
      }
    };
  }, [pending, nextId, nextMix, pianist, item]);

  useEffect(() => {
    engine.current?.mode();
  }, [score, focus]);
  useEffect(() => {
    const fs = () => setFull(!!document.fullscreenElement);
    function press(e: KeyboardEvent) {
      // Let the profile handle Escape and keyboard activation without changing playback.
      if (
        root.current?.querySelector("dialog[open]") ||
        (e.code === "Space" &&
          e.target instanceof Element &&
          e.target.closest(".pianist"))
      )
        return;
      if (
        e.target instanceof HTMLSelectElement ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey
      )
        return;
      if (e.key === "Escape") {
        focus ? setFocus(false) : close();
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
      if (mixUrl && !e.repeat && /^[123]$/.test(e.key))
        chooseSound(Number(e.key) - 1);
      if (e.key === "f") fullscreen();
      if (e.key === "h") setFocus(!focus);
      if (e.key === "s" && !item.film) setScore(!score);
      if (!(e.target instanceof HTMLInputElement)) {
        if (e.key === "ArrowRight") seek(media.current!.currentTime + 5);
        if (e.key === "ArrowLeft") seek(media.current!.currentTime - 5);
      }
    }
    document.addEventListener("fullscreenchange", fs);
    window.addEventListener("keydown", press);
    return () => {
      document.removeEventListener("fullscreenchange", fs);
      window.removeEventListener("keydown", press);
    };
  });
  const attrs = {
    ref: (node: HTMLMediaElement | null) => {
      media.current = node;
    },
    autoPlay: !mixUrl,
    onLoadedMetadata: (event: React.SyntheticEvent<HTMLMediaElement>) => {
      if (mixUrl) setDuration(event.currentTarget.duration);
    },
    playsInline: true,
    onPlay: sync,
    onPause: sync,
    onPlaying: () => {
      received.current = Date.now();
      setMessage("");
      sync();
    },
    onProgress: () => {
      received.current = Date.now();
    },
    onError: () => {
      // Keep the place in a recording that was playing when the network went away.
      if (media.current?.error?.code === MediaError.MEDIA_ERR_NETWORK) {
        setMessage("Playback unavailable. Check your connection.");
        sync();
        return;
      }
      // A missing mix should never prevent normal stereo playback.
      if (mixUrl) setUnavailable((ids) => new Set(ids).add(recording));
      else {
        setMessage("This recording could not be loaded.");
        sync();
      }
    },
    onTimeUpdate: () => {
      const m = media.current;
      received.current = Date.now();
      if (
        m &&
        !m.paused &&
        starting.current !== null &&
        Math.abs(m.currentTime - starting.current) > 1
      )
        starting.current = null;
      setTime(m?.currentTime || 0);
    },
    onEnded: () => {
      if (continuous) step(1);
    },
  };
  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      className={"player" + (score ? " reading" : "") + (focus ? " focus" : "")}
    >
      <div className="bar">
        <button autoFocus aria-label="Close player" onClick={close}>
          <X />
        </button>
        <div className="now">
          <b>{item.title}</b>
          <span>
            {item.mix ?? item.composer} · {item.scene}
          </span>
          {pianist && (
            <PianistProfile
              key={item.id}
              playing={pianist}
              favorite={favorite}
              choose={choosePianist}
              loading={pending?.to}
              feedback={feedback}
            />
          )}
        </div>
        {!item.film && (
          <div className="modes">
            <button aria-pressed={!score} onClick={() => setScore(false)}>
              <Orbit />
              Immerse
            </button>
            <button aria-pressed={score} onClick={() => setScore(true)}>
              <Piano />
              Score
            </button>
          </div>
        )}
        <button
          title="Hide controls (H)"
          aria-label="Hide controls"
          onClick={() => setFocus(true)}
        >
          <EyeOff />
        </button>
      </div>
      <div
        className="stage"
        onClick={() => (focus ? setFocus(false) : toggle())}
      >
        {item.film ? (
          <video
            {...attrs}
            src={mediaBase + "/films/" + item.film + ".mp4"}
            poster={image(item)}
          />
        ) : (
          <>
            {[
              <audio
                key={playerKey}
                crossOrigin={mixUrl ? "anonymous" : undefined}
                {...attrs}
                src={mixUrl ?? mediaBase + "/audio/" + recording + ".m4a"}
              />,
              nextId && (
                <audio
                  key={incomingKey}
                  ref={incoming}
                  preload="auto"
                  crossOrigin={nextMix ? "anonymous" : undefined}
                  src={nextMix ?? mediaBase + "/audio/" + nextId + ".m4a"}
                />
              ),
              // Sharing a key with the next track's player keeps this element, and
              // what it has loaded, when that track begins.
              upcomingId && (
                <audio
                  key={upcomingMix ?? upcomingId}
                  ref={upcoming}
                  preload="auto"
                  crossOrigin={upcomingMix ? "anonymous" : undefined}
                  src={
                    upcomingMix ?? mediaBase + "/audio/" + upcomingId + ".m4a"
                  }
                  onError={(e) => {
                    if (
                      upcomingMix &&
                      e.currentTarget.error?.code !==
                        MediaError.MEDIA_ERR_NETWORK
                    )
                      setUnavailable((ids) => new Set(ids).add(upcomingId));
                  }}
                />
              ),
            ]}
            <canvas />
          </>
        )}
        {message && <div role="status">{message}</div>}
        {focus && <span className="restore">Tap to show controls</span>}
      </div>
      {!item.film && (
        <svg
          className="keys"
          preserveAspectRatio="none"
          aria-label="Piano keyboard"
          role="img"
        />
      )}
      <div className="transport">
        <div className="track">
          <time>{fmt(time)}</time>
          <input
            type="range"
            min="0"
            max={duration}
            step=".01"
            value={time}
            aria-label="Seek"
            onChange={(e) => seek(+e.target.value)}
          />
          <time>{fmt(Math.round(duration))}</time>
        </div>
        <div className="rowControls">
          {mixUrl && (
            <div role="group" aria-label="Piano sound" className="pianoSounds">
              <Piano aria-hidden="true" />
              {sounds.map((label, i) => (
                <button
                  key={label}
                  aria-pressed={i === sound}
                  aria-keyshortcuts={String(i + 1)}
                  title={label + " · " + (i + 1)}
                  onClick={() => chooseSound(i)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="sound">
            <button
              aria-label={volume ? "Mute" : "Unmute"}
              onClick={() => {
                const m = media.current!;
                m.muted = !!volume;
                m.volume = volume ? 0 : 0.8;
                level.current = volume ? 0 : 0.8;
                if (incoming.current) incoming.current.muted = m.muted;
                setVolume(level.current);
              }}
            >
              {volume ? <Volume2 /> : <VolumeX />}
            </button>
            <input
              type="range"
              aria-label="Volume"
              value={volume}
              min="0"
              max="1"
              step=".01"
              onChange={(e) => {
                level.current = +e.target.value;
                if (incoming.current) incoming.current.muted = false;
                setVolume(level.current);
                media.current!.muted = false;
                media.current!.volume = +e.target.value;
              }}
            />
          </div>
          <div className="playgroup">
            <button aria-label="Previous" onClick={() => step(-1)}>
              <SkipBack />
            </button>
            <button
              className="play"
              aria-label={paused ? "Play" : "Pause"}
              onClick={toggle}
            >
              {paused ? (
                <Play fill="currentColor" />
              ) : (
                <Pause fill="currentColor" />
              )}
            </button>
            <button aria-label="Next" onClick={() => step(1)}>
              <SkipForward />
            </button>
          </div>
          <div className="options">
            <button
              aria-label="Continuous playback"
              title="Continuous playback"
              aria-pressed={continuous}
              onClick={() => setContinuous(!continuous)}
            >
              <Loop />
            </button>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => {
                media.current!.playbackRate = +e.target.value;
                setSpeed(+e.target.value);
              }}
            >
              {[0.5, 0.75, 1, 1.25].map((x) => (
                <option key={x} value={x}>
                  {x}×
                </option>
              ))}
            </select>
            <button aria-label="Fullscreen" onClick={fullscreen}>
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
