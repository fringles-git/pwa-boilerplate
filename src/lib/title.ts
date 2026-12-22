import { APP } from "../app";

/** Value for a route's `head`: sets the document title. */
export function pageTitle(page?: string) {
  return { meta: [{ title: page ? `${page} · ${APP.name}` : APP.name }] };
}
