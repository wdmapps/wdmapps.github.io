import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import {
  CLOUDINARY, MAX_IMAGE_BYTES, cloudinaryImageUrl, shoppingImageSource,
  uploadShoppingImage, shoppingImageFields, secondaryProfileFields,
} from '../shopping-images.mjs';

const url = 'https://res.cloudinary.com/mdbbb0io/image/upload/v123/photo.webp';
const blob = () => new Blob(['test-image-bytes'], { type: 'image/webp' });
const receipt = overrides => ({
  secure_url: url, public_id: 'photo', resource_type: 'image',
  width: 100, height: 80, ...overrides,
});
const options = overrides => ({
  fetchImpl: async () => Response.json(receipt()),
  verifyImage: async () => {},
  ...overrides,
});

test('unsigned upload uses only Cloudinary and the exact required preset', async () => {
  const calls = [];
  const uploaded = await uploadShoppingImage(blob(), options({
    fetchImpl: async (endpoint, init) => {
      calls.push(endpoint);
      assert.equal(endpoint, CLOUDINARY.uploadUrl);
      assert.equal(init.method, 'POST');
      assert.equal(init.credentials, 'omit');
      assert.equal(init.redirect, 'error');
      assert.equal(init.body.get('upload_preset'), 'wdm-shopping');
      assert.deepEqual([...init.body.keys()].sort(), ['file', 'upload_preset']);
      assert.equal(init.body.get('file').name, 'foto.webp');
      assert.ok(init.signal instanceof AbortSignal);
      return Response.json(receipt());
    },
    verifyImage: async value => { assert.equal(value, url); calls.push('validated'); },
  }));
  assert.deepEqual(uploaded, { url, publicId: 'photo' });
  assert.deepEqual(calls, [CLOUDINARY.uploadUrl, 'validated']);
});

test('no Firebase fallback or retry on connection failure', async () => {
  let requests = 0;
  await assert.rejects(uploadShoppingImage(blob(), options({
    fetchImpl: async () => { requests++; throw new Error('network'); },
  })), /conexão/);
  assert.equal(requests, 1);
});

test('a broken delivery URL prevents successful upload completion', async () => {
  await assert.rejects(uploadShoppingImage(blob(), options({
    verifyImage: async () => { throw new Error('not an image'); },
  })), /not an image/);
});

test('rejects invalid MIME, empty files and files at/above the 2 MiB limit without requests', async () => {
  let requests = 0;
  for (const file of [
    new Blob(['x'], { type: 'image/svg+xml' }), new Blob([], { type: 'image/png' }),
    new Blob([new Uint8Array(MAX_IMAGE_BYTES)], { type: 'image/png' }), 'https://example.com/photo',
  ]) {
    await assert.rejects(uploadShoppingImage(file, options({
      fetchImpl: async () => { requests++; },
    })), /menor que 2 MB/);
  }
  assert.equal(requests, 0);
});

test('rejects Cloudinary HTTP and invalid JSON responses', async () => {
  await assert.rejects(uploadShoppingImage(blob(), options({
    fetchImpl: async () => Response.json({ error: { message: 'Invalid preset' } }, { status: 400 }),
  })), /Invalid preset/);
  await assert.rejects(uploadShoppingImage(blob(), options({
    fetchImpl: async () => new Response('<html>gateway error</html>'),
  })), /Resposta inválida/);
});

test('accepts only this cloud and image/upload delivery URLs', () => {
  assert.equal(cloudinaryImageUrl(url), url);
  for (const candidate of [
    url.replace('https:', 'http:'), url.replace('mdbbb0io', 'other-cloud'),
    url.replace('/image/', '/video/'), url.replace('/upload/', '/fetch/'),
    url.replace('res.cloudinary.com', 'res.cloudinary.com.evil.example'),
    url.replace('res.cloudinary.com', 'user:password@res.cloudinary.com'),
    'javascript:alert(1)', 'gs://bucket/file',
  ]) assert.equal(cloudinaryImageUrl(candidate), '');
});

test('incomplete or non-image receipts are rejected before verification', async () => {
  for (const changed of [
    { public_id: '' }, { public_id: 123 }, { resource_type: 'video' },
    { width: 0 }, { height: null }, { secure_url: url.replace('mdbbb0io', 'other') },
  ]) {
    await assert.rejects(uploadShoppingImage(blob(), options({
      fetchImpl: async () => Response.json(receipt(changed)),
      verifyImage: async () => assert.fail('must not verify invalid receipt'),
    })), /inesperados/);
  }
});

test('migrated HTTPS imagePath is a direct image source, never a Storage path', () => {
  assert.equal(shoppingImageSource({ imagePath: url }), url);
  assert.equal(shoppingImageSource({ imageUrl: url, imagePath: 'stores/old/file.jpg' }), url);
  assert.equal(shoppingImageSource({ imagePath: 'stores/old/file.jpg' }), '');
  assert.equal(shoppingImageSource({ profileImagePath: url }, 'profileImageUrl', 'profileImagePath'), url);
});

test('new and removed image field sets include public ID and no Firebase path', () => {
  const uploaded = { url, publicId: 'photo' };
  assert.deepEqual(shoppingImageFields(uploaded, 123), {
    imageUrl: url, imagePublicId: 'photo', imagePath: '', imageBytes: 123,
  });
  assert.deepEqual(shoppingImageFields(null, 123, 'profileImage'), {
    profileImageUrl: '', profileImagePublicId: '', profileImagePath: '', profileImageBytes: 0,
  });
});

test('secondary profile text edits do not overwrite the profile map or photo fields', () => {
  assert.deepEqual(secondaryProfileFields('provider', { name: 'Updated name' }), {
    'providerProfile.name': 'Updated name',
  });
  assert.deepEqual(secondaryProfileFields('store', shoppingImageFields({ url, publicId: 'photo' }, 12, 'profileImage')), {
    'storeProfile.profileImageUrl': url,
    'storeProfile.profileImagePublicId': 'photo',
    'storeProfile.profileImagePath': '',
    'storeProfile.profileImageBytes': 12,
  });
  assert.throws(() => secondaryProfileFields('invalid', {}), /inválido/);
});

test('no Shopping browser entry point imports or writes Firebase Storage', async () => {
  const root = new URL('../', import.meta.url);
  for (const filename of await readdir(root)) {
    if (!/\.(?:mjs|js|html)$/.test(filename)) continue;
    const source = await readFile(new URL(filename, root), 'utf8');
    assert.doesNotMatch(source, /firebase-storage\.js|\buploadBytes(?:Resumable)?\b|\buploadString\b|\bstorageRef\s*\(|\bdeleteObject\s*\(/, filename);
  }
});

test('compatibility entry does not intercept forms or bypass moderation', async () => {
  const source = await readFile(new URL('../product-images.js', import.meta.url), 'utf8');
  assert.match(source, /export \{ uploadShoppingImage \}/);
  assert.doesNotMatch(source, /addEventListener|setDoc|deleteDoc|stopImmediatePropagation/);
});

test('main product/profile/banner handlers use shared uploader and preserve moderation and service handling', async () => {
  const source = await readFile(new URL('../shopping-app.js', import.meta.url), 'utf8');
  assert.equal((source.match(/uploaded=await uploadShoppingImage\(blob\)/g) || []).length, 3);
  assert.match(source, /listingType:provider\?'service':'product'/);
  assert.match(source, /adultStore\?\{adultApprovalStatus:'pending',adultApproved:false/);
  assert.match(source, /secondaryProfileFields\(role,data\)/);
  assert.match(source, /await setDoc\(refDoc,[\s\S]+?\{merge:true\}/);
});

test('synced store logo/banner features are preserved and use Cloudinary field sets', async () => {
  const source = await readFile(new URL('../shopping-app.js', import.meta.url), 'utf8');
  assert.match(source, /Logotipo da loja/);
  assert.match(source, /name="bannerPhoto"/);
  assert.match(source, /shoppingImageFields\(uploaded,blob.size,'bannerImage'\)/);
  assert.match(source, /shoppingImageFields\(null,0,'bannerImage'\)/);
  assert.match(source, /cloudinaryImageUrl\(shoppingImageSource\(s,'bannerImageUrl','bannerImagePath'\)\)/);
  assert.deepEqual(shoppingImageFields({ url, publicId: 'banner' }, 456, 'bannerImage'), {
    bannerImageUrl: url, bannerImagePublicId: 'banner', bannerImagePath: '', bannerImageBytes: 456,
  });
});
