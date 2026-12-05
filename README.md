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

Off by default. Delegates bounded writes for jobs where no person can answer;
see [Writes no one is there to approve](docs/permissions.md#writes-no-one-is-there-to-approve).

| Tool                  | What it does                                             | Class          |
| --------------------- | -------------------------------------------------------- | -------------- |
| `signal_grant_create` | ask a person to delegate one tool's writes within limits | administrative |
| `signal_grant_read`   | list grants and their use, or read the usage log         | read           |
| `signal_grant_revoke` | remove a grant so no more calls run under it             | overwrite      |

## Documentation

| Document                           | What it covers                                                                |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| [Install](docs/install.md)         | every harness's install steps and what to know after installing               |
| [Settings](docs/settings.md)       | the settings, their flags and variables, and where each harness reads them    |
| [Permissions](docs/permissions.md) | which calls each harness asks about, and grants for writes no one can approve |
| [Development](docs/development.md) | adding a tool, declaring its options, and the repository's layout             |
| [Conventions](docs/conventions.md) | how the tools are named and how they behave                                   |
| [Releasing](RELEASING.md)          | how a release is made                                                         |
| [Contributing](CONTRIBUTING.md)    | how to propose a change and get it merged                                     |

## License

[AGPL-3.0 with Commons Clause](LICENSE)
