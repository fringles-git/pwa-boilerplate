import { ButtonLink } from "../../ui/button-link";
import { PageHeader } from "../../ui/page-header";

export function NoteNotFound() {
  return (
    <section>
      <PageHeader title="Note not found" />
      <p className="mb-6 text-muted">It may have been deleted, or be on another device.</p>
      <ButtonLink to="/notes" variant="solid">
        See all notes
      </ButtonLink>
    </section>
  );
}
