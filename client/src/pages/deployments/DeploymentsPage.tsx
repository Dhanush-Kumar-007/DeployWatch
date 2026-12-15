import { DeploymentsSection } from '@/components/deployments/DeploymentsSection';

export default function DeploymentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Deployments</h1>
        <p className="text-sm text-muted-foreground">
          Monitor and transition releases across environments.
        </p>
      </div>
      <DeploymentsSection />
    </div>
  );
}
