# TG Cloud Drive privacy policy

Updated: 2026-12-11

TG Cloud Drive is a browser extension that saves files selected by the user to the user's own Telegram private channel through a Telegram bot configured by the user.

## Data and destinations

- The bot token, channel ID and preferences are saved in the browser's local extension storage. The token is sent to Telegram's Bot API to authenticate the operations the user requests.
- Directory records, filenames, sizes, source page URLs/titles, Telegram file references, thumbnails and upload checkpoints are stored locally in IndexedDB. Staged upload data is retained for resumable uploads and removed after successful completion.
- Saving a webpage resource downloads the selected file from its source and uploads it, plus an optional thumbnail, to Telegram. Telegram receives and stores that content under its own terms and privacy policy. A source site may receive the download request; Telegram Web media is read within the signed-in page.
- Index backup sends the file index to Telegram only when the user chooses to back it up. Exported JSON and downloaded files are saved at the user's request. Imported indexes can restore references to Telegram files.
- The webpage integration inspects media elements and document links to show save controls. Network response headers are used to list downloadable resources for the current tab. The in-memory tab resource list is bounded and cleared when that tab closes or navigates.
- The optional XDown integration receives the video URL, filename, selected quality, source post URL and cover URL from supported XDown extension IDs, and uses the same upload pipeline.

The extension does not include developer-operated storage servers, analytics, advertising SDKs or a data-sale service. File transfers go to the selected source sites and Telegram, rather than to the developer. Installing or using Telegram and source sites is subject to their separate policies.

## Controls and retention

Users can change their bot/channel settings, export their index, restore files from the extension's recycle bin, or request permanent removal. Moving a file to the recycle bin retains its Telegram messages so it can be restored. Permanent deletion requests deletion from Telegram before removing the local record; Telegram may refuse deletion because of its permissions or time limits. Index backups are separate Telegram messages and are not removed by deleting an individual file. Uninstalling the extension does not remove the user's private-channel data. Clearing browser extension data removes the local index and caches; keep an index backup if recovery is needed.

## Permissions

Storage supports local configuration and indexes. Tabs and scripting support user-requested media saving and Telegram Web setup. Network access and webRequest detect and fetch resources. Context menus add save actions. Notifications report transfer results. Offscreen documents generate video thumbnails locally. Broad website access permits media and document saving across user-selected sites; it does not authorize automatic uploading of every resource encountered.

## Contact

Report privacy questions through [the project's issue tracker](https://github.com/wangsen2020/tg-cloud-storage/issues). Do not include bot tokens or other credentials in public issues.
