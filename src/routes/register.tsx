import { createFileRoute } from '@tanstack/react-router';
import { seoHead } from '@/lib/seo';
import { AuthShell } from '@/components/AuthShell';
import { CloudAuthForm } from '@/components/CloudAuthForm';
export const Route = createFileRoute('/register')({
  head: () => seoHead('/register'),
  component: AuthPage,
});
function AuthPage() { return <AuthShell title="রেজিস্ট্রেশন" switchText="" switchLabel="হোমে ফিরুন" switchTo="/home" activeTab="register" bengali><CloudAuthForm register /></AuthShell>; }
