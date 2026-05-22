---
"zerithdb-react": patch
---

Fix `useQuery` to call the public SDK `app.db(collectionName)` API, load collection data without
relying on an unavailable `subscribe` method, and refresh query state after insert/delete mutations.
