import { EmbedBridge } from "@/components/embed-bridge";
import { PublicForm, formMetadata } from "@/components/public-form";

export const generateMetadata = async ({ params }: PageProps<"/embed/[slug]">) => formMetadata((await params).slug);

/** What embed.js shows inside other sites. The only page that may be framed: see next.config.ts. */
export default async function EmbeddedForm({ params, searchParams }: PageProps<"/embed/[slug]">) {
  return (
    <main>
      <EmbedBridge>
        <PublicForm slug={(await params).slug} query={await searchParams} embed />
      </EmbedBridge>
    </main>
  );
}
