# Kihon — attribution

Pitfall: work goes out without a license, so nobody may use it, or it carries somebody else's work without saying so.

## Form

1. **Whose repository?** Look at the remote. It is the user's own only if its owner is listed in `~/.config/zanshin/attribution.md`. No such file or no remote: ask.
2. **Anyone else's repository** (employer, client, peer, project): never add or change a license, and put no copyright line and no user's name into its files. Commit author and sign-off stay as usual there. Its rules decide; name what is missing and ask.
3. **The user's own work, new or going public** (not throwaway code): first check that all of it, history included, is theirs to publish. A fork keeps its license. Ask as in point 9, then add the license from the user's file, complete and unchanged. Only MIT and BSD have a year and a name to fill in; the bracketed line at the end of Apache-2.0 stays as it is. Code gets a software license, texts may get a Creative Commons one. The package file says the same. No other copyright line: the rights exist without it. If the file names lines for the README, they stand there as a request, not as a condition.
4. **Others' files:** keep their license and notices, and mark the files you change. Say where they came from: link, version or commit, license. No license there means no permission: link to it, don't copy it. If their license doesn't fit this repository's, ask.
5. **Carrying on a peer's work** (licensed; if not, ask them first): build on their commits, so they stay the authors, and put your changes on top. Name and link them in the pull request, and as co-authors when it is squashed, with an address you have verified. Offer the improvement back. If only the idea is theirs, one line is enough: `Idea: <name, link>. Changed here: <what>.`
6. **From open to closed work:** a request to use an open pattern in an employer's or client's repository covers the code, not a link, a license or a name. Ask about those, and write none of them there until the user says yes. Somebody else's pattern needs its notice: ask before you copy it. After the yes, one line: `Based on <link> at <commit>, <license>.` In other closed work, add that line without asking.
7. **From closed to open work:** take only the problem in general words, written anew: no files, names, numbers or pasted notes. Show the user that text before it is published.
8. **What AI wrote is said,** the way the repository already does it (disclosure page, commit trailer). It never replaces a person's credit.
9. **An open license can't be taken back** from those who have a copy. Ask before the first one, naming the license, and the name if its text carries one. Ask before a different one, and before one that restricts what people may use the work for: that is no longer open source.

## The user's file

`~/.config/zanshin/attribution.md` is private and differs on each machine. Example: [`attribution.example.md`](attribution.example.md). It is not legal advice, and neither is this form.

## Related

- Idea for the fifth point: the [`takeover`](https://github.com/t3dotgg/tstack/blob/main/skills/takeover/SKILL.md) skill in Theo's tstack (MIT). Changed here: ideas without code, and giving back.
- Saying what AI wrote: [`AI-DISCLOSURE.md`](../AI-DISCLOSURE.md)
