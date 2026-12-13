import { createFileRoute } from '@tanstack/react-router';
import { seoHead } from '@/lib/seo';
import { AuthShell } from '@/components/AuthShell';
import { CloudAuthForm } from '@/components/CloudAuthForm';
export const Route = createFileRoute('/forgot-password')({
  head: () => seoHead('/forgot-password'),
  component: AuthPage,
});
function AuthPage() { return <AuthShell title="পাসওয়ার্ড পুনরুদ্ধার" switchText="" switchLabel="হোমে ফিরুন" switchTo="/home" activeTab="login" bengali><CloudAuthForm recovery /></AuthShell>; }
