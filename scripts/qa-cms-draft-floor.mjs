/**
 * Source-controlled catalogs stay local; blog drafts stay private.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { publicGeneratedArticles } from './lib/cms-snapshot.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const cmsSrc = readFileSync(resolve(root, 'src/lib/cms.ts'), 'utf8')
const contextSrc = readFileSync(resolve(root, 'src/context/CmsContext.tsx'), 'utf8')
const syncSrc = readFileSync(resolve(root, 'scripts/sync-cms.mjs'), 'utf8')
const blogSsrSrc = readFileSync(resolve(root, 'api/blog-ssr.js'), 'utf8')
const snapshotSrc = readFileSync(resolve(root, 'scripts/lib/cms-snapshot.mjs'), 'utf8')

assert.match(cmsSrc, /generated\/services-lite\.json/, 'public shells read the build snapshot')
assert.doesNotMatch(cmsSrc, /@\/data\/servicesLite/, 'public shells must not import the repo seed lite copy')
assert.match(syncSrc, /where\('status', '==', 'published'\)/, 'build sync reads published articles')
assert.match(contextSrc, /a\.status === 'published' && a\.slug/, 'public article lists require published status')
assert.match(cmsSrc, /a\.status === 'published' \? 'published' : 'draft'/, 'unknown snapshot status is not public')
assert.match(blogSsrSrc, /a\.status === 'published'/, 'SSR related article lists require published status')
assert.match(snapshotSrc, /article\.status === 'published'/, 'sitemap and prerender snapshots require published status')

function publicCatalog(cmsList) {
  return cmsList.filter((row) => row.slug && row.status !== 'draft' && row.nameAr?.trim())
}

const rows = [
  { slug: 'painting', nameAr: 'دهانات', status: 'published', bodyAr: 'PUBLISHED' },
  { slug: 'plumbing', nameAr: 'سباكة', status: 'draft', bodyAr: 'DRAFT_MUST_NOT_LEAK' },
]
const visible = publicCatalog(rows)
assert.equal(visible.length, 1)
assert.equal(visible[0].slug, 'painting')
assert.ok(!visible.some((row) => row.bodyAr === 'DRAFT_MUST_NOT_LEAK'))

const visibleArticles = publicGeneratedArticles([
  { slug: 'published', status: 'published' },
  { slug: 'draft', status: 'draft' },
  { slug: 'missing-status' },
])
assert.deepEqual(visibleArticles.map((article) => article.slug), ['published'])

console.log(JSON.stringify({ ok: true, publicSource: 'source snapshots', drafts: 'excluded' }, null, 2))
