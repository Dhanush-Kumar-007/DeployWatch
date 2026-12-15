import { IncidentsSection } from '@/components/incidents/IncidentsSection';

export default function IncidentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Incidents</h1>
        <p className="text-sm text-muted-foreground">
          Track operational issues, timeline updates, and resolution status.
        </p>
      </div>
      <IncidentsSection />
    </div>
  );
}
