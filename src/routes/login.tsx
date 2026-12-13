import { createFileRoute } from '@tanstack/react-router';
import { seoHead } from '@/lib/seo';
import { AuthShell } from '@/components/AuthShell';
import { CloudAuthForm } from '@/components/CloudAuthForm';
export const Route = createFileRoute('/login')({
  head: () => seoHead('/login'),
  component: AuthPage,
});
function AuthPage() { return <AuthShell title="লগইন" switchText="" switchLabel="হোমে ফিরুন" switchTo="/home" activeTab="login" bengali><CloudAuthForm  /></AuthShell>; }
