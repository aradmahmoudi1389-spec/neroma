import Studio from "@/components/studio/Studio";

export const metadata = { title: "استودیو | نروما" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Studio key={id} projectId={id} />;
}
