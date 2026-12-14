import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Outlet, RouterProvider, createRootRoute, createRoute, createRouter, redirect } from "@tanstack/react-router";
import { Toast } from "@heroui/react";
import { Layout } from "./components/Layout";
import { getToken } from "./lib/api";
import { applyTheme, currentTheme } from "./lib/theme";
import { LoginPage } from "./pages/Login";
import { DashboardPage } from "./pages/Dashboard";
import { ContentTypesPage } from "./pages/ContentTypes";
import { ContentTypeEditorPage } from "./pages/ContentTypeEditor";
import { ContentListPage, ContentManagerIndexPage } from "./pages/ContentManager";
import { EntryEditorPage } from "./pages/EntryEditor";
import "./styles.css";

applyTheme(currentTheme());

const rootRoute = createRootRoute({
  component: () => (
    <>
      <Toast.Provider />
      <Outlet />
    </>
  ),
  notFoundComponent: () => <p className="p-8">Página não encontrada.</p>,
  errorComponent: ({ error }) => (
    <div className="p-8">
      <h1 className="mb-2 text-xl font-semibold">Ocorreu um erro no painel</h1>
      <pre className="whitespace-pre-wrap text-sm text-danger">{error instanceof Error ? error.message : String(error)}</pre>
    </div>
  ),
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: LoginPage,
});

// tudo o resto exige o token
const layoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "layout",
  beforeLoad: () => {
    if (!getToken()) throw redirect({ to: "/login" });
  },
  component: Layout,
});

const dashboardRoute = createRoute({ getParentRoute: () => layoutRoute, path: "/", component: DashboardPage });
const contentTypesRoute = createRoute({ getParentRoute: () => layoutRoute, path: "/content-types", component: ContentTypesPage });
const contentTypeRoute = createRoute({ getParentRoute: () => layoutRoute, path: "/content-types/$uid", component: ContentTypeEditorPage });
const managerRoute = createRoute({ getParentRoute: () => layoutRoute, path: "/content-manager", component: ContentManagerIndexPage });
const listRoute = createRoute({ getParentRoute: () => layoutRoute, path: "/content-manager/$uid", component: ContentListPage });
const entryRoute = createRoute({
  getParentRoute: () => layoutRoute,
  path: "/content-manager/$uid/$documentId",
  component: EntryEditorPage,
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  layoutRoute.addChildren([dashboardRoute, contentTypesRoute, contentTypeRoute, managerRoute, listRoute, entryRoute]),
]);

const router = createRouter({ routeTree, defaultPreload: false });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
