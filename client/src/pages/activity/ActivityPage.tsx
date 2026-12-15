import { ActivitySection } from '@/components/activity/ActivitySection';

export default function ActivityPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Activity</h1>
        <p className="text-sm text-muted-foreground">
          Audit trail across projects, deployments, and incidents.
        </p>
      </div>
      <ActivitySection />
    </div>
  );
}
