import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

// Replaced in Phase 7.
export default function DashboardPage() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>DeployWatch</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>Scaffold OK</p>
          <Button type="button">Continue</Button>
        </CardContent>
      </Card>
    </main>
  );
}
