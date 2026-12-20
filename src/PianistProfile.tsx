import { useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { ensemble, type Pianist } from "./ensemble";

const portraitUrl = (p: Pianist) => "/art/ensemble/" + p.id + ".webp";

export function PianistProfile({ playing }: { playing: Pianist }) {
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
                  <img src={portraitUrl(member)} alt="" width="42" height="42" />
                </button>
              ))}
            </div>
            <div className="profileCredit">
              Fictional pianist ·{" "}
              {playing === selected
                ? "Now performing"
                : "Piano by " + playing.name}
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
