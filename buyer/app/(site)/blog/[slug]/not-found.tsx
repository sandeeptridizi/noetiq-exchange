import { ContentMissing } from "@/components/content/content-missing"

export default function ArticleNotFound() {
  return <ContentMissing title="We couldn't find that article" href="/blog" label="Read the blog" />
}
