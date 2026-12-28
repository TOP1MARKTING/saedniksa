import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage'
import { firebaseConfig } from '@/lib/firebaseConfig'
import { getFirebaseApp, isFirebaseConfigured } from '@/lib/firebase'
import { getFirebaseAuth } from '@/lib/firebase'

function extFromFile(file: File) {
  const fromName = file.name.split('.').pop()?.toLowerCase()
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName
  if (file.type.includes('png')) return 'png'
  if (file.type.includes('webp')) return 'webp'
  if (file.type.includes('gif')) return 'gif'
  return 'jpg'
}

/** Upload image to Firebase Storage and return a public HTTPS URL (not a data URL). */
export async function uploadCmsImage(
  file: File,
  folder: string,
): Promise<string> {
  if (!isFirebaseConfigured()) {
    throw new Error('رفع الصور يتطلب اتصال السحابة')
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('الملف يجب أن يكون صورة')
  }
  // Soft cap ~4MB to keep pages light
  if (file.size > 4.5 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير — استخدم صورة أصغر من 4.5 ميجا')
  }

  const storage = getStorage(getFirebaseApp(), firebaseConfig.storageBucket)
  const stamp = Date.now().toString(36)
  const cleanFolder = folder.replace(/[^a-zA-Z0-9/_-]+/g, '-').replace(/^\/+|\/+$/g, '')
  const path = `cms/${cleanFolder}/${stamp}-${Math.random().toString(36).slice(2, 8)}.${extFromFile(file)}`
  const storageRef = ref(storage, path)
  const auth = getFirebaseAuth()
  if (!auth.currentUser) {
    throw new Error('يلزم تسجيل دخول الأدمن قبل رفع الصورة')
  }
  try {
    await uploadBytes(storageRef, file, {
      contentType: file.type || 'image/jpeg',
      cacheControl: 'public,max-age=31536000,immutable',
    })
    console.info('[CMS] Firebase Storage upload complete', {
      path,
      size: file.size,
      contentType: file.type,
    })
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : ''
    if (code === 'storage/unauthorized') {
      throw new Error('رفع الصور مرفوض: يلزم تسجيل دخول الأدمن ونشر قواعد Storage الجديدة')
    }
    if (code === 'storage/canceled') {
      throw new Error('تم إلغاء رفع الصورة')
    }
    throw err instanceof Error ? err : new Error('تعذر رفع الصورة إلى Firebase Storage')
  }
  let url = ''
  try {
    url = await getDownloadURL(storageRef)
  } catch (err) {
    console.warn('تم رفع الصورة لكن تعذر إنشاء download URL، سيتم استخدام رابط Storage المباشر', err)
    const bucket = firebaseConfig.storageBucket || 'khadmat-5c5be.firebasestorage.app'
    url = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(path)}?alt=media`
  }

  try {
    const { getDb } = await import('@/lib/firebase')
    const { doc, setDoc } = await import('firebase/firestore')
    const id = `uploaded-${stamp}-${Math.random().toString(36).slice(2, 8)}`
    const asset = {
      id,
      src: url,
      group: 'uploads',
      groupAr: 'مرفوعات لوحة التحكم',
      groupEn: 'Admin uploads',
      labelAr: file.name.replace(/\.[^.]+$/, '') || 'صورة مرفوعة',
      labelEn: file.name.replace(/\.[^.]+$/, '') || 'Uploaded image',
      hidden: false,
    }
    try {
      await setDoc(doc(getDb(), 'mediaLibrary', id), asset)
    } catch (err) {
      console.warn('[CMS] Firestore media registration unavailable; using local upload fallback', err)
    }
    const fallbackKey = 'saedni_media_uploads_v1'
    try {
      const saved = JSON.parse(localStorage.getItem(fallbackKey) || '[]') as typeof asset[]
      const next = [asset, ...saved.filter((item) => item.id !== id)].slice(0, 100)
      localStorage.setItem(fallbackKey, JSON.stringify(next))
    } catch (err) {
      console.warn('[CMS] Could not persist local media fallback', err)
    }
    window.dispatchEvent(new Event('saedni-media-catalog-change'))
    console.info('[CMS] Uploaded image registered in mediaLibrary', {
      id,
      url,
    })
  } catch (err) {
    console.error('[CMS] Upload succeeded but mediaLibrary registration failed', err)
    throw new Error(
      err instanceof Error
        ? `تم رفع الملف إلى Storage، لكن تعذر تسجيله في معرض المرفوعات: ${err.message}`
        : 'تم رفع الملف إلى Storage، لكن تعذر تسجيله في معرض المرفوعات',
    )
  }

  return url
}
