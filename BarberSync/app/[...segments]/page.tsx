import AppShell from '@/components/app-shell';

type PageProps = { params: { segments?: string[] } };

export default function DynamicPage({ params }: PageProps): JSX.Element {
  const segments = params.segments ?? [];
  const route = `/${segments.join('/')}`;
  const shopId = segments[0] === 'shops' ? segments[1] : undefined;
  return <AppShell route={route} shopId={shopId} />;
}
