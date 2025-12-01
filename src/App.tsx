import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import '@/i18n';
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Apply from "./pages/Apply";
import Applications from "./pages/Applications";
import ApplicationDetail from "./pages/ApplicationDetail";
import Groups from "./pages/Groups";
import GroupForm from "./pages/groups/GroupForm";
import GroupDetail from "./pages/groups/GroupDetail";
import EventForm from "./pages/events/EventForm";
import Events from "./pages/Events";
import People from "./pages/People";
import PersonForm from "./pages/people/PersonForm";
import PersonProfile from "./pages/people/PersonProfile";
import PurchaseRequests from "./pages/PurchaseRequests";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/apply" element={<Apply />} />
            <Route path="/apply/:siteSlug" element={<Apply />} />
            <Route path="/" element={<Index />} />
            <Route path="/applications" element={<Applications />} />
            <Route path="/applications/:id" element={<ApplicationDetail />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/groups/new" element={<GroupForm />} />
            <Route path="/groups/:id" element={<GroupDetail />} />
            <Route path="/groups/:id/edit" element={<GroupForm />} />
            <Route path="/groups/:groupId/events/new" element={<EventForm />} />
            <Route path="/groups/:groupId/events/:eventId" element={<EventForm />} />
            <Route path="/events" element={<Events />} />
            <Route path="/people" element={<People />} />
            <Route path="/people/new" element={<PersonForm />} />
            <Route path="/people/:id" element={<PersonProfile />} />
            <Route path="/people/:id/edit" element={<PersonForm />} />
            <Route path="/purchase-requests" element={<PurchaseRequests />} />
            <Route path="/settings" element={<Settings />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
