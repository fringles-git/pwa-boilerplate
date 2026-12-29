// One screen per step, at /?step=name and so on. In development only.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { focusHeading } from "../../../lib/focus";
import type { Steps } from "../steps";
import { FinishStep } from "./finish-step";
import { stepLink } from "./form";
import { IconStep } from "./icon-step";
import { NameStep } from "./name-step";
import { UpdatesStep } from "./updates-step";
import { WindowStep } from "./window-step";

const SCREENS = [
  { id: "name", label: "Name", title: "Name and color", form: NameStep },
  { id: "icon", label: "Icon", title: "Icon", form: IconStep },
  { id: "window", label: "Window", title: "How should it open?", form: WindowStep },
  { id: "updates", label: "Updates", title: "When should it update?", form: UpdatesStep },
  { id: "finish", label: "Finish", title: "Your app is ready", form: null },
] as const;

export default function Setup({ steps }: { steps: Steps }) {
  const navigate = useNavigate();
  const { step } = useSearch({ strict: false }) as { step?: string };
  const asked = SCREENS.findIndex(({ id }) => id === step);
  // The home page itself opens the first step that is left.
  const next = SCREENS.findIndex(({ id }) => id === "finish" || !steps.isDone(id));
  const index = asked === -1 ? next : asked;
  const { id, title, form: Form } = SCREENS[index]!;

  // Under its own address, so that Back returns to it once it is done.
  useEffect(() => {
    if (step !== id) void navigate({ ...stepLink(id), replace: true });
  }, [step, id, navigate]);

  // The router only does this when the path changes.
  const shown = useRef(id);
  useEffect(() => {
    if (shown.current === id) return;
    shown.current = id;
    focusHeading();
    window.scrollTo(0, 0);
  }, [id]);

  // Until the page reloads by itself, a click would be lost.
  const [restarting, setRestarting] = useState(false);

  const back = SCREENS[index - 1]?.id;
  return (
    <div className="space-y-6 inert:opacity-60" inert={restarting}>
      <nav aria-label="Steps">
        <ol className="flex gap-1 sm:gap-2">
          {SCREENS.map((screen, position) => {
            const done = steps.isDone(screen.id);
            return (
              <li key={screen.id} className="flex-1">
                <Link
                  {...stepLink(screen.id)}
                  className="group flex min-h-11 items-center gap-2 rounded-control text-sm font-medium text-muted hover:text-ink aria-[current=page]:text-ink max-sm:flex-col max-sm:gap-1 max-sm:text-xs"
                >
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-full border border-accent text-xs font-semibold tabular-nums group-aria-[current=page]:ring-4 group-aria-[current=page]:ring-accent/25 ${done ? "bg-accent text-on-accent" : "bg-accent-soft text-accent"}`}
                  >
                    {done ? (
                      <Check role="img" aria-label="Done:" size={16} strokeWidth={3} />
                    ) : (
                      position + 1
                    )}
                  </span>
                  {screen.label}
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="space-y-1">
        <p className="text-sm text-muted">
          Start a new app, step {index + 1} of {SCREENS.length}
        </p>
        <h1 tabIndex={-1} className="text-3xl font-bold tracking-tight">
          {title}
        </h1>
      </div>

      {Form ? (
        <Form
          key={id}
          back={back}
          next={SCREENS[index + 1]!.id}
          onRestart={() => setRestarting(true)}
          onSaved={(appId) => {
            steps.tick(id, true, appId);
            void navigate(stepLink(SCREENS[index + 1]!.id));
          }}
        />
      ) : (
        <FinishStep
          back={back!}
          steps={steps}
          onDone={() => {
            steps.tick(id, true);
            void navigate({ to: "/", search: {} });
          }}
        />
      )}
    </div>
  );
}
