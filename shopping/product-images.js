// Compatibility entry point for older pages. The product and profile forms are
// handled by shopping-app.js; do not install a second save/delete handler here.
// In particular, this module must never bypass service or adult-moderation flows.
export { uploadShoppingImage } from './shopping-images.mjs?v=20261130-1';
