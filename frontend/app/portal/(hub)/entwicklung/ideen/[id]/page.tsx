import IdeaDetailView from "@/components/portal/ideas/IdeaDetailView";

export const metadata = { title: "Idee - Ideen-Radar - Tracebuild" };

export default function IdeeDetailPage({ params }: { params: { id: string } }) {
  return <IdeaDetailView id={params.id} />;
}
