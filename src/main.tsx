import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { getRouter } from "./router";
import { MapsProvider } from "./components/MapsProvider";

import "./styles.css";

const queryClient = new QueryClient();
const router = getRouter();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <MapsProvider>
        <RouterProvider router={router} />
      </MapsProvider>
    </QueryClientProvider>
  </React.StrictMode>
);