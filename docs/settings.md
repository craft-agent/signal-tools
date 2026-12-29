# Settings

Every entry point takes the same settings. A flag wins over its environment
variable, and an option or setting wins over the variable too.

| Setting           | Flag              | Variable                     | Meaning                                                                                                                       |
| ----------------- | ----------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `toolsets`        | `--toolsets`      | `SIGNAL_TOOLS_TOOLSETS`      | the toolsets that are on, or `all`; default those `src/project.ts` names                                                      |
| `read_only`       | `--read-only`     | `SIGNAL_TOOLS_READ_ONLY`     | registers no tool that writes; wins over every other setting                                                                  |
| `unattended`      | `--unattended`    | `SIGNAL_TOOLS_UNATTENDED`    | no person can answer: a write runs only under a grant that covers it; off by default                                          |
| `grants_dir`      | `--grants-dir`    | `SIGNAL_TOOLS_GRANTS_DIR`    | where grants and their use are kept; default `$XDG_STATE_HOME/signal-tools/grants`, else `~/.local/state/signal-tools/grants` |
| `tools`           | `--tools`         | `SIGNAL_TOOLS_TOOLS`         | single tools to add by ID, whatever their toolset                                                                             |
| `exclude_tools`   | `--exclude-tools` | `SIGNAL_TOOLS_EXCLUDE_TOOLS` | single tools to remove by ID; wins over `tools` and `toolsets`                                                                |
| `confirm`         | `--confirm`       | `SIGNAL_TOOLS_CONFIRM`       | MCP server only: `harness` (default) or `elicitation`, as the conventions say                                                 |
| `language`        | `--language`      | `SIGNAL_TOOLS_LANGUAGE`      | native plugins only: the approval prompt's language, such as `ja`                                                             |
| `emoji`           | —                 | —                            | Hermes only: the emoji shown beside each toolset, by toolset name (`""` for none)                                             |
| `require_plugins` | —                 | —                            | Hermes only: the plugins that must be loaded; while one is not, every write is refused before it is approved                  |
| `state_dir`       | `--state-dir`     | `SIGNAL_TOOLS_STATE_DIR`     | `path`: where every label's state lives; default `$XDG_STATE_HOME/signal-tools`                                               |
| `download_dir`    | `--download-dir`  | `SIGNAL_TOOLS_DOWNLOAD_DIR`  | `path`: where received files are saved; default `~/Downloads/signal-tools`                                                    |
| `send_dirs`       | `--send-dirs`     | `SIGNAL_TOOLS_SEND_DIRS`     | `paths`: the directories files may be sent from, besides the working directory                                                |
| `exclude_chats`   | `--exclude-chats` | `SIGNAL_TOOLS_EXCLUDE_CHATS` | `list`: chat ids every tool leaves out, as `signal_chat_read` returns them                                                    |

`SIGNAL_TOOLS_GRANT_KEY` is a variable only, never a flag or a plugin
option. Use at least 32 characters, for example from `openssl rand -hex 32`,
stored where the host keeps secrets. Without it no write runs while
unattended and no grant can be created. Codex forwards it alongside the
settings' variables, as described below.

A flag that is on or off, such as `--read-only`, means `true` alone;
`--read-only=false` turns off what the variable turns on. After the `=` it
takes `true`, `false`, `1` or `0`, as the variable does.

Lists are comma-separated in a flag or a variable. This package's own settings,
`state_dir`, `download_dir`, `send_dirs` and `exclude_chats`, are listed in
`options` in `src/project.ts` and read the same way. A `path` is trimmed; `~` and `~/…`
(also with the platform separator) stand for the home directory (`HOME` when it
is absolute, else the account's). It must then be absolute and reaches the tool
normalized, without a filesystem check. `paths` is a list of such paths,
comma-separated in a flag or variable and an array of strings in a plugin
option or Hermes setting. A blank path counts as unset, so the default
applies; blank list items are dropped, and a list with no items left counts as
unset. Bounds check only a given value, not an unset option. Refused values
are `invalid_argument`, naming the flag, variable or option and what it must
be. Hermes passes paths and lists to the command line, which checks the paths
and bounds. Where each harness reads them:

- **OpenCode** takes the plugin `options` shown under
  [OpenCode](install.md#opencode), with lists as arrays, `read_only` as a
  boolean, `state_dir` and `download_dir` as paths and `send_dirs` as an array
  of paths, and falls back to the variables. V2 runs plugins in its background
  service, which keeps the environment it started with: a variable set where
  `opencode run` starts has no effect until the service is restarted in that
  environment (`opencode service restart`). V1 runs plugins in its own
  process.
- **Hermes** takes `plugins.entries.signal-tools.settings` in
  `config.yaml`:

  ```yaml
  plugins:
    entries:
      signal-tools:
        settings:
          read_only: false
          exclude_tools: []
          state_dir: ~/.local/state/signal-tools
          download_dir: ~/Downloads/signal-tools
          send_dirs:
            - ~/Documents
  ```

  A setting given there wins over its variable, also when it is `false`, an
  empty list or a blank text (except a blank `language`, which counts as left
  out). Leave a setting out to let its variable apply.

  Without a `language` setting, the approval card follows Hermes's own
  `display.language` (or `HERMES_LANGUAGE`), the language of its approval
  buttons, and else stays in English. The plugin passes its own environment
  to the command line it runs, so the variables work too. A running gateway
  keeps the environment it started with; restart it (`hermes gateway restart`) after changing one.

  Under a gateway that serves several profiles (`gateway.multiplex_profiles`),
  the command line gets the secrets of the profile whose turn calls it, over
  the gateway's own environment. Keep the grant key and the tools' credentials
  in each profile's `.env` or secret source: one set only in the gateway's
  environment reaches no profile but the one the gateway was started for.
  Profiles with different grant keys need a `grants_dir` each, since a grant
  signed with another key counts as tampered with and stops every unattended
  write. Any other variable of the gateway, such as
  `SIGNAL_TOOLS_READ_ONLY`, holds for every profile that does not set it
  itself.

  This describes plugins that run inside the gateway, Hermes's default. With
  `plugins.isolation: host`, Hermes builds the environment of each profile's
  plugins itself: a secret set only in the gateway's environment can then
  reach every profile, and a setting from the `.env` of the profile the
  gateway was started for reaches no other.

- **Claude Code, Grok Build and Antigravity** start the plugin's server without
  flags and pass it the client's environment, so set the variables in the
  environment the harness runs in.
- **Codex** passes a plugin's MCP server only a few basic variables (such as
  `PATH` and `HOME`) and those the plugin's manifest names, which are the
  variables above and `XDG_STATE_HOME`, from which the state directory's
  default comes: set them in the environment Codex runs in. A variable the
  tools read besides the settings belongs in `toolVariables` in
  `src/project.ts`; `pnpm run manifests` adds it to the manifest after the
  settings' variables. To pass flags, or to give the server a variable the
  package does not name, add the server under `[mcp_servers]` in Codex's
  `config.toml` instead of using the plugin: flags go in `args`, `env_vars`
  names the variables to forward from Codex's environment, and `env` sets
  fixed values.

  ```toml
  [mcp_servers.signal-tools]
  command = "npx"
  args = ["-y", "@craftsamo/signal-tools@<version>", "--read-only"]
  env_vars = ["SIGNAL_TOOLS_STATE_DIR", "XDG_STATE_HOME"]
  ```

`exclude_chats` keeps the named chats out of every tool, by id exactly as
`list` returns it: a person's account id or `group:<id>`. Lists and searches
leave them out (Note to Self too, when the account's own id is named), and the
contact list leaves out excluded people. A number check that finds one reports
the number as not on Signal: that means unavailable through the tools, not
that the person is unregistered. A call naming an excluded chat fails as
`not_found`, in the same words as an unknown chat. Messages of another chat
keep their ids, quotes and stored names, but an excluded person's contact or
profile name is never looked up, so they show by stored name or id. The sync
service keeps mirroring them. A malformed entry fails the tools with
`invalid_argument`, and a group later given a new id is not followed.

Set it per harness, in that harness's plugin option or setting, not the shared
`SIGNAL_TOOLS_EXCLUDE_CHATS` variable when only one harness should leave a
chat out. For OpenCode V2, in `opencode.json`:

```json
{
  "plugins": [
    {
      "package": "@craftsamo/signal-tools@<version>",
      "options": { "exclude_chats": ["group:<id>"] }
    }
  ]
}
```

For Hermes, in `config.yaml` (quote each id):

```yaml
plugins:
  entries:
    signal-tools:
      settings:
        exclude_chats:
          - "group:<id>"
```

OpenCode and Hermes refuse a call naming an excluded chat before asking, and
the MCP clients may still ask first, as
[Reads and writes](permissions.md#reads-and-writes) says.

## Accounts and the sync service

The tools use a Signal account as a linked device of the user's phone, the
way Signal Desktop does, through [signal-cli](https://github.com/AsamK/signal-cli),
which you install yourself. They never read another client's data.

- **Each linked device has a label**, 1 to 24 lowercase letters, digits and
  `_` (`default` when linking names none); `grants` is reserved for the grants
  directory. A tool's `account` argument picks the label; leave it out when
  only one device is linked.
- **Each label keeps its state in one directory**, `<state_dir>/<label>/`
  (mode 700): signal-cli's data and keys, the daemon's socket, the mirror of
  received messages, and the copies of files being sent. `state_dir` defaults
  to `$XDG_STATE_HOME/signal-tools` when `XDG_STATE_HOME` is absolute, else
  `~/.local/state/signal-tools`. Keep it out of backups you share: the keys
  read and send as you.
- **A sync service receives for each label** and keeps its mirror, and the
  read tools read only the mirror. History starts when the device is linked;
  messages that arrive while the service is down wait on Signal's server, for
  as long as Signal keeps undelivered messages.
- **Signal unlinks a device unused for 45 days**, and every linked device
  when the phone has been offline for 30; a running service keeps the device
  in use. An unlinked label is linked again from the phone.
- **signal-cli releases age out.** A release more than about three months old
  may stop working with Signal's servers, so keep it updated.

## Linking a device and running the sync service

The tools are tested against signal-cli 0.14. Install it first: on macOS
`brew install signal-cli`; elsewhere a
[release](https://github.com/AsamK/signal-cli/releases) (the JVM build needs
Java 25 or later). macOS and Linux are supported; Windows is
[#11](https://github.com/craft-agent/signal-tools/issues/11).

```sh
# Link: on the phone, Signal > Settings > Linked devices > Link new device,
# then scan the code this prints.
signal-tools-cli link --account work

# Start receiving at logon, and restart after a failure.
signal-tools-cli service install --account work
signal-tools-cli service status --account work
```

`--account` may be left out when only one label exists (`link` names a new
one `default`), and every command takes `--state-dir` like the tools.

| Command                                        | What it does                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `link [--account <label>] [--device-name <n>]` | links this machine as a device of the phone, showing the code to scan; `--show-uri` also prints the address the code stands for |
| `sync [--account <label>]`                     | runs the sync service in the foreground, logging to standard error, until it is stopped                                         |
| `service install \| uninstall \| status`       | registers the sync service as a launchd agent (macOS) or a systemd user unit (Linux), removes it, or reports it                 |
| `remove --account <label> [--yes]`             | uninstalls the service and deletes the label's keys, signal-cli's data, history and service log, after the label is typed back  |

- **The service records this package's paths and Node's**, so run
  `service install` again after updating either. Where Node's path holds its
  version, as under a version manager, `service install` records a `node` on
  `PATH` at a path without it that starts the same Node, and warns when there
  is none. That `node` then runs whichever Node the manager makes current.
  `service status` and `signal_account_read` say when the recorded program is
  gone, once the service has been installed with this version. On macOS its
  log is
  `~/Library/Logs/io.github.craft-agent.signal-tools/<label>.log`; on Linux,
  `journalctl --user -u <unit>` as `service status` shows, and
  `loginctl enable-linger` keeps it running while you are logged out.
- **On macOS, Login Items lists the service as `signal-tools-sync-<label>`**:
  the agent starts through that launcher script, which `service install`
  writes to
  `~/Library/Application Support/io.github.craft-agent.signal-tools/` and
  `service uninstall` deletes. Switching the item off there stops receiving.
- **A phone takes at most five linked devices**, and each label is one of
  them.
- **Removing a label does not unlink it on the phone**: a linked device cannot
  take itself off, so remove it under Settings > Linked devices as well.
- **To link a label again** after Signal unlinked it, run `link` again: the
  old keys are moved aside and the history is kept, as long as the phone holds
  the same account. A different account gets a label of its own.
- `signal_account_read` tells an agent which of these steps a label needs.

## Skills and toolsets

A skill names its toolset under `metadata` in its frontmatter
(`metadata: { toolset: sends }`, written as a block). OpenCode V2 and Hermes
register it only when the settings register at least one of that toolset's
tools, so a profile with the toolset off, or with all its tools removed, does
not see it; a skill without a toolset is always registered. Claude Code,
Codex, Grok Build and Antigravity install the skill folder whole and pass the
settings only to the MCP server, so they list every skill whatever the
settings select. OpenCode V1 registers no skills, and its copied skills are
all listed too.
