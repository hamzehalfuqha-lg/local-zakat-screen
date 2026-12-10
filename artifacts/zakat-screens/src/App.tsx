import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Home from '@/screen/pages/home';
import SavedScreenPage from '@/screen/pages/saved';
import SettingsPage from '@/screen/pages/settings';
import { useGetBoard } from '@workspace/api-client-react';
import Ops from '@/pages/ops';
import Admin, { DemoDashboard } from '@/pages/admin';
import DemoFlow from '@/pages/demo-flow';
import { TourBar } from '@/components/tour-bar';
import { NeedsList, Poster } from '@/pages/public-board';
import NeedPage from '@/pages/need';
import AskPage from '@/pages/ask';
import RemoveNumber from '@/pages/remove';
import CommunityPage from '@/pages/community';
import {
  Redirect,
  Route,
  Switch,
  useLocation,
  useParams,
  Router as WouterRouter,
} from 'wouter';

function ToHome() {
  return <Redirect to="/" replace />;
}

/** Old screen links (/b/<id>) open the same screen at its short link, keeping ?layout= etc. */
function LegacyBoard() {
  const { boardId = '' } = useParams<{ boardId: string }>();
  const { data, isError } = useGetBoard(boardId);
  if (isError) return <NotFound />;
  if (!data) return null;
  return <Redirect to={`/m/${data.shortCode}${window.location.search}`} replace />;
}

const queryClient = new QueryClient();

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/b/:boardId" component={LegacyBoard} />
        <Route path="/m/:code" component={SavedScreenPage} />
        <Route path="/setup" component={ToHome} />
        <Route path="/preview/:postcode" component={ToHome} />
        <Route path="/admin/:token" component={Admin} />
        <Route path="/demo" component={DemoFlow} />
        <Route path="/demo/dashboard" component={DemoDashboard} />
        <Route path="/demo/flow" component={DemoFlow} />
        <Route path="/ops" component={Ops} />
        <Route path="/stats" component={Ops} />
        <Route path="/poster/:code" component={Poster} />
        <Route path="/n/:code" component={NeedsList} />
        <Route path="/n/:boardId/:campaignId" component={NeedPage} />
        <Route path="/ask/:boardId" component={AskPage} />
        <Route path="/remove/:token" component={RemoveNumber} />
        <Route path="/community/:area" component={CommunityPage} />
        <Route component={NotFound} />
      </Switch>
      <TourBar />
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
