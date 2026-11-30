// Public unsigned-upload configuration only. Never add API secrets here.
export const CLOUDINARY = Object.freeze({
  cloudName: 'mdbbb0io',
  uploadPreset: 'wdm-shopping',
  uploadUrl: 'https://api.cloudinary.com/v1_1/mdbbb0io/image/upload',
});
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function cloudinaryImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      url.hostname === 'res.cloudinary.com' && url.port === '' &&
      url.pathname.startsWith(`/${CLOUDINARY.cloudName}/image/upload/`) ? url.href : '';
  } catch { return ''; }
}

export function shoppingImageSource(data, urlKey = 'imageUrl', pathKey = 'imagePath') {
  const src = String(data?.[urlKey] || '').trim();
  // Migrated documents can contain the Cloudinary HTTPS URL in imagePath too.
  // Never send a Cloudinary URL to Firebase's Storage SDK.
  return src || cloudinaryImageUrl(data?.[pathKey]);
}

export function verifyShoppingImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => finish(new Error('A imagem não carregou a tempo. Tente novamente.')), 20000);
    function finish(error) {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      if (error) { image.src = ''; reject(error); } else resolve();
    }
    image.onload = async () => {
      try {
        if (!image.naturalWidth || !image.naturalHeight) throw new Error('Imagem inválida.');
        if (image.decode) await image.decode();
        finish();
      } catch { finish(new Error('Não foi possível validar a imagem enviada.')); }
    };
    image.onerror = () => finish(new Error('A foto enviada não está acessível no Cloudinary.'));
    image.src = url;
  });
}

export async function uploadShoppingImage(blob, {
  fetchImpl = globalThis.fetch,
  verifyImage = verifyShoppingImage,
} = {}) {
  if (!(blob instanceof Blob) || !/^image\/(jpeg|webp|png)$/.test(blob.type) ||
      blob.size === 0 || blob.size >= MAX_IMAGE_BYTES) {
    throw new Error('Envie uma imagem JPG, PNG ou WebP menor que 2 MB.');
  }
  const extension = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }[blob.type];
  const form = new FormData();
  form.append('file', blob, `foto.${extension}`);
  form.append('upload_preset', CLOUDINARY.uploadPreset);
  let response;
  try {
    response = await fetchImpl(CLOUDINARY.uploadUrl, {
      method: 'POST', body: form, credentials: 'omit', redirect: 'error',
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    // No fallback to Storage and no blind retry (avoids duplicate uploads).
    throw new Error('Falha de conexão com o Cloudinary. Confira sua conexão antes de tentar novamente.');
  }
  let result;
  try { result = await response.json(); }
  catch { throw new Error('Resposta inválida do Cloudinary. Tente novamente mais tarde.'); }
  if (!response.ok) throw new Error(result?.error?.message || `Falha no Cloudinary (HTTP ${response.status}).`);
  const url = cloudinaryImageUrl(result?.secure_url);
  if (!url || typeof result?.public_id !== 'string' || !result.public_id.trim() ||
      result.resource_type !== 'image' || !(result.width > 0) || !(result.height > 0)) {
    throw new Error('O Cloudinary retornou dados de imagem inesperados.');
  }
  await verifyImage(url); // Validate delivery before persisting a Firestore URL.
  return { url, publicId: result.public_id };
}

export function shoppingImageFields(uploaded, bytes, prefix = 'image') {
  return {
    [`${prefix}Url`]: uploaded?.url || '',
    [`${prefix}PublicId`]: uploaded?.publicId || '',
    // Empty means this is not a Firebase Storage object path.
    [`${prefix}Path`]: '',
    [`${prefix}Bytes`]: uploaded ? bytes : 0,
  };
}

export function secondaryProfileFields(role, data) {
  if (!['provider', 'store'].includes(role)) throw new Error('Perfil inválido.');
  // updateDoc dotted fields preserve existing photos when only text is edited.
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [`${role}Profile.${key}`, value]));
}
