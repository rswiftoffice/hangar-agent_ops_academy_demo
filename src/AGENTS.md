# Page rules (Hangar)

Hangar writes this file on every change: never edit it. Tags after a rule: see the root `AGENTS.md`.

## Look and layout
- One layout for every app: `src/routes.tsx` (pages as route objects), `src/pages/`, `src/components/<feature>/`, `src/api/<resource>.ts` (TanStack Query hooks; the only callers of `apiFetch`), `src/hooks/`, `src/lib/`; `shared/<resource>.ts` holds the request and answer schemas. (review)
- Pages are a data router: `src/routes.tsx` exports `routes: RouteObject[]` (layout route with `AppShell`, an `<Outlet />` and `errorElement: <RouteError />`, the `path: '*'` page last); Hangar's `src/main.tsx` builds the router. Links are `Link`/`NavLink`, never `<a href>` to an app route. (check)
- Server data goes through TanStack Query: `src/api/<resource>.ts` holds the query key and the `useQuery`/`useMutation` hooks, calls `apiFetch` with the shared schema and invalidates what a change touched; pages use the hooks and never call `apiFetch`, `fetch` or load data in `useEffect`.
- Request bodies and answers use the zod schemas in `shared/<resource>.ts` (imported as `@shared/<resource>`); a field's message from the server (`ApiError.fields`) shows under its input.
- No CDN: every library is an npm package pinned to an exact version and bundled by Vite (browser libraries in `devDependencies`). Nothing in `src/` is secret; browser settings come from an `/api` route, never a `VITE_*` variable. (check, review)
- UI from `@/components/ui/*` (shadcn/ui) and `@/components/hangar/*` (AppShell, PageHeader, EmptyState, StatTile, Loading, ErrorState, SampleBadge, RouteError), icons from `lucide-react`. Tailwind classes with Hangar's semantic colours only (`bg-card`, `text-muted-foreground`, `bg-primary`, `bg-success-soft`); no palette colours, arbitrary hex values, `dark:` classes or `@apply`, no `tailwind.config.js`. (review)
- Every page that loads data shows `Loading`, `ErrorState` and `EmptyState`. Forms clear only after the request succeeds.
- A dialog for a picked row takes the row as a prop and is rendered with `key={row.id}`, so it never keeps the last row's id; a failed mutation shows its field messages, else `error.message` above the buttons. (review)
- Phone and tablet: grids start at one column and add columns at `sm:`/`md:`/`lg:`, no fixed pixel widths on layout elements, tables are the `Table` component (it scrolls inside its card). Check pages at 375px and 1280px wide. (review)
- Repeated UI is one component; a page past about 300 lines is split into components.

## Words on the page
- Language: the app's interface is in the owner's language (the language of the request that built it; English when they wrote in English).
  - That covers the `lang` attribute on `<html>` (`zh-SG`, `en-SG`, `ms-SG`, `ta-SG`), every label, message and validation error, and the wording of sample data.
  - Dates and numbers are formatted for that language (`Intl` with the locale tag), still in `Asia/Singapore` time.
  - Code identifiers, file names, routes and logs stay English.
  - Extend an existing interface in its own language; change it only when the owner asks.
- Sample or placeholder values (a date, venue, price, contact) never look real on a public page: label them "Sample" or hide the section until the owner sets a real value.
- An anonymous form says "This form does not ask for or store your name" and never promises more (the platform keeps standard system logs with network addresses).
- An export button names its format ("Excel file (.xlsx)" or "CSV (opens in Excel)").
- A CSV text cell starting with `=`, `+`, `-`, `@`, a tab or a carriage return gets a leading `'` before the usual quoting, so it never runs as a formula. (review)
