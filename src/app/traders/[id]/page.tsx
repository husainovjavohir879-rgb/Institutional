import { notFound } from "next/navigation";
import { SEED_TRADERS, getTraderById } from "@/data/seed-traders";
import { TraderAuditRoom } from "@/components/features/traders/TraderAuditRoom";

export function generateStaticParams() {
  return SEED_TRADERS.map((t) => ({ id: t.id }));
}

export default async function TraderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trader = getTraderById(id);
  if (!trader) notFound();
  return <TraderAuditRoom trader={trader} />;
}
