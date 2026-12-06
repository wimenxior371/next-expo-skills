---
name: next-seo-friendly
description: Make Next.js App Router pages crawlable, indexable, and citable by search engines and AI answer engines - rendering choice per page, metadata, canonical URLs, sitemap, robots, JSON-LD, URL design, Core Web Vitals, and GEO. Use when building or reviewing a public Next.js page or site for SEO, adding metadata or structured data, or auditing why pages do not rank or get indexed.
---

# Next.js SEO-Friendly Pages

Next.js gives you server-rendered HTML, metadata control, and performance primitives, but none of it is automatic. A page ranks when a crawler receives its content in the initial HTML, can tell which URL is the preferred one, understands what the page is about, and gets it fast. Work through the sections in that order. Check the installed Next.js version and the app's caching model before applying version-specific APIs.

## Choose rendering by whether the page must rank

Decide per page, before anything else. Content that only appears after client-side fetching is the most damaging mistake, because crawlers and AI systems index the HTML they are served.

| Page | Rendering |
| --- | --- |
| Landing pages | Static (SSG) |
| Blog and article pages | Static, or ISR when content changes after publish |
| Product pages | ISR, so price and stock refresh without a full rebuild |
| Dynamic public pages | SSR or ISR |
| Dashboards and private pages | Client rendering is fine. They do not need to rank |
| Anything SEO-critical | Never client-only |

- Fetch SEO-relevant content in Server Components. Keep `'use client'` to interactive leaves, and pass content to them as props or children so it stays in the server HTML.
- Static means prerendered at build (`generateStaticParams` for dynamic segments). ISR means prerendered with timed or on-demand revalidation. With Cache Components that is `'use cache'` plus `cacheLife` and `cacheTag`. Otherwise it is `revalidate` and `revalidateTag`.
- Confirm by viewing the raw HTML response (`curl`), not the hydrated DOM. The heading, body copy, and links must be there.

## Give every indexable page unique metadata

Use the Metadata API only. Do not hand-write `<title>`, `<meta>`, or `<link rel="canonical">` in a layout's `<head>`: a canonical hardcoded in the root layout ends up on every page and points them all at one URL.

- **Title**: unique per page, descriptive, with the primary keyword. Set `title: { default, template }` in the root layout so pages supply only their own part.
- **Description**: a clear, compelling summary. It does not raise rankings directly. It earns the click from the results page.
- **Canonical**: `alternates.canonical` on every indexable page, pointing at the preferred URL, so parameter and duplicate variants consolidate.
- **Open Graph**: title, description, image, and `type` for LinkedIn, Facebook, and messaging previews.
- **Twitter card**: `summary_large_image` with title, description, and image for X.
- Set `metadataBase` once in the root layout and use relative paths below it. Do not combine it with an already absolute image URL built by string concatenation, which produces a doubled origin.
- Static pages export `metadata`. Blog posts, products, and service pages use `generateMetadata` so each record gets its own title, description, canonical, and image. Await `params`, and share the data read with the page so it is not fetched twice.

```tsx
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${slug}` },
    openGraph: { type: 'article', title: post.title, description: post.excerpt, images: [post.cover] },
    twitter: { card: 'summary_large_image' },
  }
}
```

## Make the site crawlable

- **Sitemap**: `app/sitemap.ts` generated from the same data source as the routes, so new pages appear without a manual edit. List only canonical, indexable URLs. Submit it in Google Search Console.
- **Robots**: `app/robots.ts` to keep crawlers out of private, admin, and API paths, with a `sitemap` reference. Robots controls crawling. To keep a reachable page out of the index, use `robots: { index: false }` in its metadata instead.
- **Links**: internal navigation goes through `next/link` so it renders as real `<a href>`. Link related content to each other. Internal linking is how crawlers find and weigh pages.
- **Status codes**: call `notFound()` for missing records so the response is a real 404, not an empty 200. When a URL changes, add a permanent redirect (`redirects` in `next.config`, or `permanentRedirect`).
- Audit internal links, redirects, and 404s regularly. Broken links waste crawl and leak ranking.

## Design URLs to be read

| Rule | Good | Bad |
| --- | --- | --- |
| Short and descriptive | `/blog/nextjs-seo-best-practices` | `/blog/post?id=123` |
| Primary keyword once, no stuffing | `/services/nextjs-development` | `/services/best-nextjs-development-seo-web-development` |
| Hyphens between words | `/technical-seo-checklist` | `/technical_seo_checklist` |
| Path segments, not query strings | `/blog/core-web-vitals-guide` | `/blog?category=seo&id=45` |
| Logical hierarchy | `/blog/nextjs-seo-guide` | `/page123/content456` |

Route on a slug (`app/blog/[slug]/page.tsx`), not a numeric id in a query string. Keep query parameters for filters and sorting, and canonicalize those variants to the clean URL.

## Add JSON-LD structured data

Structured data tells engines what the page is, makes it eligible for rich results, and is one of the clearer signals AI systems read. Eligibility is not a guarantee.

| Schema | Use for |
| --- | --- |
| `Article` / `BlogPosting` | Blog posts, news |
| `FAQPage` | FAQ sections, guides with questions and answers |
| `Organization` | Site-wide brand identity, usually in the root layout |
| `Product` | Ecommerce product pages |
| `BreadcrumbList` | Any page in a hierarchy: blogs, shops, service sites |
| `LocalBusiness` | Local businesses and agencies |

- Render it in a Server Component as a `<script type="application/ld+json">`, from the same data that renders the page.
- The markup must match what is visibly on the page. Do not mark up FAQs, ratings, or prices the visitor cannot see.
- Use absolute URLs for `url`, `image`, and `mainEntityOfPage`. One entity per concept. Do not emit both `Article` and `BlogPosting` for the same post.
- Escape `<` when serializing, since the content often comes from a CMS.

```tsx
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
/>
```

## Hit Core Web Vitals

| Metric | Measures | Target |
| --- | --- | --- |
| LCP | Loading | under 2.5 s |
| INP | Responsiveness | under 200 ms |
| CLS | Visual stability | under 0.1 |

- **Images**: `next/image` everywhere, which serves WebP or AVIF and lazy-loads below the fold. Give every meaningful image descriptive `alt` text. It serves accessibility and image search.
- **LCP**: optimize the hero image, fonts, and server response time. Mark only the actual LCP image for early loading, load fonts with `next/font`, and serve the page static or cached where possible.
- **INP**: ship less JavaScript. Keep Client Components small, load heavy widgets with `next/dynamic`, and load third-party scripts through `next/script` with a deferred strategy. Remove the ones nobody uses.
- **CLS**: give images, video, embeds, and ad slots explicit dimensions or a reserved aspect ratio.
- **Video**: compress, stream where possible, and do not autoload it above the fold.
- **Caching**: let static assets and prerendered pages be served from the CDN and browser cache.
- **Mobile**: build responsive layouts and test on real mobile viewports. Indexing is mobile-first.

## Write for AI answer engines (GEO)

AI Overviews, ChatGPT, Gemini, Claude, and Perplexity summarize and cite pages instead of only ranking them. The goal shifts from earning a click to being the source that gets quoted.

| | Traditional SEO | GEO |
| --- | --- | --- |
| Goal | Rank the page | Get cited |
| Focus | Keywords, links, performance | Structure, clarity, authority |
| Output | Search results | AI answers and citations |
| Success | Clicks and rankings | Mentions and references |

Everything above is the foundation: server-rendered HTML, clean URLs, speed, and JSON-LD. On top of that, shape the content so a passage can be lifted on its own:

- One `<h1>`, then a heading hierarchy that mirrors the questions a reader asks.
- Answer directly in the first sentence under each heading, then elaborate.
- Add an FAQ section with real questions, marked up as `FAQPage`.
- Add a short key-takeaways block.
- Keep content current and show it: a visible updated date, with `dateModified` in the schema.

## Audit before shipping

Check the built output, not the source. For each important page:

- Raw HTML contains the main content and internal links.
- Exactly one `<title>`, one meta description, and one canonical, and the canonical is this page's own preferred URL.
- Open Graph and Twitter image URLs are absolute and load.
- JSON-LD validates in the Rich Results Test and matches the visible content.
- The page is in `sitemap.xml` and not blocked by `robots.txt`. Private pages are blocked or `noindex`.
- Missing records return 404. Moved URLs redirect permanently.
- Lighthouse or PageSpeed meets the three Core Web Vitals targets on mobile.

After launch, watch Google Search Console for indexing coverage, crawl errors, and search performance, and re-audit periodically for missing metadata, broken links, and regressions.

## Mistakes and fixes

| Mistake | Fix |
| --- | --- |
| Missing or duplicated metadata | Unique title and description per important page |
| Client-only rendering of public content | Static, ISR, or SSR |
| Poor Core Web Vitals | Optimize images, cut JavaScript, speed up the server response |
| No structured data | JSON-LD for articles, FAQs, products, organization |
| Duplicate content | Canonical URLs and distinct page content |
| Broken links | Audit internal links, redirects, and 404s |
| Poor mobile experience | Responsive design, tested on mobile |
| No sitemap or robots | `app/sitemap.ts` and `app/robots.ts`, sitemap submitted |
| Unoptimized images | `next/image`, WebP or AVIF, descriptive alt text |
| Ignoring Search Console | Monitor indexing, crawl errors, and performance |
