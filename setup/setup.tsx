// Sets up a new app: one screen per step, at /?step=name and so on, before the home page. Only in
// development. To remove it, delete this folder and the lines marked `setup/` that import it, in
// vite.config.ts and src/routes/index.tsx.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { ButtonLink } from "../src/ui/button-link";
import { focusHeading } from "../src/lib/focus";
import { isFinished, rememberFinished } from "./finished";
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

/** The setup until it is finished, or asked for again. Then `page`, the app's own. */
export default function Setup({ page }: { page: ReactNode }) {
  const { step } = useSearch({ strict: false }) as { step?: string };
  const [finished, setFinished] = useState(isFinished);
  if (step || !finished) {
    return <Steps step={step} finished={finished} onFinish={() => setFinished(true)} />;
  }
  return (
    <div className="space-y-6">
      <div>{page}</div>
      <section className="space-y-3 rounded-card border border-dashed border-control p-5">
        <h2 className="font-semibold">Your app starts here</h2>
        <p className="text-sm text-muted">
          Edit <code>src/features/home/home-page.tsx</code> to replace this page. Only you see this
          box: it is not in the build.
        </p>
        <ButtonLink to="/" search={{ step: "name" } as object}>
          Change the setup
        </ButtonLink>
      </section>
    </div>
  );
}

interface StepsProps {
  step: string | undefined;
  finished: boolean;
  onFinish: () => void;
}

function Steps({ step, finished, onFinish }: StepsProps) {
  const navigate = useNavigate();
  const index = Math.max(
    0,
    SCREENS.findIndex(({ id }) => id === step),
  );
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
            const done = position < index;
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
            if (finished) rememberFinished(appId);
            void navigate(stepLink(SCREENS[index + 1]!.id));
          }}
        />
      ) : (
        <FinishStep
          back={back!}
          onDone={() => {
            rememberFinished();
            onFinish();
            void navigate({ to: "/", search: {} });
          }}
        />
      )}
    </div>
  );
}
