---
"@opennextjs/aws": patch
---

perf: parse the files only once when several patches apply to them

Every code patch parsed the file again, even when the previous patches did not change it. The large Next.js runtimes (`next/dist/compiled/next-server/*.runtime.prod.js`) are matched by many patches, so most of the "Applying code patches" step was spent parsing them.

The last parsed file is now reused, and the files are patched one after the other. The patched code is the same.
