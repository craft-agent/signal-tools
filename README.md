# signal-tools

Signal tools for coding agents: chats, messages, contacts, received files and sends.

It runs in OpenCode, Claude Code, Codex, Grok Build, Antigravity, Hermes Agent
and any other MCP host. The tools need [Node.js](https://nodejs.org/) 24 or
later.

## Install

Install from a release, never from the default branch: only a release tag
carries the built `dist/`. In the commands below, `<version>` is a release's
version (`1.2.3`).

OpenCode takes the package in `opencode.json`:

```json
{
  "plugins": [{ "package": "@craftsamo/signal-tools@<version>" }],
  "permissions": [{ "action": "signal_*", "resource": "*", "effect": "ask" }]
}
```

The other harnesses install it as a plugin:

```sh
# Claude Code
claude plugin marketplace add craft-agent/plugins
claude plugin install signal-tools@craft-agent

# Codex
codex plugin marketplace add craft-agent/plugins
codex plugin add signal-tools@craft-agent

# Grok Build
grok plugin install craft-agent/signal-tools@v<version> --trust

# Antigravity
agy plugin install https://github.com/craft-agent/signal-tools/tree/v<version>

# Hermes Agent installs a commit: <sha> is the one the release tag names
gh api repos/craft-agent/signal-tools/commits/v<version> --jq .sha
hermes plugins install craft-agent/signal-tools --ref <sha>
hermes plugins enable signal-tools
```

[`docs/install.md`](docs/install.md) covers OpenCode V1, pinning Claude Code
and Codex to a release, any other MCP host, and what each harness needs to
know after installing.

## Tools and skills

Each toolset comes with a skill that tells an agent how to use its tools;
[`docs/settings.md`](docs/settings.md#skills-and-toolsets) says which skills
each harness registers.

### Account (`account`)

| Tool                  | What it does                                                                        | Class |
| --------------------- | ----------------------------------------------------------------------------------- | ----- |
| `signal_account_read` | each label: linked or not, the sync service's state, the last receive and next step | read  |

It reads local state only: no daemon, no network, and no number, account id
or key in its result. The skill is
[`signal-account`](skills/signal-account/SKILL.md), shown as
`signal-tools:signal-account` in Claude Code and `signal-tools:account` in
Hermes.

### Chats (`chats`)

| Tool               | What it does                                                                                                                                       | Class |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `signal_chat_read` | by `method`: `list` finds chats, `view` reads one chat's messages, `search` finds messages by words, `around` reads the messages next to a message | read  |

It reads the account's local mirror only: no daemon, no network, and no number
of the account's own, attachment id or key in its result. History starts when
the device was linked. Times are local with their offset, a chat is always its
id, a long result is paged with `next`, and everything it returns is data
written by other people. The skill is
[`signal-chats`](skills/signal-chats/SKILL.md), shown as
`signal-tools:signal-chats` in Claude Code and `signal-tools:chats` in Hermes.

### Contacts (`contacts`)

| Tool                  | What it does                                                   | Class |
| --------------------- | -------------------------------------------------------------- | ----- |
| `signal_contact_read` | lists local contacts or checks up to three numbers with Signal | read  |

Listing needs no daemon; checking numbers needs the running sync service.
Neither writes the mirror. The skill is
[`signal-contacts`](skills/signal-contacts/SKILL.md), shown as
`signal-tools:signal-contacts` in Claude Code and `signal-tools:contacts` in
Hermes.

### Files (`files`)

| Tool               | What it does                                                       | Class |
| ------------------ | ------------------------------------------------------------------ | ----- |
| `signal_file_save` | saves one message's files, and unpacks its archives when asked for | add   |
| `signal_file_send` | sends 1 to 10 files (100 MiB together), with a caption, to a chat  | add   |

The toolset is off by default: it writes to disk, opens archives and sends
files. Turn it on with `toolsets` or `tools`. Files are sent only from the
working directory (not when that is the home directory or a file system root)
and the directories the `send_dirs` setting names; keys, secrets, programs and
installers are refused, archives are checked entry by entry, and a file's
`sha256` can be given to be sure the file sent is the one approved. Sending
needs the sync service running. Received files go to the `download_dir` setting, in a folder
per message, private to the user (mode 700 and 600) and never executable;
nothing is overwritten. Programs and installers are never saved, and an archive
(zip, tar, gzipped tar) is saved only after its contents pass inspection, then
listed; `unpack: true` unpacks it into `<name>.unpacked/` beside it. A
view-once message's files are not saved. On macOS every saved file carries the
quarantine flag. Saving needs no daemon. The skill is
[`signal-files`](skills/signal-files/SKILL.md), shown as
`signal-tools:signal-files` in Claude Code and `signal-tools:files` in Hermes.

### Sends (`sends`)

| Tool                  | What it does                                                                       | Class |
| --------------------- | ---------------------------------------------------------------------------------- | ----- |
| `signal_message_send` | sends one text of at most 4,000 characters to a chat, optionally quoting a message | add   |

A chat is always its id; the user's own account id is Note to Self, and a group
the user left is refused. A result means Signal accepted the message, with
`reached` and `not_reached` for a group; any other failure after the request
went out is `uncertain`: check the phone before sending again. The message is
recorded in the mirror, and a record that fails is listed under `errors`
without undoing the send. It needs the running sync service. The skill is
[`signal-sends`](skills/signal-sends/SKILL.md), shown as
`signal-tools:signal-sends` in Claude Code and `signal-tools:sends` in Hermes.

### Actions (`actions`)

| Tool                    | What it does                                                             | Class          |
| ----------------------- | ------------------------------------------------------------------------ | -------------- |
| `signal_message_edit`   | replaces the text of one of the user's own messages                      | overwrite      |
| `signal_message_delete` | deletes one of the user's own messages for everyone; it cannot be undone | administrative |
| `signal_message_react`  | sets, replaces or removes the user's emoji reaction on a message         | overwrite      |

The toolset is off by default: the actions change what others have already
read. Turn it on with `toolsets` or `tools`. Editing and deleting take only the
user's own messages, within 24 hours of sending, and a message is edited at most
10 times; only a text message can be edited. A reaction goes to any message, one
per person, so a new one replaces the user's earlier one. Outcomes follow the
sends': a result means Signal accepted it, with `reached` and `not_reached` for
a group, and any other failure after the request went out is `uncertain`: check
the phone before repeating it. Each is recorded in the mirror as the sync
service would record it from another device, and a record that fails is listed
under `errors`. No tool sends read receipts or typing indicators. It needs the
running sync service. The skill is
[`signal-actions`](skills/signal-actions/SKILL.md), shown as
`signal-tools:signal-actions` in Claude Code and `signal-tools:actions` in
Hermes.

### Grants (`grants`)

Off by default. Delegates bounded writes for jobs where no person can answer.

| Tool                  | What it does                                             | Class          |
| --------------------- | -------------------------------------------------------- | -------------- |
| `signal_grant_create` | ask a person to delegate one tool's writes within limits | administrative |
| `signal_grant_read`   | list grants and their use, or read the usage log         | read           |
| `signal_grant_revoke` | remove a grant so no more calls run under it             | overwrite      |

Every write tool can be granted for its targets, calls per hour and expiry.
A tool adds what a grant can also limit by declaring `bounds` and giving
`measure(args, context)` in its spec: a ceiling (`max`), a yes or no
(`allow`), values from a list (`oneOf`) or the paths a value must sit under
(`prefix`); see the
[conventions](docs/conventions.md#writes-no-one-is-there-to-approve). No tool
of this package declares `bounds` yet.

## Adding a tool

1. Write the spec in `src/core/<domain>/<verb>.ts` with `defineTool`: an ID
   `<prefix>_<domain>_<verb>`, a title and description, the Zod argument and
   output schemas, its toolset and write class, and `execute(args, context)`.
   A write tool also gives `targets(args, context)`: what the call writes to,
   as a permission rule should name it. A tool whose settings can put some
   calls out of reach whatever the person answers gives
   `gate(args, context)`, which throws for such a call; it is refused before
   anyone is asked, and before `execute`.
2. Test it beside the spec (`<verb>.test.ts`), calling it through `invoke` as
   the entry points do. A tool that runs a program is tested against a fake of
   that program on `PATH`; no test reaches a real service.
3. List it in `src/tools.ts`. A new toolset goes into `toolsets` in
   `src/project.ts` (and `defaultToolsets` when it is on by default), a
   setting of the package's own into `options` (and `OPTIONS` in `project.py`
   with `config_schema` in `plugin.yaml`), and a variable the tool reads
   besides the settings into `toolVariables`.
4. Add or update the toolset's skill, `skills/<prefix>-<toolset>/SKILL.md`,
   whose frontmatter names the toolset under `metadata`.
5. Run `pnpm run build && pnpm run manifests` to list the tool in
   `plugin.yaml` and its variables in Codex's manifest, then describe it under
   "Tools and skills".

[`docs/conventions.md`](docs/conventions.md) has the rules each step follows.

A package declares each option as `text`, `boolean`, `number`, `list`, `path`
or `paths`, or as an object with `type` and optional bounds. For example, in
`src/project.ts`:

```ts
options: {
  notes_dir: "path",
  note_limit: { type: "number", integer: true, min: 1, max: 50 },
}
```

`integer: true` requires a whole number; `min` and `max` bound a number or
count a `list` or `paths` value's items. An object with only `type` means the
same as the type alone. Hermes's `OPTIONS` mirrors the declarations on one
line, with double quotes and Python's `True` for `integer`:

```python
OPTIONS: dict[str, str | dict[str, object]] = {"notes_dir": "path", "note_limit": {"type": "number", "integer": True, "min": 1, "max": 50}}
```

## Reads and writes

Every read tool is named `<prefix>_<domain>_read`. Reads can run unasked;
writes are confirmed by the harness.

| Harness     | Reads without asking                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| OpenCode    | always; the plugin asks only before a write                                                                  |
| Claude Code | the rule `mcp__plugin_signal-tools_signal-tools__*_read` in `permissions.allow` of `~/.claude/settings.json` |
| Codex       | always; Codex runs tools that declare `readOnlyHint` unasked, as the read tools do                           |
| Grok Build  | `grok --allow 'MCPTool(signal-tools__*_read)' --allow 'MCPTool(signal_*_read)'` (both rules; see below)      |
| Antigravity | the rule `mcp(signal-tools_signal-tools/<tool id>)` in `permissions.allow`, one for each read tool           |
| Hermes      | always; the plugin asks only before a write                                                                  |

Where a write is asked about, and where it is not:

- **OpenCode** grants any action no rule names, so a write runs unasked unless
  a rule asks for it: add the `signal_*` rule shown under [OpenCode](docs/install.md#opencode).
- **Codex** asks before every write because of the plugin's approval mode.
  Under `codex exec` it refuses with "MCP tool call requires approval, but
  approval policy is never". For bounded jobs, see
  [Writes no one is there to approve](#writes-no-one-is-there-to-approve).
- **Grok Build** under `grok -p` refuses a write it cannot ask about, unless it
  is allowed beforehand.
- **Grok Build** calls the plugin's tools through its `use_tool` tool, and the
  agent often names a tool without its server first. Grok checks the rules
  against the name as given, so the server-qualified rule alone does not match
  that first call. The second rule matches the short name; a write still
  matches neither.
- **Antigravity** asks before any MCP tool no rule allows, reads included, and
  names the plugin's server `signal-tools_signal-tools` (plugin,
  then server). `agy -p` refuses a tool it cannot ask about.
- **Hermes** `hermes chat -q` refuses a write it cannot ask about; `hermes -z`
  and `--yolo` skip approval, so writes then run unasked. For bounded jobs, see
  [Writes no one is there to approve](#writes-no-one-is-there-to-approve).

A call a tool's `gate` refuses never runs, whatever the answer. OpenCode and
Hermes refuse it before they ask, so no prompt shows it; Hermes blocks it with
the tool's error. Claude Code, Codex, Grok Build and Antigravity draw their
own prompt before the MCP server sees the call, so they may still ask about
it; the server then refuses it.

## Writes no one is there to approve

A grant limits a job's writes to one tool, for at most 90 days. The person
decides the rest: the targets (named ones, or `*` for any), the bounds the
tool declares (one left out is no limit) and the calls per hour (left out,
any number). Every call made under a grant is logged. A grant never
overrides the host's permissions. The
[conventions](docs/conventions.md#writes-no-one-is-there-to-approve) give the
contract.

1. In a session where a person answers, supply the key described under
   [Settings](docs/settings.md), turn on the `grants` toolset alongside the
   job's toolset, and ask the agent to delegate. It calls
   `signal_grant_create`; the prompt shows the tool, targets, rate, days, every
   bound the tool declares (`no limit` for one left out) and the reason.
   Approve once.
2. Set the same key and `unattended` for the job only, for example
   `SIGNAL_TOOLS_UNATTENDED=true`. Otherwise grants are not checked.
3. Let the host allow the write tool in that run, as below. The grant still
   bounds each call.
4. Revoke with `signal_grant_revoke`, or list grants and their use with
   `signal_grant_read`.

What lets a write reach the package when no one can answer, for example
`signal_message_send`:

- **OpenCode** `opencode run` rejects every question unless an allow rule
  names the tool (`"permission": { "signal_message_send": "allow" }`) or the
  run starts with `--auto`.
- **Claude Code** `claude -p` needs the tool in `--allowedTools`, as
  `mcp__plugin_signal-tools_signal-tools__signal_message_send`.
- **Codex** `codex exec` needs `approval_mode = "approve"` for that tool under
  the plugin's MCP server in `config.toml`
  (`[mcp_servers.<server>.tools.<tool>]`), since the plugin's default asks
  before every write.
- **Grok Build** `grok -p` needs both allow rules:
  `--allow 'MCPTool(signal-tools__signal_message_send)'` and
  `--allow 'MCPTool(signal_message_send)'`, for the qualified and short names
  described under [Reads and writes](#reads-and-writes).
- **Antigravity** `agy -p` needs
  `mcp(signal-tools_signal-tools/signal_message_send)` in
  `permissions.allow`.
- **Hermes** `hermes chat -q` denies by `approvals.single_query_mode` unless
  allowed. `-z` and `--yolo` skip approvals and run the write; the grant is
  then the only bound.

### Limits

- A run with every approval skipped (Hermes `-z` or `--yolo`, an
  always-approve mode, an explicit `allow` for `signal_grant_create`, or a
  global OpenCode V1 `allow`) shows no prompt. A grant created there is not a
  person's answer, and it can be as wide as any target, no bound and no rate
  for 90 days: create grants only where the harness asks.
- An earlier copy of the grants directory put back whole is not detected.
  Expiry, at most 90 days, bounds what it can restore.
- Anyone who can read the key can sign grants. Keep it where the agent's
  tools cannot read it.
- The OpenCode V2 plugin forces a question for `signal_grant_create`
  through a hook; only hosts that offer that hook run it.

The OpenCode V2 service and Hermes gateway keep the environment they started
with; see [Settings](docs/settings.md) before changing the job's variables.

## Layout

- `src/project.ts` — the package's name, tool ID prefix, setting prefix,
  toolsets, tool options and the other variables its tools read.
- `src/core/` — the tool contract and the tools, free of any harness and of
  the project's names.
- `src/tools.ts` — the list of every tool, which each entry point registers.
- `src/words.ts` — the translations of the tools' words, per language, which
  the native plugins use in their approval prompts.
- `src/mcp/` — the MCP server, built to `dist/mcp.js` and run by
  `signal-tools`.
- `src/opencode/` — the OpenCode plugin, built to `dist/opencode.js`.
- `src/cli/` — the command line the Hermes plugin calls, built to `dist/cli.js`
  and run by `signal-tools-cli`.
- `src/hermes/`, `plugin.yaml` and `__init__.py` — the Hermes plugin.
- `skills/` — one skill per toolset, `skills/<name>/SKILL.md`, which every
  harness that takes skills loads from the package or plugin root; the native
  plugins load only those of the toolsets that are on.
- `.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/`, `.mcp.json`,
  `.antigravity-plugin/` and `mcp_config.json` — the plugin manifests of the
  other harnesses. Codex reads `.codex-plugin/plugin.json`; a root
  `plugin.json` would make it load the plugin as an Agent Plugin, whose tool
  budget hides tools past a fixed size. The root `.mcp.json` is the
  configuration Grok Build reads (with `${CLAUDE_PLUGIN_ROOT}`, the variable
  both Grok Build and Claude Code expand); when working on this repository in
  Claude Code, decline the project MCP server it offers from that file.

How a release is made is in [`RELEASING.md`](RELEASING.md).

## Documentation

| Document                           | What it covers                                                             |
| ---------------------------------- | -------------------------------------------------------------------------- |
| [Install](docs/install.md)         | every harness's install steps and what to know after installing            |
| [Settings](docs/settings.md)       | the settings, their flags and variables, and where each harness reads them |
| [Conventions](docs/conventions.md) | how the tools are named and how they behave                                |
| [Releasing](RELEASING.md)          | how a release is made                                                      |
| [Contributing](CONTRIBUTING.md)    | how to propose a change and get it merged                                  |

## License

[AGPL-3.0 with Commons Clause](LICENSE)
