import { compareAccounts, importInstagramFiles } from './lib/instagram.js';

self.onmessage = async (event) => {
  if (event.data?.type !== 'import') return;
  try {
    const source = await importInstagramFiles(event.data.files, (progress) => {
      self.postMessage({ type: 'progress', progress });
    });
    const result = compareAccounts(source);
    self.postMessage({
      type: 'success',
      result: {
        ...result,
        totalFollowers: source.followers.length,
        totalFollowing: source.following.length
      }
    });
  } catch (error) {
    self.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Could not read those files.' });
  }
};
