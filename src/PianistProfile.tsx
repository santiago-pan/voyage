import { useRef, useState } from "react";
import { ChevronRight, Heart, Shuffle, Play, X } from "lucide-react";
import { drawPianist, ensemble, type Pianist } from "./ensemble";

const portraitUrl = (p: Pianist) => "/art/ensemble/" + p.id + ".webp";

export function PianistProfile({
  playing,
  favorite,
  choose,
  loading,
  feedback,
}: {
  playing: Pianist;
  favorite?: Pianist;
  choose: (p: Pianist, favorite?: Pianist) => void;
  loading?: Pianist;
  feedback: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState(playing);
  return (
    <>
      <button
        className="pianist"
        aria-haspopup="dialog"
        aria-label={"Meet " + playing.name}
        onClick={() => {
          select(playing);
          dialog.current?.showModal();
        }}
      >
        <img src={portraitUrl(playing)} alt="" width="24" height="24" />
        Piano · {playing.name}
        <ChevronRight size={14} />
      </button>
      <dialog
        ref={dialog}
        className="profile"
        aria-labelledby="profile-name"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="profileBody">
          <button
            className="profileClose"
            aria-label="Close profile"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
          <img
            className="portrait"
            src={portraitUrl(selected)}
            alt={"Portrait of " + selected.name}
          />
          <div className="profileText">
            <small>The Voyage Ensemble</small>
            <div aria-live="polite">
              <h2 id="profile-name">{selected.name}</h2>
              <p>{selected.bio}</p>
            </div>
            <div
              className="profileList"
              role="group"
              aria-label="Browse pianist profiles"
            >
              {ensemble.map((member) => (
                <button
                  key={member.id}
                  aria-label={member.name}
                  title={member.name}
                  aria-pressed={selected === member}
                  onClick={() => select(member)}
                >
                  <img
                    src={portraitUrl(member)}
                    alt=""
                    width="42"
                    height="42"
                  />
                </button>
              ))}
            </div>
            <div className="profileCredit" aria-live="polite">
              {loading
                ? "Preparing " + loading.name + "…"
                : feedback || "At the piano · " + playing.name}
            </div>
            <div className="profileActions">
              <button
                disabled={!!loading || playing === selected}
                onClick={() => choose(selected, favorite)}
              >
                <Play size={15} />
                {playing === selected
                  ? "Playing this piece"
                  : "Play this piece"}
              </button>
              <button
                aria-pressed={favorite === selected}
                disabled={!!loading}
                onClick={() => choose(selected, selected)}
              >
                <Heart
                  size={15}
                  fill={favorite === selected ? "currentColor" : "none"}
                />
                {favorite === selected ? "My favorite" : "Make my favorite"}
              </button>
            </div>
            <div className="profileDefault">
              <button
                aria-pressed={!favorite}
                disabled={!!loading}
                onClick={() => {
                  const next = drawPianist(playing);
                  select(next);
                  choose(next, undefined);
                }}
              >
                <Shuffle size={15} />
                Surprise me
              </button>
              <div>
                {favorite
                  ? "Default · " + favorite.name
                  : "Random for each piece"}
              </div>
            </div>
            <div className="profileCredit fiction">
              Fictional pianists created for Voyage
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
