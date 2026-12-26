import { RegisterForm } from "@/components/AuthForms";
export default async function Page({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  return <RegisterForm role={one(sp.role)} next={one(sp.next)} />;
}
