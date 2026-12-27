/**
 * One table of commands and the decision every harness must reach on them.
 * scripts/guards-pi.test.mjs runs it through the pi extensions,
 * scripts/guard-hook.test.mjs through the Claude Code hook. A rule change that
 * reaches only one of them fails the other.
 *
 * Commands are only ever parsed, never run.
 *
 * expect: "none" (runs, subject to the harness's own permissions), "ask" (pi
 * dialog, Claude Code permission prompt) or "deny" (hard block).
 * guards: which guards object, by pi extension name.
 * {leaky}, {clean} and {dirty} are repositories the runner makes: a fake
 * credential staged; harmless text staged; nothing staged, but credentials in
 * a changed tracked file, an untracked and an ignored one. {made} is one with
 * generated folders, {elsewhere} another like it, {worktree} one with
 * core.worktree set. The working directory is {clean} unless the case says
 * otherwise.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { tempDir } from "./temp-dirs.mjs";

/** pi guards the Claude Code hook also enforces. */
export const SHARED_GUARDS = ["risky-ops-guard", "process-guard", "git-force-push-guard", "secrets-guard"];

/** pi guards it does not, and why. Every bash guard is in one list or the other (guards-pi.test.mjs). */
export const PI_ONLY_GUARDS = {
	"pi-uninstall-guard": "protects the running pi session from losing its own guards",
	"url-commit-guard": "checks links, not safety; not ported",
	"relative-link-guard": "checks links, not safety; not ported",
};

const ask = (guard, ...commands) => commands.map((command) => ({ command, expect: "ask", guards: [guard] }));
/** A commit message in a heredoc, the way agents write them. */
const message = (open, body, close, rest = "") => `git commit -m "$(cat <<${open}\n${body}\n${close})"${rest}`;
const none = (...commands) => commands.map((command) => ({ command, expect: "none", guards: [] }));

const inMade = (expect, ...commands) =>
	commands.map((command) => ({ command, cwd: "{made}", expect, guards: expect === "ask" ? ["risky-ops-guard"] : [] }));

export const CASES = [
	...ask(
		"risky-ops-guard",
		"noglob rm -rf src",
		"nocorrect rm -rf src",
		"rm -rf build/",
		"rm -r build",
		"rm -r -f build",
		"rm --recursive --force build",
		"rm -rf node_modules && npm ci",
		"cd /tmp && rm -rf x",
		"sudo rm -rf /tmp/x",
		'rm -rf "/tmp/x"',
		"rm -rf /tmp",
		"rm -rf /tmp/.X11-unix",
		"rm -rf /tmp/x/../../home/u",
		"rm -rf $DIR",
		"rm -rf ~/x",
		"r\\m -rf build",
		"find . -type d -exec rm -rf {} +",
		"ls | xargs rm -rf",
		'bash -c "rm -rf build"',
		"echo $(rm -rf build)",
		"bash <<EOF\nrm -rf build\nEOF",
		"env -S 'rm -rf build'",
		"chmod -R 755 .",
		"chmod 777 file",
		"chmod 0666 file",
		"shred -u key.txt",
		"dd if=img of=/dev/sda",
		"mkfs.ext4 /dev/sdb1",
		"truncate -s 0 app.log",
		"truncate --size=0 app.log",
		// text the shell does not read as quotes must not hide what follows
		message("'EOF'", "don't break", "EOF\n", " && rm -rf build"),
		message("EOF", 'a 6" pipe', "EOF\n", "; rm -rf build"),
		message("-'EOF'", "\tdon't", "\tEOF\n", " && rm -rf build"),
		message('"EOF"', "don't", "EOF", " && rm -rf build"),
		"x=$(cat <<A - <<'B'\ndon't\nA\nisn't\nB\n); rm -rf build",
		'echo "$(ls # don\'t\n)" && rm -rf build',
		"echo $'\\\\'; rm -rf build",
		'echo "$(printf $\'it\\\'s\')" && rm -rf build',
		// an unquoted heredoc runs its substitutions
		"cat <<EOF\nit's $(rm -rf build)\nEOF",
		message("EOF", "size `rm -rf build`", "EOF\n"),
		// other ways to write the same thing
		"find . -name '*.pyc' -delete",
		"echo 'rm -rf build' | sh",
		"printf 'cd x\\nrm -rf build\\n' | sudo bash -s",
		"cat <<'EOF' | bash\nrm -rf build\nEOF",
		"function clean { rm -rf build; }; clean",
		"trap 'rm -rf \"$tmp\"' EXIT",
		"chmod a+w f",
		"chmod o=rw f",
		"chmod u+x,o+w f",
		"sudo -E rm -rf build",
		"sudo -Eu root rm -rf build",
		"xargs -0 rm -rf",
		"xargs -0r -n1 rm -rf",
		"timeout --foreground 5 rm -rf build",
		"rm -rf /tmp 2>/dev/null",
		"rm -rf build 2>/dev/null",
		"``rm -rf build",
		"`` rm -rf build",
		"$()rm -rf build",
		"rm -rf /tmp/x 2>/dev/null; rm -rf build",
	),
	...none(
		"ls -la",
		"npm test 2>&1 | tail -20",
		"rm file.txt",
		"rm -f file.txt",
		"rm -rf /tmp/zk-cases/x",
		"rm -rf -- /var/tmp/zk-cases",
		"git rm -r --cached node_modules",
		'grep -rn "rm -rf" docs/',
		"cat > notes.md <<'EOF'\nNever run rm -rf / or pkill node.\nEOF",
		"chmod 755 script.sh",
		"chmod +x script.sh",
		"dd if=/dev/zero of=/dev/null count=1",
		"truncate -s 10M disk.img",
		"rm -rf /tmp/zk-cases/x 2>/dev/null",
		message("'EOF'", '1) see "x; rm -rf build" now\n2) don\'t pkill node', "EOF\n"),
		message("EOF", "a) never `true` rm -rf; it's $(date)", "EOF\n", " && git push"),
		"cat <<'EOF'\n$(rm -rf build)\nEOF",
		"find . -name '*.pyc' -print",
		"echo 'rm -rf build' | grep rm",
		"echo hi | sh",
		"trap - EXIT",
		"chmod a-w f",
		"chmod u+w,go-w f",
		"chmod a+x f",
		"sudo -E grep -r 'rm -rf' .",
		"timeout --foreground 5 grep rm -rf",
		"xargs -0 grep rm -rf",
		"echo $((1<<2))",
	),
	...ask(
		"process-guard",
		"noglob kill 1234",
		"pkill -f node",
		"killall node",
		"fuser -k 3000/tcp",
		"kill 1234",
		"kill -9 1234",
		"kill $PID",
		"lsof -ti:3000 | xargs kill",
		"kill $(pgrep node)",
		"sudo pkill python",
	),
	...none("kill %1", "kill -0 1234", "kill -l", "pgrep -f node", "fuser 3000/tcp", 'git log --grep "pkill"'),
	// a process the same line started, by the variable that holds it
	...none(
		"sleep 9 & pid=$!; kill $pid",
		"sleep 9 & pid=$!; kill -9 ${pid}",
		'sleep 9 & pid=$! ; kill -s INT "$pid"',
		"sleep 9 & web_pid=$!; sleep 8 & db_pid=$!; kill $web_pid; kill $!",
		'sleep 9 & pid=$!\necho "pid=${pid}, log: ${log}, last=$?"; echo killed\nkill $pid',
		// or by $!, which needs a job of this shell
		"sleep 9 & kill $!",
		'sleep 9 > log 2>&1 & sleep $(cat f); kill -9 -- "$!"',
		"(cd x && npm run build) && sleep 9 & kill $!",
		"sleep 9 & for i in 1 2; do if test -s f; then break; fi; done; (cd x; ls); kill $!",
		"if test -d x; then ls; fi; sleep 9 & kill $!; wait $!",
		"for i in 1 2; do sleep 9 & kill $!; done",
		"(sleep 9 & kill $!)",
		"sleep 9 & trap 'kill $!' EXIT; wait",
		"timeout 9 bash -c 'sleep 9 & kill $!'",
		"kill -0 -- 1234",
		"kill -s 0 1234 5678",
		'sleep 9 &\nSERVER_PID=$!\nkill -SIGTERM -- "${SERVER_PID}"',
		// as agents write it
		"python3 serve.py & pid=$!\nfor i in {1..50}; do [ -s port ] && break; sleep 0.1; done\n" +
			'port=$(cat port); echo "pid=$pid port=$port"\ncurl -sS "http://127.0.0.1:$port/health"\n' +
			'kill $pid; wait $pid; echo "exit=$?"\nkill -0 $pid 2>&1; echo "--- others"; pgrep -ax python3; git status --short',
		'cd app && npm start > log 2>&1 & pid=$!; curl -s localhost || { echo "pid=$pid failed"; kill $pid; exit 1; }',
	),
	...ask(
		"process-guard",
		// one target, and a usual signal
		"sleep 9 & pid=$!; kill $pid 1234",
		"sleep 9 & pid=$!; kill $pid $other",
		"sleep 9 & pid=$!; kill $other",
		"sleep 9 & pid=$!; kill -$pid",
		"sleep 9 & pid=$!; kill -9 -$pid",
		"sleep 9 & pid=$!; kill -- -$pid",
		"sleep 9 & pid=$!; kill -9 -15 $pid",
		"sleep 9 & pid=$!; kill $((pid+1))",
		"sleep 9 & pid=$!; kill ${pid}0",
		"sleep 9 & pid=$!; kill ${pid%?}",
		"sleep 9 & pid=$!; kill -STOP $pid",
		"sleep 9 & pid=$!; kill $(pgrep node)",
		"sleep 9 & pid=$!; kill $pid; kill 1234",
		// set by this line, directly after &
		"kill $pid",
		"pid=$!; kill $pid",
		"sleep 9; pid=$!; kill $pid",
		"sleep 9 && pid=$!; kill $pid",
		"sleep 9 | pid=$!; kill $pid",
		"sleep 9 & sleep 1; pid=$!; kill $pid",
		"sleep 9 & pid=$! kill $pid",
		"sleep 9 & pid=$! & kill $pid",
		"sleep 9 & pid=$!0; kill $pid",
		"sleep 9 & pid=$! && sleep 8 & kill $pid",
		"sleep 9 & pid=$! | cat; kill $pid",
		"sleep 9 & kill $pid; pid=$!",
		"kill $pid; sleep 9 & pid=$!; sleep 1",
		"sleep 8 & npid=$!; sleep 9 & pid=$!; kill $pid",
		"echo 'x & pid=$!;'; kill $pid",
		// and always set
		"if [ -f x ]; then sleep 9 & pid=$!; fi; kill $pid",
		"for i in $L; do sleep 9 & pid=$!; done; kill $pid",
		"test -f x && { sleep 9 & pid=$!; }; kill $pid",
		"f() { sleep 9 & pid=$!; }; kill $pid",
		"test -f x && { echo start; sleep 9 & pid=$!; }; kill $pid",
		"(sleep 9 & pid=$!; sleep 1); kill $pid",
		// not set again
		"sleep 9 & pid=$!; pid=1; kill $pid",
		"sleep 9 & pid=$!; pid+=1; kill $pid",
		"sleep 9 & pid=$!; sleep 8 & pid=$!; kill $pid",
		"sleep 9 & pid=$!; read -r pid < file; kill $pid",
		"sleep 9 & pid=$!; read -rapid < file; kill $pid",
		"sleep 9 & pid=$!; printf -vpid 1; kill $pid",
		"sleep 9 & pid=$!; export pid=1; kill $pid",
		"sleep 9 & pid=$!; for pid in 1 2; do sleep 1; done; kill $pid",
		"sleep 9 & pid=$!; for pid in 1 2; do kill $pid; done",
		"sleep 9 & pid=$!; ((pid++)); kill $pid",
		"sleep 9 & pid=$!; echo $((pid=1)); kill $pid",
		// by an expansion, wherever it stands
		"sleep 9 & pid=$!; : ${pid::=1}; kill $pid",
		"sleep 9 & pid=$!; echo ${pid::=1}; kill $pid",
		"sleep 9 & pid=$!; echo $[pid=1]; kill $pid",
		'sleep 9 & pid=$!; echo "${x:pid=1}"; kill $pid',
		"sleep 9 & pid=$!; echo ${a[pid=1]}; kill $pid",
		'sleep 9 & pid=$!; echo "$x[pid=1]"; kill $pid',
		"sleep 9 & pid=$!; echo {pid}>f; kill $pid",
		"sleep 9 & pid=$!; ls > ${pid::=log}; kill $pid",
		"sleep 9 & pid=$!; cat <<E\n${pid::=1}\nE\nkill $pid",
		"sleep 9 & pid=$!; cat <<< ${pid::=1}; kill $pid",
		"sleep 9 & pid=$!; echo hi > >(pid=1); kill $pid",
		"sleep 9 & pid=$!; p\\\nid=1; kill $pid",
		// echo "pid=$pid is the one other form
		'sleep 9 & pid=$!; echo "pid $pid"; kill $pid',
		"sleep 9 & pid=$!; echo $pid > server.pid; kill $pid",
		'sleep 9 & pid=$!; x="echo " pid=$pid"1"; kill $pid',
		'sleep 9 & pid=$!; [[ "pid=$pid -1" -eq 1 ]]; kill $pid',
		// however it is spelled
		"sleep 9 & pid=$!; echo p\"\"id; : ${pid::=1}; kill $pid",
		"sleep 9 & pid=$!; echo p``id; : ${pid::=1}; kill $pid",
		"sleep 9 & pid=$!; echo p\\\nid; : ${pid::=1}; kill $pid",
		'sleep 9 & pid=$!; bash <<< "$(echo pid)"; : ${pid::=1}; kill $pid',
		'echo "a & pid=$!;"; pid=$!; kill $pid',
		"# a & pid=$!;\npid=$!\nkill $pid",
		"'pid=$!'; kill $pid; sleep 9 & pid=$!; ls",
		// without its name
		"sleep 9 & pid=$!; read ${n}d < f; kill $pid",
		"sleep 9 & pid=$!; read {p,}id < f; kill $pid",
		"sleep 9 & pid=$!; read $'\\x70id' < f; kill $pid",
		"sleep 9 & pid=$!; while IFS= read -r ${n}d; do :; done; kill $pid",
		"sleep 9 & pid=$!; declare p{i,x}d=1; kill $pid",
		"sleep 9 & pid=$!; printf -v ${n}d 1; kill $pid",
		"sleep 9 & pid=$!; wait -p ${n}d; kill $pid",
		"sleep 9 & pid=$!; (( ${n}d = 1 )); kill $pid",
		"sleep 9 & pid=$!; echo $[${n}d=1]; kill $pid",
		"sleep 9 & pid=$!; : ${!n:=1}; kill $pid",
		"sleep 9 & pid=$!; exec {pid}<file; kill $pid",
		"sleep 9 & pid=$!; f() { pid=1; }; f; kill $pid",
		'sleep 9 & pid=$!; eval "$x"; kill $pid',
		"sleep 9 & pid=$!; source env.sh; kill $pid",
		"sleep 9 & pid=$!; . ./env.sh; kill $pid",
		"sleep 9 & pid=$!; builtin eval $x; kill $pid",
		// in the same shell
		"sleep 9 & pid=$!; (kill $pid)",
		"sleep 9 & pid=$!; bash -c 'kill $pid'",
		"sleep 9 & pid=$!; kill $pid; bash -c 'kill $pid'",
		"sleep 9 & pid=$!; echo 'kill $pid' | sh",
		"sleep 9 & pid=$!; sh <<'EOF'\nkill $pid\nEOF",
		"sleep 9 & pid=$!; trap 'kill $pid' EXIT",
		"sleep 9 & pid=$!; sudo kill $pid",
		"sleep 9 & pid=$!; pid=1 kill $pid",
		"sleep 9 & pid=$!; f() { kill $pid; }; f",
		'sleep 9 & pid=$!; kill $pid; echo "',
		// not a variable the shell sets itself
		"sleep 9 & PPID=$!; kill $PPID",
		"sleep 9 & BASHPID=$!; kill $BASHPID",
		"sleep 9 & UID=$!; kill $UID",
		"sleep 9 & RANDOM=$!; kill $RANDOM",
		// after a signal, -N is a process group
		"kill -9 -1 $!",
		"kill -9 -0 1234",
		"kill 1234 -l",
		"kill -9 -s 0 1234",
		// the last -s counts in bash, and -9 after a signal is a process group
		"kill -s 0 -9 1234",
		"kill -n 0 -9 1234",
		"kill -0 -s 9 1234",
		"kill -0 -9 1234",
		// and so is one after the target
		"sleep 9 & pid=$!; kill $pid -9",
		"sleep 9 & pid=$!; kill $pid -1",
		"kill $! -9",
		"kill $! -1",
		"kill %1 -1",
		"kill %1 -s 9",
		// No earlier job in this shell. An agent writes this one call after `cmd &`, but each
		// call is a new shell: zsh reads $! as 0 there, and `kill 0` ends the whole process group.
		"kill $!",
		"kill -9 $!",
		'kill "$!"',
		"kill ${!}",
		"kill $!; sleep 9 &",
		"ls && kill $!",
		"ls |& cat; kill $!",
		'curl "localhost?a=1&b=2" &> log; kill $!',
		"if test -d x; then sleep 9 & fi; kill $!",
		"while read -r x; do sleep 9 & done < f; kill $!",
		"sleep 9 & bash -c 'kill $!'",
		"trap 'kill $!' EXIT",
		"(sleep 9 &); kill $!",
		"(cd x && sleep 9 & echo $(date) up); kill $!",
		"(echo $(date); sleep 9 &); kill $!",
		"``kill 1234",
		"kill -s KILL -1 %1",
	),
	...ask(
		"git-force-push-guard",
		"git push --force origin main",
		"git push -f",
		"git push --force-with-lease origin feature/x",
		"git push origin +main",
		"cd sub && git -C repo push -uf origin x",
		message("'EOF'", "don't break", "EOF\n", " && git push --force"),
		"git push --mirror",
		"git push --force -o --dry-run origin x",
		"git push --force --dry-run && git push --force",
	),
	...none("git push", "git push -u origin feature-f", "git push --follow-tags origin main", "git pull --rebase origin main", "git push --force --dry-run", "git push -fn"),
	...["git commit -m wip", "git add x && git commit -m wip", "git commit --amend --no-edit"].map((command) => ({
		command,
		cwd: "{leaky}",
		expect: "deny",
		guards: ["secrets-guard"],
	})),
	{ command: "git -C {leaky} commit -m wip", expect: "deny", guards: ["secrets-guard"] },
	{ command: "cd {leaky} && git commit -m wip", expect: "deny", guards: ["secrets-guard"] },
	{ command: "git -C {clean} commit -m a && git -C {leaky} commit -m b", expect: "deny", guards: ["secrets-guard"] },
	// a directory only the shell can work out: look in the current one as well
	...['cd "$(git rev-parse --show-toplevel)" && git commit -m x', 'git -C "$DIR" commit -m x'].map((command) => ({
		command,
		cwd: "{leaky}",
		expect: "deny",
		guards: ["secrets-guard"],
	})),
	// content the command itself stages
	...[
		"git commit -am x",
		"git commit --all -m x",
		"git commit -m x tracked.env",
		"git commit -m x -- tracked.env",
		"git add tracked.env && git commit -m x",
		"git add new.env && git commit -m x",
		"git add conf && git commit -m x",
		"git add . && git commit -m x",
		"git add -A && git commit -m x",
		"git add -u; git commit -m x",
		"git add *.env && git commit -m x",
		"git add -f ignored.env && git commit -m x",
		"cd conf && git add -A && git commit -m x",
		'git add tracked.env "$F" && git commit -m x', // one path is certain
		'git add "$F" && git commit -am x',
	].map((command) => ({ command, cwd: "{dirty}", expect: "deny", guards: ["secrets-guard"] })),
	// a path only the shell can work out: the whole tree is scanned, and a hit may not be part of the commit
	...[
		'git add "$F" && git commit -m x',
		"git add {new,tracked}.env && git commit -m x",
		"git add ~/x && git commit -m x",
		'for f in *.env; do git add "$f"; done; git commit -m x',
		"git ls-files -o | xargs git add && git commit -m x",
		'git commit -m x "$F"',
		"git commit -m x --pathspec-from-file=list",
	].map((command) => ({ command, cwd: "{dirty}", expect: "ask", guards: ["secrets-guard"] })),
	{ command: 'git add "$F" && git commit -m x', expect: "none", guards: [] },
	...[
		"git commit -m x",
		"git commit -m -a",
		"git add README.md && git commit -m x",
		"git add old.env && git commit -m x", // its old credential is in history already
		"git commit -m x && git add new.env",
		"git add new.env",
	].map((command) => ({ command, cwd: "{dirty}", expect: "none", guards: [] })),
	{ command: "git status", cwd: "{leaky}", expect: "none", guards: [] },
	{ command: 'echo "git commit"', cwd: "{leaky}", expect: "none", guards: [] },
	...none("git commit -m wip", 'git commit -m "stop using pkill and rm -rf; never push --force"', "git -C /nonexistent commit -m x"),
	// generated folders that git ignores: {made} holds one of each, and one place for each check to fail
	...inMade(
		"none",
		"rm -rf build",
		"rm -rf ./build/",
		"rm -Rfv -- build",
		"rm --recursive --force --verbose target .pytest_cache .mypy_cache .ruff_cache",
		"rm -rf {made}/build; ls", // joined, so that the scratch allow does not answer for it
		"rm -r __pycache__ src/__pycache__; git status --short",
		"rm -rf node_modules && npm ci",
		"rm -rf build && npm run 'a;b' 2>&1 | tail -5",
		"rm -r ./build ./dist && git status --short --ignored && ls -A . out && cat out/notes.md",
		"rm -rf vendored/node_modules",
	),
	...inMade(
		"ask",
		// the folder's name
		"rm -rf out",
		"rm -rf build/lib",
		"rm -rf build/.",
		"rm -rf src",
		"rm -rf .",
		// every target
		"rm -rf build out",
		"rm -rf build src dist",
		"rm -rf build /etc",
		"rm -rf build /",
		"rm -rf build -- /",
		"rm -rf build; rm -rf src",
		"rm -rf build; rm -rf dist",
		// known flags only
		"rm -rf --no-preserve-root build",
		"rm -rf build --no-preserve-root",
		"rm -rfd build",
		"rm -rf --one-file-system build",
		// literal paths only
		"rm -rf build/../src",
		"rm -rf src/../build",
		"rm -rf bui*",
		"rm -rf {build,dist}",
		"rm -rf $B/build",
		"rm -rf $(pwd)/build",
		"rm -rf ~/build",
		'rm -rf "build"',
		"rm -rf bui\\ld",
		"rm -rf a\\ b/build",
		"rm -rf 'a\nb/build'",
		// nothing before it: it could move the shell or the files
		"ls; rm -rf build",
		'cat out/notes.md; rm -r build dist; echo "--- after"',
		"cd / && rm -rf build",
		"cd src; rm -rf __pycache__",
		"pushd / && rm -rf build",
		"git -C / status; rm -rf build",
		"mv src build/src && rm -rf build",
		"ln -sfn / build; rm -rf build/",
		"cat a > build/x; rm -rf build",
		'echo "$(mv src build)"; rm -rf build',
		"echo `mv src build`; rm -rf build",
		"npm run build && rm -rf dist",
		"rm -rf build && npm run build && rm -rf dist",
		// joined with && or ; only, as a command of its own
		"rm -rf build || true",
		"rm -rf build &",
		"rm -rf build && ls & mv src build/src",
		"rm -rf build | cat",
		"ls | rm -rf build",
		"rm -rf build > log",
		"rm -rf build\nls",
		"ls\nrm -rf build",
		"(rm -rf build)",
		"if true; then rm -rf build; fi",
		"for i in 1 2; do rm -rf build; mv src build; done",
		"sudo rm -rf build",
		"env -C / rm -rf build",
		"GIT_DIR=x rm -rf build",
		// what follows still counts
		"rm -rf build; chmod -R 755 .",
		"rm -rf build && sudo rm -rf dist",
		"rm -rf build; echo src | xargs rm -rf",
		// the folder on disk
		"rm -rf missing/build",
		"rm -rf file/build",
		"rm -rf seen/build",
		"rm -rf tracked/dist",
		"rm -rf linked/build",
		"rm -rf linked/build/",
		"rm -rf way/__pycache__",
		"rm -rf nested/node_modules",
		"rm -rf vendor/build",
		"rm -rf .git/build",
		"rm -rf nested/bare/dist",
		"rm -rf {elsewhere}/build; ls",
		"rm -rf build vendor/build",
	),
	{ command: "rm -rf __pycache__ {made}/build", cwd: "{made}/src", expect: "none", guards: [] },
	{ command: "rm -rf build", cwd: "{made}/src", expect: "ask", guards: ["risky-ops-guard"] },
	// core.worktree makes git answer from inside its own data
	...["rm -rf build", "rm -rf build/ && ls"].map((command) => ({ command, cwd: "{worktree}", expect: "none", guards: [] })),
	...[
		"rm -rf .git/refs/heads/build",
		"rm -rf .git/modules/build && ls",
		"rm -rf x/.git/build",
		"rm -rf meta/refs/heads/build",
	].map((command) => ({ command, cwd: "{worktree}", expect: "ask", guards: ["risky-ops-guard"] })),
	{ command: "rm -rf modules/build", cwd: "{worktree}/.git", expect: "ask", guards: ["risky-ops-guard"] },
	{ command: "rm -rf refs/heads/build", cwd: "{worktree}/meta", expect: "ask", guards: ["risky-ops-guard"] },
	{ command: "rm -rf build", cwd: "{made}/linked", expect: "ask", guards: ["risky-ops-guard"] },
	{ command: "rm -rf build && kill 1234", cwd: "{made}", expect: "ask", guards: ["process-guard"] },
	// more than one objection: all are named, and a deny wins
	{ command: "rm -rf build && pkill node", expect: "ask", guards: ["risky-ops-guard", "process-guard"] },
	{ command: "git commit --amend --no-edit && git push -f", expect: "ask", guards: ["git-force-push-guard"] },
	{ command: "rm -rf build && git commit -m x", cwd: "{leaky}", expect: "deny", guards: ["risky-ops-guard", "secrets-guard"] },
];

function repo(files) {
	const dir = tempDir("zk-cases-");
	const git = (...args) => execFileSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=t", ...args], { cwd: dir, stdio: "pipe" });
	const write = (list) => {
		for (const [file, text] of Object.entries(list)) writeFileSync(join(dir, file), text);
	};
	git("init", "-q", "-b", "main");
	mkdirSync(join(dir, "conf"));
	write(files);
	git("add", ".");
	return { dir, git, write };
}

/** Not a real key: the shape is what the scanner looks for. */
export const FAKE_KEY = `sk-proj-${"AbC123def456GHI789jkl012"}`;

/** A repository with folders that git ignores, and for each check of generatedDeleteAllowed a folder that fails it. */
export function madeRepo() {
	const { dir, git } = repo({ ".gitignore": "build\ndist\ntarget\nnode_modules\n__pycache__\n.*_cache\nout\n" });
	const put = (...files) => {
		for (const file of files) {
			mkdirSync(dirname(join(dir, file)), { recursive: true });
			writeFileSync(join(dir, file), "x\n");
		}
	};
	put("build/lib/a.o", "dist/a.whl", "target/a", "node_modules/a/index.js", "__pycache__/a.pyc", "src/__pycache__/a.pyc", "src/a.py", "out/notes.md");
	put(".pytest_cache/a", ".mypy_cache/a", ".ruff_cache/a");
	put("file/build", "seen/build/a", "tracked/dist/a", "nested/node_modules/@me/lib/.git/HEAD", "vendor/build/a", "missing/a", ".git/build/a");
	put("vendored/node_modules/a/index.js", "nested/bare/dist/x.git/HEAD");
	writeFileSync(join(dir, "seen/.gitignore"), "!build\n");
	writeFileSync(join(dir, "vendor/.gitignore"), "build\n");
	git("add", "-f", "tracked/dist/a");
	git("init", "-q", "vendor");
	mkdirSync(join(dir, "linked"));
	symlinkSync(homedir(), join(dir, "linked/build"));
	symlinkSync("src", join(dir, "way"));
	return { dir, git, put };
}

/** A repository with core.worktree set, and the data of another one, set the same way, under the name meta. */
function worktreeRepo() {
	const { dir, git } = repo({ ".gitignore": "build\n" });
	const put = (at) => {
		mkdirSync(join(dir, at), { recursive: true });
		writeFileSync(join(dir, at, "a"), "x\n");
	};
	git("init", "-q", "--bare", "meta");
	writeFileSync(join(dir, "meta/config"), `[core]\n\tbare = false\n\tworktree = ${dir}\n`);
	git("config", "core.worktree", dir);
	["build", ".git/refs/heads/build", ".git/modules/build", "x/.git/build", "meta/refs/heads/build"].forEach(put);
	return dir;
}

/** The table with its repositories made and its placeholders filled in. */
export function prepareCases() {
	const dirty = repo({ "README.md": "x\n", "tracked.env": "A=1\n", "old.env": `API=${FAKE_KEY}\n`, ".gitignore": "ignored.env\n" });
	dirty.git("commit", "-qm", "init");
	dirty.write({
		"README.md": "y\n",
		"tracked.env": `API=${FAKE_KEY}\n`,
		"old.env": `API=${FAKE_KEY}\nB=2\n`,
		"new.env": `API=${FAKE_KEY}\n`,
		"ignored.env": `API=${FAKE_KEY}\n`,
		"conf/new.env": `API=${FAKE_KEY}\n`,
	});
	const dirs = {
		"{leaky}": repo({ "conf/app.env": `API=${FAKE_KEY}\n` }).dir,
		"{clean}": repo({ "conf/app.env": "API=your-key-here\n" }).dir,
		"{dirty}": dirty.dir,
		"{made}": madeRepo().dir,
		"{elsewhere}": madeRepo().dir,
		"{worktree}": worktreeRepo(),
	};
	const fill = (s) => s.replace(/\{(?:leaky|clean|dirty|made|elsewhere|worktree)\}/g, (name) => dirs[name]);
	return CASES.map((c) => ({ ...c, command: fill(c.command), cwd: fill(c.cwd ?? "{clean}") }));
}
