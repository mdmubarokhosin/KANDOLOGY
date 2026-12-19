import type { Metadata } from "next";
import { policyMetadata, PolicyPageView } from "@/lib/policy-pages";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ lang: string }> };

export const generateMetadata = (args: Params): Promise<Metadata> => policyMetadata(args, "privacy");

export default async function Page(props: Params) {
  return <PolicyPageView params={props.params} policyId="privacy" />;
}
