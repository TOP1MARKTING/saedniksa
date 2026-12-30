/** Build-time snapshot of blog articles; other site content is source-controlled. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { extractArticleImages } from './lib/extract-article-images.mjs'
import { getBuildDb, plainValue } from './lib/firebase-build.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'src/data/generated')

function stripRental(text) {
  return String(text || '')
    .replace(/\s*\(\s*الصفحة\s*للإيجار\s*\)\s*/gu, ' ')
    .replace(/\s*الصفحة\s*للإيجار\s*/gu, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function stripRentalHtml(html) {
  return String(html || '')
    .replace(/<p>\s*<strong>\s*الصفحة\s*للإيجار\s*<\/strong>\s*<\/p>\n?/giu, '')
    .replace(/\(\s*الصفحة\s*للإيجار\s*\)/gu, '')
    .replace(/الصفحة\s*للإيجار/gu, '')
}

function writeJson(file, payload) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
}

function sanitizeArticle(article) {
  return {
    ...article,
    titleAr: stripRental(article.titleAr),
    titleEn: stripRental(article.titleEn),
    metaTitleAr: String(article.metaTitleAr || '').trim(),
    metaDescriptionAr: String(article.metaDescriptionAr || '').trim(),
    excerptAr: stripRental(article.excerptAr),
    contentHtmlAr: stripRentalHtml(article.contentHtmlAr),
  }
}

function mapArticle(docSnap) {
  const data = plainValue(docSnap.data() || {})
  return sanitizeArticle({
    id: data.id || docSnap.id,
    slug: data.slug || '',
    serviceSlug: data.serviceSlug || '',
    citySlug: data.citySlug || '',
    titleAr: data.titleAr || '',
    titleEn: data.titleEn || data.titleAr || '',
    excerptAr: data.excerptAr || '',
    excerptEn: data.excerptEn || data.excerptAr || '',
    contentHtmlAr: data.contentHtmlAr || '',
    contentHtmlEn: data.contentHtmlEn || '',
    contentAr: Array.isArray(data.contentAr) ? data.contentAr : [],
    contentEn: Array.isArray(data.contentEn) ? data.contentEn : [],
    publishedAt: data.publishedAt || '',
    updatedAt: data.updatedAt || data.publishedAt || '',
    readMinutes: data.readMinutes || 5,
    image: data.image || '',
    imageAltAr: data.imageAltAr || data.titleAr || '',
    imageAltEn: data.imageAltEn || data.titleEn || data.titleAr || '',
    coverUrlEn: data.coverUrlEn || '',
    category: data.category || 'trades',
    author: data.author || '',
    tags: data.tags || '',
    status: 'published',
    featured: Boolean(data.featured),
    metaTitleAr: data.metaTitleAr || '',
    metaDescriptionAr: data.metaDescriptionAr || '',
    metaTitleEn: data.metaTitleEn || '',
    metaDescriptionEn: data.metaDescriptionEn || '',
    companyName: data.companyName || '',
    companyLogo: data.companyLogo || '',
    companyAboutAr: data.companyAboutAr || '',
    companyAboutEn: data.companyAboutEn || '',
  })
}

function toLiteArticle(article) {
  return {
    ...article,
    contentHtmlAr: '',
    contentHtmlEn: '',
    contentAr: [],
    contentEn: [],
    companyAboutAr: '',
    companyAboutEn: '',
  }
}

function writeArticles(articles, syncedAt) {
  const payload = {
    syncedAt,
    source: 'firestore',
    count: articles.length,
    articles,
  }
  writeJson(join(outDir, 'articles.json'), payload)
  writeJson(join(outDir, 'articles-lite.json'), {
    syncedAt,
    source: 'firestore',
    count: articles.length,
    articles: articles.map(toLiteArticle),
  })
  const compact = `${JSON.stringify(payload, null, 2)}\n`
  mkdirSync(join(root, 'api'), { recursive: true })
  writeFileSync(join(root, 'api/articles-snapshot.json'), compact, 'utf8')
  writeFileSync(join(root, 'public/articles-snapshot.json'), compact, 'utf8')
}

const db = getBuildDb(root)
const syncedAt = new Date().toISOString()

const articleSnap = await getDocs(
  query(collection(db, 'articles'), where('status', '==', 'published')),
)

let articles = articleSnap.docs
  .map(mapArticle)
  .filter((article) => article.slug)
  .sort((a, b) =>
    String(b.updatedAt || b.publishedAt).localeCompare(String(a.updatedAt || a.publishedAt)),
  )

writeArticles(articles, syncedAt)
const extracted = extractArticleImages(root, articles)
writeArticles(articles, syncedAt)

console.log(`sync-cms → articles ${articles.length}; extracted ${extracted.filesWritten} article image files`)
process.exit(0)
