import { useCallback } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MediaLibrary, SORTS, type MediaSearch } from "../../components/media/MediaLibrary";
import { MEDIA_KINDS, type MediaKind, type MediaSort } from "../../lib/types";

// Media Library (fase 4). Pasta, pesquisa, filtro, ordem e vista vivem no URL.
export const Route = createFileRoute("/_app/media")({
  validateSearch: (s: Record<string, unknown>): MediaSearch => ({
    folder: Number(s.folder) > 0 ? Math.floor(Number(s.folder)) : undefined,
    q: typeof s.q === "string" && s.q.trim() !== "" ? s.q.trim() : undefined,
    type: MEDIA_KINDS.includes(s.type as MediaKind) ? (s.type as MediaKind) : undefined,
    sort: SORTS.some((x) => x.id === s.sort) && s.sort !== "createdAt:desc" ? (s.sort as MediaSort) : undefined,
    view: s.view === "list" ? "list" : undefined,
    // ficheiro a seleccionar (com os detalhes abertos) ao entrar
    file: Number(s.file) > 0 ? Math.floor(Number(s.file)) : undefined,
  }),
  component: MediaPage,
});

function MediaPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const setSearch = useCallback(
    (patch: Partial<MediaSearch>) =>
      void navigate({
        search: (s: MediaSearch) => ({ ...s, ...patch }),
        replace: "q" in patch && Object.keys(patch).length === 1,
      }),
    [navigate],
  );
  return <MediaLibrary search={search} setSearch={setSearch} />;
}
