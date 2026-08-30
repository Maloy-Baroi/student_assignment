import { ProfileForm } from '@/components/ProfileForm';
import { PageHeading } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import type { User } from '@/lib/types';

export default async function ProfilePage() {
  const user = await serverFetch<User>('/api/v1/profile/');
  return (
    <>
      <PageHeading title="Profile" description="Your contact details and password." />
      <ProfileForm user={user} />
    </>
  );
}
