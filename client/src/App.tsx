import { useSyncExternalStore } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BoardProvider } from "@/lib/board-context";
import { ConfirmHost } from "@/lib/confirm";
import KanbanPage from "@/pages/kanban";
import AnalyticsPage from "@/pages/analytics";
import ArchivePage from "@/pages/archive";
import NotFound from "@/pages/not-found";

// The Claude page viewer only passes a plain "#name" through, so routes map
// to "#analytics" / "#archive" instead of real paths.
const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const hashPath = () => "/" + window.location.hash.replace(/^#\/?/, "");
const navigate = (to: string) => {
  const name = to.replace(/^\/+/, "");
  if (name !== window.location.hash.replace(/^#/, "")) window.location.hash = name;
};
const useHashLocation = (): [string, (to: string) => void] => [
  useSyncExternalStore(subscribe, hashPath, () => "/"),
  navigate,
];

function App() {
  return (
    <WouterRouter hook={useHashLocation} hrefs={(href) => "#" + href.replace(/^\/+/, "")}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <ConfirmHost />
          <BoardProvider>
            <Switch>
              <Route path="/" component={KanbanPage} />
              <Route path="/analytics" component={AnalyticsPage} />
              <Route path="/archive" component={ArchivePage} />
              <Route component={NotFound} />
            </Switch>
          </BoardProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </WouterRouter>
  );
}

export default App;
