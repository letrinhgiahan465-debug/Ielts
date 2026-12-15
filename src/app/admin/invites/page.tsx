import { Card } from "@/components/ui/card";
import { InviteManager } from "@/features/admin/components/invite-manager";
import { PageHeader } from "@/features/admin/components/page-header";
import { listInvites } from "@/server/admin/queries";
import { requirePagePermission } from "@/server/admin/session";

export const metadata = { title: "Invite codes" };

export default async function InvitesPage() {
  await requirePagePermission("users.manage_roles");
  const invites = await listInvites();
  return (
    <>
      <PageHeader title="Invite codes" description="Only people with a valid invite code can sign up. Everyone who signs up with a code starts as a learner." />
      <Card>
        <InviteManager invites={invites} now={Date.now()} />
      </Card>
    </>
  );
}
