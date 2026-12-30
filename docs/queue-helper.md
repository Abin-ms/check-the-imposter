# Find That Unfollower queue helper

The queue helper opens the next profile after you click Instagram's **Unfollow** button yourself. It does not click for you. It does not log in, handle credentials, call Instagram APIs, or use randomized delays. Progress and the loaded username list are stored by Tampermonkey on your device.

## Install Tampermonkey and load the script

1. Install the Tampermonkey browser extension from your browser's official extension store.
2. Open Tampermonkey's dashboard and choose **Create a new script**.
3. Replace the editor contents with [`scripts/followcheck-queue.user.js`](../scripts/followcheck-queue.user.js), then save.
4. Open Instagram in the same browser. The fixed panel appears at the bottom-right.

## Use the queue

1. In Find That Unfollower, open **Not following back**. Use the search field if desired, mark accounts to keep, then choose **Export for queue**. The download contains one username per line and excludes kept accounts.
2. In Instagram's Find That Unfollower panel, select the downloaded `not-following-back.txt` file.
3. Choose **Open** to open the first queued profile.
4. Review the profile. Click Instagram's **Unfollow** button yourself if you choose to unfollow.
5. After your click, the helper waits a fixed two seconds. If it does not see an Instagram warning, it advances to the next profile. Use **Skip / keep** to advance without unfollowing.

The script assumes an English Instagram interface and is untested against future Instagram layouts. If the panel reports an Instagram warning, it stops and does not advance. Do not continue while that warning is present.

**Warning:** Unfollowing many accounts quickly, even by hand, can trigger Instagram "action blocked" limits. Use small batches and stop if a warning appears. Use is at your own risk. This project is not affiliated with Instagram or Meta and does not provide any automatic unfollowing.
