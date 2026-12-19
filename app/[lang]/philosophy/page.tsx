import type { Metadata } from "next";
import { brandPageMetadata, BrandPageView } from "@/lib/brand-pages";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ lang: string }> };

export const generateMetadata = (args: Params): Promise<Metadata> => brandPageMetadata(args, "philosophy");

export default async function Page(props: Params) {
  return <BrandPageView params={props.params} pageKey="philosophy" />;
}
