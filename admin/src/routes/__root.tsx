import { Outlet, createRootRoute } from "@tanstack/react-router";
import { Toast } from "@heroui/react";
import { NotFound } from "../components/RouteStates";

export const Route = createRootRoute({
  component: () => (
    <>
      <Toast.Provider placement="bottom end" />
      <Outlet />
    </>
  ),
  notFoundComponent: NotFound,
});
