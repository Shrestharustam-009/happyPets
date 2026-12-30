import { query } from "@/lib/db"

export async function generateMetadata({ params }) {
  try {
    const { slug } = await params
    let posts = []
    try {
      posts = await query(
        `SELECT title, slug, excerpt, featured_image, seo_title, seo_slug, seo_description, focus_keyphrase, tags
         FROM blog_posts
         WHERE (slug = ? OR seo_slug = ?) AND is_published = 1
         LIMIT 1`,
        [slug, slug]
      )
    } catch (err) {
      if (err?.code !== "ER_BAD_FIELD_ERROR") throw err
      posts = await query(
        `SELECT title, slug, excerpt, featured_image, tags
         FROM blog_posts
         WHERE slug = ? AND is_published = 1
         LIMIT 1`,
        [slug]
      )
    }

    if (!posts || posts.length === 0) {
      return {
        title: "Blog Article | HappyPets Animal Clinic",
      }
    }

    const post = posts[0]
    const metaTitle = post.seo_title || post.title
    const metaDescription = post.seo_description || post.excerpt || ""
    const tagList = post.tags
      ? String(post.tags)
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : []
    const keywords = [post.focus_keyphrase, ...tagList].filter(Boolean)
    const canonicalSlug = post.seo_slug || post.slug

    return {
      title: metaTitle,
      description: metaDescription,
      ...(keywords.length > 0 ? { keywords } : {}),
      alternates: {
        canonical: `https://happypets.com.np/blog/${canonicalSlug}`,
      },
      openGraph: {
        title: metaTitle,
        description: metaDescription,
        type: "article",
        images: post.featured_image ? [post.featured_image] : [],
      },
      twitter: {
        card: "summary_large_image",
        title: metaTitle,
        description: metaDescription,
        images: post.featured_image ? [post.featured_image] : [],
      },
    }
  } catch (error) {
    console.error("[v0] Error generating blog metadata:", error)
    return {
      title: "HappyPets Blog",
    }
  }
}

export default function BlogPostLayout({ children }) {
  return children
}
