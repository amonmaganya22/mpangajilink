import { TenantInvitationPage } from "@/components/tenant-invitation-page";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TenantInvitationPage token={token} />;
}
