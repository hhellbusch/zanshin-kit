# Kihon — attribution

Pitfall: work goes out without a license, so nobody may use it, or it carries somebody else's work without saying so. Nothing turns red either way.

## Form

1. **Whose repository?** Look at the remote. It is the user's own only if its owner is listed in `~/.config/zanshin/attribution.md`. No such file or no remote: ask.
2. **An employer's or client's repository:** never add a license, a copyright line or the user's name. Their rules decide; name what is missing and ask.
3. **The user's own, new or going public:** add the license from that file, complete and unchanged. Code gets a software license, texts may get a Creative Commons one. The package file says the same.
4. **Bringing in others' work:** keep their license and notices. Say where it came from: link, version or commit, license. No license there means no permission: link to it, don't copy it.
5. **Taking an open pattern into closed work:** one line in the README or beside the files: `Based on <link> at <commit>, <license>.` It shows later what was open before the work began.
6. **Taking a lesson from closed work into the open:** the problem in general words, written anew. No files, names, numbers or pasted notes.
7. **What AI wrote is said,** the way the repository already does it (disclosure page, commit trailer).
8. **A license can't be taken back.** Ask before the first one, before a different one, and before one that restricts what people may use the work for: that is no longer open source.

## Exceptions

Throwaway code that never leaves the machine needs none of this.

## The user's file

`~/.config/zanshin/attribution.md` is private and differs on each machine. Example: [`attribution.example.md`](attribution.example.md). It is not legal advice, and neither is this form.

## Related

- Secrets: [`secrets.md`](secrets.md)
- Saying what AI wrote: [`AI-DISCLOSURE.md`](../AI-DISCLOSURE.md)
